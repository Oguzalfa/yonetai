import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handler} from '../lib/portal.mjs';

test('a manager can complete an empty phone and invite the listed resident without creating a second record',async t=>{
  const pg=new PGlite();
  t.after(()=>pg.close());
  await pg.exec("create role yonetir_app");
  for(const f of ['schema','notifications','bank','checkout','billing'])await pg.exec(await readFile('production/'+f+'.sql','utf8'));
  const admin=randomUUID(),secretCode=randomUUID(),id=randomUUID(),name='Test Sakini',phone='5000000001';
  const hash=value=>createHash('sha256').update(value).digest('hex');
  await pg.query(`insert into people (id,building,role,unit,kind,name,phone,invite,deadline)
    values ($1,'arslan','admin',null,'family','Yönetici','5000000000',$2,now()+interval '1 hour'),
           ($3,'arslan','resident','X-01','tenant',$4,null,null,null)`,[admin,hash(secretCode),id,name]);
  await pg.exec("set role yonetir_app");
  const handle=handler({connect:async()=>({query:pg.query.bind(pg),release(){}})});
  async function send(action,body,cookie=''){
    const res={headers:{},setHeader(k,v){this.headers[k]=v},status(s){this.code=s;return this},json(data){this.data=data}};
    await handle({method:'POST',headers:{cookie,'content-type':'application/json','x-yonetir':'1'},body:{...body,action}},res);
    return {status:res.code,result:res.data,cookie:res.headers['Set-Cookie']?.split(';')[0]};
  }
  const manager=await send('activate',{phone:'5000000000',password:randomUUID(),code:secretCode});
  assert.equal(manager.status,200);
  const call=(action,body={})=>send(action,body,manager.cookie);
  const first=(await call('load')).result.members;
  assert.equal(first.length,1); assert.equal(first[0].phone,null);
  const member={id,name,phone}, contact={...member,previousPhone:null,previousName:name};
  assert.equal((await call('contact',{...contact,phone:'abc'})).status,400);
  assert.equal((await call('contact',{...contact,phone:'5000000000'})).status,409);
  assert.equal((await call('contact',{...contact,phone:'0 500 000 00 01'})).status,200);
  assert.equal((await call('contact',contact)).status,409);
  const invite=await call('firstInvite',member);
  assert.equal(invite.status,200);
  const password=randomUUID();
  const resident=await send('activate',{phone,password,code:invite.result.code});
  assert.equal(resident.status,200);
  const panel=(await send('load',{},resident.cookie)).result;
  assert.equal(panel.user.unit,'X-01');assert.equal(panel.user.kind,'tenant');assert.equal(panel.members,undefined);
  assert.equal((await call('firstInvite',member)).status,409);
  assert.equal((await call('contact',{...contact,previousPhone:phone})).status,409);
  assert.equal((await send('contact',contact,resident.cookie)).status,403);
  assert.equal((await call('load')).result.members.length,1);
  const newPassword=randomUUID();
  assert.equal((await send('password',{old:password,password:newPassword},resident.cookie)).status,200);
  assert.equal((await send('logout',{},resident.cookie)).status,200);
  const relogin=await send('login',{phone,password:newPassword});
  assert.equal(relogin.status,200);

  const sample={name:'Kayıt Denemesi',phone:'5000000002',unit:'X-02',kind:'owner'};
  assert.equal((await send('addResident',sample,relogin.cookie)).status,403);
  assert.equal((await call('addResident',sample)).status,200);
  const created=(await call('load')).result.members.find(m=>m.unit===sample.unit);
  assert.equal(created.deadline,null);assert.equal(created.enrolled,false);
  const foreign='+4915112345678';
  assert.equal((await call('addResident',{...sample,phone:foreign})).status,400);
  const edit={...sample,id:created.id,phone:foreign,previousName:sample.name,previousPhone:sample.phone};
  assert.equal((await call('contact',edit)).status,409);
  await pg.query('update people set phone=$1 where id=$2',[foreign,created.id]);
  assert.equal((await call('contact',{...edit,previousPhone:foreign})).status,200);
  const link=await call('firstInvite',{...created,phone:foreign});
  assert.equal(link.status,200);
  const pass=randomUUID();
  assert.equal((await send('activate',{phone:'+49 151 123 456 78',password:pass,code:link.result.code})).status,200);
  const who=await send('login',{phone:'004915112345678',password:pass});
  assert.equal(who.status,200);
  const mine=(await send('load',{},who.cookie)).result;
  assert.equal(mine.user.unit,'X-02');assert.equal(mine.user.role,'resident');
  assert.equal((await send('login',{phone:foreign,password:randomUUID()})).status,401);
});
