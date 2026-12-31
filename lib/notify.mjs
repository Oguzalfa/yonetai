import push from 'web-push';
import voting from '../decision-voting.js';
import rules from '../building-rules.js';
import plans from '../plans.js';
const fail=message=>{throw Object.assign(Error(message),{status:400})};
export const kinds=['owner','tenant','proxy','family'];
export const voteKey=voting.STORAGE_KEY;
// A charge publication stores the UUID, a reminder appends the local date.
// Keep historical inbox entries, but re-check current ownership and balance
// before scheduling or retrying payment notifications.
const paymentSource=`c.building=a.building and c.id::text=split_part(a.source,':',1)`;
const paymentRecipient=`p.building=c.building and p.role='resident' and p.kind in ('owner','tenant') and p.unit=c.unit`;
const paymentOpen=`c.paid is null and c.waived_at is null and c.checkout is null`;
const deliverable=`(a.topic not in ('charge','due') or exists (
  select 1 from charges c where ${paymentSource} and ${paymentRecipient} and ${paymentOpen}))`;
export function eligible(person,proposal){
  if(!person||!person.active||!person.enrolled||person.role!=='resident')return false;
  const row=proposal.roster.find(x=>x.memberId===person.id);
  return !!row&&person.kind===row.capacity&&['owner','proxy'].includes(person.kind)&&
    row.unit.trim().toLocaleUpperCase('tr')===person.unit&&voting.eligibleRows(proposal).includes(row);
}
export function alerts(q,building){
  let members;
  async function people(){
    return members??=await q('select id,role,kind,unit,active,phone is not null and secret is not null as enrolled from people where active and building=$1',[building]);
  }
  async function dispatch(id,again=false){
    await q(`insert into deliveries(receipt,endpoint)
       select i.id,d.endpoint from inbox i join devices d on i.person=d.person
       join people p on p.id=i.person join publications a on a.id=i.publication
       where a.id=$1 and p.active and not a.closed and ${deliverable} and ($2::boolean=false or
       case when a.topic='vote' then i.voted is null else i.seen is null end)`,[id,again]);
  }
  async function send(topic,title,body,route,filter,source=null,ends=null){
    const recipients=(await people()).filter(filter||((p)=>p.role==='resident'));
    if(!recipients.length)return 0;
    const [n]=await q(`insert into publications(building,topic,title,body,route,source,ends) values($1,$2,$3,$4,$5,$6,$7) on conflict do nothing returning id`,[building,topic,title,body,route,source,ends]);
    if(!n)return 0;
    await q('insert into inbox(publication,person) select $1,unnest($2::uuid[])',[n.id,recipients.map(p=>p.id)]);
    await dispatch(n.id);
    return recipients.length;
  }
  async function remind(id){
    const [r]=await q(`update publications a set reminded=now() where id=$1 and building=$2 and not closed
      and (a.topic not in ('charge','due') or exists (select 1 from charges c where ${paymentSource} and ${paymentOpen}))
      and (ends is null or ends>now()) and (reminded is null or reminded<now()-interval '6 hours') returning id`,[id,building]);
    if(!r)fail('Kayıt hatırlatmaya uygun değil veya son 6 saat içinde hatırlatma yapıldı.');
    await dispatch(id,true);
  }
  async function change(k,old,next,b,ctx){
    const owners=p=>p.role==='resident'&&['owner','proxy'].includes(p.kind);
    if(k===voteKey){
      voting.validateStore(next);
      for(const r of next.proposals){
        const prior=old?.proposals.find(x=>x.id===r.id);
        const allowed=p=>eligible(p,r);
        if(r.status==='open'&&prior?.status!=='open'){
          const list=await people();
          for(const row of voting.eligibleRows(r)){
            if(!allowed(list.find(p=>p.id===row.memberId)))fail('Daire ve hesap sıfatı eşleşmiyor.');
          }
          let ends=null;
          if(b.ends){
            ends=new Date(b.ends+'T09:00:00+03:00');
            if(!Number.isFinite(+ends)||+ends<=Date.now())fail('İleri bir kapanış tarihi seçin.');
          }
          await send('vote','Yeni oylama · '+r.fields.title,r.fields.description,'decisions',allowed,r.id,ends);
        }
        if(prior?.status==='open'&&r.status!=='open'){
          await q("update publications set closed=true where building=$1 and topic='vote' and source=$2",[building,r.id]);
          const m=voting.summarize(r).online;
          await send('result','Oylama kapandı · '+r.fields.title,`Katılım ${m.voted}/${m.eligible} · Kabul ${m.yes} · Ret ${m.no} · Çekimser ${m.abstain}. Bu sonuç uygulama görüşlerini gösterir.`,'decisions',allowed,r.id);
        }
        if(r.minutes&&!prior?.minutes)await send('decision','Kurul kararı · '+r.fields.title,r.minutes.decisionText,'decisions',p=>owners(p)&&r.roster.some(x=>x.unit.trim().toLocaleUpperCase('tr')===p.unit&&x.capacity===p.kind&&x.memberId===p.id),r.id);
      }
    }else if(k==='yonetir-governance-v1'){
      for(const m of next.meetings){
        const prev=old?.meetings.find(x=>x.id===m.id);
        if(!prev)await send('meeting','Toplantı · '+m.title,m.date+' · '+m.agenda,'alerts',owners,m.id);
        if(m.bookReference&&!prev?.bookReference)await send('decision','Karar defteri · '+m.title,m.agenda,'alerts',owners,m.id);
      }
    }else if(k==='yonetir-annual-plan-v1'){
      for(const w of next.works)if(w.published&&!old?.works.some(o=>o.id===w.id&&o.version===w.version))
        await send('plan','İş planı · '+w.title,w.date+' · İş planı güncellendi.','annual',null,w.id+':'+w.version);
    }else if(k===rules.STORAGE_KEY){
      for(const r of rules.select(next,ctx).rules)if(r.published&&!old?.rules.some(x=>x.id===r.id&&x.publications.length===next.rules.find(t=>t.id===r.id).publications.length))
        await send('rule','Apartman kuralı yayımlandı','Güncel kuralı inceleyin.','rules',null,r.id+':'+r.publishedContentVersion);
      for(const i of next.incidents){
        const before=old?.incidents.find(x=>x.id===i.id);
        if(!before||before.sharedWarnings.length<i.sharedWarnings.length)
          await send('incident','Dairenize bildirim','Ayrıntılar apartman kurallarında.','rules',p=>p.unit===i.unit,i.id+':'+i.version);
      }
    }else if(k.endsWith(':studio:v1:published')&&next)
      await send('report','Gider dağılımı yayımlandı',next.period+' dönemi giderlerini inceleyebilirsiniz.','studio');
  }
  return {send,change,remind,dispatch};
}
// Reuse the same recipient filters for initial load and inbox refresh.
export const inboxSQL={
  mine:`select a.id,a.topic,a.route,a.title,a.body,a.source,a.ends,a.closed,a.created,i.seen,i.voted
    from publications a join inbox i on a.id=i.publication where a.building=$1 and i.person=$2
    and (a.topic not in ('charge','due') or exists (select 1 from charges c join people p on p.id=i.person
      where ${paymentSource} and ${paymentRecipient} and c.waived_at is null))
    order by a.created desc limit 150`,
  sent:`select a.id,a.topic,a.title,a.body,a.created,a.closed,a.ends,a.reminded,
    json_agg(json_build_object('name',p.name,'unit',p.unit,'kind',p.kind,'active',p.active,'seen',i.seen,'voted',i.voted,'received',i.received,'accepted',i.accepted,'device',exists(select 1 from devices d where d.person=p.id)) order by p.unit,p.name) as recipients
    from publications a join inbox i on a.id=i.publication join people p on p.id=i.person
    where a.building=$1 and p.role='resident' group by a.id order by a.created desc limit 150`
};
export async function inbox(q,u){
  const mine=await q(inboxSQL.mine,[u.building,u.id]);
  if(u.role!=='admin')return {mine};
  const sent=await q(inboxSQL.sent,[u.building]);
  return {mine,sent};
}
export async function subscribe(q,u,b){
  const sub=b.subscription;
  let url;
  try{url=new URL(sub.endpoint)}catch{fail('Geçersiz cihaz.')}
  const hosts=['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','wns2-par02p.notify.windows.com'];
  if(url.protocol!=='https:'||url.port||url.username||url.password||url.href!==sub.endpoint||url.href.length>1500||
    !(hosts.includes(url.hostname)||url.hostname.endsWith('.push.apple.com')||url.hostname.endsWith('.notify.windows.com')))fail('Telefonun bildirim hizmeti desteklenmiyor.');
  if(b.action==='unsubscribe'){
    await q('delete from devices where endpoint=$1 and person=$2',[url.href,u.id]);return;
  }
  if(!/^[\w-]{86,90}$/.test(sub.keys?.p256dh)||!/^[\w-]{22,24}$/.test(sub.keys?.auth))fail('Bildirim anahtarı geçersiz.');
  await q(`insert into devices(endpoint,person,subscription) values($1,$2,$3)
    on conflict(endpoint) do update set person=excluded.person,subscription=excluded.subscription`,[url.href,u.id,JSON.stringify({endpoint:url.href,keys:sub.keys})]);
}
export async function flush(q){
  const publicKey=process.env.YONETIR_PUSH_PUBLIC,privateKey=process.env.YONETIR_PUSH_PRIVATE;
  if(!publicKey||!privateKey)return;
  const jobs=await q(`with picked as (
    select d.id from deliveries d join inbox i on d.receipt=i.id join devices v on d.endpoint=v.endpoint and v.person=i.person
    join people p on p.id=i.person join publications a on a.id=i.publication
    where not d.done and d.tries<4 and d.retry<=now() and p.active and not a.closed and ${deliverable} and (a.ends is null or a.ends>now())
    order by d.retry limit 40 for update of d skip locked
  ) update deliveries d set tries=tries+1,retry=now()+interval '5 minutes'
  from picked j,devices v,inbox i,publications a where d.id=j.id and v.endpoint=d.endpoint and i.id=d.receipt and i.person=v.person and i.publication=a.id
  returning d.id,d.receipt,v.subscription,a.id as publication,a.topic`);
  await Promise.allSettled(jobs.map(async job=>{
    try{
      const payload=JSON.stringify({id:job.publication,topic:job.topic,receipt:job.receipt});
      await push.sendNotification(job.subscription,payload,{TTL:86400,timeout:4500,urgency:'high',vapidDetails:{subject:'https://yonetai.vercel.app',publicKey,privateKey}});
      await q('update deliveries set done=true where id=$1',[job.id]);
      await q('update inbox set accepted=coalesce(accepted,now()) where id=$1',[job.receipt]);
    }catch(e){
      if([404,410].includes(e.statusCode))await q('delete from devices where endpoint=$1',[job.subscription.endpoint]);
    }
  }));
  return jobs.length;
}
export async function daily(q){
  const building='arslan',a=alerts(q,building);
  const due=await q(`select id,unit,period,charge_type,to_char(due,'DD.MM.YYYY') as deadline,
    to_char(now() at time zone 'Europe/Istanbul','YYYY-MM-DD') as today
    from charges c where building=$1 and ${paymentOpen}
    and c.period <> '2026-12-devir' and due in ((now() at time zone 'Europe/Istanbul')::date+1,(now() at time zone 'Europe/Istanbul')::date-1)`,[building]);
  for(const r of due)await a.send('due',r.charge_type==='central'?'Merkezi sistem ödeme hatırlatması':'Aidat hatırlatması',
    r.period+' dönemi · Son ödeme '+r.deadline+'. Ödeme durumunuzu kontrol edin.','dues',
    p=>p.role==='resident'&&['owner','tenant'].includes(p.kind)&&p.unit===r.unit,r.id+':'+r.today);
  const rows=await q(`select id,source,ends<=now() as overdue from publications where topic='vote' and not closed and building=$1 and ends<now()+interval '25 hours' for update`,[building]);
  for(const r of rows){
    if(!r.overdue){if((await q("update publications set reminded=now() where id=$1 and (reminded is null or reminded<now()-interval '6 hours') returning id",[r.id])).length)await a.dispatch(r.id,true);continue;}
    const [mod]=await q('select v from modules where building=$1 and k=$2 for update',[building,voteKey]);
    const old=JSON.parse(mod.v),p=old.proposals.find(x=>x.id===r.source);
    if(!p||p.status!=='open')continue;
    const ctx={tenantId:building,buildingId:building,buildingName:'Arslan Apartmanı',role:'admin',actorName:'Zamanlanmış kapanış',planCode:'PLUS',planVersion:plans.CURRENT_VERSION};
    const next=voting.apply(old,ctx,{type:'proposal.close',id:p.id,version:p.version});
    await q('update modules set v=$1,revision=revision+1 where building=$2 and k=$3',[JSON.stringify(next),building,voteKey]);
    await a.change(voteKey,old,next,{},ctx);
  }
}
