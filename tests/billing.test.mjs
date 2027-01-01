import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {scryptSync,randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handler} from '../lib/portal.mjs';

function fixtureSecret(password){
  const salt=randomUUID();
  return salt+':'+scryptSync(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024}).toString('hex');
}

test('dues waivers, separate central bills and unit-scoped payment data',async t=>{
  const pg=new PGlite();
  t.after(()=>pg.close());
  await pg.exec('create role yonetir_app');
  for(const file of ['schema','notifications','bank','checkout','billing'])await pg.exec(await readFile('production/'+file+'.sql','utf8'));
  // Synthetic active units. Two people live in A-01; a second building
  // uses the same unit label. Neither changes this building's totals.
  await pg.exec(`
    insert into buildings values ('other','Test',true);
    insert into people(building,role,name,unit,kind,active) values
      ('arslan','resident','Malik','A-01','owner',true),
      ('arslan','resident','Eski sakin','A-04','owner',false),
      ('arslan','resident','Malik','A-06','owner',true),
      ('arslan','resident','Malik','B-01','owner',true),
      ('other','resident','Malik','A-01','owner',true);
    insert into dues_exemptions(building,unit,from_period,to_period,reason) values
      ('arslan','A-05','2027-01',null,'Huzur hakkı'),
      ('arslan','A-06','2027-01','2027-02','Huzur hakkı');
    insert into charges(building,unit,period,due,cents,paid,waived_at) values
      ('arslan','A-05','2027-01','2027-01-05',140000,null,now()),
      ('arslan','A-05','2027-04','2027-04-05',140000,null,now()),
      ('arslan','A-05','2026-12','2026-12-05',140000,now(),null),
      ('other','A-01','2027-01','2027-01-05',90000,null,null);
  `);
  const db={release(){},query:(sql,args)=>pg.query(sql,args)};
  const handle=handler({connect:async()=>db});
  const call=async(cookie,action,params={},status=200)=>{
    const res={auth:'',setHeader(k,v){if(k==='Set-Cookie')this.auth=v.split(';')[0]},status(code){this.code=code;return this},json(v){this.data=v}};
    await handle({method:'POST',headers:{'x-yonetir':'1','content-type':'application/json',cookie},body:{action,...params}},res);
    assert.equal(res.code,status,action+' '+(res.data?.error||''));
    return res;
  };
  let index=0;
  async function account(kind,unit){
    const phone='500001000'+index++,password=randomUUID();
    await pg.query(`insert into people(building,role,name,kind,unit,phone,secret)
      values ('arslan',$1,$2,$3,$4,$5,$6)`,
      [unit?'resident':'admin','Test '+index,kind,unit,phone,fixtureSecret(password)]);
    return (await call('','login',{privacy:'2027-01-01.4',password,phone})).auth;
  }
  await pg.exec('set role yonetir_app');
  const admin=await account('family',null),owner=await account('owner','A-05');
  const tenant=await account('tenant','A-01'),family=await account('family','A-05');
  const load=async login=>(await call(login,'load')).data;
  const dues={period:'2027-01',due:'2027-01-05',cents:140000};
  await call(admin,'charge',{...dues,due:'2027-01-06'},400);
  await call(admin,'charge',{...dues,unit:false},400);
  assert.equal((await call(admin,'charge',dues)).data.count,2);
  await call(admin,'charge',{...dues,unit:'A-06'},409);
  await call(admin,'charge',{...dues,unit:'A-05',period:'2027-02',due:'2027-02-05'},409);
  await call(admin,'charge',{...dues,unit:'A-06',period:'2027-03',due:'2027-03-05'});
  const waived=(await pg.query('select id from charges where waived_at is not null')).rows[0];
  await call(admin,'paid',{id:waived.id},409);
  const central={period:'2027-01',invoice_date:'2024-02-28',items:[{unit:'A-05',cents:31550},{unit:'A-01',cents:29400}]};
  await call(owner,'central',central,403);
  for(const invoice_date of ['2023-02-29','2024-02-31','2024-01-1','2099-01-01'])
    await call(admin,'central',{...central,invoice_date},400);
  for(const items of [[],[{unit:'A-05',cents:-1}],[{unit:'A-05',cents:1.25}],Array(2).fill(central.items[0])])
    await call(admin,'central',{...central,items},400);
  const totals=async(login,view)=>(await call(login,'unitBalances',{person:view.user.id})).data;
  const unit=(snapshot,id)=>snapshot.units.find(row=>row.unit===id);
  const ownView=await load(owner);
  const tenantView=await load(tenant);
  const manager=await load(admin);
  const relative=await load(family);
  await call(family,'unitBalances',{person:relative.user.id},403);
  await call(owner,'unitBalances',{person:tenantView.user.id},403);
  await call('','unitBalances',{person:ownView.user.id},401);
  const released=await totals(owner,ownView);
  assert.equal(released.units.length,4);
  assert.equal(unit(released,'A-05').cents,'0');
  assert.equal(unit(released,'A-01').cents,'140000');
  assert.equal(unit(released,'A-04'),undefined);
  assert.ok(Number.isFinite(Date.parse(released.asOf)));
  assert.ok(!('units' in ownView));
  const result=await call(admin,'central',{...central,due:'2024-03-28'});
  assert.deepEqual(result.data,{ok:true,count:2,due:'2024-03-01'});
  // A single duplicate, inactive or absent unit must roll back the entire batch.
  for(const unit of ['A-05','A-04','B-99'])
    await call(admin,'central',{...central,items:[{unit:'B-01',cents:500},{unit,cents:2500}]},409);

  const posted=await totals(owner,ownView);
  assert.equal(unit(posted,'A-05').cents,'31550');
  assert.equal(unit(posted,'A-01').cents,'169400');
  for(const row of posted.units)assert.deepEqual(Object.keys(row).sort(),['cents','unit']);
  assert.deepEqual((await totals(admin,manager)).units,posted.units);
  const asTenant=await totals(tenant,tenantView);
  assert.equal(unit(asTenant,'A-01').cents,'169400');
  assert.equal(unit(asTenant,'A-05').cents,'31550');
  assert.deepEqual(asTenant.units,posted.units);
  const managerView=await load(admin);
  assert.equal(managerView.central.length,2);
  assert.equal(managerView.charges.filter(c=>c.period==='2027-01').length,2);
  assert.equal(managerView.exemptions.length,2);
  const own=await load(owner);
  assert.deepEqual(own.exemptions.map(e=>e.unit),['A-05']);
  assert.equal(own.charges.length,1);
  assert.ok(own.charges[0].paid);
  assert.equal(own.central.length,1);
  assert.equal(own.central[0].charge_type,'central');
  assert.equal(own.central[0].invoice_date,'2024-02-28');
  assert.equal(own.central[0].cents,'31550');
  assert.equal(own.feed.mine.filter(a=>a.topic==='charge').length,1);
  assert.match(own.feed.mine[0].title,/^Merkezi sistem/);
  const hidden=await load(family);
  for(const key of ['charges','central','exemptions','billingStatus'])assert.deepEqual(hidden[key],[]);
  assert.ok(!hidden.feed.mine.some(a=>a.topic==='charge'));
  const banked=await load(tenant);
  assert.ok(banked.charges.concat(banked.central).every(c=>c.unit==='A-01'));
  assert.equal(banked.central.length,1);
  await call(owner,'paid',{id:own.central[0].id},403);
  await call(admin,'paid',{id:own.central[0].id});
  await call(admin,'paid',{id:own.central[0].id},409);
  assert.ok((await load(owner)).central[0].paid);
  const shared=(await load(tenant)).billingStatus;
  for(const row of shared){
    assert.deepEqual(Object.keys(row).sort(),['charge_type','debtor','period','unit']);
    assert.equal(typeof row.debtor,'boolean');
  }
  const period=shared.filter(s=>s.period==='2027-01');
  assert.equal(period.length,8);
  const debtors=type=>period.filter(s=>s.charge_type===type&&s.debtor).map(s=>s.unit).sort();
  assert.deepEqual(debtors('dues'),['A-01','B-01']);
  assert.deepEqual(debtors('central'),['A-01']);
  assert.ok(!shared.some(s=>s.period==='2027-04'));
  assert.ok(!shared.some(s=>s.unit==='A-04'||(s.period==='2027-03'&&s.charge_type==='central')));
  assert.ok(!shared.some(s=>s.unit==='A-05'&&s.debtor));
  assert.ok(managerView.billingStatus.some(s=>s.unit==='A-05'&&s.charge_type==='central'&&s.debtor));
  assert.ok(!banked.exemptions.length);
  const rollover=await call(admin,'central',{period:'2024-12',invoice_date:'2024-12-31',items:[{unit:'A-06',cents:67000}]});
  assert.equal(rollover.data.due,'2025-01-02');
  assert.equal(unit(await totals(owner,ownView),'A-05').cents,'0');
  await pg.query("insert into charges(building,unit,period,due,cents) values('arslan','A-01','2026-12-devir','2026-12-31',125011)");
  assert.equal(unit(await totals(owner,ownView),'A-01').cents,'294411');
});
