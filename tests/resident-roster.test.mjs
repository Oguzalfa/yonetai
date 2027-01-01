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
  const manager=await send('login',{phone:'5000000000',password:adminPass});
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
  const login=(phone,password)=>send('login',{phone,password});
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
});

test('shared onboarding requires a short-lived, individual code issued only by the building manager',async t=>{
  const pg=new PGlite();
  t.after(()=>pg.close());
  await pg.exec('create role yonetir_app');
  for(const f of ['schema','notifications','bank','checkout','billing'])await pg.exec(await readFile('production/'+f+'.sql','utf8'));
  const admin=randomUUID(),other=randomUUID(),id=randomUUID(),neighbor=randomUUID();
  const adminPassword=randomUUID(),starter=randomUUID(),personal=randomUUID();
  await pg.exec("insert into buildings values ('extra','Test',true)");
  await pg.query(`insert into people(id,building,role,unit,name,phone,secret,initial_password) values
    ($1,'arslan','admin',null,'Yönetici','5000000000',$2,false),
    ($3,'arslan','resident','X-01','Sakin','5000000001',$4,true),
    ($5,'arslan','resident','X-02','Komşu','5000000002',$6,true),
    ($7,'extra','admin',null,'Başka yönetici','5000000003',$2,false)`,
    [admin,fixtureSecret(adminPassword),id,'shared.'+fixtureSecret(starter),neighbor,'shared.'+fixtureSecret(starter),other]);
  await pg.exec("set role yonetir_app");
  const handle=handler({connect:async()=>({query:pg.query.bind(pg),release(){}})});
  async function send(action,body={},session){
    const res={headers:{},setHeader(k,v){this.headers[k]=v},status(s){this.code=s;return this},json(data){this.data=data}};
    await handle({method:'POST',headers:{cookie:session?.cookie,'content-type':'application/json','x-yonetir':'1'},body:{...body,action}},res);
    return {status:res.code,result:res.data,cookie:res.headers['Set-Cookie']?.split(';')[0],header:res.headers['Set-Cookie']};
  }
  const manager=await send('login',{phone:'5000000000',password:adminPassword});
  const outsider=await send('login',{phone:'5000000003',password:adminPassword});
  const phone='5000000001',login=()=>send('login',{phone,password:starter});
  const pending=await login(),second=await login();
  assert.match(pending.header,/Max-Age=600/);
  assert.deepEqual((await send('load',{},pending)).result,{requirePassword:true,requireCode:true});
  const issue=(who=manager,previousPhone=phone)=>send('setupCode',{id,previousPhone},who);
  assert.equal((await issue(pending)).status,403);
  assert.equal((await issue(outsider)).status,409);
  assert.equal((await issue(manager,'5000000002')).status,409);
  const change=code=>send('password',{old:starter,password:personal,code},pending);
  assert.equal((await change()).status,400);
  const first=(await issue()).result.code;
  assert.match(first,/^[0-9]{6}$/);
  const roster=(await send('load',{},manager)).result.members;
  assert.equal(roster[0].needsCode,true);
  for(const value of ['code','invite','deadline','secret'])assert.equal(roster[0][value],undefined);
  const next=(await issue()).result.code;
  if(next!==first)assert.equal((await change(first)).status,400);
  assert.equal((await change('invalid')).status,400);
  await pg.query("update people set deadline=now()-interval '1 minute' where id=$1",[id]);
  assert.equal((await change(next)).status,400);
  const fresh=(await issue()).result.code;
  assert.equal((await send('feed',{},pending)).status,403);
  const ready=await change(fresh);
  assert.equal(ready.status,200);
  assert.equal((await send('load',{},second)).status,401);
  assert.equal((await send('load',{},pending)).status,401);
  assert.equal((await send('load',{},ready)).result.user.unit,'X-01');
  assert.equal((await issue()).status,409);
  assert.equal((await change(fresh)).status,401);
  assert.equal((await login()).status,401);
  assert.equal((await send('login',{phone,password:personal})).status,200);
  assert.equal((await issue(ready)).status,403);
  const row=(await pg.query("select initial_password,invite,deadline from people where id=$1",[id])).rows[0];
  assert.deepEqual(row,{initial_password:false,invite:null,deadline:null});
});
