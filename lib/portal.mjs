import {enabled,start,checkOrder,retry} from './checkout.mjs';
import {bank} from './bank.mjs';
import {alerts,eligible,flush,inbox,inboxSQL,kinds,subscribe,daily} from './notify.mjs';
import {randomBytes,randomUUID,createHash,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import voting from '../decision-voting.js';
import rules from '../building-rules.js';
import plans from '../plans.js';
const hash=x=>createHash('sha256').update(x).digest('hex');
const token=()=>randomBytes(32).toString('base64url');
const derive=(pw,salt)=>promisify(scrypt)(pw,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
const bad=(status=400,message='Bilgileri kontrol edin.')=>{throw Object.assign(new Error(message),{status})};
const str=(v,max=160)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\0-\x08]/.test(v))bad();return v.trim()};
// A foreign number must already belong to the requested account. A manager
// can edit that record without enabling unrestricted international signups.
function phoneOf(v,existing=false){
  const raw=str(v,32).replace(/[\s()-]/g,'');
  if(existing&&/^(?:\+|00)(?:491[5-7]\d{8,9}|1[2-9]\d{2}[2-9]\d{6})$/.test(raw))return raw.replace(/^00/,'+');
  const p=raw.replace(/^(?:\+?90|0090|0)/,'');
  if(!/^5\d{9}$/.test(p))bad(400,'Geçerli bir cep telefonu girin.');
  return p;
}
// Versioned setup credentials are usable only in deployments with the first-login gate.
// Normal personal passwords and older records retain their existing encoding.
function passwordParts(encoded,setup){
  if(!encoded)return [];
  if(encoded.startsWith('shared.')||encoded.startsWith('setup.')||encoded.startsWith('private.')){
    if(!setup)return [];
    encoded=encoded.slice(encoded.indexOf('.')+1);
  }
  return encoded.split(':');
}
// Only a review identifier is sent to the manager. The new password verifier
// stays inactive until this exact pending request is approved for this building.
const pendingPrefix='review:';
// Dormant platform enrolments never count as residents or active managers.
// A platform setup has its own review namespace, outside the building's queue.
const platformReview='platform-review:';
const platformSetupSQL=`(p.role='platform' and not p.active and p.initial_password and left(p.secret,7)='shared.')`;
// Direct setup is only provisioned out of band for an inactive platform
// account. The common starter alone never enables this password change.
const privateSetupSQL=`(p.role='platform' and not p.active and p.initial_password
  and left(p.secret,8)='private.' and p.unit is null and p.deadline>clock_timestamp()
  and p.invite ~ '^platform-reset:[0-9a-f]{64}$')`;
const loginAllowedSQL=`((p.active and (p.role<>'platform' or not p.initial_password)) or ${platformSetupSQL})`;
async function passwordSecret(password){
  if(typeof password!=='string'||password.trim().length<10||password.length>128)
    bad(400,'Şifreniz 10 ile 128 karakter arasında olmalıdır.');
  const salt=token();
  return salt+':'+(await derive(password,salt)).toString('hex');
}
const votes='yonetir-decision-voting-v1',publicKey='yonetir:arslan:arslan:studio:v1:published';
const supportPrefix='[Teknik destek] ';
const supportTopics=['Giriş ve hesap','Bildirimler','Ödeme ekranı','Uygulama hatası','Diğer'];
const denied=()=>bad(401,'Telefon numarası veya şifre hatalı.');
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
const istanbulToday=(now=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'}).format(now);
// Display-only bank details, independent of checkout and bank reconciliation.
function transferFor(building){
  if(building!=='arslan')return;
  const iban=process.env.YONETIR_ARSLAN_TRANSFER_IBAN?.replace(/\s/g,'').toUpperCase();
  const holder=process.env.YONETIR_ARSLAN_TRANSFER_HOLDER?.trim();
  if(!holder||!iban||!/^TR\d{2}000100\d{16}$/.test(iban))return;
  if(BigInt(iban.slice(4)+'2927'+iban.slice(2,4))%97n!==1n)return;
  return {bank:'Ziraat Bankası',iban,holder};
}

// A report row carries no raw document, resident name, unit, or payment data.
// Only this projection may go into the private charge attachment.
const meterPrefix='billing:meter:v1:';
const reconciliationPrefix='billing:meter:reconciliation:v1:';
const reportUnit=/^[A-ZÇĞİÖŞÜ]-(?:0[1-9]|[1-9]\d{1,3})$/;

// The parser emits canonical block/door codes. Only a manager's explicit
// choice can retain extra lines outside the ledger. Never store raw PDF data.
function reconcileMeter(b,items,units,platform){
  const separate=b.meterExcluded!==undefined||b.meterExclusionConfirmed!==undefined;
  if(separate&&platform)bad(403,'Bu işlemi yalnızca bina yöneticisi yapabilir.');
  if(!separate&&b.meterTotal===undefined)return;
  const allocated=items.reduce((sum,row)=>sum+row.cents,0);
  let reportTotal=allocated;
  const excluded=[];
  if(separate){
    if(b.meterExclusionConfirmed!==true||!Array.isArray(b.meterExcluded)||!b.meterExcluded.length||
      !items.every((row,i)=>reportUnit.test(row.unit)&&row.unit===b.items[i].unit))
      bad(400,'Eşleşmeyen satırları ve daire kodlarını kontrol edin.');
    const seen=new Set(units);
    for(const row of b.meterExcluded){
      const unit=row?.unit,cents=row?.cents;
      if(typeof unit!=='string'||!reportUnit.test(unit)||seen.has(unit)||!validAmount(cents))
        bad(400,'Eşleşmeyen daire kodlarını ve tutarlarını kontrol edin.');
      seen.add(unit);
      excluded.push({unit,cents});
      reportTotal+=cents;
    }
  }
  if(!Number.isSafeInteger(reportTotal)||reportTotal!==b.meterTotal)
    bad(400,'Payölçer raporunun genel toplamı daire paylarıyla uyuşmuyor.');
  if(separate)return {period:b.period,invoiceDate:b.invoice_date,reportTotal,allocated,excluded};
}

function meterDetail(item){
  const {area,status,first,last,consumption,estimated,usage,common,service,cents}=item;
  const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999999;
  const part=n=>Number.isSafeInteger(n)&&n>=0&&n<=cents;
  if(!count(area)||!area||![first,last,consumption].every(count)||last-first!==consumption||
    !(status==='NORMAL'&&estimated===null||status==='EMSAL'&&count(estimated))||
    ![usage,common,service].every(part)||usage+common+service!==cents)
    bad(400,'Payölçer endekslerini, durumunu ve pay toplamlarını kontrol edin.');
  return {area,status,first,last,consumption,estimated,usage,common,service};
}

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
  ${arraySQL("select k,v,revision from modules where building=$1 and k not like 'access:%' and k not like 'billing:meter:%' and ($4::boolean or k=any($6::text[]))")} as stores,
  case when $4::boolean and exists(select 1 from people where id=$2 and building=$1 and role='admin')
    then (select coalesce(json_agg(v::json order by k desc),'[]'::json) from modules
      where building=$1 and k like '${reconciliationPrefix}%') end as reconciliations,
  ${arraySQL('select body,created from notices where building=$1 order by created desc')} as notices,
  ${arraySQL(billingStatusSQL)} as billing_status,
  ${arraySQL(`select unit,from_period,to_period,reason from dues_exemptions
    where building=$1 and $5::boolean and ($4::boolean or unit=$3) order by unit,from_period`)} as exemptions,
  ${arraySQL(`select id,unit,period,charge_type,to_char(invoice_date,'YYYY-MM-DD') as invoice_date,
    case when charge_type='central' then (select m.v::json from modules m where m.building=$1
      and m.k='${meterPrefix}'||charges.id::text) end as meter,
    cents::text as cents,paid,(select json_build_object('charge_type',charges.charge_type,'number',r.number::text,'building',r.building_name,'unit',r.unit,'period',r.period,'cents',r.cents,'issued',r.issued,'payment',r.payment_id) from card_receipts r where r.charge=charges.id) receipt,
    (select json_build_object('state',o.state,'resume',o.payer=$2 and o.url is not null and o.created>now()-interval '25 minutes','stale',o.created<now()-interval '24 hours','ref',case when $4::boolean then o.id end) from card_orders o where o.id=charges.checkout) card,
    exists(select 1 from card_orders o where o.charge=charges.id and o.state='conflict') and $4::boolean as disputed,to_char(due,'YYYY-MM-DD') due from charges where building=$1 and waived_at is null and $5::boolean and ($4::boolean or unit=$3) order by period desc,unit`)} as charges,
  ${arraySQL(`select r.id,r.body,r.reply,r.status,r.created,p.unit,case when $4::boolean and p.role='resident' then p.id end as requester from requests r join people p on p.id=r.person where p.building=$1 and ($4::boolean or p.id=$2) order by created desc`)} as requests,
  ${arraySQL(inboxSQL.mine)} as mine,
  case when $4 then ${arraySQL(inboxSQL.sent)} end as sent,
  case when $4 then ${arraySQL(`select id,name,unit,kind,phone,active,phone is not null and secret is not null as enrolled,
    initial_password as initial,
    (select v from modules where building=people.building and k='access:management:v1:'||people.id::text
      and v in ('pending','active')) as management,
    case when active and initial_password and left(secret,7)='shared.' and deadline>now()
      and invite like 'review:%' then split_part(invite,':',2) end as "approvalId"
    from people where building=$1 and role='resident' order by unit,name`)} end as members`;

// The portal API is same-origin. Payment callbacks use their own endpoint.
// Keep the custom header + JSON checks for clients without Fetch Metadata.
function checkPortalRequest({method,headers}){
  if(method==='GET')return;
  const type=headers['content-type'],site=headers['sec-fetch-site'];
  if(method!=='POST'||headers['x-yonetir']!=='1'||typeof type!=='string'||
    type.split(';',1)[0].trim().toLowerCase()!=='application/json')bad(403);
  if(site==='cross-site'||site==='same-site')bad(403);
  const {origin,host}=headers;
  if(origin!==undefined){
    if(typeof host!=='string'||!host)bad(403);
    // Public deployments use HTTPS. Allow HTTP only on local development hosts.
    const local=/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
    const http=local&&headers['x-forwarded-proto']==='http';
    const expected=http?'http://'+host.toLowerCase().replace(/:80$/,'')
      :'https://'+host.toLowerCase().replace(/:443$/,'');
    if(origin!==expected)bad(403);
  }
}

export async function processRequest(db,req,res){
  checkPortalRequest(req);
  return runPortalRequest(db,req,res);
}
async function runPortalRequest(db,req,res){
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
  const b=req.body||{},a=str(b.action,36),cookie=req.headers.cookie?.match(/(?:^|;\s*)__Host-yonetir=([\w-]+)/)?.[1]||'';
  const setCookie=(v,age)=>res.setHeader('Set-Cookie',`__Host-yonetir=${v}; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}`);
  async function limit(k,max){
    const row=await one(`insert into attempts values ($1,1,now()+interval '10 minutes')
      on conflict(k) do update set n=case when attempts.until_at<now() then 1 else attempts.n+1 end,
      until_at=case when attempts.until_at<now() then excluded.until_at else attempts.until_at end returning n`,[hash(k)]);
    if(row.n>max)bad(429,'Çok fazla deneme yapıldı. 10 dakika sonra tekrar deneyin.');
  }
  if(['activate','invite','firstInvite','renew'].includes(a))bad(410,'Sayfayı yenileyin ve telefon numaranızla giriş yapın.');
  if(a==='login'){
    const notice='2027-01-01.5';
    if(b.privacy!==notice)bad(400,'Giriş sayfasını yenileyin ve güncel KVKK aydınlatma metnini okuduğunuzu belirtin.');
    await limit('ip:'+(req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||req.socket?.remoteAddress||''),60);
    const phone=phoneOf(b.phone,true);
    await limit('phone:'+phone,12);
    if(typeof b.password!=='string'||b.password.length>128||!b.password)denied();
    const direct=b.setupKey!==undefined;
    if(direct&&(typeof b.setupKey!=='string'||!/^[a-zA-Z0-9_-]{43}$/.test(b.setupKey)))denied();
    const proof=direct?'platform-reset:'+hash(b.setupKey):null;
    // Apply the same proof and deadline checks to both lookup and session creation.
    const mayLogin=param=>direct?`(${privateSetupSQL} and p.invite=${param})`:loginAllowedSQL;
    // These cleanups touch independent tables. Keep both rate limits above
    // separate so their counters survive failed logins, as before.
    const row=await one(`with clean_sessions as (delete from sessions where expires<now()),
      clean_attempts as (delete from attempts where until_at<now())
      select p.id,p.secret,p.role,p.initial_password AND p.role in ('resident','platform') as setup
      from people p join buildings s on s.id=p.building
      where phone=$1 and ${mayLogin('$2')} and s.active`,direct?[phone,proof]:[phone]);
    const [salt,digest]=passwordParts(row?.secret,row?.setup);
    const result=await derive(b.password,salt||token());
    if(!digest||!timingSafeEqual(result,Buffer.from(digest,'hex')))denied();
    await db.query('begin');
    const sid=token();
    // A simultaneous reset or phone update must not create a session for
    // the previous credentials. Keep this check and session creation atomic.
    const session=await one(`with eligible as (
        select id from people p where id=$2 and secret=$5 and phone=$6 and role=$8
        and ${mayLogin('$11')} for update
      ), log_access as (insert into activity(person,action) select id,$3 from eligible),
      log_read as (insert into activity(person,action) select id,$9 from eligible),
      replaced as (delete from sessions t using eligible e where t.person=e.id and t.token=$10),
      reset_counter as (delete from attempts where k=$4 and exists(select from eligible))
      insert into sessions(token,person,expires) select $1,id,now()+$7::interval from eligible returning person`,
      [hash(sid),row.id,row.setup?'setupLogin':a,hash('phone:'+phone),row.secret,phone,row.setup?'10 minutes':'14 days',row.role,'notice-read:'+notice,cookie?hash(cookie):null,...(direct?[proof]:[])]);
    if(!session)denied();
    await db.query('commit');
    setCookie(sid,row.setup?600:1209600);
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
  const u=await one(`select p.id,p.role,p.unit,p.kind,p.name,p.building,p.initial_password as initial,s.name as site,
    p.role='resident' and p.kind='owner' and not p.initial_password and p.phone is not null
      and p.secret is not null and p.invite is null and exists(
        select 1 from modules where building=p.building and k='access:management:v1:'||p.id::text and v='active'
      ) as management,
    left(p.secret,7)='shared.' as shared,left(p.secret,8)='private.' as direct,
    (case when p.role='platform' then p.invite like 'platform-review:%' else p.invite like 'review:%' end) and p.deadline>now() as pending from sessions t
    join people p on p.id=t.person join buildings s on p.building=s.id
    where t.token=$1 and t.expires>now() and (${loginAllowedSQL} or ${privateSetupSQL}) and s.active`,[hash(cookie)]);
  if(!u)bad(401,'Oturum açın.');
  const platform=u.role==='platform',id=u.building;
  const admin=u.role==='admin'||platform;
  // Initial access only permits a password change or logout. Keep private
  // data, files, payment, inbox and write actions behind the same check.
  const setup=(platform||!admin)&&u.initial;
  // Only the existing Arslan resident roster uses direct first registration.
  // A previously submitted review remains bound to its original request.
  const residentSetup=setup&&u.role==='resident'&&id==='arslan'&&u.shared&&!u.pending;
  if(setup&&a!=='password'){
    if(a==='load'){
      if(u.shared&&u.pending){
        await q('delete from sessions where token=$1',[hash(cookie)]);
        setCookie('',0);
        return {requirePassword:true,pendingApproval:true,...(platform?{platformSetup:true}:{})};
      }
      if(platform&&u.direct)return {requirePassword:true,platformSetup:true,directSetup:true};
      if(platform)return {requirePassword:true,platformSetup:true};
      return u.shared&&!residentSetup?{requirePassword:true,managerApproval:true}:{requirePassword:true};
    }
    bad(403,'Önce kişisel şifrenizi belirleyin.');
  }
  const directSetup=platform&&setup&&u.direct;
  delete u.shared;delete u.pending;delete u.direct;
  // Existing financial and governance modules expect their admin capability.
  // System operations always require the distinct, server-resolved role.
  if(platform){u.platform=true;u.role='admin'}
  const ctx={role:u.role,tenantId:id,buildingId:id,buildingName:u.site,actorName:u.name,memberId:u.id,unit:u.unit,planCode:'PLUS',planVersion:plans.CURRENT_VERSION};
  const notify=alerts(q,id);
  if(['cardStart','cardCheck','cardRelease'].includes(a)){
    uuid(b.id);
    await limit('checkout:'+u.id,20);
    return a==='cardStart'?start(q,u,b,req):checkOrder(q,u,b);
  }
  // Return unit aggregates only on demand. Keep individual charges, people,
  // receipts, payment dates and checkout details out of the shared view.
  if(a==='unitBalances'){
    if(b.person!==u.id||!admin&&(!u.unit||!['owner','tenant'].includes(u.kind)))bad(403,'Bu listeye erişiminiz yok.');
    // Use one instant for the period and the snapshot, even across midnight.
    const now=new Date(),month=istanbulToday(now).slice(0,7);
    const units=await q(`with occupied as (
        select distinct unit from people where building=$1 and role='resident' and active and unit is not null
      ), open_charges as (
        select unit,cents,case
          when charge_type='central' then 'central'
          when period=$2 then 'dues'
          when period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' and period>$2 then 'future'
          else 'past' end as bucket
        from charges where building=$1 and paid is null and waived_at is null
      )
      select p.unit,
        coalesce(sum(c.cents) filter(where bucket='past'),0)::text as past,
        coalesce(sum(c.cents) filter(where bucket='dues'),0)::text as dues,
        coalesce(sum(c.cents) filter(where bucket='central'),0)::text as central,
        coalesce(sum(c.cents) filter(where bucket='future'),0)::text as future,
        coalesce(sum(c.cents),0)::text as cents
      from occupied p left join open_charges c on c.unit=p.unit
      group by p.unit order by p.unit`,[id,month]);
    return {units,month,asOf:now.toISOString()};
  }
  // Read-only management is a separate view. Never return an administrator
  // snapshot, resident profile, request text, receipt or file in this response.
  if(a==='managementSummary'){
    if(!u.management)bad(403,'Yönetim erişiminiz yok.');
    const month=b.period;
    if(typeof month!=='string'||!monthPattern.test(month))bad();
    const {ledger,units,open_requests,expenses,periods}=await one(`select
      ${arraySQL(`select unit,period,charge_type,cents::text as cents,paid is not null as paid
        from charges where building=$1 and waived_at is null and
        (period=$2 or (period ~ '^20[0-9]{2}-(0[1-9]|1[0-2])-devir$' and left(period,7)<$2 and charge_type='dues'))`)} as ledger,
      ${arraySQL(`select distinct p.unit,exists(select 1 from dues_exemptions e where e.building=$1 and e.unit=p.unit
        and e.from_period<=$2 and (e.to_period is null or e.to_period>=$2)) as exempt
        from people p where p.building=$1 and p.active and p.role='resident'`)} as units,
      (select count(*)::int from requests r join people p on r.person=p.id where p.building=$1 and r.status<>'Tamamlandı') as open_requests,
      (select v from modules where building=$1 and k='yonetir-governance-v1') as expenses,
      array(select distinct period from charges where building=$1 and waived_at is null) as periods`,[id,month]);
    const byUnit=new Map(units.map(({unit,exempt})=>[unit,{unit,status:exempt?'waived':'empty',dues:0,carry:0,central:0}]));
    let billed=0,collected=0,cost=null;
    for(const item of ledger){
      const {unit,paid}=item,cents=Number(item.cents);
      if(!byUnit.has(unit))byUnit.set(unit,{unit,status:'empty',dues:0,carry:0,central:0});
      const row=byUnit.get(unit);
      if(item.period!==month){if(!paid)row.carry+=cents}
      else if(item.charge_type==='central'){if(!paid)row.central+=cents}
      else{
        billed+=cents;
        if(paid)collected+=cents;else row.dues+=cents;
        row.status=paid?'paid':'due';
      }
    }
    const months=new Set(periods.filter(p=>monthPattern.test(p)));
    if(expenses){
      const items=JSON.parse(expenses).expenses;
      for(const e of items){
        if(e.tenantId!==id||e.buildingId!==id||!monthPattern.test(e.period))continue;
        months.add(e.period);
        if(e.period===month&&Number.isSafeInteger(e.amountCents)&&e.amountCents>0)cost=(cost||0)+e.amountCents;
      }
    }
    const rows=Array.from(byUnit.values()).sort((a,b)=>a.unit.localeCompare(b.unit,'tr',{numeric:true}));
    return {month,billed,collected,cost,rows,periods:[...months],openRequests:open_requests};
  }
  if(a==='bankPreview'||a==='bankHistory')return bank(q,u,b,ctx);
  if(a==='feed')return inbox(q,u);
  if(a==='read'){
    if(!await one('update inbox set seen=coalesce(seen,now()) where person=$1 and publication=$2 returning id',[u.id,uuid(b.id)]))bad(403);
    return {ok:true};
  }
  if(a==='homeScreen'||a==='subscribe'||a==='unsubscribe'){
    if(a==='unsubscribe'){await subscribe(q,u,b);return {ok:true}}
    // The session owns the event. A stale tab must never attribute a launch
    // to a new user. An install prompt or an instruction view is not a launch.
    if(a==='homeScreen'){
      if(b.person!==u.id)bad(403);
      if(b.event!=='opened'&&b.event!=='installed')bad();
    }
    const action=a==='subscribe'?'pushActivated':b.event==='opened'?'homeOpened':'homeInstalled';
    await db.query('begin');
    // Serialize the first observation for this account and recheck the
    // authenticated session after any pending contact or password reset.
    const owner=await one(`select has_table_privilege('activity','SELECT') as readable
      from people p where p.id=$1 and p.building=$2 and p.active and not p.initial_password
      and exists(select 1 from sessions where person=p.id and token=$3 and expires>now())
      for update of p`,[u.id,id,hash(cookie)]);
    if(!owner)bad(401,'Oturum açın.');
    if(a==='subscribe')await subscribe(q,u,b);
    // One observation per type, no device identifiers or stream of launches.
    // Older installations may only have insert access to the audit table.
    if(owner.readable)await q(`insert into activity(person,action)
      select $1::uuid,$2::text where not exists(
        select 1 from activity where person=$1 and action=$2 and id>coalesce(
          (select max(id) from activity where person=$1 and action='accountReassigned'),0)
      )`,[u.id,action]);
    await db.query('commit');
    return {ok:true};
  }
  if(a==='load'){
    const finance=admin||['owner','tenant'].includes(u.kind);
    const {stores,notices,charges:entries,exemptions,billing_status:billingStatus,requests,mine,sent,members,reconciliations}=await one(snapshotSQL,
      [id,u.id,u.unit,admin,finance,['yonetir-annual-plan-v1',rules.STORAGE_KEY,votes,publicKey]]);
    const modules=Object.fromEntries(stores.map(r=>[r.k,r]));
    // Preserve the pre-existing shape of manual invoices and dues.
    for(const entry of entries)if(entry.meter==null)delete entry.meter;
    const charges=entries.filter(c=>c.charge_type==='dues');
    const central=entries.filter(c=>c.charge_type==='central');
    const base={cards:enabled()&&id==='arslan',user:u,notices,charges,central,exemptions,billingStatus,requests,feed:admin?{mine,sent}:{mine},pushKey:process.env.YONETIR_PUSH_PUBLIC};
    if(finance&&(admin||u.unit)){
      const transfer=transferFor(id);
      if(transfer)base.transfer=transfer;
    }
    if(platform){
      const {can_read}=await one("select has_table_privilege('activity','SELECT') as can_read");
      // Use one bounded projection for this building. Only the platform
      // snapshot receives these columns. No subscription URLs, keys or tokens.
      const history=can_read?`with scoped as (
        select a.person,a.id,a.action,a.at_time,
          max(a.id) filter(where a.action='accountReassigned') over(partition by a.person) as prior
        from activity a join people owner on owner.id=a.person
        where owner.building=$1 and a.action in ('accountReassigned','login','homeInstalled','homeOpened','pushActivated')
      ), history as (
        select person,max(at_time) filter(where action='login') as "lastLogin",
          min(at_time) filter(where action='homeInstalled') as "homeInstalledAt",
          min(at_time) filter(where action='homeOpened') as "homeOpenedAt",
          min(at_time) filter(where action='pushActivated') as "pushActivatedAt"
        from scoped where id>coalesce(prior,0) group by person
      )`:'';
      const observation=can_read?'true as "loginKnown",h."lastLogin",h."homeInstalledAt",h."homeOpenedAt",h."pushActivatedAt"':
        'false as "loginKnown",null as "lastLogin",null as "homeInstalledAt",null as "homeOpenedAt",null as "pushActivatedAt"';
      const accounts=await q(`${history}
        select p.id,p.name,p.unit,p.kind,p.role,p.active,p.phone,p.initial_password as initial,
          p.phone is not null and p.secret is not null as enrolled, ${observation},
          (select count(*)::int from devices d where d.person=p.id) as "pushDevices",
          case when p.active and not p.initial_password and p.phone is not null and p.secret is not null
            then (select count(*)::int from sessions t where t.person=p.id and t.expires>now())
            else 0 end as sessions
        from people p ${can_read?'left join history h on h.person=p.id':''}
        where p.building=$1 order by p.role,p.unit,p.name`,[id]);
      const manager=accounts.find(p=>p.role==='admin');
      const system={asOf:new Date().toISOString(),sites:[{id,name:u.site,active:true}],accounts,
        manager:manager?{name:manager.name,phone:manager.phone,active:manager.active}:null,
        openSupport:requests.filter(t=>t.body.startsWith(supportPrefix)&&t.status!=='Tamamlandı').length};
      return {...base,members,modules,system};
    }
    if(admin)return {...base,members,modules,meterReconciliations:reconciliations};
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
    if(!current?.secret)denied();
    const [oldSalt,expected]=passwordParts(current.secret,setup);
    if(!expected)denied();
    if(typeof b.password!=='string'||b.password.length<10||b.password.length>128)bad();
    if(typeof b.old!=='string'||b.old.length>128||!timingSafeEqual(await derive(b.old,oldSalt),Buffer.from(expected,'hex')))bad(400,'Mevcut şifre hatalı.');
    if(b.password.trim()===b.old.trim())bad(400,'Yeni şifreniz mevcut şifrenizden farklı olmalıdır.');
    if(platform&&b.password.trim().length<15)bad(400,'Sistem hesabı için en az 15 karakterli bir şifre seçin.');
    const secret=await passwordSecret(b.password);
    await db.query('begin');
    if(current.secret.startsWith('shared.')&&!residentSetup){
      if(!setup)denied();
      if(platform){
        // Only the request originator gets the non-secret lookup reference.
        // Activation requires out-of-band confirmation, never a portal call.
        const reference=randomBytes(6).toString('hex').toUpperCase();
        const review=platformReview+reference+':'+secret;
        if(!await one(`update people p set invite=$1,deadline=now()+interval '24 hours'
          where p.id=$2 and p.secret=$3 and ${platformSetupSQL}
          and (p.invite is null or (p.invite like 'platform-review:%' and p.deadline<=now()))
          and exists(select 1 from sessions where person=$2 and token=$4 and expires>now()) returning p.id`,
          [review,u.id,current.secret,hash(cookie)]))conflict();
        await q('delete from sessions where person=$1',[u.id]);
        await q("insert into activity(person,action) values($1,'platformSetupRequested')",[u.id]);
        await db.query('commit');
        setCookie('',0);
        return {ok:true,pendingApproval:true,platformSetup:true,reference};
      }
      const pending=pendingPrefix+randomUUID()+':'+secret;
      // A second starter session cannot replace a pending password. Never
      // upgrade a setup session, even the one that originated the request.
      if(!await one(`update people set invite=$1,deadline=now()+interval '24 hours'
        where id=$2 and secret=$3 and active and initial_password and role='resident'
        and (invite is null or invite not like 'review:%' or deadline is null or deadline<=now())
        and exists(select 1 from sessions where person=$2 and token=$4 and expires>now()) returning id`,
        [pending,u.id,current.secret,hash(cookie)]))conflict();
      await q('delete from sessions where person=$1',[u.id]);
      await q("insert into activity(person,action) values($1,'requestFirstLogin')",[u.id]);
      await db.query('commit');
      setCookie('',0);
      return {ok:true,pendingApproval:true};
    }
    if(residentSetup){
      // The login already matched the normalized phone and the stored starter.
      // Consume it once, on that same active resident, without granting any role.
      if(!await one(`update people p set secret=$1,initial_password=false,invite=null,deadline=null
        where p.id=$2 and p.building=$3 and p.role='resident' and p.active and p.initial_password
        and p.phone is not null and p.unit is not null and p.secret=$4 and left(p.secret,7)='shared.'
        and (p.invite is null or (p.invite like 'review:%' and p.deadline<=clock_timestamp()))
        and exists(select 1 from buildings where id=p.building and active)
        and exists(select 1 from sessions where person=p.id and token=$5 and expires>clock_timestamp())
        returning p.id`,[secret,u.id,id,current.secret,hash(cookie)]))conflict();
      await q(`update modules set v='pending',revision=revision+1
        where building=$1 and k='access:management:v1:'||$2::uuid::text and v='active'`,[id,u.id]);
      await q('delete from devices where person=$1',[u.id]);
      await q("insert into activity(person,action) values($1,'residentRegistered')",[u.id]);
    }else if(directSetup){
      // Only the current reset and live, short-lived setup session may consume it.
      // The update, invalidation of all setup sessions and issue of a new session
      // are atomic. The shared-review path above can never activate an account.
      if(!await one(`update people p set secret=$1,active=true,initial_password=false,invite=null,deadline=null
        where p.id=$2 and p.secret=$3 and ${privateSetupSQL}
        and exists(select 1 from sessions where person=p.id and token=$4 and expires>clock_timestamp())
        returning p.id`,[secret,u.id,current.secret,hash(cookie)]))conflict();
      await q("insert into activity(person,action) values($1,'platformActivated')",[u.id]);
    }else if(!await one(`update people set secret=$1,initial_password=false,invite=null,deadline=null
      where id=$2 and secret=$3 and active and initial_password=$4 and
      left(secret,7)<>'shared.' and
      exists(select 1 from sessions where person=$2 and token=$5 and expires>now()) returning id`,
      [secret,u.id,current.secret,u.initial,hash(cookie)]))conflict();
    // A setup cookie must not remain valid after the change, even on another device.
    const fresh=setup?token():null;
    if(setup){
      await q('delete from sessions where person=$1',[u.id]);
      await q("insert into sessions(token,person,expires) values($1,$2,now()+interval '14 days')",[hash(fresh),u.id]);
      await q("insert into activity(person,action) values($1,'login')",[u.id]);
    }else await q('delete from sessions where person=$1 and token<>$2',[u.id,hash(cookie)]);
    await q("insert into activity(person,action) values($1,'password')",[u.id]);
    await db.query('commit');
    if(setup)setCookie(fresh,1209600);
    return {ok:true};
  }
  await db.query('begin');
  // Never transfer a management assignment to a replacement resident. The
  // access namespace is private and cannot be written by generic module saves.
  const revokeManagement=person=>q(`update modules set v='revoked',revision=revision+1
    where building=$1 and k='access:management:v1:'||$2::uuid::text and v in ('pending','active')`,[id,person]);
  let output={ok:true};
  if(a==='endSessions'){
    if(!platform||!await one(`select id from people where building=$1 and id=$2 and role in ('resident','admin') for update`,[id,uuid(b.id)]))bad(403,'Bu işlem için yetkiniz yok.');
    const stopped=await q('delete from sessions where person=$1 returning expires>now() as live',[b.id]);
    await q("insert into activity(person,action) values($1,'sessionsEndedByPlatform')",[b.id]);
    output.ended=stopped.filter(t=>t.live).length;
  }else if(a==='bankCommit'){
    output=await bank(q,u,b,ctx);
  }else if(a==='approveManagement'){
    // This can only confirm an independently assigned read-only role.
    // It cannot create a role or approve another person's password.
    if(!admin||u.management||b.confirmManagement!==true)bad(403);
    const person=uuid(b.id);
    if(person===u.id)bad(403);
    if(!await one(`select id from people where id=$1 and building=$2 and active and role='resident'
      and kind='owner' and not initial_password and phone is not null and secret is not null
      and invite is null for update`,[person,id]))conflict();
    if(!await one(`update modules set v='active',revision=revision+1
      where building=$1 and k='access:management:v1:'||$2::uuid::text and v='pending'
      returning revision`,[id,person]))conflict();
    await q("insert into activity(person,action) values($1,'managementActivated')",[person]);
  }else if(a==='revokeManagement'){
    if(!admin)bad(403);
    const person=uuid(b.id);
    if(!await one("select id from people where id=$1 and building=$2 and role='resident' for update",[person,id]))conflict();
    await revokeManagement(person);
    await q("insert into activity(person,action) values($1,'managementRevoked')",[person]);
  }else if(a==='firstDecision'){
    if(!admin)bad(403);
    const person=uuid(b.id),approvalId=uuid(b.approvalId);
    if(b.decision!=='approve'&&b.decision!=='reject')bad();
    const approved=b.decision==='approve';
    const request=await one(`select invite from people where building=$1 and id=$2 and active and role='resident'
      and initial_password and left(secret,7)='shared.' and phone is not null
      and deadline>now() and invite like 'review:%' and split_part(invite,':',2)=$3 for update`,
      [id,person,approvalId]);
    if(!request)conflict();
    const verifier=request.invite.slice((pendingPrefix+approvalId+':').length);
    if(!/^[A-Za-z0-9_-]{43}:[a-f0-9]{128}$/.test(verifier))conflict();
    if(approved){
      // Elevated access needs explicit acknowledgement in the primary
      // manager's approval dialog, including when an older tab is open.
      const assigned=await one(`select v from modules where building=$1 and k='access:management:v1:'||$2::uuid::text
        and v='pending' for update`,[id,person]);
      if(!!assigned!==(b.confirmManagement===true))conflict();
      if(assigned){
        if(u.management||u.id===person)bad(403);
        await q(`update modules set v='active',revision=revision+1 where building=$1 and k='access:management:v1:'||$2::uuid::text`,[id,person]);
        await q("insert into activity(person,action) values($1,'managementActivated')",[person]);
      }
      await q('update people set secret=$1,initial_password=false,invite=null,deadline=null where id=$2',[verifier,person]);
      await q('delete from devices where person=$1',[person]);
    }else await q('update people set invite=null,deadline=null where id=$1',[person]);
    await q('delete from sessions where person=$1',[person]);
    await q('insert into activity(person,action) values($1,$2)',[person,approved?'firstLoginApproved':'firstLoginRejected']);
  }else if(a==='addResident'){
    if(!kinds.includes(b.kind))bad();
    const secret='setup.'+await passwordSecret(b.password);
    await q(`insert into people(building,role,name,phone,unit,kind,secret,initial_password)
      values($1,'resident',$2,$3,$4,$5,$6,true)`,[id,str(b.name,90),phoneOf(b.phone),str(b.unit,32).toLocaleUpperCase('tr'),b.kind,secret]);
  }else if(a==='contact'){
    // Contact corrections are limited to accounts without a personal password.
    const name=str(b.name,90),phone=phoneOf(b.phone,true);
    const row=await one(`update people set name=$1,phone=$2,invite=null,deadline=null
      where id=$3 and building=$4 and role='resident' and active and (secret is null or initial_password)
        and phone is not distinct from $5 and name=$6 and (left($2,1)<>'+' or phone=$2) returning id`,
      [name,phone,uuid(b.id),id,b.previousPhone?phoneOf(b.previousPhone,true):null,str(b.previousName,90)]);
    if(!row)conflict();
    if(name!==b.previousName||!b.previousPhone||phone!==phoneOf(b.previousPhone,true))await revokeManagement(row.id);
    if(!b.previousPhone||phone!==phoneOf(b.previousPhone,true)){
      await q("insert into activity(person,action) values($1,'accountReassigned')",[row.id]);
      await q('delete from devices where person=$1',[row.id]);
      await q('delete from sessions where person=$1',[row.id]);
    }
  }else if(a==='resetResident'){
    const secret='setup.'+await passwordSecret(b.password);
    const row=await one(`update people set secret=$1,initial_password=true,invite=null,deadline=null,active=true
      where building=$2 and id=$3 and role='resident' and phone is not null returning id`,[secret,id,uuid(b.id)]);
    if(!row)conflict();
    await revokeManagement(row.id);
    await q('delete from devices where person=$1',[row.id]);
    await q('delete from sessions where person=$1',[row.id]);
  }else if(a==='disable'){
    const row=await one("update people set active=false,initial_password=false,invite=null,deadline=null,secret=null where building=$1 and id=$2 and role='resident' returning id",[id,uuid(b.id)]);
    if(!row)bad();
    await revokeManagement(row.id);
    await q('delete from sessions where person=$1',[row.id]);
    await q('delete from devices where person=$1',[row.id]);
  }else if(a==='kind'){
    if(!kinds.includes(b.kind)||!await one("update people set kind=$1 where id=$2 and building=$3 and role='resident' returning id",[b.kind,uuid(b.id),id]))bad();
    if(b.kind!=='owner')await revokeManagement(b.id);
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
    const units=new Set(),details=new Map();
    const report=b.meterTotal!==undefined;
    const items=b.items.map(item=>{
      const unit=str(item?.unit,32);
      if(units.has(unit)||!validAmount(item.cents))bad(400,'Daireleri birer kez ve pozitif tutarla girin.');
      units.add(unit);
      if(report)details.set(unit,meterDetail(item));
      else if(item.usage!==undefined||item.consumption!==undefined)bad(400,'Payölçer raporunun genel toplamı eksik.');
      return {unit,cents:item.cents};
    });
    const reconciliation=reconcileMeter(b,items,units,platform);
    // The server owns the deadline, including year ends and leap days.
    // A stale, unknown or already billed unit rolls back the whole allocation.
    const rows=await q(`insert into charges(building,unit,period,cents,due,charge_type,invoice_date)
      select $1,i.unit,$2,i.cents,$3::date+2,'central',$3::date
      from jsonb_to_recordset($4::jsonb) as i(unit text,cents bigint)
      where exists(select 1 from people p where p.building=$1 and p.unit=i.unit and p.active and p.role='resident')
        and (not $5::boolean or (select count(distinct unit) from people
          where building=$1 and active and role='resident')=jsonb_array_length($4::jsonb))
        and (not $6::boolean or not exists(select 1 from charges
          where building=$1 and period=$2 and charge_type='central'))
      order by i.unit on conflict do nothing returning id,unit,to_char(due,'YYYY-MM-DD') as due`,
      [id,b.period,b.invoice_date,JSON.stringify(items),report,!!reconciliation]);
    if(rows.length!==items.length)bad(409,'Bazı daireler aktif değil veya bu dönemin faturası zaten var. Hiçbir kayıt eklenmedi.');
    if(report){
      // Charge ids come only from this transaction. A duplicate aborts the batch.
      const meters=Object.fromEntries(rows.map(row=>[row.id,details.get(row.unit)]));
      await q(`insert into modules(building,k,v,revision)
        select $1,'${meterPrefix}'||key,value,1 from json_each_text($2::json)`,[id,JSON.stringify(meters)]);
      // Every active unit matched a unique item in the INSERT. The disjoint
      // excluded set cannot contain an active unit, even after a roster change.
      if(reconciliation)await q('insert into modules(building,k,v,revision) values($1,$2,$3,1)',
        [id,reconciliationPrefix+b.period,JSON.stringify(reconciliation)]);
    }
    output.count=rows.length;
    output.due=rows[0].due;
    const body=b.period+' · Fatura kesimi '+b.invoice_date+' · Son ödeme '+output.due;
    for(const row of rows)await notify.send('charge','Merkezi sistem faturası',body,'dues',
      p=>p.role==='resident'&&['owner','tenant'].includes(p.kind)&&p.unit===row.unit,row.id);
  }else if(a==='paid'){
    if(!await one('update charges set paid=now() where building=$1 and id=$2 and waived_at is null and paid is null and checkout is null returning id',[id,uuid(b.id)]))conflict();
  }else if(a==='request'){
    const technical=b.category!==undefined;
    if(technical&&!supportTopics.includes(b.category))bad(400,'Teknik destek konusunu seçin.');
    const message=str(b.body,technical?1700:1800);
    if(!technical&&message.startsWith(supportPrefix))bad(400,'Uygulama sorunları için Teknik destek bölümünü kullanın.');
    const body=technical?supportPrefix+b.category+'\n'+message:message;
    await q('insert into requests(person,body) values($1,$2)',[u.id,body]);
    if(technical)await notify.send('request','Yeni teknik destek talebi','İncelenmeyi bekleyen bir uygulama sorunu var.','support',p=>(p.role==='admin'||p.role==='platform')&&p.id!==u.id);
    else await notify.send('request','Yeni talep','Daire '+u.unit+' bir talep oluşturdu.','tickets',p=>p.role==='admin');
  }else if(a==='reply'){
    if(!['İşlemde','Tamamlandı'].includes(b.status))bad();
    const ticket=await one('update requests set reply=$1,status=$2 where id=$3 and person in (select id from people where building=$4) returning person,body',[str(b.reply,1800),b.status,uuid(b.id),id]);
    if(!ticket)bad();
    const technical=ticket.body.startsWith(supportPrefix);
    await notify.send('reply',technical?'Teknik destek talebinize yanıt var':'Talebinize yanıt var',b.status,technical?'support':'tickets',p=>p.id===ticket.person&&p.id!==u.id);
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
    res.setHeader('Vary','Sec-Fetch-Site, Origin');
    let db;
    try{
      if(req.method==='POST'&&req.body?.action==='load'&&!/(?:^|;\s*)__Host-yonetir=[\w-]+/.test(req.headers.cookie||''))bad(401,'Oturum açın.');
      checkPortalRequest(req);
      const started=performance.now();
      db=await pool.connect();
      const connected=performance.now();
      const result=await runPortalRequest(db,req,res);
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
