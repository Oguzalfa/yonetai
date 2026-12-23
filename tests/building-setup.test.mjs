import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const Setup = require('../building-setup.js');
const CREATED = '2026-12-10T10:00:00.000Z';
const UPDATED = '2026-12-10T11:00:00.000Z';
const LATER = '2026-12-10T12:00:00.000Z';
const ADMIN = {role:'admin'};
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

function seed() {return Setup.ensureDraft(Setup.createStore(), CREATED);}
function fields(draft) {
  return Object.fromEntries(['name','address','independentUnitCount','managementPlanReference','authorityReference','regime'].map(name => [name,draft[name]]));
}
function update(store, changes, now = UPDATED) {
  const current = store.drafts.find(item => item.id === Setup.DRAFT_ID);
  return Setup.apply(store, ADMIN, {id:current.id, expectedRevision:store.revision, expectedVersion:current.version, fields:{...fields(current),...changes}}, now);
}
function memory(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data, writes:[], failRead:false, failWrite:false,
    getItem(key) {if(this.failRead)throw Object.assign(new Error('Blocked'),{name:'SecurityError'});return this.data.has(key)?this.data.get(key):null;},
    setItem(key,value) {if(this.failWrite)throw Object.assign(new Error('Full'),{name:'QuotaExceededError'});this.writes.push({key,value});this.data.set(key,value);},
  };
}
function controller(storage = memory(), role = 'admin') {
  const state = {role,modal:null,activeBuildingId:'cinar-park',units:[{unit:'B-08',amount:4500}]};
  const notices = [];
  const host = {storage,state:()=>state,helpers:{esc:escape,icon:()=>'<svg aria-hidden="true"></svg>'},render(){},openModal(type,extra){state.modal={type,...extra};},toast(message){notices.push(message);},now:()=>UPDATED};
  const ui = Setup.create(host);
  return {ui,state,notices,storage};
}
function open(item) {item.ui.card();item.ui.action('setupEdit',Setup.DRAFT_ID);}
function values(changes = {}) {
  return {name:'Arslan Apartmanı',address:'',independentUnitCount:'',managementPlanReference:'',authorityReference:'',regime:'unconfirmed',...changes};
}

test('initial setup persists only the user-provided name with unknown fields and no active building scope', () => {
  const empty = Setup.createStore(), initial = Setup.ensureDraft(empty, CREATED);
  assert.deepEqual(empty,{version:1,revision:0,drafts:[]});
  assert.equal(initial.revision,1);
  assert.equal(initial.drafts.length,1);
  assert.deepEqual(initial.drafts[0], {
    id:Setup.DRAFT_ID,version:1,status:'draft',name:'Arslan Apartmanı',address:'',independentUnitCount:null,
    managementPlanReference:'',authorityReference:'',regime:'unconfirmed',
    source:{kind:'user_provided_name',name:'Arslan Apartmanı'},createdAt:CREATED,updatedAt:CREATED,
  });
  assert.equal('tenantId' in initial.drafts[0],false);
  assert.equal('buildingId' in initial.drafts[0],false);
  assert.equal(Setup.validateStore(initial),true);
});

test('initialization is idempotent and preserves edited and unrelated setup records', () => {
  const initial = seed();
  const changed = update(initial,{name:'Arslan Apartmanı — kullanıcı düzeltmesi',address:'Kullanıcı tarafından belirtilen adres'});
  const other = {...structuredClone(changed.drafts[0]),id:'other-setup',name:'Başka bina',source:{kind:'user_provided_name',name:'Başka bina'}};
  const registry = {...changed,drafts:[other,changed.drafts[0]]};
  assert.deepEqual(Setup.ensureDraft(registry,LATER),registry);
  const onlyOther = {...registry,drafts:[other]};
  const seeded = Setup.ensureDraft(onlyOther,LATER);
  assert.deepEqual(seeded.drafts[0],other);
  assert.equal(seeded.drafts[1].name,'Arslan Apartmanı');
  assert.equal(seeded.revision,onlyOther.revision+1);
  assert.deepEqual(changed.drafts[0].source,{kind:'user_provided_name',name:'Arslan Apartmanı'});
});

test('typed setup input accepts incomplete drafts and validates counts and regime without fabricating facts', () => {
  assert.deepEqual(Setup.normalizeFields({}),{name:'',address:'',independentUnitCount:null,managementPlanReference:'',authorityReference:'',regime:'unconfirmed'});
  assert.equal(Setup.normalizeFields({independentUnitCount:'1'}).independentUnitCount,1);
  assert.equal(Setup.normalizeFields({independentUnitCount:'100000'}).independentUnitCount,100000);
  for (const value of [0,-1,100001,1.5,Infinity,NaN,true,[],{},'0','-1','1.5','1e2','0x20','12 daire']) {
    assert.throws(()=>Setup.normalizeFields({independentUnitCount:value}), error=>error.code==='INVALID_UNIT_COUNT');
  }
  for (const regime of ['unknown','confirmed',null,{},'__proto__']) assert.throws(()=>Setup.normalizeFields({regime}));
  assert.throws(()=>Setup.normalizeFields({name:123}));
  assert.throws(()=>Setup.normalizeFields({address:'x'.repeat(501)}));
  assert.throws(()=>Setup.normalizeFields({managementPlanReference:'\u0000'}));
  assert.throws(()=>Setup.normalizeFields({buildingId:'arslan'}));
});

test('updates enforce role and exact revisions while keeping source, other drafts and input immutable', () => {
  const initial=seed(), original=structuredClone(initial);
  const command={id:Setup.DRAFT_ID,expectedRevision:1,expectedVersion:1,fields:values({independentUnitCount:'12',regime:'single_building'})};
  for(const role of ['resident','field','advisor','lawyer','auditor',null]) assert.throws(()=>Setup.apply(initial,{role},command,UPDATED),error=>error.code==='ROLE_FORBIDDEN');
  assert.throws(()=>Setup.apply(initial,ADMIN,{...command,expectedRevision:0},UPDATED),error=>error.code==='STALE_STORE');
  assert.throws(()=>Setup.apply(initial,ADMIN,{...command,expectedVersion:0},UPDATED),error=>error.code==='STALE_DRAFT');
  assert.throws(()=>Setup.apply(initial,ADMIN,{...command,fields:{...command.fields,source:{name:'Changed'}}},UPDATED));
  const next=Setup.apply(initial,ADMIN,command,UPDATED);
  assert.deepEqual(initial,original);
  assert.equal(next.revision,2);
  assert.equal(next.drafts[0].version,2);
  assert.equal(next.drafts[0].status,'draft');
  assert.deepEqual(next.drafts[0].source,original.drafts[0].source);
  assert.equal(next.drafts[0].independentUnitCount,12);
});

test('malformed storage, status promotion and invalid timestamps are rejected without repairs', () => {
  for(const mutate of [
    s=>{s.version=2;}, s=>{s.revision=-1;}, s=>{s.drafts.push(structuredClone(s.drafts[0]));},
    s=>{s.drafts[0].status='active';}, s=>{s.drafts[0].independentUnitCount='12';},
    s=>{s.drafts[0].createdAt='2026-02-30T10:00:00.000Z';},s=>{s.drafts[0].source.kind='verified';},
  ]) {const store=seed();mutate(store);assert.throws(()=>Setup.validateStore(store));}
  assert.throws(()=>update(seed(),{},'2026-12-09T10:00:00.000Z'),error=>error.code==='CLOCK_ROLLBACK');
});

test('admin card initializes exactly once; other roles cannot read or modify through the controller', () => {
  const item=controller(memory({'unrelated-key':'do not change'}));
  const before=structuredClone(item.state);
  assert.match(item.ui.card(),/Arslan Apartmanı/);
  assert.match(item.ui.card(),/Kurulum taslağı/);
  assert.equal(item.storage.writes.length,1);
  assert.equal(item.storage.getItem('unrelated-key'),'do not change');
  assert.deepEqual(item.state,before);
  for(const role of ['resident','field','advisor','lawyer','auditor',null]) {
    const denied=controller(memory(),role);
    assert.equal(denied.ui.card(),'');
    denied.ui.action('setupEdit',Setup.DRAFT_ID);
    denied.ui.submit('form-building-setup',values());
    assert.equal(denied.ui.modal('edit',Setup.DRAFT_ID),'');
    assert.equal(denied.storage.writes.length,0);
  }
});

test('failed initial write never claims that the setup was saved and can be retried', () => {
  const target=memory();target.failWrite=true;
  const item=controller(target);
  assert.match(item.ui.card(),/Kaydedilmedi/);
  assert.match(item.ui.card(),/saklayamadı/);
  assert.equal(target.getItem(Setup.STORAGE_KEY),null);
  assert.equal(item.notices.length,0);
  target.failWrite=false;item.ui.action('setupReload');
  assert.match(item.ui.card(),/Kurulum taslağı/);
  assert.equal(JSON.parse(target.getItem(Setup.STORAGE_KEY)).drafts[0].name,'Arslan Apartmanı');
});

test('invalid stored data remains untouched and cannot silently turn into a seeded setup', () => {
  for(const raw of ['{broken',JSON.stringify({version:99,revision:0,drafts:[]})]) {
    const item=controller(memory({[Setup.STORAGE_KEY]:raw}));
    assert.match(item.ui.card(),/data-setup-error/);
    item.ui.action('setupEdit',Setup.DRAFT_ID);
    assert.equal(item.state.modal,null);
    assert.equal(item.storage.getItem(Setup.STORAGE_KEY),raw);
    assert.equal(item.storage.writes.length,0);
  }
});

test('quota failure preserves previous draft and all form values; retry succeeds without changing active scope', () => {
  const item=controller();open(item);
  const before=item.storage.getItem(Setup.STORAGE_KEY);
  item.storage.failWrite=true;
  const input=values({address:'Deneme adresi <b>ham metin</b>',independentUnitCount:'16',managementPlanReference:'PLAN-12',authorityReference:'YETKI-1',regime:'single_building'});
  item.ui.submit('form-building-setup',input);
  assert.equal(item.storage.getItem(Setup.STORAGE_KEY),before);
  assert.equal(item.notices.length,0);
  const html=item.ui.modal('edit',Setup.DRAFT_ID);
  assert.match(html,/Deneme adresi &lt;b&gt;ham metin&lt;\/b&gt;/);
  assert.match(html,/value="16"/);
  assert.match(html,/value="PLAN-12"/);
  assert.match(html,/saklayamadı/);
  item.storage.failWrite=false;
  item.ui.submit('form-building-setup',input);
  const saved=JSON.parse(item.storage.getItem(Setup.STORAGE_KEY));
  assert.equal(saved.drafts[0].independentUnitCount,16);
  assert.equal(saved.drafts[0].status,'draft');
  assert.equal(item.state.activeBuildingId,'cinar-park');
  assert.deepEqual(item.state.units,[{unit:'B-08',amount:4500}]);
  assert.equal(item.state.modal,null);
  assert.equal(item.notices.length,1);
  assert.match(item.notices[0],/henüz aktif değil/);
});

test('validation errors preserve editable values and allow a corrected save without reload', () => {
  const item=controller();open(item);
  item.ui.submit('form-building-setup',values({independentUnitCount:'0',address:'Korunacak adres'}));
  assert.match(item.ui.modal('edit',Setup.DRAFT_ID),/Korunacak adres/);
  assert.match(item.ui.modal('edit',Setup.DRAFT_ID),/value="0"/);
  item.ui.submit('form-building-setup',values({independentUnitCount:'8',address:'Korunacak adres'}));
  assert.equal(JSON.parse(item.storage.getItem(Setup.STORAGE_KEY)).drafts[0].independentUnitCount,8);
  assert.equal(item.notices.length,1);
});

test('stale writes preserve both tabs; reload merges distinct fields and does not overwrite current data', () => {
  const item=controller();open(item);
  const stored=JSON.parse(item.storage.getItem(Setup.STORAGE_KEY));
  const external=update(stored,{address:'Diğer sekmenin adresi'},UPDATED);
  item.storage.setItem(Setup.STORAGE_KEY,JSON.stringify(external));
  item.ui.submit('form-building-setup',values({independentUnitCount:'20'}));
  assert.deepEqual(JSON.parse(item.storage.getItem(Setup.STORAGE_KEY)),external);
  assert.match(item.ui.modal('edit',Setup.DRAFT_ID),/value="20"/);
  item.ui.action('setupReload');
  assert.match(item.ui.modal('edit',Setup.DRAFT_ID),/Diğer sekmenin adresi/);
  assert.doesNotMatch(item.ui.modal('edit',Setup.DRAFT_ID),/name="acceptConflicts"/);
  item.ui.submit('form-building-setup',values({address:'Diğer sekmenin adresi',independentUnitCount:'20'}));
  const saved=JSON.parse(item.storage.getItem(Setup.STORAGE_KEY));
  assert.equal(saved.drafts[0].address,'Diğer sekmenin adresi');
  assert.equal(saved.drafts[0].independentUnitCount,20);
  assert.equal(saved.drafts[0].version,external.drafts[0].version+1);
  assert.equal(item.notices.length,1);
});

test('same-field concurrent changes remain explicit after repeated reloads', () => {
  const item=controller();open(item);
  const stored=JSON.parse(item.storage.getItem(Setup.STORAGE_KEY));
  const external=update(stored,{address:'Güncel adres'},UPDATED);
  item.storage.setItem(Setup.STORAGE_KEY,JSON.stringify(external));
  item.ui.submit('form-building-setup',values({address:'Benim adresim'}));
  item.ui.action('setupReload');
  item.ui.action('setupReload');
  const html=item.ui.modal('edit',Setup.DRAFT_ID);
  assert.match(html,/Güncel adres/);
  assert.match(html,/Benim adresim/);
  assert.match(html,/name="acceptConflicts"/);
  item.ui.submit('form-building-setup',values({address:'Benim adresim'}));
  assert.deepEqual(JSON.parse(item.storage.getItem(Setup.STORAGE_KEY)),external);
  item.ui.submit('form-building-setup',{...values({address:'Benim adresim'}),acceptConflicts:'true'});
  assert.equal(JSON.parse(item.storage.getItem(Setup.STORAGE_KEY)).drafts[0].address,'Benim adresim');
  assert.equal(item.notices.length,1);
});

test('user text is escaped in card, modal and source fields while the seed remains unchanged', () => {
  const item=controller();open(item);
  item.ui.submit('form-building-setup',values({name:'<img src=x onerror="bad()">',address:'<script>bad()</script>',authorityReference:'" onfocus="bad()'}));
  const html=item.ui.card();
  assert.match(html,/&lt;img/);assert.match(html,/&lt;script&gt;/);
  assert.doesNotMatch(html,/<img src=x|<script>/);
  item.ui.action('setupEdit',Setup.DRAFT_ID);
  assert.match(item.ui.modal('edit',Setup.DRAFT_ID),/&quot; onfocus=&quot;bad\(\)/);
  assert.deepEqual(JSON.parse(item.storage.getItem(Setup.STORAGE_KEY)).drafts[0].source,{kind:'user_provided_name',name:'Arslan Apartmanı'});
});
