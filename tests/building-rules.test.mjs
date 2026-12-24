import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const Rules=require('../building-rules.js');
const UI=require('../building-rules-ui.js');
const AT='2026-12-24T08:00:00.000Z';
const LATER='2026-12-24T09:00:00.000Z';
const ADMIN={tenantId:'demo-yonetir',buildingId:'cinar-park',role:'admin',actorName:'Yönetici',canManageRules:true};
const RESIDENT={...ADMIN,role:'resident',actorName:'İlgili sakin',unit:'B-08',canManageRules:false};
const FIELDS={title:'Ortak alan kullanım kaydı',category:'common_area',body:'Binanın kendi belgesinden alınan örnek kural metni.',basisType:'management_plan',basisReference:'Örnek plan / madde referansı',basisDate:'2026-01-12'};
const PUBLICATION={publicationId:'publication-1',reviewReference:'İç belge kontrol kaydı',authorityReference:'Yönetim yetki belgesi',documentChecked:true};

function mutate(store,type,more={},ctx=ADMIN,at=AT){
  const id=more.id||(type.startsWith('rule.')?'rule-1':'incident-1');
  const row=store.rules.concat(store.incidents).find(item=>item.id===id);
  return Rules.apply(store,ctx,{type,id,expectedRevision:store.revision,...(row?{expectedVersion:row.version}:{}),...more},at);
}
function draft(fields=FIELDS){return mutate(Rules.createStore(),'rule.create',{fields});}
function published(){return mutate(draft(),'rule.publish',PUBLICATION);}
function incident(unit='B-08',id='incident-1',store=published()){
  return mutate(store,'incident.create',{id,ruleId:'rule-1',unit,occurredOn:'2026-12-24',summary:'İlgili daireye görünen olay açıklaması.',evidenceReference:'PRIVATE-EVIDENCE'});
}
function memory(initial={}){const data=new Map(Object.entries(initial));return {data,writes:[],failRead:false,failWrite:false,getItem(key){if(this.failRead)throw Object.assign(new Error('blocked'),{name:'SecurityError'});return data.has(key)?data.get(key):null;},setItem(key,value){if(this.failWrite)throw Object.assign(new Error('full'),{name:'QuotaExceededError'});this.writes.push({key,value});data.set(key,value);}};}
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function controller(storage=memory(),role='admin',canManageRules=true){
  const state={role,page:'rules',modal:null};const messages=[],handoffs=[];
  const host={storage,helpers:{esc:escape,icon:()=>'<svg aria-hidden="true"></svg>',title:(e,t,s,a='')=>'<header><h1>'+escape(t)+'</h1>'+escape(s)+a+'</header>'},state:()=>state,context:()=>({...ADMIN,role:state.role,unit:state.role==='resident'?'B-08':null,canManageRules}),units:()=>[{unit:'B-08'},{unit:'A-18'}],now:()=>LATER,render(){},go(page){state.page=page;},openModal(type,extra){state.modal={type,...extra};},toast(message){messages.push(message);},handoff(source){handoffs.push(source);}};
  return {ui:UI.create(host),storage,state,messages,handoffs};
}
function read(item){return JSON.parse(item.storage.getItem(Rules.STORAGE_KEY));}

test('store starts empty and never invents a building, published rule, incident or penalty',()=>{
  const store=Rules.createStore();assert.deepEqual(store,{version:1,revision:0,rules:[],incidents:[]});assert.equal(Rules.validateStore(store),true);
  assert.deepEqual(Rules.select(store,ADMIN).rules,[]);assert.deepEqual(Rules.select(store,RESIDENT).incidents,[]);
});

test('rule fields accept incomplete document drafts and reject unknown fields and malformed dates',()=>{
  const partial=Rules.normalizeFields({...FIELDS,basisReference:'',basisDate:''});assert.equal(partial.basisDate,'');
  for(const extra of [{penaltyCents:50000},{automaticFine:true},{sendNotice:true},{legalValidity:'confirmed'}])assert.throws(()=>Rules.normalizeFields({...FIELDS,...extra}),e=>e.code==='INVALID_FIELDS');
  for(const value of ['2026-02-29','2026-13-01','2026-12-24T10:00Z',123,null])assert.throws(()=>Rules.normalizeFields({...FIELDS,basisDate:value}));
  assert.equal(Rules.normalizeFields({...FIELDS,basisDate:'2024-02-29'}).basisDate,'2024-02-29');
});

test('create and mutation are immutable, tenant scoped and versioned',()=>{
  const empty=Rules.createStore(),before=structuredClone(empty),input=structuredClone(FIELDS);
  const next=mutate(empty,'rule.create',{fields:input});assert.deepEqual(empty,before);assert.deepEqual(input,FIELDS);
  assert.equal(next.rules[0].version,1);assert.equal(next.revision,1);assert.equal(Rules.select(next,ADMIN).rules[0].status,'draft');
  assert.equal(Rules.select(next,{...ADMIN,buildingId:'arslan-apartmani'}).rules.length,0);
  assert.equal(Rules.select(next,{...ADMIN,tenantId:'another'}).rules.length,0);
  assert.throws(()=>mutate(next,'rule.update',{fields:FIELDS},{...ADMIN,buildingId:'arslan-apartmani'}),e=>e.code==='RECORD_NOT_FOUND');
});

test('publishing requires admin, source document, authority reference and explicit review',()=>{
  for(const role of ['advisor','lawyer','auditor','resident','field'])assert.throws(()=>mutate(draft(),'rule.publish',PUBLICATION,{...ADMIN,role}),e=>e.code==='ROLE_FORBIDDEN');
  assert.throws(()=>mutate(draft(),'rule.publish',PUBLICATION,{...ADMIN,canManageRules:false}),e=>e.code==='PLAN_FORBIDDEN');
  assert.throws(()=>mutate(draft({...FIELDS,basisDate:''}),'rule.publish',PUBLICATION),e=>e.code==='REVIEW_REQUIRED');
  assert.throws(()=>mutate(draft({...FIELDS,basisReference:''}),'rule.publish',PUBLICATION),e=>e.code==='REVIEW_REQUIRED');
  assert.throws(()=>mutate(draft(),'rule.publish',{...PUBLICATION,documentChecked:false}),e=>e.code==='REVIEW_REQUIRED');
  for(const missing of ['reviewReference','authorityReference'])assert.throws(()=>mutate(draft(),'rule.publish',{...PUBLICATION,[missing]:''}));
  const out=Rules.select(published(),RESIDENT);assert.equal(out.rules.length,1);assert.equal(out.rules[0].status,'published');
  assert.equal('publications' in out.rules[0],false);assert.equal('events' in out.rules[0],false);
});

test('editing published content creates a new draft while residents retain the old publication',()=>{
  const initial=published(),snapshot=structuredClone(initial.rules[0].publications);
  const edited=mutate(initial,'rule.update',{fields:{...FIELDS,body:'Yeni taslak metni'}},ADMIN,LATER);
  assert.equal(Rules.select(edited,ADMIN).rules[0].status,'draft_revision');
  assert.equal(Rules.select(edited,RESIDENT).rules[0].body,FIELDS.body);
  assert.deepEqual(edited.rules[0].publications,snapshot);
  const republished=mutate(edited,'rule.publish',{...PUBLICATION,publicationId:'publication-2'},ADMIN,LATER);
  assert.equal(Rules.select(republished,RESIDENT).rules[0].body,'Yeni taslak metni');
  assert.equal(republished.rules[0].publications.length,2);assert.deepEqual(republished.rules[0].publications[0],snapshot[0]);
  assert.equal(republished.rules[0].revisions[0].fields.body,FIELDS.body);
  assert.throws(()=>mutate(republished,'rule.publish',{...PUBLICATION,publicationId:'publication-3'},ADMIN,LATER),e=>e.code==='ALREADY_PUBLISHED');
});

test('withdrawal removes public visibility but preserves history and incident source text',()=>{
  const start=incident();const withdrawn=mutate(start,'rule.withdraw',{note:'Yeni belge kontrolü bekleniyor'});
  assert.equal(Rules.select(withdrawn,RESIDENT).rules.length,0);assert.equal(Rules.select(withdrawn,RESIDENT).incidents[0].rule.body,FIELDS.body);
  assert.equal(Rules.select(withdrawn,ADMIN).rules[0].status,'withdrawn');assert.equal(withdrawn.rules[0].publications.length,1);
  assert.throws(()=>mutate(withdrawn,'rule.withdraw',{note:'Yeniden'}),e=>e.code==='NOT_PUBLISHED');
});

test('incidents require a published rule and valid actual date; no automatic fine or legal fields',()=>{
  const command={ruleId:'rule-1',unit:'B-08',occurredOn:'2026-12-24',summary:'Olay özeti',evidenceReference:''};
  assert.throws(()=>mutate(draft(),'incident.create',command),e=>e.code==='RULE_NOT_PUBLISHED');
  assert.throws(()=>mutate(published(),'incident.create',{...command,occurredOn:'2026-12-25'}),e=>e.code==='FUTURE_INCIDENT');
  assert.throws(()=>mutate(published(),'incident.create',{...command,unit:''}));
  for(const extra of [{fineCents:10000},{invoiceId:'auto'},{delivered:true},{officialServiceOn:'2026-12-24'}])assert.throws(()=>mutate(published(),'incident.create',{...command,...extra}),e=>e.code==='INVALID_FIELDS');
});

test('civil incident date uses Europe/Istanbul day at UTC midnight boundaries',()=>{
  assert.equal(Rules.today('2026-12-23T22:30:00.000Z'),'2026-12-24');
  const start=mutate(Rules.createStore(),'rule.create',{fields:FIELDS},ADMIN,'2026-12-23T21:00:00.000Z');
  const pub=mutate(start,'rule.publish',PUBLICATION,ADMIN,'2026-12-23T21:10:00.000Z');
  assert.doesNotThrow(()=>mutate(pub,'incident.create',{ruleId:'rule-1',unit:'B-08',occurredOn:'2026-12-24',summary:'Olay',evidenceReference:''},ADMIN,'2026-12-23T22:30:00.000Z'));
});

test('resident view excludes other units, private evidence, reviews, warning drafts and review references',()=>{
  let store=incident();store=incident('A-18','incident-2',store);
  store=mutate(store,'incident.review',{note:'PRIVATE-REVIEW'});
  store=mutate(store,'incident.warning',{text:'PRIVATE-DRAFT'});
  let publicView=Rules.select(store,RESIDENT);assert.equal(publicView.incidents.length,1);
  let json=JSON.stringify(publicView);for(const hidden of ['PRIVATE-EVIDENCE','PRIVATE-REVIEW','PRIVATE-DRAFT','incident-2'])assert.equal(json.includes(hidden),false);
  store=mutate(store,'incident.share',{reviewReference:'PRIVATE-APPROVAL',confirmed:true});
  publicView=Rules.select(store,RESIDENT);json=JSON.stringify(publicView);
  assert.equal(json.includes('PRIVATE-DRAFT'),true);assert.equal(json.includes('PRIVATE-APPROVAL'),false);
  assert.equal(publicView.incidents[0].sharedWarnings[0].deliveryStatus,'in_app_only');
  assert.equal('events' in publicView.incidents[0],false);assert.equal('reviewNotes' in publicView.incidents[0],false);
  assert.equal(Rules.select(store,{...RESIDENT,unit:''}).incidents.length,0);
  assert.equal(Rules.select(store,{...RESIDENT,unit:null}).incidents.length,0);
  assert.equal(Rules.select(store,{...RESIDENT,buildingId:'arslan-apartmani'}).incidents.length,0);
});

test('shared warning snapshots persist after later draft editing and repeat share is rejected',()=>{
  let store=mutate(incident(),'incident.warning',{text:'Birinci uyarı'});
  store=mutate(store,'incident.share',{reviewReference:'Kontrol',confirmed:true});
  const snapshot=structuredClone(store.incidents[0].sharedWarnings);
  assert.throws(()=>mutate(store,'incident.share',{reviewReference:'Kontrol',confirmed:true}),e=>e.code==='ALREADY_SHARED');
  store=mutate(store,'incident.warning',{text:'İkinci taslak'});
  assert.deepEqual(store.incidents[0].sharedWarnings,snapshot);assert.equal(store.incidents[0].warningDraft.number,2);
  assert.equal(Rules.select(store,RESIDENT).incidents[0].sharedWarnings[0].text,'Birinci uyarı');
  assert.equal(JSON.stringify(Rules.select(store,RESIDENT)).includes('İkinci taslak'),false);
});

test('residents may reply only within their unit even after package downgrade; closure is immutable',()=>{
  let store=incident();store=mutate(store,'incident.reply',{text:'Açıklamam',evidenceReference:'Cevap belgesi'},RESIDENT);
  assert.equal(store.incidents[0].replies[0].unit,'B-08');
  assert.throws(()=>mutate(store,'incident.reply',{text:'Başka kişi',evidenceReference:''},{...RESIDENT,unit:'A-18'}),e=>e.code==='ROLE_FORBIDDEN');
  assert.throws(()=>mutate(store,'incident.reply',{text:'Yönetici cevap veremez',evidenceReference:''},ADMIN),e=>e.code==='ROLE_FORBIDDEN');
  store=mutate(store,'incident.close',{resolution:'Konu görüşüldü; kayıt kapatıldı.'});
  assert.throws(()=>mutate(store,'incident.reply',{text:'Kapalı kayıt',evidenceReference:''},RESIDENT),e=>e.code==='RECORD_CLOSED');
  assert.throws(()=>mutate(store,'incident.warning',{text:'Kapalı kayıt'}),e=>e.code==='RECORD_CLOSED');
});

test('write roles and package gate preserve readonly history without giving field access to cases',()=>{
  const store=incident();
  for(const role of ['resident','field','auditor'])assert.throws(()=>mutate(store,'incident.review',{note:'Not'},{...ADMIN,role}),e=>e.code==='ROLE_FORBIDDEN');
  assert.throws(()=>mutate(store,'incident.review',{note:'Not'},{...ADMIN,canManageRules:false}),e=>e.code==='PLAN_FORBIDDEN');
  assert.equal(Rules.select(store,{...ADMIN,role:'field'}).rules.length,1);assert.equal(Rules.select(store,{...ADMIN,role:'field'}).incidents.length,0);
  assert.equal(Rules.select(store,{...ADMIN,role:'auditor'}).incidents.length,1);assert.equal(Rules.select(store,{...ADMIN,canManageRules:false}).canWrite,false);
});

test('exact record and store versions reject stale writes and clocks cannot roll back',()=>{
  const store=draft(),snapshot=structuredClone(store);
  for(const change of [{expectedRevision:0},{expectedVersion:0}])assert.throws(()=>Rules.apply(store,ADMIN,{type:'rule.update',id:'rule-1',expectedRevision:1,expectedVersion:1,fields:FIELDS,...change},AT),e=>e.code.startsWith('STALE_'));
  assert.throws(()=>mutate(store,'rule.update',{fields:FIELDS},ADMIN,'2026-12-23T08:00:00.000Z'),e=>e.code==='CLOCK_ROLLBACK');
  assert.deepEqual(store,snapshot);
});

test('malformed persisted stores are rejected without silent repair',()=>{
  for(const change of [s=>{s.version=2;},s=>{s.revision=0;},s=>{s.fines=[];},s=>{s.rules[0].publications[0].documentChecked=false;},s=>{s.rules[0].activePublicationId='missing';},s=>{s.rules[0].events[0].version=99;},s=>{s.incidents[0].unit='';},s=>{s.incidents[0].stage='officially_served';},s=>{s.incidents[0].stage='closed';},s=>{s.incidents[0].rulePublicationId='missing';}]){
    const store=incident();change(store);assert.throws(()=>Rules.validateStore(store));
  }
});

test('consultant handoff is an internal draft source and excludes private evidence and reviews',()=>{
  const store=mutate(incident(),'incident.review',{note:'PRIVATE-REVIEW'}),before=JSON.stringify(store);
  const source=Rules.handoffSource(store,ADMIN,'incident-1');assert.equal(source.topic,'management');assert.equal(source.sourceVersion,store.incidents[0].version);
  assert.equal(JSON.stringify(source).includes('PRIVATE-'),false);assert.equal(JSON.stringify(store),before);
  for(const role of ['resident','field','auditor','lawyer'])assert.throws(()=>Rules.handoffSource(store,{...ADMIN,role},'incident-1'),e=>e.code==='ROLE_FORBIDDEN');
});

test('warning preparation is neutral, does not invent deadlines and never mutates a case',()=>{
  const store=incident(),before=JSON.stringify(store),text=Rules.warningText(store,ADMIN,'incident-1');
  assert.match(text,/açıklama/);assert.match(text,/kesinleştiği/);assert.equal(text.includes('PRIVATE-EVIDENCE'),false);assert.doesNotMatch(text,/%|7 gün|ceza uygulanmıştır/);assert.equal(JSON.stringify(store),before);
});

test('controller empty view does not write a store or reveal invented rules',()=>{
  const item=controller();const page=item.ui.page();assert.match(page,/İlk kuralı dayanağıyla/);assert.equal(item.storage.writes.length,0);assert.equal(item.storage.getItem(Rules.STORAGE_KEY),null);
});

test('quota failure preserves the old store and form text, then a retry commits once',()=>{
  const item=controller();item.ui.page();item.ui.action('brRuleNew');item.storage.failWrite=true;
  item.ui.submit('form-br-rule',FIELDS);assert.equal(item.storage.getItem(Rules.STORAGE_KEY),null);assert.match(item.ui.modal('rule'),/Ortak alan kullanım kaydı/);assert.match(item.ui.modal('rule'),/formdaki bilgiler korundu/);
  item.storage.failWrite=false;item.ui.submit('form-br-rule',FIELDS);assert.equal(read(item).rules.length,1);assert.equal(item.state.modal,null);assert.equal(item.storage.writes.length,1);
});

test('stale editing keeps form text and requires explicit conflict review after reloading',()=>{
  const storage=memory({[Rules.STORAGE_KEY]:JSON.stringify(published())}),a=controller(storage),b=controller(storage);
  a.ui.page();b.ui.page();a.ui.action('brRuleEdit','rule-1');b.ui.action('brRuleEdit','rule-1');
  a.ui.submit('form-br-rule',{...FIELDS,body:'Birinci sekmenin taslağı'});
  b.ui.submit('form-br-rule',{...FIELDS,body:'İkinci sekmenin taslağı'});assert.equal(read(a).rules[0].revisions.length,2);assert.match(b.ui.modal('rule'),/İkinci sekmenin taslağı/);
  b.ui.action('brReload');b.ui.submit('form-br-rule',{...FIELDS,body:'İkinci sekmenin taslağı'});assert.equal(read(a).rules[0].revisions.length,2);assert.match(b.ui.modal('rule'),/Güncel kaydı inceleyip/);
  b.ui.submit('form-br-rule',{...FIELDS,body:'İkinci sekmenin taslağı',acceptConflicts:'true'});const final=read(a);assert.equal(final.rules[0].revisions.length,3);assert.equal(final.rules[0].revisions[1].fields.body,'Birinci sekmenin taslağı');assert.equal(Rules.select(final,RESIDENT).rules[0].body,FIELDS.body);
});

test('malformed storage and unsupported stored fields are preserved and block writes',()=>{
  for(const raw of ['{broken',JSON.stringify({...Rules.createStore(),unknown:true})]){
    const item=controller(memory({[Rules.STORAGE_KEY]:raw}));assert.match(item.ui.page(),/Kural kayıtları açılamadı/);item.ui.action('brRuleNew');assert.equal(item.state.modal,null);assert.equal(item.storage.getItem(Rules.STORAGE_KEY),raw);assert.equal(item.storage.writes.length,0);
  }
});

test('rendered fields are escaped and resident DOM does not contain private evidence or draft',()=>{
  let store=draft({...FIELDS,title:'<img src=x onerror=alert(1)>',body:'<script>bad()</script>'});store=mutate(store,'rule.publish',PUBLICATION);store=incident('B-08','incident-1',store);store=mutate(store,'incident.warning',{text:'PRIVATE-DRAFT'});
  const item=controller(memory({[Rules.STORAGE_KEY]:JSON.stringify(store)}),'resident',false);assert.match(item.ui.page(),/&lt;img/);assert.doesNotMatch(item.ui.page(),/<script>bad/);
  item.ui.action('brCaseSelect','incident-1');const page=item.ui.page();for(const text of ['PRIVATE-EVIDENCE','PRIVATE-DRAFT','data-action="brWarning"','data-action="brReview"'])assert.equal(page.includes(text),false);
  item.ui.action('brPreviewWarning','incident-1');assert.equal(item.state.modal,null);
});

test('warning print preview remains a draft and has no storage side effects',()=>{
  const store=mutate(incident(),'incident.warning',{text:'<script>literal</script> Uyarı taslağı'}),raw=JSON.stringify(store),item=controller(memory({[Rules.STORAGE_KEY]:raw}));
  item.ui.page();item.ui.action('brPreviewWarning','incident-1');const html=item.ui.modal('warningPrint','incident-1');assert.match(html,/GÖNDERİLMEMİŞ UYARI TASLAĞI/);assert.match(html,/İsteğe bağlı fiziksel kayıt/);assert.equal(html.includes('<script>literal'),false);assert.equal(item.storage.getItem(Rules.STORAGE_KEY),raw);assert.equal(item.storage.writes.length,0);
});

test('UI binding rejects nonexisting units and handoff uses only the selected scoped record',()=>{
  const item=controller(memory({[Rules.STORAGE_KEY]:JSON.stringify(published())}));item.ui.page();item.ui.action('brIncidentNew');
  item.ui.submit('form-br-incident',{ruleId:'rule-1',unit:'UNKNOWN',occurredOn:'2026-12-24',summary:'Metin',evidenceReference:''});assert.equal(read(item).incidents.length,0);assert.match(item.ui.modal('incident'),/mevcut bağımsız bölüm/);
  const scoped=controller(memory({[Rules.STORAGE_KEY]:JSON.stringify(incident())}));scoped.ui.page();scoped.ui.action('brHandoff','incident-1');assert.equal(scoped.handoffs.length,1);assert.equal(scoped.handoffs[0].topic,'management');assert.equal(scoped.storage.writes.length,0);
});

test('session reset clears editors and retained output stays readable without a write feature',()=>{
  const store=mutate(incident(),'incident.warning',{text:'Taslak'}),item=controller(memory({[Rules.STORAGE_KEY]:JSON.stringify(store)}),'admin',false);
  item.ui.page();item.ui.action('brPreviewWarning','incident-1');assert.match(item.ui.modal('warningPrint'),/br-warning-preview/);
  item.ui.resetSession();assert.equal(item.ui.modal('warningPrint'),'');item.ui.action('brWarning','incident-1');assert.equal(item.ui.modal('warning'),'');
});

test('closing a stale form discards its editor and reloads the current persisted record',()=>{
  const storage=memory({[Rules.STORAGE_KEY]:JSON.stringify(published())}),a=controller(storage),b=controller(storage);
  a.ui.page();b.ui.page();a.ui.action('brRuleEdit','rule-1');b.ui.action('brRuleEdit','rule-1');
  a.ui.submit('form-br-rule',{...FIELDS,title:'Başka sekmedeki güncel başlık'});
  b.ui.submit('form-br-rule',{...FIELDS,title:'Kapatılacak form başlığı'});assert.match(b.ui.modal('rule'),/başka sekmede değişti/);
  b.state.modal=null;b.ui.refreshIfStale();assert.equal(b.ui.modal('rule'),'');assert.match(b.ui.page(),/Başka sekmedeki güncel başlık/);
  assert.doesNotMatch(b.ui.page(),/Kapatılacak form başlığı|Güncel kayıtları yükle/);
});

test('handoff rejects a stale local snapshot until the user loads the current source version',()=>{
  const storage=memory({[Rules.STORAGE_KEY]:JSON.stringify(incident())}),a=controller(storage),b=controller(storage);
  a.ui.page();b.ui.page();a.ui.action('brReview','incident-1');a.ui.submit('form-br-review',{note:'Yeni iç inceleme notu'});
  const latest=storage.getItem(Rules.STORAGE_KEY);b.ui.action('brHandoff','incident-1');
  assert.equal(b.handoffs.length,0);assert.match(b.messages.at(-1),/güncel kayıtları yükleyin/);assert.equal(storage.getItem(Rules.STORAGE_KEY),latest);
  b.ui.action('brReload');b.ui.action('brHandoff','incident-1');assert.equal(b.handoffs.length,1);assert.equal(b.handoffs[0].sourceVersion,read(a).incidents[0].version);
  assert.equal(JSON.stringify(b.handoffs[0]).includes('Yeni iç inceleme notu'),false);
});
