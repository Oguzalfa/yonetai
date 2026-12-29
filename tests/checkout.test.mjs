import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {result,enabled,start,reconcile} from '../lib/checkout.mjs';

const o={id:'order',charge:'charge',token:'token',cents:125000};
function answer(changes={}){
 const r={status:'success',token:o.token,price:'1250.00',paidPrice:1250,currency:'TRY',paymentStatus:'SUCCESS',paymentId:'22',
   basketId:o.id,conversationId:o.id,fraudStatus:1,itemTransactions:[{paymentTransactionId:'33',itemId:o.charge,price:1250}],...changes};
 r.signature=createHmac('sha256','local-test').update([r.paymentStatus,r.paymentId,r.currency,r.basketId,r.conversationId,+r.paidPrice,+r.price,r.token].join(':')).digest('hex');
 return r;
}
test('Hosted checkout isolates accounts, checks signature and exact settlement, ignores duplicate callbacks',async t=>{
 const env={...process.env};
 t.after(()=>{process.env=env});
 process.env={...env,VERCEL_ENV:'preview',IYZICO_SECRET_KEY:'local-test',IYZICO_API_KEY:'local'};
 assert.equal(enabled(),false);
 process.env.VERCEL_ENV='production';
 await assert.rejects(start(null,{building:'arslan',role:'resident',kind:'family'}),{status:403});
 await assert.rejects(start(async()=>[],{building:'arslan',role:'resident',kind:'tenant',unit:'12'},{id:'another'}),{status:409});
 assert.equal(result(answer(),o),'paid');
 assert.equal(result(answer({fraudStatus:0}),o),'review');
 assert.equal(result(answer({paymentStatus:'FAILURE'}),o),'failed');
 assert.throws(()=>result({...answer(),signature:'bad'},o),{status:502});
 for(const change of [{paidPrice:1249},{price:100},{basketId:'different'},{conversationId:'other'},{token:'other'},{currency:'USD'},{itemTransactions:[]}])
   assert.throws(()=>result(answer(change),o),{status:502});
 assert.equal(await reconcile(async()=>[],'unknown'),'unknown');
 assert.equal(await reconcile(async()=>[{state:'paid'}],o.token),'paid');
});
test('Checkout uses the actual debt type and cannot settle a waived charge on a late callback',async t=>{
 const env=process.env;
 t.after(()=>{process.env=env});
 process.env={...env,VERCEL_ENV:'production',IYZICO_SECRET_KEY:'local-test',IYZICO_API_KEY:'local'};
 const user={id:'resident',building:'arslan',role:'resident',kind:'tenant',unit:'A-05'};
 const body={id:o.charge,cents:o.cents,first:'Test',last:'Test',email:'test@example.org',
   identity:'10000000000',address:'Test adresi',city:'Ankara'};
 const charge={id:o.charge,period:'2027-01',cents:o.cents,charge_type:'central'};
 const writes=[];
 const q=async (sql,params)=>{
   if(sql.startsWith('select * from charges')){
     assert.match(sql,/waived_at is null/);
     assert.deepEqual(params,[o.charge,user.building,user.unit]);return [charge];
   }
   if(sql.startsWith('select phone'))return [{phone:'5000000000'}];
   if(sql.startsWith('select * from card_orders'))return [{...o,state:'released'}];
   if(sql.startsWith('select c.*'))return [charge];
   if(sql.startsWith('select state'))return [{state:'released'}];
   if(/^(insert|update)/.test(sql))writes.push(sql);
   return [];
 };
 const baskets=[];
 t.mock.method(globalThis,'fetch',async (url,options)=>{
   if(url.endsWith('/detail'))return {ok:true,json:async()=>answer()};
   const {basketItems,conversationId}=JSON.parse(options.body);
   baskets.push(basketItems[0]);
   const signature=createHmac('sha256','local-test').update(conversationId+':'+o.token).digest('hex');
   return {ok:true,json:async()=>({status:'success',conversationId,signature,token:o.token,
     paymentPageUrl:'https://cpp.iyzipay.com/?token='+o.token})};
 });
 const req={headers:{'x-real-ip':'127.0.0.1'}};
 await start(q,user,body,req);
 assert.equal(baskets[0].category1,'Merkezi sistem');
 assert.equal(baskets[0].name,'2027-01 merkezi sistem faturası');
 charge.charge_type='dues';
 t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-31T20:59:59Z')});
 await assert.rejects(start(q,user,body,req),{status:409});
 assert.equal(baskets.length,1);
 t.mock.timers.tick(1000); // January 1, midnight in Istanbul
 await start(q,user,body,req);
 assert.equal(baskets[1].category1,'Apartman aidatı');
 charge.waived_at='2027-01-02';
 writes.length=0;
 await assert.rejects(start(q,user,body,req),{status:409});
 assert.equal(baskets.length,2);
 assert.equal(await reconcile(q,o.token),'conflict');
 assert.ok(writes.some(s=>s.includes("state='conflict'")));
 assert.ok(!writes.some(s=>s.startsWith('update charges')||s.includes('card_receipts')));
});
test('A central checkout return selects the correct tab, clears filters and shows its own receipt',async()=>{
 const script=await readFile(new URL('../production/checkout.js',import.meta.url),'utf8');
 const duesView={type:'dues',month:'2026-12',status:'late',search:'B-01'};
 const dialog={querySelector:()=>({}),showModal(){}};
 const receipt={charge_type:'central',period:'2027-01',issued:'2027-01-02',number:1};
 const context={duesView,state:{page:'dues'},location:{search:''},render(){},h:String,money:String,
   data:{charges:[],central:[{id:o.charge,charge_type:'central',receipt}]},
   document:{createElement:()=>dialog,body:{append(){}}},sessionStorage:{getItem:()=>o.charge,removeItem(){}}};
 runInNewContext(script+';paymentReturn()',context);
 assert.deepEqual(duesView,{type:'central',month:'',status:'all',search:''});
 assert.match(dialog.innerHTML,/Merkezi sistem tahsilat makbuzu/);
 assert.match(dialog.innerHTML,/Fatura dönemi/);
 assert.doesNotMatch(dialog.innerHTML,/Aidat/);
});
