import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
const require=createRequire(import.meta.url);
const plan=require('../annual-plan.js');
const ADMIN={tenantId:'demo-yonetir',buildingId:'cinar-park',role:'admin',actorName:'Murat Kaya',year:2027};
const NOW='2026-12-24T09:00:00.000Z';
const TODAY='2027-01-16';
function command(overrides={}){return {type:'work.create',title:'Bahçe bakımı',category:'common',date:'2027-04-20',owner:'Saha ekibi',budget:'1.234,56',note:'İş kapsamı',status:'planned',published:true,...overrides};}
function storage(raw=null){let value=raw;return {getItem(){return value;},setItem(key,next){value=next;},value(){return value;}};}

test('browser UMD API, deterministic seed and exact optional budget parsing',()=>{
  const ctx=vm.createContext({crypto:webcrypto});vm.runInContext(readFileSync(new URL('../annual-plan.js',import.meta.url),'utf8'),ctx);
  assert.equal(typeof ctx.YonetirAnnualPlan.apply,'function');
  assert.equal(plan.parseMoney(''),null);assert.equal(plan.parseMoney('0'),0);assert.equal(plan.parseMoney('1.234,56'),123456);assert.equal(plan.parseMoney('1250.09'),125009);assert.equal(plan.parseMoney('1.234'),123400);
  for(const value of ['-1','1e3','1,234.56','2,3456','90071992547409.92',123,null])assert.throws(()=>plan.parseMoney(value));
  assert.deepEqual(plan.createSeed(),plan.createSeed());
});
test('real dates and selected years are validated',()=>{
  assert.equal(plan.validateDate('2028-02-29'),'2028-02-29');
  for(const value of ['2027-02-29','2027-04-31','2027-13-01','1999-12-31','2101-01-01'])assert.throws(()=>plan.validateDate(value));
  assert.throws(()=>plan.apply(plan.createSeed(),ADMIN,command({date:'2028-01-01'}),{now:NOW}),/seçili/);
  assert.throws(()=>plan.validateYear('2027.0'));assert.throws(()=>plan.validateYear(1999));
});
test('selection isolates tenant, building, year and published role scope',()=>{
  const store=plan.createSeed(),first=store.works[0];
  store.works.push({...first,id:'other-building',buildingId:'other'});
  store.works.push({...first,id:'other-tenant',tenantId:'other'});
  store.works.push({...first,id:'other-year',date:'2028-01-15'});
  const before=JSON.stringify(store);
  assert.equal(plan.select(store,ADMIN).length,7);
  for(const role of ['resident','field']){
    const result=plan.select(store,{...ADMIN,role});assert.equal(result.length,6);assert.ok(result.every(work=>work.published));
    for(const work of result)for(const field of ['owner','budgetCents','note','createdBy','updatedBy','tenantId','buildingId','version'])assert.equal(Object.hasOwn(work,field),false,field+' must remain private');
    assert.throws(()=>plan.apply(store,{...ADMIN,role},command(),{now:NOW}),/yalnız yönetici/);
  }
  assert.throws(()=>plan.select(store,{...ADMIN,role:'lawyer'}));
  assert.equal(plan.select(store,{...ADMIN,year:2029}).length,0);
  assert.equal(JSON.stringify(store),before);
});
test('create/update preserve source and enforce scope, version and valid status',()=>{
  const seed=plan.createSeed(),original=JSON.stringify(seed);
  const next=plan.apply(seed,ADMIN,command(),{now:NOW});
  assert.equal(JSON.stringify(seed),original);assert.equal(next.revision,1);assert.equal(next.works.length,8);
  const record=next.works.at(-1);assert.equal(record.budgetCents,123456);assert.match(record.id,/^annual-/);
  const updated=plan.apply(next,ADMIN,command({type:'work.update',id:record.id,version:1,status:'completed',published:false}),{now:'2026-12-24T10:00:00.000Z'});
  assert.equal(updated.works.at(-1).status,'completed');assert.equal(updated.works.at(-1).version,2);
  assert.throws(()=>plan.apply(updated,ADMIN,command({type:'work.update',id:record.id,version:1}),{now:NOW}),/değişti/);
  assert.throws(()=>plan.apply(next,{...ADMIN,buildingId:'other'},command({type:'work.update',id:record.id,version:1}),{now:NOW}),/bulunamadı/);
  for(const status of ['done','',null])assert.throws(()=>plan.apply(seed,ADMIN,command({status}),{now:NOW}));
});
test('summary uses visible work, excludes cancellations from budget, and distinguishes unknown budget',()=>{
  let store=plan.createSeed();
  assert.deepEqual(plan.summary(store,ADMIN,TODAY),{total:7,active:7,completed:0,cancelled:0,overdue:1,budgetCents:8450000,unbudgeted:1});
  assert.deepEqual(plan.summary(store,{...ADMIN,role:'resident'},TODAY),{total:6,active:6,completed:0,cancelled:0,overdue:1,budgetCents:null,unbudgeted:null});
  store.works[0].status='completed';store.works[2].status='cancelled';
  const summary=plan.summary(store,ADMIN,'2027-12-31');
  assert.equal(summary.completed,1);assert.equal(summary.cancelled,1);assert.equal(summary.overdue,5);assert.equal(summary.budgetCents,7200000);
  assert.equal(plan.isOverdue({...store.works[0],date:TODAY,status:'planned'},TODAY),false);
  assert.equal(plan.upcoming(store,ADMIN,TODAY,2).length,2);assert.ok(plan.upcoming(store,ADMIN,TODAY,100).every(work=>!['completed','cancelled'].includes(work.status)));
});
test('write commits after validation and failed storage keeps memory and previous disk state',()=>{
  const disk=storage(),snapshot=plan.read(disk),before=JSON.stringify(snapshot);
  const saved=plan.save(disk,snapshot,ADMIN,command(),{now:NOW});
  assert.equal(saved.store.works.length,8);assert.equal(disk.value(),saved.raw);assert.equal(JSON.stringify(snapshot),before);
  const old=disk.value(),failing={getItem:()=>old,setItem(){const e=new Error('full');e.name='QuotaExceededError';throw e;}};
  assert.throws(()=>plan.save(failing,saved,ADMIN,command(),{now:NOW}),{name:'QuotaExceededError'});
  assert.equal(saved.raw,old);assert.equal(saved.store.works.length,8);
});
test('corrupted and stale storage is preserved, never silently seeded or overwritten',()=>{
  const invalid='{"version":1,"revision":0,"works":[null]}';const broken=storage(invalid);
  assert.throws(()=>plan.read(broken));assert.equal(broken.value(),invalid);
  const disk=storage(),first=plan.read(disk),second=plan.read(disk);
  const saved=plan.save(disk,first,ADMIN,command(),{now:NOW});
  assert.throws(()=>plan.save(disk,second,ADMIN,command({title:'stale'}),{now:NOW}),/başka bir sekmede/);assert.equal(disk.value(),saved.raw);
  const malformed=plan.createSeed();malformed.works[0].published='true';assert.throws(()=>plan.validateStore(malformed));
  malformed.works[0].published=true;malformed.works[0].budgetCents=-1;assert.throws(()=>plan.validateStore(malformed));
});

test('resident presentation never contains internal budget, note, owner or edit actions',()=>{
  const context=vm.createContext({window:{YonetirAnnualPlan:plan}});
  vm.runInContext(readFileSync(new URL('../annual-plan-ui.js',import.meta.url),'utf8'),context);
  const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const ui=context.window.YonetirAnnualPlanUI.create({esc:escape,icon:()=>'',dateTR:value=>value,title:(over,title,sub,actions)=>'<h1>'+title+'</h1>'+sub+(actions||'')});
  const store=plan.createSeed();store.works[0].owner='SECRET_OWNER';store.works[0].note='SECRET_NOTE';store.works[0].budgetCents=123456789;
  const output=ui.page(store,{...ADMIN,role:'resident'},{month:'all',today:TODAY});
  assert.match(output,/Asansör bakım planı/);
  for(const privateValue of ['SECRET_OWNER','SECRET_NOTE','1.234.567,89','Tahmini bütçe','annualEdit','annualNew','Bakım tekliflerinin değerlendirilmesi'])assert.equal(output.includes(privateValue),false,privateValue);
  const modal=ui.modal('work',store,ADMIN,store.works[0].id,{month:'all'});
  assert.match(modal,/role="dialog"/);assert.match(modal,/form="form-annual-work"/);
});
