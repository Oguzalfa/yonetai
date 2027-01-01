import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID,scryptSync,randomBytes,createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handler} from '../lib/portal.mjs';

function verifier(password){
 const salt=randomUUID();
 return salt+':'+scryptSync(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024}).toString('hex');
}
test('One sign-in, separate platform setup, personal credentials and scoped administration',async t=>{
 const pg=new PGlite();
 t.after(()=>pg.close());
 await pg.exec('create role yonetir_app');
 for(const name of ['schema','notifications','bank','checkout','billing'])await pg.exec(await readFile('production/'+name+'.sql','utf8'));
 const primary=randomUUID(),resident=randomUUID(),platform=randomUUID(),external=randomUUID();
 const password=randomUUID(),starter=randomUUID(),personal=randomUUID();
 await pg.exec("insert into buildings(id,name,active) values('second','Örnek',true)");
 await pg.query(`insert into people(id,building,role,kind,unit,name,phone,secret,active,initial_password) values
  ($1,'arslan','admin','family',null,'Örnek yönetici','5000000001',$5,true,false),
  ($2,'arslan','resident','owner','X-01','Örnek sakin','5000000002',$5,true,false),
  ($3,'arslan','platform','family',null,'Örnek sistem','5000000003',$6,false,true),
  ($4,'second','resident','owner','X-01','İkinci','5000000004',$5,true,false)`,
  [primary,resident,platform,external,verifier(password),'shared.'+verifier(starter)]);
 await pg.exec(`insert into charges(building,unit,period,due,cents) values('arslan','X-01','2027-01','2027-01-05',113000);
  set role yonetir_app;`);
 const handle=handler({connect:async()=>({query:pg.query.bind(pg),release(){}})});
 function client(){
  let cookie='';
  return async(action,body={},expected=200)=>{
   const res={setHeader(k,v){if(k==='Set-Cookie')cookie=v.split(';')[0]},status(n){this.code=n;return this},json(v){this.data=v}};
   await handle({method:'POST',headers:{cookie,'content-type':'application/json','x-yonetir':'1'},body:{action,...body}},res);
   assert.equal(res.code,expected,action+' '+res.data?.error);
   return res.data;
  };
 }
 const login=(c,n,p,code=200)=>c('login',{phone:'500000000'+n,password:p,privacy:'2027-01-01.4'},code);
 const setup=client(),manager=client(),home=client(),another=client();
 await login(manager,1,password);
 await login(home,2,password);
 const regular=await manager('load');
 assert.equal(regular.system,undefined);
 assert.equal(regular.user.platform,undefined);
 assert.equal(regular.members.length,1);
 assert.equal(regular.members[0].id,resident);
 assert.equal((await home('load')).system,undefined);
 await login(setup,3,starter);
 await login(another,3,starter);
 assert.deepEqual(await setup('load'),{requirePassword:true,platformSetup:true});
 await setup('feed',{},403);
 await setup('homeScreen',{person:platform,event:'opened'},403);
 await setup('endSessions',{id:primary},403);
 await setup('password',{old:starter,password:'smallphrase'},400);
 const pending=await setup('password',{old:starter,password:personal});
 assert.equal(pending.pendingApproval,true);
 assert.equal(pending.platformSetup,true);
 assert.match(pending.reference,/^[A-F0-9]{12}$/);
 await setup('load',{},401);
 await another('load',{},401);
 await login(another,3,starter);
 assert.deepEqual(await another('load'),{requirePassword:true,platformSetup:true,pendingApproval:true});
 await login(client(),3,personal,401);
 const view=await manager('load');
 assert.ok(!JSON.stringify(view).includes(pending.reference));
 await manager('endSessions',{id:resident},403);
 // Model owner confirmation outside the portal. The website does not implement this action.
 await pg.exec('reset role');
 const changes=await pg.query(`update people set secret=split_part(invite,':',3)||':'||split_part(invite,':',4),
  invite=null,deadline=null,active=true,initial_password=false
  where role='platform' and not active and initial_password and id=$1 and deadline>now()
   and split_part(invite,':',1)='platform-review' and split_part(invite,':',2)=$2 returning id`,[platform,pending.reference]);
 assert.equal(changes.rows.length,1);
 await pg.exec('set role yonetir_app');
 const system=client();
 await login(client(),3,starter,401);
 await login(system,3,personal);
 await home('request',{category:'Bildirimler',body:'Test destek isteği'});
 const dashboard=await system('load');
 assert.equal(dashboard.user.platform,true);
 assert.equal(dashboard.user.role,'admin');
 assert.equal(dashboard.system.accounts.length,3);
 assert.equal(dashboard.system.manager.name,'Örnek yönetici');
 assert.equal(dashboard.system.sites.length,1);
 assert.equal(dashboard.system.openSupport,1);
 assert.equal(dashboard.members.length,1);
 assert.equal(dashboard.charges.length,1);
 assert.equal(dashboard.system.accounts.find(a=>a.id===platform).sessions,1);
 assert.ok(dashboard.feed.mine.some(n=>n.route==='support'));
 for(const row of dashboard.system.accounts)for(const k of ['invite','secret','token'])assert.ok(!(k in row));
 assert.ok(!JSON.stringify(dashboard).includes(external));
 await system('bankHistory');
 await system('reply',{id:dashboard.requests[0].id,status:'Tamamlandı',reply:'Kontrol edildi'});
 assert.equal((await home('load')).requests[0].reply,'Kontrol edildi');
 assert.equal((await system('load')).system.openSupport,0);
 await system('endSessions',{id:external},403);
 await system('endSessions',{id:platform},403);
 await pg.query("insert into sessions(token,person,expires) values($1,$2,now()-interval '1 second')",[randomUUID(),resident]);
 assert.equal((await system('load')).system.accounts.find(a=>a.id===resident).sessions,1);
 const ended=await system('endSessions',{id:resident});
 assert.equal(ended.ended,1);
 await home('load',{},401);
 assert.equal((await system('load')).system.accounts.find(a=>a.id===resident).sessions,0);
 assert.equal((await manager('load')).members.length,1);
 await pg.exec('reset role;grant select on activity to yonetir_app;set role yonetir_app;');
 assert.equal(dashboard.system.accounts.find(a=>a.id===primary).loginKnown,false);
 const activityFor=async person=>(await system('load')).system.accounts.find(a=>a.id===person);
 // Replacing a cookie in a browser must not inflate the count, while another
 // browser has its own session and may log out without affecting the first.
 assert.equal((await activityFor(primary)).sessions,1);
 await login(manager,1,password);
 assert.equal((await activityFor(primary)).sessions,1);
 const secondBrowser=client();
 await login(secondBrowser,1,password);
 assert.equal((await activityFor(primary)).sessions,2);
 await secondBrowser('logout');
 assert.equal((await activityFor(primary)).sessions,1);
 assert.equal((await manager('load')).members.length,1);
 assert.ok((await activityFor(platform)).lastLogin);
 assert.equal((await activityFor(resident)).homeOpenedAt,null);
 await home('homeScreen',{person:resident,event:'opened'},401);
 await login(home,2,password);
 await home('homeScreen',{person:primary,event:'installed'},403);
 await home('homeScreen',{person:resident,event:'prompt'},400);
 await home('homeScreen',{person:resident,event:'installed'});
 await home('homeScreen',{person:resident,event:'opened'});
 const recorded=await activityFor(resident);
 assert.ok(recorded.homeOpenedAt && recorded.homeInstalledAt && recorded.lastLogin);
 assert.equal(recorded.pushDevices,0);
 assert.equal(recorded.pushActivatedAt,null);
 assert.equal((await activityFor(primary)).homeInstalledAt,null);
 const sample=id=>({subscription:{endpoint:'https://fcm.googleapis.com/test-'+id,keys:{p256dh:'a'.repeat(87),auth:'b'.repeat(22)}}});
 await home('subscribe',{subscription:{endpoint:'invalid'}},400);
 assert.equal((await activityFor(resident)).pushActivatedAt,null);
 for(const id of [1,1,2])await home('subscribe',sample(id));
 await home('homeScreen',{person:resident,event:'opened'});
 const registered=await activityFor(resident);
 assert.equal(registered.pushDevices,2);
 assert.deepEqual(registered.homeOpenedAt,recorded.homeOpenedAt);
 assert.ok(registered.pushActivatedAt);
 assert.ok(!JSON.stringify(registered).includes('googleapis'));
 for(const view of [await manager('load'),await home('load')]){
   assert.equal(view.system,undefined);
   assert.doesNotMatch(JSON.stringify(view),/homeOpenedAt|homeInstalledAt|pushDevices|pushActivatedAt|lastLogin/);
 }
 await home('unsubscribe',sample(1));
 assert.equal((await activityFor(resident)).pushDevices,1);
 await home('unsubscribe',sample(2));
 const removed=await activityFor(resident);
 assert.equal(removed.pushDevices,0);
 assert.deepEqual(removed.pushActivatedAt,registered.pushActivatedAt);
 const observations=await pg.query(`select count(*)::int as n from activity where person=$1 and action in ('homeOpened','homeInstalled','pushActivated')`,[resident]);
 assert.equal(observations.rows[0].n,3);
 // A replacement occupant keeps no previous login or device history.
 await manager('resetResident',{id:resident,password:randomUUID()});
 await manager('contact',{id:resident,name:'Yeni kişi',phone:'5000000079',previousName:'Örnek sakin',previousPhone:'5000000002'});
 const replacement=await activityFor(resident);
 for(const key of ['lastLogin','homeOpenedAt','homeInstalledAt','pushActivatedAt'])assert.equal(replacement[key],null);
 assert.equal(replacement.pushDevices,0);
 assert.equal(replacement.initial,true);
 // Valid time alone does not make a first-time setup or inactive account signed in.
 await pg.query(`insert into sessions(token,person,expires) values
   ($1,$2,now()+interval '5 minutes'),($3,$4,now()-interval '1 second')`,[randomUUID(),resident,randomUUID(),primary]);
 assert.equal((await activityFor(resident)).sessions,0);
 assert.equal((await activityFor(primary)).sessions,1);
 await pg.query('update people set initial_password=false,active=false where id=$1',[resident]);
 assert.equal((await activityFor(resident)).sessions,0);
});
test('Sign-in has one shared phone form; system capabilities come from the server',async()=>{
 const entry=await readFile('production/entry.js','utf8');
 const config=JSON.parse(await readFile('vercel.json','utf8'));
 assert.doesNotMatch(entry,/adminEntry|adminLogin|data-admin-entry|Admin girişi/);
 assert.ok(config.redirects.some(r=>r.source==='/admin'&&r.destination==='/'));
 assert.ok(entry.includes('name="privacy"'));
});

test('Private platform reset is time limited, scoped to setup and consumed on password save',async t=>{
 const pg=new PGlite();
 t.after(()=>pg.close());
 await pg.exec('create role yonetir_app');
 for(const name of ['schema','notifications','bank','checkout','billing'])await pg.exec(await readFile('production/'+name+'.sql','utf8'));
 const phone='5000000008',id=randomUUID(),starter=randomUUID(),personal=randomUUID();
 const setupKey=randomBytes(32).toString('base64url');
 const proof='platform-reset:'+createHash('sha256').update(setupKey).digest('hex');
 await pg.query(`insert into people(id,building,role,kind,unit,name,phone,secret,active,initial_password,invite,deadline)
   values($1,'arslan','platform','family',null,'Örnek',$2,$3,false,true,$4,now()-interval '1 minute')`,
   [id,phone,'private.'+verifier(starter),proof]);
 await pg.exec('set role yonetir_app');
 const handle=handler({connect:async()=>({query:pg.query.bind(pg),release(){}})});
 function browser(){
  let cookie='';
  return async(action,body={},expected=200)=>{
   const res={setHeader(k,v){if(k==='Set-Cookie')cookie=v.split(';')[0]},status(n){this.code=n;return this},json(v){this.data=v}};
   await handle({method:'POST',headers:{cookie,'content-type':'application/json','x-yonetir':'1'},body:{action,...body}},res);
   assert.equal(res.code,expected,action+' '+res.data?.error);
   return res.data;
  };
 }
 const setup=browser(),other=browser(),login={phone,password:starter,privacy:'2027-01-01.4'};
 await setup('login',{...login,setupKey},401);
 await pg.query("update people set deadline=now()+interval '1 hour' where id=$1",[id]);
 await setup('login',login,401);
 await setup('login',{...login,setupKey:randomBytes(32).toString('base64url')},401);
 await setup('login',{...login,setupKey});
 await other('login',{...login,setupKey});
 assert.deepEqual(await setup('load'),{requirePassword:true,platformSetup:true,directSetup:true});
 await setup('feed',{},403);
 await setup('password',{old:starter,password:starter},400);
 await setup('password',{old:starter,password:'01234567890123'},400);
 await setup('password',{old:randomUUID(),password:personal},400);
 await pg.query("update people set deadline=now()-interval '1 minute' where id=$1",[id]);
 await setup('password',{old:starter,password:personal},401);
 await pg.query("update people set deadline=now()+interval '1 hour' where id=$1",[id]);
 assert.deepEqual(await setup('password',{old:starter,password:personal}),{ok:true});
 assert.equal((await setup('load')).user.platform,true);
 await other('load',{},401);
 await setup('logout');
 await setup('login',{...login,setupKey},401);
 await setup('login',login,401);
 await setup('login',{...login,password:personal});
 assert.equal((await setup('load')).user.platform,true);
 const state=(await pg.query("select active,initial_password,invite,deadline from people where id=$1",[id])).rows[0];
 assert.deepEqual(state,{active:true,initial_password:false,invite:null,deadline:null});
});

