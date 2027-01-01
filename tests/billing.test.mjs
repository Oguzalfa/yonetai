import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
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
  async function account(kind,unit,role=unit?'resident':'admin'){
    const phone='500001000'+index++,password=randomUUID();
    await pg.query(`insert into people(building,role,name,kind,unit,phone,secret)
      values ('arslan',$1,$2,$3,$4,$5,$6)`,
      [role,'Test '+index,kind,unit,phone,fixtureSecret(password)]);
    return (await call('','login',{privacy:'2027-01-01.5',password,phone})).auth;
  }
  await pg.exec('set role yonetir_app');
  // Freeze the clock one second before the year rolls over in Istanbul.
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-31T20:59:59Z')});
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
  assert.deepEqual(Object.keys(posted).sort(),['asOf','month','units']);
  for(const row of posted.units)assert.deepEqual(Object.keys(row).sort(),['central','cents','dues','future','past','unit']);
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
  const december=await totals(owner,ownView);
  assert.equal(december.month,'2026-12');
  assert.deepEqual(unit(december,'A-05'),{unit:'A-05',past:'0',dues:'0',central:'0',future:'0',cents:'0'});
  assert.deepEqual(unit(december,'A-01'),{unit:'A-01',past:'0',dues:'0',central:'29400',future:'140000',cents:'169400'});
  t.mock.timers.tick(1000);
  await pg.query("insert into charges(building,unit,period,due,cents) values('arslan','A-01','2026-12-devir','2026-12-31',125011)");
  assert.equal(unit(await totals(owner,ownView),'A-01').cents,'294411');
  // Prior unpaid dues and an opening balance are separate entries. Both
  // contribute to past once, with later dues left out of January's column.
  await pg.query(`insert into charges(building,unit,period,due,cents) values
    ('arslan','A-01','2026-12','2026-12-05',10011),
    ('arslan','A-01','2027-02','2027-02-05',12345)`);
  const january=await totals(tenant,tenantView);
  assert.equal(january.month,'2027-01');
  assert.equal(january.asOf,'2026-12-31T21:00:00.000Z');
  assert.deepEqual(unit(january,'A-01'),{unit:'A-01',past:'135022',dues:'140000',central:'29400',future:'12345',cents:'316767'});
  assert.deepEqual(unit(january,'A-06'),{unit:'A-06',past:'0',dues:'0',central:'67000',future:'140000',cents:'207000'});
  assert.deepEqual((await totals(owner,ownView)).units,january.units);
  assert.deepEqual((await totals(admin,manager)).units,january.units);

  await t.test('Private meter details and their charges are saved in a single allocation',async()=>{
    const fixture=parseMeterReport(meterText);
    const items=['A-01','A-05','A-06','B-01'].map((unit,i)=>({
      ...fixture.rows[i%2],unit,area:80+i,ignored:'not part of the ledger'
    }));
    const report={period:'2026-11',invoice_date:'2026-11-30',items,meterTotal:fixture.cents*2};
    const first=items[0];
    const edit=changes=>[{...first,...changes},...items.slice(1)];
    await call(tenant,'central',report,403);
    for(const changes of [
      {unit:'A-05'},{usage:-1},{common:1.5},{service:0},{area:0},{first:first.first+1},
      {last:-1},{consumption:0},{estimated:0},{status:'EMSAL'},{status:'OTHER'},
      {usage:0.5,service:0.5,common:first.cents-1}
    ])await call(admin,'central',{...report,items:edit(changes)},400);
    for(const meterTotal of [null,undefined,'321114',report.meterTotal-1])
      await call(admin,'central',{...report,meterTotal},400);
    // Missing apartment, stale apartment or partially billed month: no partial inserts.
    await call(admin,'central',{...report,items:items.slice(0,2),meterTotal:fixture.cents},409);
    await call(admin,'central',{...report,items:edit({unit:'A-04'})},409);
    await call(admin,'central',{...report,period:'2027-01'},409);
    assert.equal((await load(admin)).central.length,3);
    const assigned=await call(admin,'central',report);
    assert.deepEqual(assigned.data,{ok:true,count:4,due:'2026-12-02'});
    await call(admin,'central',report,409);
    const account=await load(admin);
    const details=account.central.filter(c=>c.meter);
    assert.equal(details.length,4);
    const expected=({unit,cents,ignored,...detail})=>detail;
    for(const entry of details){
      const item=items.find(x=>x.unit===entry.unit);
      assert.equal(entry.cents,String(item.cents));
      assert.deepEqual(entry.meter,expected(item));
    }
    const modules=(await pg.query("select k,v from modules where building='arslan' and k like 'billing:meter:%'")).rows;
    assert.equal(modules.length,4);
    assert.ok(modules.every(m=>!m.v.includes('ignored')&&!m.v.includes('unit')));
    await call(admin,'save',{k:modules[0].k,v:'{}',revision:1},400);
    await pg.query("insert into modules(building,k,v,revision) values('other',$1,'{}',1)",[modules[0].k]);
    for(const [login,item] of [[owner,items[1]],[tenant,items[0]]]){
      const view=await load(login),mine=view.central.filter(c=>c.meter);
      assert.equal(mine.length,1);
      assert.equal(mine[0].unit,item.unit);
      assert.deepEqual(mine[0].meter,expected(item));
      assert.ok(!view.charges.some(c=>'meter' in c));
      assert.ok(!view.billingStatus.some(c=>'meter' in c));
      assert.ok(!(await totals(login,view)).units.some(c=>'meter' in c));
    }
    assert.deepEqual((await load(family)).central,[]);
    for(const view of [account,await load(owner),await load(tenant),await load(family)])
      assert.ok(!Object.keys(view.modules).some(k=>k.startsWith('billing:meter:')));
    const myCharge=details.find(c=>c.unit==='A-05');
    await call(admin,'paid',{id:myCharge.id});
    const paidRow=(await load(owner)).central.find(c=>c.id===myCharge.id);
    assert.ok(paidRow.paid);
    assert.deepEqual(paidRow.meter,myCharge.meter);
  });

  await t.test('Only an explicit manager decision can reconcile extra PDF lines without charging them',async()=>{
    const platform=await account('family',null,'platform');
    const fixture=parseMeterReport(meterText);
    const items=['A-01','A-05','A-06','B-01'].map((unit,i)=>({...fixture.rows[i%2],unit}));
    const allocated=fixture.cents*2;
    const extra=[{unit:'X-11',cents:29110},{unit:'Y-42',cents:1423}];
    const report={period:'2026-10',invoice_date:'2026-10-31',items,meterTotal:allocated+30533,
      meterExcluded:extra,meterExclusionConfirmed:true};
    const before=await load(admin);
    assert.deepEqual(before.meterReconciliations,[]);
    for(const login of [owner,tenant,family,platform])await call(login,'central',report,403);
    for(const changes of [
      {meterExcluded:undefined},{meterExcluded:[]},{meterExcluded:{}},{meterTotal:undefined},
      {meterExclusionConfirmed:undefined},{meterExclusionConfirmed:false},{meterExclusionConfirmed:'true'},
      {meterTotal:allocated},{meterTotal:report.meterTotal+1},{meterTotal:report.meterTotal-1},
      {items:[{...items[0],unit:' A-01'},...items.slice(1)]},
      {meterExcluded:[{...extra[0],unit:'A-01'},extra[1]]},
      {meterExcluded:[{...extra[0],unit:extra[1].unit},extra[1]]}
    ])await call(admin,'central',{...report,...changes},400);
    for(const unit of ['X-00','X-011','X-1','X-11 ','X-10000','11',null,['X-11']])
      await call(admin,'central',{...report,meterExcluded:[{unit,cents:30533}]},400);
    for(const cents of [0,-1,1.01,100000000001,'30533',Number.MAX_SAFE_INTEGER])
      await call(admin,'central',{...report,meterExcluded:[{unit:'X-11',cents}],meterTotal:allocated+Number(cents)},400);
    // A missing active unit cannot be moved to the excluded list, even when
    // the report adds up and a manager confirmed it.
    await call(admin,'central',{...report,items:items.slice(1),
      meterExcluded:[...extra,{unit:items[0].unit,cents:items[0].cents}]},409);
    await call(admin,'central',{...report,period:'2027-01'},409);
    const unchanged=await load(admin);
    assert.deepEqual(unchanged.meterReconciliations,[]);
    assert.equal(unchanged.central.length,before.central.length);
    assert.equal(unchanged.feed.sent.length,before.feed.sent.length);
    const saved=await call(admin,'central',{...report,meterExcluded:extra.map(r=>({...r,unknown:'ignore'}))});
    assert.deepEqual(saved.data,{ok:true,count:4,due:'2026-11-02'});
    await call(admin,'central',report,409);
    const after=await load(admin);
    const charges=after.central.filter(c=>c.period===report.period);
    assert.deepEqual(charges.map(c=>c.unit),items.map(r=>r.unit));
    assert.equal(charges.reduce((sum,r)=>sum+Number(r.cents),0),allocated);
    assert.equal(after.feed.sent.length,before.feed.sent.length+items.length);
    assert.deepEqual(after.meterReconciliations,[{period:report.period,invoiceDate:report.invoice_date,
      reportTotal:report.meterTotal,allocated,excluded:extra}]);
    assert.ok(!Object.keys(after.modules).some(k=>k.startsWith('billing:meter:')));
    const key='billing:meter:reconciliation:v1:'+report.period;
    await call(admin,'save',{k:key,v:'{}',revision:1},400);
    await pg.query("insert into modules(building,k,v,revision) values('other',$1,'{}',1)",[key]);
    assert.deepEqual((await load(admin)).meterReconciliations,after.meterReconciliations);
    for(const login of [owner,tenant,family,platform]){
      const view=await load(login);
      assert.ok(!('meterReconciliations' in view));
      for(const row of extra)assert.ok(!JSON.stringify(view).includes(row.unit));
    }
    // A conflicting reconciliation key rolls back the entire batch,
    // including the meter detail rows and the resident ledger.
    await pg.query("insert into modules(building,k,v,revision) values('arslan',$1,'{}',1)",
      ['billing:meter:reconciliation:v1:2026-09']);
    const countDetails=async()=>(await pg.query("select count(*) as n from modules where building='arslan' and k like 'billing:meter:v1:%'")).rows[0].n;
    const priorCount=await countDetails();
    await call(admin,'central',{...report,period:'2026-09'},409);
    assert.equal(await countDetails(),priorCount);
    assert.equal((await load(admin)).central.length,after.central.length);
  });

  await t.test('Bank transfer details require a valid configuration and billing permission',async t=>{
    const ibanKey='YONETIR_ARSLAN_TRANSFER_IBAN',holderKey='YONETIR_ARSLAN_TRANSFER_HOLDER';
    for(const key of [ibanKey,holderKey]){
      const prev=process.env[key];
      t.after(()=>{if(prev===undefined)delete process.env[key];else process.env[key]=prev;});
    }
    // Deliberately synthetic test account.
    const bban='000100'+'0'.repeat(16);
    const iban='TR'+String(98n-BigInt(bban+'292700')%97n).padStart(2,'0')+bban;
    process.env[ibanKey]='TR00'+bban;
    process.env[holderKey]='TEST YÖNETİMİ';
    assert.ok(!('transfer' in await load(owner)));
    process.env[ibanKey]=iban;
    for(const login of [admin,owner,tenant])
      assert.deepEqual((await load(login)).transfer,{iban,bank:'Ziraat Bankası',holder:'TEST YÖNETİMİ'});
    assert.ok(!('transfer' in await load(family)));
    delete process.env[holderKey];
    assert.ok(!('transfer' in await load(owner)));
  });
});

// Exercise the exact browser function with synthetic PDF text positions.
const portal=await readFile('production/portal.js','utf8');
const source=portal.match(/^function parseMeterReport\(pages\)\{[\s\S]*?^\}/m)?.[0];
assert.ok(source,'Browser payölçer parser is present');
const parseMeterReport=runInNewContext('('+source+')');


// Synthetic two-block statement. Print count appears on a separate baseline.
const meterHeader='BLOK|AD|M²|DURUM|İLK ENDEKS|SON ENDEKS|TÜKETİM|HESAPLANAN|TÜKETİM PAYI|ISITMA ALAN PAYI|HİZMET BEDELİ|TOPLAM';
const meterFixture=[
  'ISITMA KALORİMETRESİ',meterHeader,
  'Y|Daire 1|95|NORMAL|9.999|10.100|101|—|₺1.000,11|₺214,34|₺15,00|₺1.229,45',
  'Z|Daire 1|105|EMSAL|0|22|22|150|₺150,01|₺211,11|₺15,00|₺376,12',
  'Genel toplam (2 daire)|200|—|—|123 kWh|—|₺1.150,12|₺425,45|₺30,00|₺1.605,57'
];
const meterText=meterFixture.join('\n').replaceAll('|',' ');
function meterPage(lines){
  return lines.flatMap((line,i)=>line.split('|').map((str,x)=>({
    str,transform:[1,0,0,1,20+x*50,800-i*16+(str.startsWith('Genel toplam')?0.5:0)]
  }))).reverse();
}
test('Meter statement uses visible layout, dates stay external and EMSAL is not charged twice',()=>{
  const pages=[meterPage(meterFixture)];
  const parsed=parseMeterReport(pages);
  assert.equal(parsed.cents,160557);
  assert.equal(parsed.rows.length,2);
  assert.deepEqual({...parsed.rows[0]},{unit:'Y-01',area:95,status:'NORMAL',first:9999,last:10100,consumption:101,estimated:null,usage:100011,common:21434,service:1500,cents:122945});
  assert.deepEqual({...parsed.rows[1]},{unit:'Z-01',area:105,status:'EMSAL',first:0,last:22,consumption:22,estimated:150,usage:15001,common:21111,service:1500,cents:37612});
  assert.deepEqual(parseMeterReport(meterText),parsed);
  assert.deepEqual(parseMeterReport([meterPage(meterFixture.slice(0,3)),meterPage([meterHeader,...meterFixture.slice(3)])]),parsed);
});
test('Reject ambiguous apartment identities, duplicate blocks and incomplete or inconsistent meter data',()=>{
  for(const [a,b] of [
    ['Z Daire 1','Y Daire 01'],['Y Daire 1','Daire 1'],['Daire 1','Daire 0'],
    ['2 daire','1 daire'],['₺1.605,57','₺1.605,56'],['₺425,45','₺425,44'],
    ['₺150,01','₺150,00'],['₺1.229,45','₺12.29,45'],['₺1.229,45','₺1.229,4'],
    ['123 kWh','124 kWh'],['200 —','201 —'],['EMSAL','BAŞKA'],['10.100','10.101'],
    ['ISITMA KALORİMETRESİ',''],['BLOK AD','BLOK BORÇ'],['22 22 150','22 22 —']
  ]){
    assert.throws(()=>parseMeterReport(meterText.replace(a,b)),{name:'Error'},a);
  }
  assert.throws(()=>parseMeterReport([[]]),/metin/);
  assert.throws(()=>parseMeterReport([meterPage(meterFixture.slice(0,-1))]),/genel toplam/);
  assert.throws(()=>parseMeterReport([meterPage(meterFixture),meterPage(meterFixture)]),/ek veri/);
});
