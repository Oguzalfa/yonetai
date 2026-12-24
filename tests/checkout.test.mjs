import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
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
