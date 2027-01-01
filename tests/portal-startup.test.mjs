import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,randomUUID,scryptSync} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {handler} from '../lib/portal.mjs';
import {entryStyles} from '../scripts/entry-assets.mjs';

function fixtureSecret(password){
  const salt=randomUUID();
  return salt+':'+scryptSync(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024}).toString('hex');
}

test('startup keeps the login, mobile layout and wait/retry styles without dashboard styles',async()=>{
 const css=entryStyles(await readFile('production/portal.css','utf8'));
 for(const term of ['.p-entry section','.p-form input','.p-wait','waitForRetry','safe-area-inset-top','max-width:650px'])assert.ok(css.includes(term));
 assert.ok(!css.includes('.home-menu'));
 assert.ok(Buffer.byteLength(css)<10000);
 const script=await readFile('production/entry.js');
 const digest=createHash('sha256').update(script).digest('base64');
 const config=JSON.parse(await readFile('vercel.json','utf8'));
 assert.ok(config.headers.flatMap(h=>h.headers).find(h=>h.key==='Content-Security-Policy').value.includes("'sha256-"+digest+"'"));
});

test('guest startup does not open a database connection',async()=>{
 let connects=0;
 const res={setHeader(){},status(code){this.code=code;return this},json(){}};
 await handler({connect(){connects++}})({method:'POST',headers:{},body:{action:'load'}},res);
 assert.equal(res.code,401);
 assert.equal(connects,0);
});

test('phone login, role-specific loads and logout with the real schema and app grants',async t=>{
 const pg=new PGlite();
 t.after(()=>pg.close());
 await pg.exec('create role yonetir_app');
 for(const file of ['schema','notifications','bank','checkout','billing'])await pg.exec(await readFile('production/'+file+'.sql','utf8'));
 await pg.exec(`insert into charges(building,unit,period,cents,due) values
   ('arslan','1','2026-12',100,'2026-12-01'),('arslan','2','2026-12',200,'2026-12-01');
   insert into attempts values('expired',1,now()-interval '1 day');
   insert into sessions values('expired',null,now()-interval '1 day');`);
 const db={release(){},query(sql,args){calls++;return pg.query(sql,args)}};
 const handle=handler({connect:async()=>db});
 let calls=0;
 async function submit(action,body={},cookie=''){
   const res={headers:{},setHeader(k,v){this.headers[k]=v},status(code){this.code=code;return this},json(data){this.data=data}};
   calls=0;
   await handle({method:'POST',headers:{cookie,'x-yonetir':'1','content-type':'application/json'},body:{action,...body}},res);
   assert.equal(res.headers['Cache-Control'],'private, no-store');
   return res;
 }
 for(const [i,kind] of ['admin','owner','tenant','family'].entries()){
   const phone='500000000'+i,password=randomUUID(),isAdmin=kind==='admin';
   await pg.query(`insert into people(building,role,kind,unit,name,phone,secret)
     values('arslan',$1,$2,$3,'Test',$4,$5)`,
     [isAdmin?'admin':'resident',isAdmin?'family':kind,isAdmin?null:'1',phone,fixtureSecret(password)]);
   await pg.exec('set role yonetir_app');
   if(isAdmin){
     assert.equal((await submit('login',{phone,password})).code,400);
     assert.equal((await submit('login',{phone,password,privacy:'outdated'})).code,400);
   }
   if(kind==='owner'){
     const wrong=await submit('login',{privacy:'2027-01-01.1',phone,password,adminEntry:true});
     assert.equal(wrong.code,401);
     assert.equal(wrong.headers['Set-Cookie'],undefined);
   }
   const login=await submit('login',{privacy:'2027-01-01.1',phone,password,adminEntry:isAdmin});
   assert.equal(login.code,200);
   assert.equal(calls,6);
   const cookie=login.headers['Set-Cookie'].split(';')[0];
   const view=await submit('load',{},cookie);
   assert.equal(view.code,200);
   assert.equal(calls,2);
   assert.match(view.headers['Server-Timing'],/^pool;dur=[0-9.]+, app;dur=[0-9.]+$/);
   assert.equal(view.data.user.kind,isAdmin?'family':kind);
   assert.equal(view.data.user.role,isAdmin?'admin':'resident');
   assert.equal(view.data.user.initial,false);
   assert.equal(view.data.user.secret,undefined);
   assert.equal(view.data.charges.length,isAdmin?2:kind==='family'?0:1);
   assert.equal(view.data.members!==undefined,isAdmin);
   assert.equal(view.data.feed.sent!==undefined,isAdmin);
   if(!isAdmin)assert.ok(view.data.charges.every(c=>c.unit==='1'));
   assert.equal((await submit('logout',{},cookie)).code,200);
   assert.equal((await submit('load',{},cookie)).code,401);
   await pg.exec('reset role');
 }
 assert.equal((await pg.query("select * from activity where action='login'")).rows.length,4);
 assert.equal((await pg.query("select * from activity where action='notice-read:2027-01-01.1'")).rows.length,4);
 assert.equal((await pg.query("select * from sessions where token='expired'")).rows.length,0);
 assert.equal((await pg.query('select * from attempts')).rows.length,1);
});

test('Turkish URLs are routable for both sessions and signed-out visitors without exposing an open catch-all',async()=>{
  const entry=await readFile('production/entry.js','utf8');
  const paths=JSON.parse(entry.match(/const paths=Object\.freeze\((\{[^;]+\})\);/)[1]);
  const config=JSON.parse(await readFile('vercel.json','utf8'));
  const portal=await readFile('production/portal.js','utf8');
  const names=[...portal.match(/^const pages=(.*);$/m)[1].matchAll(/(\w+):\[/g)].map(m=>m[1]);
  for(const key of [...names,'central','breakdown'])assert.ok(paths[key],key);
  assert.equal(paths.members,'/sakinler');
  assert.equal(new Set(Object.values(paths)).size,Object.keys(paths).length);
  const matches=(rule,path)=>new RegExp('^'+rule.source+'$').test(path);
  for(const path of Object.values(paths)){
    assert.match(path,/^\/[a-z-]*$/);
    const routes=config.rewrites.filter(rule=>matches(rule,path));
    assert.deepEqual(routes.map(rule=>rule.destination),['/welcome.html','/panel.html']);
    assert.equal(routes[0].missing[0].key,'__Host-yonetir');
    assert.ok(config.headers.some(rule=>matches(rule,path)&&rule.headers.some(h=>h.key==='Cache-Control'&&h.value.includes('no-store'))));
  }
  for(const path of ['/api/portal','/static/app.js','/bilinmeyen','/sw.js'])
    assert.ok(!config.rewrites.some(rule=>matches(rule,path)));
  assert.doesNotMatch(portal,/Davet et|Davet oluşturulmadı/i);
});

test('Technical support stays separate from building requests and replies reach the requesting account only',async t=>{
 const pg=new PGlite();
 t.after(()=>pg.close());
 await pg.exec('create role yonetir_app');
 for(const file of ['schema','notifications','bank','checkout','billing'])await pg.exec(await readFile('production/'+file+'.sql','utf8'));
 const password=randomUUID();
 await pg.query(`insert into people(building,role,name,kind,unit,phone,secret) values
  ('arslan','admin','Yetkili','family',null,'5000000000',$1),
  ('arslan','resident','Örnek A','owner','X-01','5000000001',$1),
  ('arslan','resident','Örnek B','tenant','X-01','5000000002',$1)`,[fixtureSecret(password)]);
 await pg.exec('set role yonetir_app');
 const handle=handler({connect:async()=>({query:pg.query.bind(pg),release(){}})});
 async function client(phone){
   let cookie='';
   const api=async(action,body={},expected=200)=>{
     const res={setHeader(k,v){if(k==='Set-Cookie')cookie=v.split(';')[0]},status(s){this.code=s;return this},json(data){this.data=data}};
     await handle({method:'POST',headers:{cookie,'x-yonetir':'1','content-type':'application/json'},body:{action,...body}},res);
     assert.equal(res.code,expected,action+' '+res.data?.error);
     return res.data;
   };
   await api('login',{phone,password,privacy:'2027-01-01.1',adminEntry:phone==='5000000000'});
   return api;
 }
 const admin=await client('5000000000'),owner=await client('5000000001'),other=await client('5000000002');
 const category='Bildirimler',body='Uygulamada izin ayarını göremedim.';
 await owner('request',{category:'',body},400);
 await owner('request',{category,body});
 await other('request',{body:'Asansör bakımı'});
 const manager=await admin('load');
 assert.equal(manager.requests.length,2);
 const request=manager.requests.find(row=>row.body==='[Teknik destek] '+category+'\n'+body);
 assert.ok(request);
 assert.equal(request.requester,manager.members.find(m=>m.kind==='owner').id);
 assert.ok(manager.feed.mine.some(n=>n.route==='support'&&n.topic==='request'&&!n.body.includes(body)));
 assert.ok(manager.feed.mine.some(n=>n.route==='tickets'));
 assert.equal((await other('load')).requests.length,1);
 const reply={id:request.id,reply:'Ayarlarınızı güncelleyebilirsiniz.',status:'İşlemde'};
 await owner('reply',reply,403);
 await admin('reply',reply);
 const refreshed=await owner('load');
 assert.equal(refreshed.requests.length,1);
 assert.equal(refreshed.requests[0].requester,null);
 assert.equal(refreshed.requests[0].reply,reply.reply);
 assert.equal(refreshed.requests[0].status,reply.status);
 assert.ok(refreshed.feed.mine.some(n=>n.route==='support'&&n.topic==='reply'));
 assert.equal((await other('load')).feed.mine.some(n=>n.route==='support'),false);
 await admin('reply',{...reply,status:'Tamamlandı'});
 assert.equal((await owner('load')).requests[0].status,'Tamamlandı');
 assert.equal((await admin('load')).charges.length,0);
});
