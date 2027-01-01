import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID,scryptSync} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handler} from '../lib/portal.mjs';

function verifier(password){
  const salt=randomUUID();
  return salt+':'+scryptSync(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024}).toString('hex');
}

test('Management requires explicit approval, retains the owner view and ends on a resident reset',async t=>{
  const pg=new PGlite();
  t.after(()=>pg.close());
  await pg.exec('create role yonetir_app');
  for(const file of ['schema','notifications','bank','checkout','billing'])
    await pg.exec(await readFile('production/'+file+'.sql','utf8'));
  const id=randomUUID(),key='access:management:v1:'+id;
  const primary=randomUUID(),starter=randomUUID(),personal=randomUUID(),phone='5000000001';
  await pg.query(`insert into people(id,building,role,kind,unit,name,phone,secret,initial_password) values
    (gen_random_uuid(),'arslan','admin','family',null,'Yönetici','5000000000',$1,false),
    ($2,'arslan','resident','owner','X-01','Örnek Malik',$3,$4,true)`,
    [verifier(primary),id,phone,'shared.'+verifier(starter)]);
  await pg.query("insert into modules(building,k,v,revision) values('arslan',$1,'pending',1)",[key]);
  await pg.exec(`insert into charges(building,unit,period,cents,due) values
    ('arslan','X-01','2027-01',120000,'2027-01-05'),('arslan','X-02','2027-01',93000,'2027-01-05');
    insert into charges(building,unit,period,cents,due) values
     ('arslan','X-02','2026-12-devir',17000,'2026-12-31');
    insert into people(building,role,kind,unit,name) values ('arslan','resident','owner','X-03','Komşu');
    insert into dues_exemptions(building,unit,from_period,reason) values ('arslan','X-03','2027-01','Muafiyet');
    set role yonetir_app`);
  const handle=handler({connect:async()=>({query:pg.query.bind(pg),release(){}})});
  async function send(action,body={},session,status=200){
    const res={setHeader(k,v){if(k==='Set-Cookie')this.cookie=v.split(';')[0]},
      status(code){this.code=code;return this},json(data){this.data=data}};
    await handle({method:'POST',headers:{cookie:session?.cookie,'content-type':'application/json','x-yonetir':'1'},body:{action,...body}},res);
    assert.equal(res.code,status,action);
    return res;
  }
  const manager=await send('login',{privacy:'2027-01-01.2',phone:'5000000000',password:primary});
  const load=async session=>(await send('load',{},session)).data;
  const roster=async state=>{
    const data=await load(manager);
    assert.ok(!Object.keys(data.modules).some(k=>k.startsWith('access:')));
    const member=data.members.find(m=>m.id===id);
    assert.equal(member.management,state);
    return member;
  };
  const initial=await send('login',{privacy:'2027-01-01.2',phone,password:starter});
  assert.deepEqual(await load(initial),{requirePassword:true,managerApproval:true});
  assert.equal((await send('password',{old:starter,password:personal},initial)).data.pendingApproval,true);
  const {approvalId}=await roster('pending');
  assert.ok(approvalId);
  const decision={id,approvalId,decision:'approve'};
  await send('firstDecision',decision,manager,409);
  assert.equal((await roster('pending')).approvalId,approvalId);
  await send('firstDecision',{...decision,confirmManagement:true},manager);
  await roster('active');
  const owner=await send('login',{privacy:'2027-01-01.2',phone,password:personal});
  const view=await load(owner);
  assert.equal(view.user.management,true);
  assert.equal(view.user.role,'resident');
  assert.equal(view.user.kind,'owner');
  assert.equal(view.members,undefined);
  assert.deepEqual(view.charges.map(c=>c.unit),['X-01']);
  assert.equal(view.modules[key],undefined);

  const {data:summary}=await send('managementSummary',{period:'2027-01'},owner);
  assert.equal(summary.billed,213000);
  assert.equal(summary.collected,0);
  assert.deepEqual(summary.rows.map(r=>[r.unit,r.carry,r.status]),[
    ['X-01',0,'due'],['X-02',17000,'due'],['X-03',0,'waived']
  ]);
  assert.deepEqual(Object.keys(summary.rows[0]).sort(),['carry','central','dues','status','unit']);
  assert.equal(summary.members,undefined);
  assert.equal(summary.modules,undefined);
  assert.equal(summary.requests,undefined);
  const {data:dec}=await send('managementSummary',{period:'2026-12'},owner);
  assert.ok(dec.rows.every(r=>r.carry===0));
  await send('resetResident',{id,password:randomUUID()},manager);
  await send('load',{},owner,401);
  await roster(null);
  const assignment=await pg.query("select v from modules where building='arslan' and k=$1",[key]);
  assert.equal(assignment.rows[0].v,'revoked');
});
