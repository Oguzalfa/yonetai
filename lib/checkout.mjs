import {createHmac,randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import {isIP} from 'node:net';
const stop=(status,message)=>{throw Object.assign(new Error(message),{status})};
const invalid=()=>stop(502,'Ödeme yanıtı doğrulanamadı. Ödediyseniz tekrar ödeme yapmayın.');
const pending=()=>stop(409,'Kart işlemi sonuçlanmadı. Ödeme durumunu kontrol edin.');
export const enabled=()=>!!(process.env.IYZICO_API_KEY?.trim()&&process.env.IYZICO_SECRET_KEY?.trim()&&process.env.VERCEL_ENV==='production');
const sign=s=>createHmac('sha256',process.env.IYZICO_SECRET_KEY).update(s).digest('hex');
function signed(r,vals){
 const mac=sign(vals.join(':'));
 return typeof r.signature==='string'&&/^[0-9a-f]{64}$/.test(r.signature)&&timingSafeEqual(Buffer.from(mac),Buffer.from(r.signature));
}
async function post(path,payload){
 const body=JSON.stringify({locale:'tr',...payload});
 const rnd=Date.now()+randomBytes(12).toString('hex');
 const auth='apiKey:'+process.env.IYZICO_API_KEY+'&randomKey:'+rnd+'&signature:'+sign(rnd+path+body);
 const response=await fetch('https://api.iyzipay.com'+path,{method:'POST',redirect:'error',
  headers:{'content-type':'application/json','x-iyzi-rnd':rnd,Authorization:'IYZWSv2 '+Buffer.from(auth).toString('base64')},
  body,signal:AbortSignal.timeout(9000)});
 if(!response.ok)invalid();
 return response.json();
}
function buyerInfo(b,u,phone,req){
 const clean=(s,max=100)=>typeof s==='string'&&s.trim().length<=max?s.trim():'';
 const email=clean(b.email),identityNumber=clean(b.identity),city=clean(b.city),address=clean(b.address,240);
 const name=clean(b.first),surname=clean(b.last);
 const ip=req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||req.socket?.remoteAddress;
 if(!name||!surname||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||!city||address.length<5||!/^[1-9]\d{10}$/.test(identityNumber)||!/^(?:5\d{9}|\+491[5-7]\d{8,9})$/.test(phone)||!isIP(ip))stop(400,'Ödeme ve iletişim bilgilerini kontrol edin.');
 const country='Turkey';
 return {buyer:{id:u.id,name,surname,identityNumber,email,gsmNumber:phone.startsWith('+')?phone:'+90'+phone,registrationAddress:address,city,country,ip},
   billingAddress:{address,contactName:name+' '+surname,city,country}};
}
export async function start(q,u,b,req){
 if(!enabled()||u.building!=='arslan')stop(503,'Kartla ödeme henüz etkin değil.');
 if(u.role!=='resident'||!['owner','tenant'].includes(u.kind))stop(403,'Ödeme yetkiniz yok.');
 await q('begin');
 const [c]=await q('select * from charges where id=$1 and building=$2 and unit=$3 and paid is null and waived_at is null for update',[b.id,u.building,u.unit]);
 if(!c||c.waived_at||c.card_url||Number(c.cents)!==b.cents)stop(409,'Borç kaydı değişti. Sayfayı yenileyin.');
 if(c.charge_type==='dues'&&c.period==='2027-01'&&!c.checkout&&
    new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'}).format(new Date())<'2027-01-01')
   stop(409,'Ocak aidatı için kartla ödeme 1 Ocak 2027’de açılacak.');
 if(c.checkout){
   const [existing]=await q("select url from card_orders where id=$1 and payer=$2 and state='open' and created>now()-interval '25 minutes'",[c.checkout,u.id]);
   if(!existing?.url)pending();
   await q('commit');return {url:existing.url};
 }
 const [p]=await q('select phone from people where id=$1',[u.id]);
 const id=randomUUID(),price=(Number(c.cents)/100).toFixed(2),central=c.charge_type==='central';
 const r=await post('/payment/iyzipos/checkoutform/initialize/auth/ecom',{
   conversationId:id,basketId:id,price,paidPrice:price,currency:'TRY',paymentGroup:'PRODUCT',enabledInstallments:[1],
   callbackUrl:(['pistyonetir.com','www.pistyonetir.com'].includes(req.headers.host)?'https://'+req.headers.host:'https://yonetai.vercel.app')+'/api/card-return',
   ...buyerInfo(b,u,p.phone,req),
   basketItems:[{id:c.id,price,name:c.period+(central?' merkezi sistem faturası':' aidatı'),
     category1:central?'Merkezi sistem':'Apartman aidatı',itemType:'VIRTUAL'}]
 });
 if(r.status!=='success'||r.conversationId!==id||!r.token||!signed(r,[id,r.token]))invalid();
 const url=new URL(r.paymentPageUrl);
 if(url.protocol!=='https:'||!['cpp.iyzipay.com','cpp.iyzico.com'].includes(url.hostname)||url.port||url.username||url.password||url.searchParams.get('token')!==r.token)invalid();
 await q('insert into card_orders(id,charge,payer,cents,token,url) values($1,$2,$3,$4,$5,$6)',[id,c.id,u.id,c.cents,r.token,url.href]);
 await q('update charges set checkout=$1 where id=$2 and waived_at is null',[id,c.id]);
 await q('commit');
 return {url:url.href};
}
export function result(r,o){
 if(r.status!=='success'||r.token!==o.token||r.conversationId!==o.id||r.basketId!==o.id||r.currency!=='TRY'||
  !signed(r,[r.paymentStatus,r.paymentId,r.currency,r.basketId,r.conversationId,+r.paidPrice,+r.price,r.token]))invalid();
 if(r.paymentStatus==='FAILURE'||r.fraudStatus===-1)return 'failed';
 const item=r.itemTransactions?.[0];
 const amount=v=>Number(v)===Number(o.cents)/100;
 if(r.paymentStatus!=='SUCCESS'||r.fraudStatus!==1)return 'review';
 if(!r.paymentId||!amount(r.price)||!amount(r.paidPrice)||r.itemTransactions?.length!==1||item?.itemId!==o.charge||!item.paymentTransactionId||!amount(item.price))invalid();
 return 'paid';
}

// A callback is only a lookup hint. The amount and destination come from the locked order.
export async function reconcile(q,token){
 if(!enabled()||typeof token!=='string'||!token||token.length>512)return 'unknown';
 const [o]=await q('select * from card_orders where token=$1',[token]);
 if(!o)return 'unknown';
 if(!['open','review','released'].includes(o.state))return o.state;
 await q('update card_orders set checked=now() where id=$1',[o.id]);
 const r=await post('/payment/iyzipos/checkoutform/auth/ecom/detail',{conversationId:o.id,token});
 if(r.status==='failure')return 'pending';
 const state=result(r,o);
 await q('begin');
 const [c]=await q('select c.*,b.name from charges c join buildings b on c.building=b.id where c.id=$1 for update of c',[o.charge]);
 const [locked]=await q('select state from card_orders where id=$1 for update',[o.id]);
 if(!['open','review','released'].includes(locked.state)){
   await q('commit');return locked.state;
 }
 if(c.checkout!==o.id||c.paid||c.waived_at||Number(c.cents)!==Number(o.cents)){
   if(state==='paid')await q("update card_orders set state='conflict',payment_id=$1,line_id=$2,url=null where id=$3",[r.paymentId,r.itemTransactions[0].paymentTransactionId,o.id]);
   await q('commit');return 'conflict';
 }
 if(state==='paid'){
   await q("update card_orders set state='paid',url=null,payment_id=$1,line_id=$2 where id=$3",[r.paymentId,r.itemTransactions[0].paymentTransactionId,o.id]);
   await q('update charges set paid=now(),checkout=null where id=$1 and waived_at is null',[c.id]);
   await q('insert into card_receipts(charge,order_id,building_name,unit,period,cents,payment_id) values($1,$2,$3,$4,$5,$6,$7)',[c.id,o.id,c.name,c.unit,c.period,o.cents,r.paymentId]);
   await q("insert into activity(person,action) values($1,'cardPaid')",[o.payer]);
 }else{
   await q('update card_orders set state=$1,url=null where id=$2',[state,o.id]);
   if(state==='failed')await q('update charges set checkout=null where id=$1 and waived_at is null',[c.id]);
 }
 await q('commit');
 return state;
}
export async function checkOrder(q,u,b){
 if(!enabled()||u.building!=='arslan')stop(503,'Kartla ödeme etkin değil.');
 const admin=u.role==='admin';
 if(!admin&&(u.role!=='resident'||!['owner','tenant'].includes(u.kind)))stop(403,'Yetkiniz yok.');
 const [o]=await q('select o.* from card_orders o join charges c on c.checkout=o.id and c.id=o.charge where c.id=$1 and c.building=$2 and c.waived_at is null and ($3::boolean or c.unit=$4)',[b.id,u.building,admin,u.unit]);
 if(!o)return {state:'refresh'};
 const state=await reconcile(q,o.token);
 if(b.action==='cardRelease'&&admin&&state==='pending'){
   await q('begin');
   const rows=await q("update charges set checkout=null where id=$1 and checkout=$2 and paid is null and waived_at is null and exists(select 1 from card_orders where id=$2 and state='open' and created<now()-interval '24 hours') returning id",[b.id,o.id]);
   if(!rows.length)pending();
   await q("update card_orders set state='released',url=null where id=$1",[o.id]);
   await q("insert into activity(person,action) values($1,'cardRelease')",[u.id]);
   await q('commit');return {state:'released'};
 }
 return {state};
}
export async function retry(q){
 if(!enabled())return;
 const rows=await q("select token from card_orders where state in ('open','review') order by checked nulls first limit 5");
 for(const o of rows)try{await reconcile(q,o.token)}catch{await q('rollback')}
}
