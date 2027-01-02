import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID,scryptSync} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handler} from '../lib/portal.mjs';

function fixtureSecret(password){
  const salt=randomUUID();
  return salt+':'+scryptSync(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024}).toString('hex');
}

test('managers provision direct phone login and residents control their passwords',async t=>{
  const pg=new PGlite();
  t.after(()=>pg.close());
  await pg.exec("create role yonetir_app");
  for(const f of ['schema','notifications','bank','checkout','billing'])await pg.exec(await readFile('production/'+f+'.sql','utf8'));
  const admin=randomUUID(),adminPass=randomUUID(),id=randomUUID(),name='Test Sakini',phone='5000000001';
  await pg.query(`insert into people (id,building,role,unit,kind,name,phone,secret)
    values ($1,'arslan','admin',null,'family','Yönetici','5000000000',$2),
           ($3,'arslan','resident','X-01','tenant',$4,null,null)`,[admin,fixtureSecret(adminPass),id,name]);
  await pg.exec("set role yonetir_app");
  const handle=handler({connect:async()=>({query:pg.query.bind(pg),release(){}})});
  async function send(action,body,cookie=''){
    const res={headers:{},setHeader(k,v){this.headers[k]=v},status(s){this.code=s;return this},json(data){this.data=data}};
    await handle({method:'POST',headers:{cookie,'content-type':'application/json','x-yonetir':'1'},body:{...body,action}},res);
    return {status:res.code,result:res.data,cookie:res.headers['Set-Cookie']?.split(';')[0]};
  }
  const manager=await send('login',{privacy:'2027-01-01.5',phone:'5000000000',password:adminPass});
  assert.equal(manager.status,200);
  const call=(action,body={})=>send(action,body,manager.cookie);
  const first=(await call('load')).result.members;
  assert.equal(first.length,1); assert.equal(first[0].phone,null);
  const member={id,name,phone}, contact={...member,previousPhone:null,previousName:name};
  assert.equal((await call('contact',{...contact,phone:'abc'})).status,400);
  assert.equal((await call('contact',{...contact,phone:'5000000000'})).status,409);
  assert.equal((await call('contact',{...contact,phone:'0 500 000 00 01'})).status,200);
  assert.equal((await call('contact',contact)).status,409);

  for(const action of ['invite','renew','firstInvite','activate']){
    const response=await send(action,member,action==='activate'?'':manager.cookie);
    assert.equal(response.status,410,action);
    assert.equal(response.result?.code,undefined);
    assert.equal(response.cookie,undefined);
  }
  const sample={name:'Kayıt Denemesi',phone:'5000000002',unit:'X-02',kind:'owner'};
  for(const password of [undefined,'x'.repeat(9),'x'.repeat(129)]){
    assert.equal((await call('addResident',{...sample,password})).status,400);
    assert.equal((await call('resetResident',{id,password})).status,400);
  }
  const password=randomUUID().slice(0,10);
  assert.equal((await call('resetResident',{id:admin,password})).status,409);
  assert.equal((await call('resetResident',{id,password})).status,200);
  const roster=(await call('load')).result.members;
  assert.equal(roster.length,1);
  assert.equal(roster[0].initial,true);
  assert.equal(roster[0].enrolled,true);
  for(const prop of ['secret','password','invite','deadline'])assert.equal(roster[0][prop],undefined);
  const login=(phone,password)=>send('login',{privacy:'2027-01-01.5',phone,password});
  const load=account=>send('load',{},account.cookie);
  assert.equal((await login(phone,randomUUID())).status,401);
  const resident=await login('+90 (500) 000 00 01',password);
  assert.equal(resident.status,200);
  const panel=(await load(resident)).result;
  assert.deepEqual(panel,{requirePassword:true});
  for(const action of ['feed','request','vote','subscribe','file','cardStart','bankHistory']){
    assert.equal((await send(action,{},resident.cookie)).status,403,action);
  }
  assert.equal((await send('contact',contact,resident.cookie)).status,403);
  assert.equal((await send('addResident',{...sample,password},resident.cookie)).status,403);
  assert.equal((await send('resetResident',{id,password},resident.cookie)).status,403);

  const other=await login(phone,password);
  assert.equal(other.status,200);
  const newPassword=randomUUID();
  const change=(old,password)=>send('password',{old,password},resident.cookie);
  assert.equal((await change(randomUUID(),newPassword)).status,400);
  assert.equal((await change(password,password)).status,400);
  const changed=await change(password,newPassword);
  assert.equal(changed.status,200);
  assert.ok(changed.cookie&&changed.cookie!==resident.cookie);
  assert.equal((await load(resident)).status,401);
  const ready=(await load(changed)).result;
  assert.equal(ready.user.initial,false);
  assert.equal(ready.user.unit,'X-01');
  assert.equal(ready.user.kind,'tenant');
  assert.equal(ready.members,undefined);
  assert.equal((await load(other)).status,401);
  assert.equal((await login(phone,password)).status,401);
  assert.equal((await call('load')).result.members[0].initial,false);
  assert.equal((await call('contact',{...contact,previousPhone:phone})).status,409);
  const relogin=await login(phone,newPassword);
  assert.equal(relogin.status,200);

  await pg.query("insert into devices(endpoint,person,subscription) values ('https://example.invalid/test',$1,'{}')",[id]);
  const resetPass=randomUUID();
  assert.equal((await call('resetResident',{id,password:resetPass})).status,200);
  assert.equal((await pg.query('select endpoint from devices where person=$1',[id])).rows.length,0);
  assert.equal((await load(resident)).status,401);
  assert.equal((await load(relogin)).status,401);
  assert.equal((await login(phone,newPassword)).status,401);
  const resetLogin=await login(phone,resetPass);
  assert.equal(resetLogin.status,200);
  assert.deepEqual((await load(resetLogin)).result,{requirePassword:true});
  assert.equal((await call('disable',{id})).status,200);
  assert.equal((await load(resetLogin)).status,401);
  assert.equal((await login(phone,resetPass)).status,401);
  assert.equal((await call('contact',{...contact,previousPhone:phone})).status,409);
  const reopened=randomUUID();
  assert.equal((await call('resetResident',{id,password:reopened})).status,200);
  assert.equal((await login(phone,reopened)).status,200);

  const pass=randomUUID();
  assert.equal((await call('addResident',{...sample,password:pass})).status,200);
  const created=(await call('load')).result.members.find(m=>m.unit===sample.unit);
  assert.equal(created.enrolled,true);
  assert.equal(created.initial,true);
  const owner=await login(sample.phone,pass);
  assert.equal(owner.status,200);
  assert.deepEqual((await load(owner)).result,{requirePassword:true});
  assert.equal((await send('resetResident',{id,password:pass},owner.cookie)).status,403);
  const foreign='+4915112345678';
  assert.equal((await call('addResident',{...sample,phone:foreign,password:pass})).status,400);
  const edit={id:created.id,name:sample.name,phone:foreign,previousName:sample.name,previousPhone:sample.phone};
  assert.equal((await call('contact',edit)).status,409);
  assert.equal((await call('contact',{...edit,phone:'5000000003'})).status,200);
  assert.equal((await load(owner)).status,401);
  assert.equal((await login(sample.phone,pass)).status,401);

  // Simulate the explicit preapproval of an international phone on this account.
  await pg.query('update people set phone=$1 where id=$2',[foreign,created.id]);
  assert.equal((await call('contact',{...edit,previousPhone:foreign})).status,200);
  assert.equal((await login('+49 151 123 456 78',pass)).status,200);
  const who=await login('004915112345678',pass);
  assert.equal(who.status,200);
  assert.deepEqual((await load(who)).result,{requirePassword:true});
  const fresh=await send('password',{old:pass,password:randomUUID()},who.cookie);
  assert.equal(fresh.status,200);
  const mine=(await load(fresh)).result;
  assert.equal(mine.user.unit,'X-02');
  assert.equal(mine.user.role,'resident');
  assert.equal((await login(foreign,randomUUID())).status,401);

  // A Canadian number is usable only after it is assigned to the exact resident.
  const canada='+17785550123',canadian={...sample,unit:'X-03',password:pass};
  assert.equal((await call('addResident',{...canadian,phone:canada})).status,400);
  assert.equal((await login(canada,pass)).status,401);
  assert.equal((await login('+1 778 555 012',pass)).status,400);
  assert.equal((await call('addResident',{...canadian,phone:'5000000004'})).status,200);
  const local=(await call('load')).result.members.find(m=>m.unit===canadian.unit);
  const correct={...edit,id:local.id,previousPhone:local.phone,phone:canada};
  assert.equal((await call('contact',correct)).status,409);
  await pg.query('update people set phone=$1 where id=$2',[canada,local.id]);
  assert.equal((await call('contact',{...correct,previousPhone:canada})).status,200);
  assert.equal((await login(local.phone,pass)).status,401);
  const initial=await login('+1 (778) 555-0123',pass);
  assert.equal(initial.status,200);
  assert.deepEqual((await load(initial)).result,{requirePassword:true});
  const personal=randomUUID();
  assert.equal((await send('password',{old:pass,password:personal},initial.cookie)).status,200);
  const again=await login('0017785550123',personal);
  assert.equal(again.status,200);
  assert.equal((await load(again)).result.user.unit,canadian.unit);
});

test('other buildings retain manager review for a shared starter',async t=>{
  const pg=new PGlite();
  t.after(()=>pg.close());
  await pg.exec('create role yonetir_app');
  for(const f of ['schema','notifications','bank','checkout','billing'])await pg.exec(await readFile('production/'+f+'.sql','utf8'));
  const admin=randomUUID(),other=randomUUID(),id=randomUUID(),neighbor=randomUUID();
  const adminPassword=randomUUID(),starter=randomUUID(),personal=randomUUID();
  await pg.exec("insert into buildings values ('extra','Test',true),('reviewed','Test 2',true)");
  await pg.query(`insert into people(id,building,role,unit,name,phone,secret,initial_password) values
    ($1,'reviewed','admin',null,'Yönetici','5000000000',$2,false),
    ($3,'reviewed','resident','X-01','Sakin','5000000001',$4,true),
    ($5,'reviewed','resident','X-02','Komşu','5000000002',$6,true),
    ($7,'extra','admin',null,'Başka yönetici','5000000003',$2,false)`,
    [admin,fixtureSecret(adminPassword),id,'shared.'+fixtureSecret(starter),neighbor,'shared.'+fixtureSecret(starter),other]);
  await pg.exec("set role yonetir_app");
  const handle=handler({connect:async()=>({query:pg.query.bind(pg),release(){}})});
  async function send(action,body={},session){
    const res={headers:{},setHeader(k,v){this.headers[k]=v},status(s){this.code=s;return this},json(data){this.data=data}};
    await handle({method:'POST',headers:{cookie:session?.cookie,'content-type':'application/json','x-yonetir':'1'},body:{...body,action}},res);
    return {status:res.code,result:res.data,cookie:res.headers['Set-Cookie']?.split(';')[0],header:res.headers['Set-Cookie']};
  }
  const manager=await send('login',{privacy:'2027-01-01.5',phone:'5000000000',password:adminPassword});
  const outsider=await send('login',{privacy:'2027-01-01.5',phone:'5000000003',password:adminPassword});
  const phone='5000000001',login=()=>send('login',{privacy:'2027-01-01.5',phone,password:starter});
  const pending=await login(),second=await login();
  assert.match(pending.header,/Max-Age=600/);
  const load=account=>send('load',{},account);
  const change=(account,password=personal)=>send('password',{old:starter,password},account);
  const decide=(approvalId,decision='approve',session=manager,person=id)=>send('firstDecision',{id:person,approvalId,decision},session);
  const review=async()=>{
    const roster=(await load(manager)).result.members;
    for(const prop of ['secret','invite','password','deadline','code','needsCode'])assert.equal(roster[0][prop],undefined);
    assert.equal(roster[1].approvalId,null);
    return roster[0].approvalId;
  };
  assert.deepEqual((await load(pending)).result,{requirePassword:true,managerApproval:true});
  assert.equal((await send('setupCode',{id,previousPhone:phone},manager)).status,400);
  assert.equal((await send('feed',{},pending)).status,403);
  assert.equal((await change(pending,starter)).status,400);
  assert.equal(await review(),null);
  const response=await change(pending);
  assert.deepEqual(response.result,{ok:true,pendingApproval:true});
  assert.match(response.header,/Max-Age=0/);
  assert.equal((await load(second)).status,401);
  assert.equal((await load(pending)).status,401);
  assert.equal((await send('login',{privacy:'2027-01-01.5',phone,password:personal})).status,401);
  const first=await review();
  assert.match(first,/^[0-9a-f-]{36}$/);
  assert.equal((await decide(first,'approve',outsider)).status,409);
  assert.equal((await decide(first,'approve',manager,neighbor)).status,409);
  assert.equal((await decide(first,'unknown')).status,400);
  const waiting=await login();
  assert.equal((await decide(first,'approve',waiting)).status,403);
  assert.equal((await change(waiting,randomUUID())).status,409);
  assert.deepEqual((await load(waiting)).result,{requirePassword:true,pendingApproval:true});
  assert.equal((await load(waiting)).status,401);
  assert.equal((await decide(first,'reject')).status,200);
  assert.equal(await review(),null);
  assert.equal((await send('login',{privacy:'2027-01-01.5',phone,password:personal})).status,401);
  assert.equal((await change(await login())).status,200);
  const expired=await review();
  await pg.query("update people set deadline=now()-interval '1 minute' where id=$1",[id]);
  assert.equal(await review(),null);
  assert.equal((await decide(expired)).status,409);
  assert.equal((await change(await login())).status,200);
  const fresh=await review();
  assert.notEqual(fresh,first);
  assert.equal((await decide(first)).status,409);
  const otherSession=await login();
  assert.equal((await decide(fresh)).status,200);
  assert.equal((await load(otherSession)).status,401);
  assert.equal((await decide(fresh)).status,409);
  assert.equal((await login()).status,401);
  const ready=await send('login',{privacy:'2027-01-01.5',phone,password:personal});
  assert.equal(ready.status,200);
  const mine=(await load(ready)).result;
  assert.equal(mine.user.unit,'X-01');
  assert.equal(mine.user.initial,false);
  assert.equal(mine.members,undefined);
  assert.equal((await decide(fresh,'approve',ready)).status,403);
  const row=(await pg.query('select initial_password,invite,deadline from people where id=$1',[id])).rows[0];
  assert.deepEqual(row,{initial_password:false,invite:null,deadline:null});
});

test('Arslan self-registration uses the active roster and replaces the starter only for the matched resident',async t=>{
  const pg=new PGlite();
  t.after(()=>pg.close());
  await pg.exec('create role yonetir_app');
  for(const f of ['schema','notifications','bank','checkout','billing'])await pg.exec(await readFile('production/'+f+'.sql','utf8'));
  const starter=randomUUID(),personal=randomUUID(),first=randomUUID(),next=randomUUID();
  await pg.query(`insert into people (id,building,role,kind,name,unit,phone,initial_password,active,secret)
    values ($1,'arslan','resident','tenant','Bir','A-01','5000000001',true,true,$3),
           ($2,'arslan','resident','owner','İki','B-02','5000000002',true,true,$4),
           (gen_random_uuid(),'arslan','resident','owner','Pasif','A-03','5000000003',true,false,$5)`,
    [first,next,'shared.'+fixtureSecret(starter),'shared.'+fixtureSecret(starter),'shared.'+fixtureSecret(starter)]);
  await pg.exec("set role yonetir_app");
  const handle=handler({connect:async()=>({query:pg.query.bind(pg),release(){}})});
  async function call(action,body={},cookie=''){
    const res={setHeader(k,v){if(k==='Set-Cookie')this.cookie=v.split(';')[0]},status(n){this.code=n;return this},json(data){this.data=data}};
    await handle({method:'POST',headers:{cookie,'content-type':'application/json','x-yonetir':'1'},body:{action,...body}},res);
    return res;
  }
  const login=(phone,password=starter)=>call('login',{privacy:'2027-01-01.5',phone,password});
  const unknown=await login('05000000099'),inactive=await login('05000000003');
  assert.equal(unknown.code,401);
  assert.equal(inactive.code,401);
  assert.deepEqual(unknown.data,inactive.data);
  const initial=await login('0 500 000 00 01');
  assert.equal(initial.code,200);
  assert.deepEqual((await call('load',{},initial.cookie)).data,{requirePassword:true});
  const saved=await call('password',{old:starter,password:personal},initial.cookie);
  assert.equal(saved.code,200);
  assert.deepEqual(saved.data,{ok:true});
  const mine=(await call('load',{},saved.cookie)).data;
  assert.equal(mine.user.unit,'A-01');
  assert.equal(mine.user.role,'resident');
  assert.equal(mine.user.management,false);
  assert.equal(mine.user.initial,false);
  assert.equal((await login('5000000001')).code,401);
  assert.equal((await login('5000000001',personal)).code,200);
  const rows=(await pg.query('select id,initial_password,invite,deadline from people order by phone')).rows;
  assert.equal(rows.length,3);
  assert.deepEqual(rows[0],{id:first,initial_password:false,invite:null,deadline:null});
  assert.deepEqual(rows[1],{id:next,initial_password:true,invite:null,deadline:null});
});
