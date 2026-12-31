import {enabled,start,checkOrder,retry} from './checkout.mjs';
import {bank} from './bank.mjs';
import {alerts,eligible,flush,inbox,inboxSQL,kinds,subscribe,daily} from './notify.mjs';
import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import voting from '../decision-voting.js';
import rules from '../building-rules.js';
import plans from '../plans.js';
const hash=x=>createHash('sha256').update(x).digest('hex');
const token=()=>randomBytes(32).toString('base64url');
const code=()=>randomBytes(18).toString('hex');
const derive=(pw,salt)=>promisify(scrypt)(pw,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
const bad=(status=400,message='Bilgileri kontrol edin.')=>{throw Object.assign(new Error(message),{status})};
const str=(v,max=160)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\0-\x08]/.test(v))bad();return v.trim()};
// A foreign number must already belong to the requested account. A manager
// can edit that record without enabling unrestricted international signups.
function phoneOf(v,existing=false){
  const raw=str(v,32).replace(/[\s()-]/g,'');
  if(existing&&/^(?:\+|00)491[5-7]\d{8,9}$/.test(raw))return raw.replace(/^00/,'+');
  const p=raw.replace(/^(?:\+?90|0090|0)/,'');
  if(!/^5\d{9}$/.test(p))bad(400,'Geçerli bir cep telefonu girin.');
  return p;
}
const votes='yonetir-decision-voting-v1',publicKey='yonetir:arslan:arslan:studio:v1:published';
const denied=()=>bad(401,'Telefon, şifre veya etkinleştirme kodu geçersiz.');
const conflict=()=>bad(409,'Kayıt değişti. Sayfayı yenileyip tekrar deneyin.');
const uuid=v=>{if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v))bad();return v};
// One database round trip after authentication. Only constant SQL fragments
// are composed here. All identities and capabilities are bound parameters.
const arraySQL=sql=>`coalesce((select json_agg(row_data) from (${sql}) row_data),'[]'::json)`;
const monthPattern=/^20\d\d-(0[1-9]|1[012])$/;
function validDate(value){
  if(typeof value!=='string'||!/^20\d\d-(0[1-9]|1[012])-(0[1-9]|[12]\d|3[01])$/.test(value))return false;
  const d=new Date(value+'T00:00:00Z');
  return Number.isFinite(+d)&&d.toISOString().slice(0,10)===value;
}
const validAmount=cents=>Number.isSafeInteger(cents)&&cents>0&&cents<=1e11;
const istanbulToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'}).format(new Date());

// One bit for each active apartment and billed period. A missing unit
// allocation is debt-free. A type with no bill has no status rows at all.
// Only the separate, authorized ledger below carries private payment details.
const billingStatusSQL=`with units as (
  select distinct unit from people
  where building=$1 and role='resident' and active and $5::boolean
), periods as (
  select distinct period,charge_type from charges where building=$1 and waived_at is null
)
select p.period,u.unit,p.charge_type,
  (c.id is not null and c.waived_at is null and c.paid is null) as debtor
from units u cross join periods p
left join charges c on c.building=$1 and c.unit=u.unit and c.period=p.period and c.charge_type=p.charge_type
order by p.period desc,p.charge_type,u.unit`;
export const snapshotSQL=`select
  ${arraySQL('select k,v,revision from modules where building=$1 and ($4::boolean or k=any($6::text[]))')} as stores,
  ${arraySQL('select body,created from notices where building=$1 order by created desc')} as notices,
  ${arraySQL(billingStatusSQL)} as billing_status,
  ${arraySQL(`select unit,from_period,to_period,reason from dues_exemptions
    where building=$1 and $5::boolean and ($4::boolean or unit=$3) order by unit,from_period`)} as exemptions,
  ${arraySQL(`select id,unit,period,charge_type,to_char(invoice_date,'YYYY-MM-DD') as invoice_date,
    cents::text as cents,paid,(select json_build_object('charge_type',charges.charge_type,'number',r.number::text,'building',r.building_name,'unit',r.unit,'period',r.period,'cents',r.cents,'issued',r.issued,'payment',r.payment_id) from card_receipts r where r.charge=charges.id) receipt,
    (select json_build_object('state',o.state,'resume',o.payer=$2 and o.url is not null and o.created>now()-interval '25 minutes','stale',o.created<now()-interval '24 hours','ref',case when $4::boolean then o.id end) from card_orders o where o.id=charges.checkout) card,
    exists(select 1 from card_orders o where o.charge=charges.id and o.state='conflict') and $4::boolean as disputed,to_char(due,'YYYY-MM-DD') due from charges where building=$1 and waived_at is null and $5::boolean and ($4::boolean or unit=$3) order by period desc,unit`)} as charges,
  ${arraySQL(`select r.id,r.body,r.reply,r.status,r.created,p.unit from requests r join people p on p.id=r.person where p.building=$1 and ($4::boolean or p.id=$2) order by created desc`)} as requests,
  ${arraySQL(inboxSQL.mine)} as mine,
  case when $4 then ${arraySQL(inboxSQL.sent)} end as sent,
  case when $4 then ${arraySQL("select id,name,unit,kind,phone,active,secret is not null as enrolled,deadline from people where building=$1 and role='resident' order by unit,name")} end as members`;
export async function processRequest(db,req,res){
  const q=async(s,args=[])=>(await db.query(s,args)).rows;
  const one=async(...args)=>(await q(...args))[0];
  if(req.method==='GET'){
    if(req.query?.cron==='1'){
      if(!process.env.CRON_SECRET||req.headers.authorization!=='Bearer '+process.env.CRON_SECRET)bad(403);
      await db.query('begin');
      await daily(q);
      await db.query('commit');
      await retry(q);
      for(let i=0;i<5&&await flush(q)===40;i++){}
      return {ok:true};
    }
    const site=await one("select name from buildings where id='arslan' and active");
    if(!site)bad(503);
    return {building:site.name};
  }
  if(req.method!=='POST'||req.headers['x-yonetir']!=='1'||!req.headers['content-type']?.startsWith('application/json')||
    req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)bad(403);
  const b=req.body||{},a=str(b.action,36),cookie=req.headers.cookie?.match(/(?:^|;\s*)__Host-yonetir=([\w-]+)/)?.[1]||'';
  const setCookie=(v,age)=>res.setHeader('Set-Cookie',`__Host-yonetir=${v}; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}`);
  async function limit(k,max){
    const row=await one(`insert into attempts values ($1,1,now()+interval '10 minutes')
      on conflict(k) do update set n=case when attempts.until_at<now() then 1 else attempts.n+1 end,
      until_at=case when attempts.until_at<now() then excluded.until_at else attempts.until_at end returning n`,[hash(k)]);
    if(row.n>max)bad(429,'Çok fazla deneme yapıldı. 10 dakika sonra tekrar deneyin.');
  }
  if(a==='login'||a==='activate'){
    await limit('ip:'+(req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||req.socket?.remoteAddress||''),60);
    const phone=phoneOf(b.phone,true);
    await limit('phone:'+phone,12);
    if(typeof b.password!=='string'||b.password.length>128||!b.password)denied();
    // These cleanups touch independent tables. Keep both rate limits above
    // separate so their counters survive failed logins, as before.
    const row=await one(`with clean_sessions as (delete from sessions where expires<now()),
      clean_attempts as (delete from attempts where until_at<now())
      select p.id,p.secret from people p join buildings s on s.id=p.building
      where phone=$1 and p.active and s.active`,[phone]);
    const activate=a==='activate';
    if(activate&&b.password.length<10)bad(400,'En az 10 karakterli bir şifre seçin.');
    const salt=activate?token():row?.secret?.split(':')[0]||token();
    const result=await derive(b.password,salt);
    if(!row)denied();
    if(!activate&&(!row.secret||!timingSafeEqual(result,Buffer.from(row.secret.split(':')[1],'hex'))))denied();
    await db.query('begin');
    if(activate){
      if(!await one('update people set secret=$1,invite=null,deadline=null where id=$2 and active and invite=$3 and deadline>now() returning id',
        [salt+':'+result.toString('hex'),row.id,hash(str(b.code,100))]))denied();
      await q('delete from sessions where person=$1',[row.id]);
    }
    const sid=token();
    // One round trip, still inside the existing transaction.
    await q(`with log_access as (insert into activity(person,action) values ($2,$3)),
      reset_counter as (delete from attempts where k=$4)
      insert into sessions values($1,$2,now()+interval '14 days')`,
      [hash(sid),row.id,a,hash('phone:'+phone)]);
    await db.query('commit');
    setCookie(sid,1209600);
    return {ok:true};
  }
  if(a==='ack'){
    await q('update inbox set received=coalesce(received,now()) where id=$1',[uuid(b.receipt)]);
    return {ok:true};
  }
  if(a==='logout'){
    if(b.endpoint)await q('delete from devices where endpoint=$1 and person=(select person from sessions where token=$2)',[str(b.endpoint,1800),hash(cookie)]);
    await q('delete from sessions where token=$1',[hash(cookie)]);
    setCookie('',0);return {ok:true};
  }
  const u=await one(`select p.id,p.role,p.unit,p.kind,p.name,p.building,s.name as site from sessions t
    join people p on p.id=t.person join buildings s on p.building=s.id
    where t.token=$1 and t.expires>now() and p.active and s.active`,[hash(cookie)]);
  if(!u)bad(401,'Oturum açın.');
  const admin=u.role==='admin',id=u.building;
  const ctx={role:u.role,tenantId:id,buildingId:id,buildingName:u.site,actorName:u.name,memberId:u.id,unit:u.unit,planCode:'PLUS',planVersion:plans.CURRENT_VERSION};
  const notify=alerts(q,id);
  if(['cardStart','cardCheck','cardRelease'].includes(a)){
    uuid(b.id);
    await limit('checkout:'+u.id,20);
    return a==='cardStart'?start(q,u,b,req):checkOrder(q,u,b);
  }
  if(a==='bankPreview'||a==='bankHistory')return bank(q,u,b,ctx);
  if(a==='feed')return inbox(q,u);
  if(a==='read'){
    if(!await one('update inbox set seen=coalesce(seen,now()) where person=$1 and publication=$2 returning id',[u.id,uuid(b.id)]))bad(403);
    return {ok:true};
  }
  if(a==='subscribe'||a==='unsubscribe'){
    await subscribe(q,u,b);return {ok:true};
  }
  if(a==='load'){
    const finance=admin||['owner','tenant'].includes(u.kind);
    const {stores,notices,charges:entries,exemptions,billing_status:billingStatus,requests,mine,sent,members}=await one(snapshotSQL,
      [id,u.id,u.unit,admin,finance,['yonetir-annual-plan-v1',rules.STORAGE_KEY,votes,publicKey]]);
    const modules=Object.fromEntries(stores.map(r=>[r.k,r]));
    const charges=entries.filter(c=>c.charge_type==='dues');
    const central=entries.filter(c=>c.charge_type==='central');
    const base={cards:enabled()&&id==='arslan',user:u,notices,charges,central,exemptions,billingStatus,requests,feed:admin?{mine,sent}:{mine},pushKey:process.env.YONETIR_PUSH_PUBLIC};
    if(admin)return {...base,members,modules};
    const get=k=>modules[k]?JSON.parse(modules[k].v):null;
    const works=(get('yonetir-annual-plan-v1')?.works||[]).filter(w=>w.published&&w.buildingId===id).map(({title,date,status})=>({title,date,status}));
    const view=rules.select(get(rules.STORAGE_KEY)||rules.createStore(),ctx);
    const published=view.rules.map(({title,body,description,text})=>({title,body:body||description||text}));
    const ledger=get(votes)||voting.createEmpty();
    const ballots=voting.select(ledger,ctx).filter(row=>eligible({...u,active:true,enrolled:true},ledger.proposals.find(x=>x.id===row.id))).map(({id,version,status,fields,own})=>({id,version,status,title:fields.title,description:fields.description,choice:own.choice}));
    return {...base,works,published,incidents:view.incidents,ballots,modules:finance&&modules[publicKey]?{[publicKey]:modules[publicKey]}:{}};
  }
  if(!admin&&!['request','vote','incident','password'].includes(a))bad(403,'Bu işlem için yetkiniz yok.');
  if(a==='file'){
    const r=await one('select filename,mime,content from attachments where id=$1 and building=$2',[uuid(b.id),id]);
    if(!r)bad(404,'Dosya bulunamadı.');
    return {name:r.filename,mime:r.mime,data:r.content.toString('base64')};
  }
  if(a==='password'){
    await limit('password:'+u.id,8);
    const current=await one('select secret from people where id=$1',[u.id]);
    const [oldSalt,expected]=current.secret.split(':');
    if(typeof b.password!=='string'||b.password.length<10||b.password.length>128)bad();
    if(!timingSafeEqual(await derive(str(b.old,128),oldSalt),Buffer.from(expected,'hex')))bad(400,'Mevcut şifre hatalı.');
    const salt=token(),secret=salt+':'+(await derive(b.password,salt)).toString('hex');
    await db.query('begin');
    if(!await one('update people set secret=$1 where id=$2 and secret=$3 returning id',[secret,u.id,current.secret]))conflict();
    await q('delete from sessions where person=$1 and token<>$2',[u.id,hash(cookie)]);
    await db.query('commit');
    return {ok:true};
  }
  await db.query('begin');
  let output={ok:true};
  if(a==='bankCommit'){
    output=await bank(q,u,b,ctx);
  }else if(a==='addResident'){
    if(!kinds.includes(b.kind))bad();
    await q(`insert into people(building,role,name,phone,unit,kind)
      values($1,'resident',$2,$3,$4,$5)`,[id,str(b.name,90),phoneOf(b.phone),str(b.unit,32).toLocaleUpperCase('tr'),b.kind]);
  }else if(a==='contact'){
    // Only the manager can correct a pending resident. A contact change
    // invalidates the prior invitation and cannot redirect an active login.
    const name=str(b.name,90),phone=phoneOf(b.phone,true);
    const row=await one(`update people set name=$1,phone=$2,invite=null,deadline=null
      where id=$3 and building=$4 and role='resident' and active and secret is null
        and phone is not distinct from $5 and name=$6 and (left($2,1)<>'+' or phone=$2) returning id`,
      [name,phone,uuid(b.id),id,b.previousPhone?phoneOf(b.previousPhone,true):null,str(b.previousName,90)]);
    if(!row)conflict();
  }else if(a==='firstInvite'){
    const c=code();
    const row=await one(`update people set invite=$1,deadline=now()+interval '72 hours'
      where building=$2 and id=$3 and role='resident' and active and secret is null
        and phone=$4 and name=$5 returning id`,[hash(c),id,uuid(b.id),phoneOf(b.phone,true),str(b.name,90)]);
    if(!row)conflict();
    output.code=c;
  }else if(a==='invite'||a==='renew'){
    const c=code();
    const row=a==='invite'?await one(`insert into people(building,role,name,phone,unit,invite,deadline,kind)
      values($1,'resident',$2,$3,$4,$5,now()+interval '72 hours',$6) returning id`,[id,str(b.name,90),phoneOf(b.phone),str(b.unit,32).toLocaleUpperCase('tr'),hash(c),kinds.includes(b.kind)?b.kind:'family']):
      await one("update people set invite=$1,deadline=now()+interval '72 hours',active=true,secret=null where building=$2 and id=$3 and role='resident' and phone is not null returning id",[hash(c),id,uuid(b.id)]);
    if(!row)bad();
    await q('delete from devices where person=$1',[row.id]);
    await q('delete from sessions where person=$1',[row.id]);
    output.code=c;
  }else if(a==='disable'){
    const row=await one("update people set active=false,invite=null,secret=null where building=$1 and id=$2 and role='resident' returning id",[id,uuid(b.id)]);
    if(!row)bad();
    await q('delete from sessions where person=$1',[row.id]);
    await q('delete from devices where person=$1',[row.id]);
  }else if(a==='kind'){
    if(!kinds.includes(b.kind)||!await one("update people set kind=$1 where id=$2 and building=$3 and role='resident' returning id",[b.kind,uuid(b.id),id]))bad();
  }else if(a==='remind'){
    await notify.remind(uuid(b.id));
  }else if(a==='decision'){
    const group=str(b.audience);
    const filter=p=>p.role==='resident'&&(group==='all'||p.kind===group||group==='unit'&&p.unit===b.unit);
    output.count=await notify.send('decision',str(b.title),str(b.body,2400),'alerts',filter);
    if(!output.count)bad(400,'Bu grupta etkin sakin bulunamadı.');
  }else if(a==='charge'){
    if(!validAmount(b.cents)||typeof b.period!=='string'||!monthPattern.test(b.period)||
       !validDate(b.due)||!b.due.startsWith(b.period+'-'))bad();
    if(id==='arslan'&&b.period==='2027-01'&&b.due!=='2027-01-05')bad(400,'Ocak 2027 aidatı için son ödeme tarihi 5 Ocak 2027.');
    const unit=b.unit==null||b.unit===''?null:str(b.unit,32);
    const rows=await q(`insert into charges(building,unit,period,cents,due)
      select distinct p.building,p.unit,$2::text,$3::bigint,$4::date from people p
      where p.building=$1 and p.active and p.role='resident' and ($5::text is null or p.unit=$5)
      and not exists (select 1 from dues_exemptions e where e.building=p.building and e.unit=p.unit
        and $2>=e.from_period and (e.to_period is null or $2<=e.to_period))
      on conflict do nothing returning id,unit`,[id,b.period,b.cents,b.due,unit]);
    if(!rows.length)bad(409,'Bu dönemde muafiyet ve mevcut kayıtlar dışında aidat tanımlanacak daire yok.');
    output.count=rows.length;
    for(const row of rows)await notify.send('charge','Yeni aidat',b.period+' · Son ödeme '+b.due,'dues',p=>p.role==='resident'&&['owner','tenant'].includes(p.kind)&&p.unit===row.unit,row.id);
  }else if(a==='central'){
    if(typeof b.period!=='string'||!monthPattern.test(b.period))bad(400,'Fatura dönemini seçin.');
    if(!validDate(b.invoice_date)||b.invoice_date>istanbulToday())bad(400,'Geçerli bir fatura kesim tarihi girin. İleri tarih kullanılamaz.');
    if(!Array.isArray(b.items)||!b.items.length)bad(400,'En az bir daire için tutar girin.');
    const units=new Set();
    const items=b.items.map(item=>{
      const unit=str(item?.unit,32);
      if(units.has(unit)||!validAmount(item.cents))bad(400,'Daireleri birer kez ve pozitif tutarla girin.');
      units.add(unit);
      return {unit,cents:item.cents};
    });
    // The server owns the deadline, including year ends and leap days.
    // A stale, unknown or already billed unit rolls back the whole allocation.
    const rows=await q(`insert into charges(building,unit,period,cents,due,charge_type,invoice_date)
      select $1,i.unit,$2,i.cents,$3::date+2,'central',$3::date
      from jsonb_to_recordset($4::jsonb) as i(unit text,cents bigint)
      where exists(select 1 from people p where p.building=$1 and p.unit=i.unit and p.active and p.role='resident')
      order by i.unit on conflict do nothing returning id,unit,to_char(due,'YYYY-MM-DD') as due`,
      [id,b.period,b.invoice_date,JSON.stringify(items)]);
    if(rows.length!==items.length)bad(409,'Bazı daireler aktif değil veya bu dönemin faturası zaten var. Hiçbir kayıt eklenmedi.');
    output.count=rows.length;
    output.due=rows[0].due;
    const body=b.period+' · Fatura kesimi '+b.invoice_date+' · Son ödeme '+output.due;
    for(const row of rows)await notify.send('charge','Merkezi sistem faturası',body,'dues',
      p=>p.role==='resident'&&['owner','tenant'].includes(p.kind)&&p.unit===row.unit,row.id);
  }else if(a==='paid'){
    if(!await one('update charges set paid=now() where building=$1 and id=$2 and waived_at is null and paid is null and checkout is null returning id',[id,uuid(b.id)]))conflict();
  }else if(a==='request'){
    await q('insert into requests(person,body) values($1,$2)',[u.id,str(b.body,1800)]);
    await notify.send('request','Yeni talep','Daire '+u.unit+' bir talep oluşturdu.','tickets',p=>p.role==='admin');
  }else if(a==='reply'){
    if(!['İşlemde','Tamamlandı'].includes(b.status))bad();
    if(!await one('update requests set reply=$1,status=$2 where id=$3 and person in (select id from people where building=$4) returning id',[str(b.reply,1800),b.status,uuid(b.id),id]))bad();
    const ticket=await one('select person from requests where id=$1',[b.id]);
    await notify.send('reply','Talebinize yanıt var',b.status,'tickets',p=>p.id===ticket.person);
  }else if(a==='notice'){
    await notify.send('notice','Yeni duyuru',str(b.body,2400),'news');
    await q('insert into notices(building,body) values($1,$2)',[id,str(b.body,2400)]);
  }else if(a==='incident'&&!admin){
    const k=rules.STORAGE_KEY;
    const row=await one('select v from modules where building=$1 and k=$2 for update',[id,k]);
    if(!row)bad();
    const store=JSON.parse(row.v);
    const next=rules.apply(store,ctx,{type:'incident.reply',id:str(b.id),expectedRevision:store.revision,expectedVersion:b.version,text:str(b.body,1800),evidenceReference:''},new Date().toISOString());
    await q('update modules set v=$1,revision=revision+1 where building=$2 and k=$3',[JSON.stringify(next),id,k]);
  }else if(a==='vote'&&!admin){
    const r=await one('select v from modules where building=$1 and k=$2 for update',[id,votes]);
    if(!r)bad();
    const ledger=JSON.parse(r.v),proposal=ledger.proposals.find(p=>p.id===b.id);
    if(!proposal||!eligible({...u,active:true,enrolled:true},proposal))bad(403,'Oy yetkiniz bulunmuyor.');
    if(!await one("update inbox i set voted=now(),seen=coalesce(seen,now()) from publications a where i.publication=a.id and a.topic='vote' and a.source=$1 and i.person=$2 and not a.closed and (a.ends is null or a.ends>now()) returning i.id",[b.id,u.id]))bad(403,'Oylama sona erdi veya yetkiniz bulunmuyor.');
    const next=voting.apply(ledger,ctx,{type:'opinion.cast',id:str(b.id),version:b.version,choice:str(b.choice)});
    await q('update modules set v=$1,revision=revision+1 where building=$2 and k=$3',[JSON.stringify(next),id,votes]);
  }else if(a==='save'){
    const k=str(b.k);
    if(!/^yonetir[-:][a-zA-Z0-9:-]+$/.test(k)||typeof b.v!=='string'||b.v.length>2400000||!Number.isInteger(b.revision))bad();
    const old=await one('select v,revision from modules where building=$1 and k=$2 for update',[id,k]);
    if((old?.revision||0)!==b.revision)conflict();
    const prev=old?JSON.parse(old.v):null,next=JSON.parse(b.v);
    if(k===votes){
      for(const r of next.proposals){
        const prior=prev?.proposals.find(p=>p.id===r.id);
        if(JSON.stringify(r.opinions)!==JSON.stringify(prior?.opinions||[])||JSON.stringify(r.opinionHistory)!==JSON.stringify(prior?.opinionHistory||[]))bad(403);
        if(prior&&prior.status!=='draft'&&JSON.stringify(r.roster)!==JSON.stringify(prior.roster))bad(403);
      }
    }
    await notify.change(k,prev,next,b,ctx);
    const r=await one(`insert into modules(building,k,v,revision) values($1,$2,$3,1)
      on conflict(building,k) do update set v=excluded.v,revision=modules.revision+1 where modules.revision=$4 returning revision`,[id,k,b.v,b.revision]);
    if(!r)conflict();
    output.revision=r.revision;
  }else if(a==='upload'){
    if(!['application/pdf','image/jpeg','image/png','image/webp'].includes(b.mime))bad();
    const bytes=Buffer.from(str(b.data,4050000),'base64');
    if(bytes.length>3000000)bad();
    await q('insert into attachments values($1,$2,$3,$4,$5)',[uuid(b.id),id,str(b.name,255),b.mime,bytes]);
  }else if(a==='remove'){
    await q('delete from attachments where id=$1 and building=$2',[uuid(b.id),id]);
  }else bad();
  await q('insert into activity(person,action) values($1,$2)',[u.id,a]);
  await db.query('commit');
  return output;
}

export function handler(pool){
  return async(req,res)=>{
    res.setHeader('Cache-Control','private, no-store');
    let db;
    try{
      if(req.method==='POST'&&req.body?.action==='load'&&!/(?:^|;\s*)__Host-yonetir=[\w-]+/.test(req.headers.cookie||''))bad(401,'Oturum açın.');
      const started=performance.now();
      db=await pool.connect();
      const connected=performance.now();
      const result=await processRequest(db,req,res);
      if(['save','vote','decision','request','reply','charge','central','notice','remind','feed'].includes(req.body?.action)){
        const query=async(s,args=[])=>(await db.query(s,args)).rows;
        try{for(let i=0;i<3&&await flush(query)===40;i++){}}
        catch{console.warn('Push queue retry pending');}
      }
      if((req.method==='GET'&&!req.query?.cron)||req.body?.action==='load'){
        res.setHeader('Server-Timing',`pool;dur=${(connected-started).toFixed(1)}, app;dur=${(performance.now()-connected).toFixed(1)}`);
      }
      res.status(200).json(result);
    }catch(err){
      if(db)await db.query('rollback').catch(()=>{});
      const duplicate=err.code==='23505';
      res.status(err.status||(duplicate?409:500)).json({error:err.status?err.message:duplicate?'Bu kayıt zaten var.':'İşlem tamamlanamadı. Bilgileri ve bağlantıyı kontrol edin.'});
    }finally{db?.release();}
  };
}
