const labels={owner:'Kat maliki',tenant:'Kiracı',proxy:'Yetkili vekil',family:'Aile üyesi'};
const kindsSelect=(chosen='')=>`<label>Daireyle ilişkisi<select name="kind" required><option value="">Seçin</option>${Object.entries(labels).map(([k,v])=>`<option value="${k}" ${chosen===k?'selected':''}>${v}</option>`).join('')}</select></label>`;
let feed=data.feed,device=null,registration=null,feedTab='mine';
const initialAlert=new URLSearchParams(location.search).get('bildirim');
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
const needsInstall=ios&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches;
const supportsPush='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const stamp=t=>new Date(t).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul',dateStyle:'short',timeStyle:'short'});
function unread(){return feed.mine.filter(x=>!x.seen).length}
function updateBadge(){
  const n=unread(),el=document.querySelector('.h-bell');
  if(el){
    el.setAttribute('aria-label','Bildirimler · '+n+' okunmamış');
    el.innerHTML=miniature('alerts')+(n?`<b>${n>99?'99+':n}</b>`:'');
  }
  for(const count of document.querySelectorAll('[data-unread-number]'))count.textContent=n;
  const row=document.querySelector('[data-inbox-row]'),empty=document.querySelector('[data-tasks-empty]');
  if(row)row.hidden=!n;
  if(empty)empty.hidden=!!n;
  if(navigator.setAppBadge&&device)(n?navigator.setAppBadge(n):navigator.clearAppBadge()).catch(()=>{});
}
function pushBox(){
  if(needsInstall)return '<b>iPhone bildirimleri</b><p>Safari’de Paylaş → Ana Ekrana Ekle adımlarını izleyin. Yönetir’i simgesinden açıp giriş yapın ve bildirimlere izin verin.</p>';
  if(!supportsPush||!data.pushKey)return '<b>Bu tarayıcıda uygulama içi bildirimler açık.</b>';
  if(Notification.permission==='denied')return '<b>Telefon bildirimleri kapalı</b><p>Bu uygulama için cihaz ayarlarından bildirim iznini açın.</p>';
  return `<div><strong>${device?'Telefon bildirimleri açık':'Telefon bildirimlerini açın'}</strong><small>${device?'Bu cihaz Yönetir’e bağlı.':'Kararlar ve oylamalar için bu cihazda izin verin.'}</small></div><button class="p-btn" data-push>${device?'Kapat':'İzin ver'}</button>`;
}
async function connectDevice(){
  if(!supportsPush||needsInstall||!data.pushKey)return;
  try{
    await navigator.serviceWorker.register('/sw.js');
    registration=await navigator.serviceWorker.ready;
    const old=await registration.pushManager.getSubscription();
    if(old&&Notification.permission==='granted'){
      await api('subscribe',{subscription:old.toJSON()});
      device=old;updateBadge();
    }
    const el=document.querySelector('.n-push');if(el)el.innerHTML=pushBox();
  }catch{registration=null}
}
async function allowPush(){
  if(device){
    await api('unsubscribe',{subscription:device.toJSON()});
    await device.unsubscribe();device=null;
    navigator.clearAppBadge?.().catch(()=>{});
  }else{
    const permission=await Notification.requestPermission();
    if(permission==='granted'){
      const raw=data.pushKey.replace(/-/g,'+').replace(/_/g,'/');
      const key=Uint8Array.from(atob(raw+'='.repeat((4-raw.length%4)%4)),c=>c.charCodeAt(0));
      registration=await navigator.serviceWorker.ready;
      const next=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      await api('subscribe',{subscription:next.toJSON()});
      device=next;
    }
  }
  render();
}
const inboxKinds={
  decision:['Karar','governance'],vote:['Oylama','decisions'],result:['Sonuç','voteResult'],meeting:['Toplantı','meeting'],
  charge:['Aidat','dues'],due:['Hatırlatma','clock'],plan:['İş planı','annual'],rule:['Kural','rules'],
  incident:['Daire','incident'],notice:['Duyuru','news'],reply:['Yanıt','reply'],request:['Talep','tickets'],report:['Giderler','outflow']
};
const inboxGroups={board:['decision','vote','result','meeting'],money:['charge','due']};
let unreadOnly=false, sentGroup='all';
function inboxGroup(r){
  return Object.keys(inboxGroups).find(k=>inboxGroups[k].includes(r.topic))||'other';
}
const centralNotice=r=>['charge','due'].includes(r.topic)&&r.title.startsWith('Merkezi sistem');
function inboxSummary(r,track){
  const [kind,sign]=centralNotice(r)?['Merkezi sistem','central']:
    r.route==='support'?(r.topic==='reply'?['Teknik destek yanıtı','techReply']:['Uygulama teknik desteği','support']):
    inboxKinds[r.topic]||['Bildirim','alerts'];
  let status=r.seen?'Okundu':'Yeni',caption='';
  if(track){
    const people=r.recipients, read=people.filter(x=>x.seen).length;
    caption=people.length===1?h(people[0].unit)+' · '+h(people[0].name):people.length+' alıcı';
    status=read+'/'+people.length+' okudu';
    if(r.topic==='vote')status+=' · '+people.filter(x=>x.voted).length+' oy';
  }
  return `<summary>
    <i class="n-sign" data-topic="${h(r.topic)}">${miniature(sign)}</i>
    <span class="n-info"><small>${kind}<time>${stamp(r.created)}</time></small>
      <b>${h(r.title)}</b>${caption?`<span class="n-caption">${caption}</span>`:''}</span>
    <span class="n-state">${status}</span>${icon('chevron',17)}
  </summary>`;
}
function inboxDetail(r){
  const end=r.ends?`<small>Kapanış · ${stamp(r.ends)}</small>`:'';
  return `<div class="n-message"><p>${h(r.body)}</p>${end}</div>`;
}
function inboxItem(r){
  return `<details class="n-card ${r.seen?'':'fresh'}" data-receipt="${h(r.id)}">
    ${inboxSummary(r,false)}${inboxDetail(r)}
    ${r.route!=='alerts'?`<button class="p-btn" data-target="${h(r.route)}" ${centralNotice(r)?"data-central":""} data-proposal="${h(r.source)}">${r.topic==='vote'&&!r.closed&&!r.voted?'Oylamaya git':'Ayrıntılara git'} ${icon('arrow',16)}</button>`:''}
  </details>`;
}
function report(r){
  // Render individual delivery details only when the manager opens this report.
  return `<details class="n-card" data-report-id="${h(r.id)}">${inboxSummary(r,true)}${inboxDetail(r)}<div class="n-report"></div></details>`;
}
function inboxDelivery(x){
  if(!x.active)return 'Erişim kapalı';
  if(x.received)return 'Cihaz alımı doğrulandı';
  if(x.accepted)return 'Gönderim kabul edildi, cihaz onayı bekleniyor';
  if(x.device)return 'Cihaz alımı doğrulanmadı';
  const matches=data.members.filter(m=>m.active&&m.unit===x.unit&&m.name===x.name&&m.kind===x.kind);
  if(matches.length===1&&matches[0].enrolled===false)return 'Hesap etkinleşmedi · Bağlı cihaz yok';
  return 'Bağlı cihaz yok';
}
function inboxRecipients(r){
  const people=r.recipients, ballot=r.topic==='vote';
  const received=people.filter(p=>p.received).length;
  const canRemind=!r.closed&&(!r.ends||Date.parse(r.ends)>Date.now())&&people.some(p=>p.active&&p.device&&!(ballot?p.voted:p.seen));
  return `<div class="n-rec-head">
    <b>${received}/${people.length} cihaz alımı doğrulandı${ballot&&people.length?' · Katılım %'+Math.round(people.filter(x=>x.voted).length*100/people.length):''}</b>
    ${people.length>1?`<select data-recipient-filter aria-label="Alıcıları filtrele">
      <option value="all">Tüm alıcılar</option><option value="seen">Okuyanlar</option><option value="unseen">Okumayanlar</option>
      ${ballot?'<option value="voted">Oy verenler</option><option value="unvoted">Oy vermeyenler</option>':''}
    </select>`:''}
  </div>
  <div class="n-rec-list">
    ${people.map(p=>`<article class="n-person" data-status="${p.seen?'seen':'unseen'} ${p.voted?'voted':'unvoted'}">
      <b>${h(p.unit)} · ${h(p.name)}</b>
      <small>${labels[p.kind]||'Sakin'} · ${inboxDelivery(p)}</small>
      <span>${p.seen?'Okundu · '+stamp(p.seen):'Okunmadı'}</span>
      ${ballot?`<span>${p.voted?'Oy verdi · '+stamp(p.voted):'Oy vermedi'}</span>`:''}
    </article>`).join('')}
  </div><p role="status" hidden>Bu filtreye uygun alıcı yok.</p>
  ${canRemind?op('remind',r.id,ballot?'Oy vermeyenlere hatırlat':'Okumayanlara hatırlat'):''}`;
}
function inboxFilter(key,label,num,selected){
  return `<button type="button" data-inbox-filter="${key}" aria-pressed="${selected}">${label} <span>${num}</span></button>`;
}
function inboxList(sent){
  const rows=sent?feed.sent:feed.mine;
  if(!rows.length)return `<div class="n-empty">${icon(sent?'users':'mail',30)}
    <b>${sent?'Paylaşım geçmişi boş':'Henüz bildirim yok'}</b>
    <span>${sent?'İlk paylaşımınızdan sonra kimlerin okuduğunu burada görebilirsiniz.':'Yeni bildirimleriniz burada görünecek.'}</span></div>`;
  const filters=sent?
    Object.entries({all:'Tümü',board:'Karar ve oylama',money:'Aidatlar',other:'Diğer'}).map(([key,label])=>{
      const count=key==='all'?rows.length:rows.filter(r=>inboxGroup(r)===key).length;
      return count||sentGroup===key?inboxFilter(key,label,count,sentGroup===key):'';
    }).join(''):
    inboxFilter('all','Tümü',rows.length,!unreadOnly)+inboxFilter('unread','Okunmamış',unread(),unreadOnly);
  const visible=rows.filter(r=>sent?(sentGroup==='all'||sentGroup===inboxGroup(r)):(!unreadOnly||!r.seen));
  return `<div role="group" aria-label="Bildirim filtresi" class="n-filters">${filters}</div>
    ${sent?'<p class="n-tip">Okundu bilgisi, alıcının bildirimi açtığını gösterir. Cihaza ulaşma ve oy bilgilerini görmek için kaydı açın.</p>':''}
    ${visible.map(sent?report:inboxItem).join('')||`<div class="n-empty" role="status">${icon('check',28)}<b>${sent?'Bu grupta kayıt yok':'Okunmamış bildirim yok'}</b></div>`}`;
}
function notificationPage(){
  const tabs={mine:'Gelenler',sent:'Takip',compose:'Karar paylaş'};
  const menu=admin?`<div class="n-tabs" role="group" aria-label="Bildirim bölümleri">${Object.entries(tabs).map(([k,t])=>`<button data-feed="${k}" aria-pressed="${feedTab===k}">${t}</button>`).join('')}</div>`:'';
  let body='';
  if(feedTab==='compose'&&admin){
    const units=[...new Set(data.members.filter(x=>x.active).map(x=>x.unit))];
    body=card('Yönetim kararı',form('decision',input('title','Karar başlığı')+text('body','Paylaşılacak karar metni')+
      `<label>Alıcılar<select name="audience"><option value="owner">Kat malikleri</option><option value="all">Tüm sakinler</option><option value="tenant">Kiracılar</option><option value="proxy">Yetkili vekiller</option><option value="family">Aile üyeleri</option>${units.length?'<option value="unit">Belirli bir daire</option>':''}</select></label>
      <label class="n-unit" hidden>Daire<select name="unit">${units.map(x=>`<option>${h(x)}</option>`).join('')}</select></label><small>Seçili hesapların kutusuna kaydedilir. İzin veren telefonlara bildirim gider. Resmî tebligat veya imza yerine geçmez.</small>`,'Kararı yayımla'));
  }else body=inboxList(admin&&feedTab==='sent');
  return `<div class="n-center"><div class="h-title"><h1>Bildirimler</h1>${feedTab!=='compose'?'<button data-refresh-feed>Yenile</button>':''}</div>
    ${menu}${feedTab==='mine'?`<section class="n-push">${pushBox()}</section>`:''}
    <div class="n-list">${body}</div></div>`;
}
async function refreshFeed(draw=false){
  try{
    const tab=feedTab;
    await queue;feed=await api('feed');updateBadge();
    if(draw&&state.page==='alerts'&&feedTab===tab&&tab!=='compose')render();
  }catch(err){if(err.status===401)location.reload();else if(draw)toast(err.message);}
}
document.addEventListener('toggle',async e=>{
  const el=e.target;
  if(admin&&el.matches('details[data-report-id]')&&el.open){
    const reportRow=feed.sent.find(r=>r.id===el.dataset.reportId);
    const list=el.querySelector('.n-report');
    if(reportRow&&!list.children.length)list.innerHTML=inboxRecipients(reportRow);
    return;
  }
  if(!el.matches('details[data-receipt]'))return;
  if(!el.open){
    if(unreadOnly&&!el.classList.contains('fresh')&&el.isConnected)redrawInbox();
    return;
  }
  if(!el.classList.contains('fresh')||el.dataset.reading)return;
  const row=feed.mine.find(r=>r.id===el.dataset.receipt);
  try{
    if(!row)return;
    el.dataset.reading='1';
    if(!row.seen)await api('read',{id:row.id});
    const current=feed.mine.find(r=>r.id===row.id);
    if(current&&!current.seen)current.seen=new Date().toISOString();
    el.classList.remove('fresh');
    el.querySelector('.n-state').textContent='Okundu';
    updateBadge();
    const count=document.querySelector('[data-inbox-filter=unread] span');
    if(count)count.textContent=unread();
    if(unreadOnly&&!el.open&&el.isConnected)redrawInbox();
  }catch(err){toast(err.message)}
  finally{delete el.dataset.reading}
},true);
document.addEventListener('change',e=>{
  if(e.target.matches('[data-recipient-filter]')){
    const area=e.target.closest('.n-report'),value=e.target.value;
    for(const person of area.querySelectorAll('.n-person'))person.hidden=value!=='all'&&!person.dataset.status.split(' ').includes(value);
    area.querySelector('[role=status]').hidden=!!area.querySelector('.n-person:not([hidden])');
  }
  if(e.target.name==='audience')document.querySelector('.n-unit').hidden=e.target.value!=='unit';
});
function redrawInbox(){
  const list=document.querySelector('.n-center .n-list');
  if(!list||feedTab==='compose')return;
  list.innerHTML=inboxList(admin&&feedTab==='sent');
  list.querySelector('[data-inbox-filter][aria-pressed=true]')?.focus({preventScroll:true});
}
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-inbox-filter],[data-push],[data-feed],[data-refresh-feed],[data-target]');
  if(!el)return;
  if(el.dataset.inboxFilter){
    if(admin&&feedTab==='sent')sentGroup=el.dataset.inboxFilter;
    else unreadOnly=el.dataset.inboxFilter==='unread';
    redrawInbox();
    return;
  }
  if(el.dataset.target){
    const dest=new URL(el.hasAttribute('data-central')?paths.central:routePath(el.dataset.target),location.origin);
    if(el.dataset.target==='decisions'&&el.dataset.proposal)dest.searchParams.set('oy',el.dataset.proposal);
    dest.searchParams.set('open',String(Date.now()));location.assign(dest);return;
  }
  if(el.hasAttribute('data-push')){
    el.disabled=true;
    try{await allowPush()}catch{toast('Cihaz bağlanamadı. Tarayıcı iznini kontrol edin.')}finally{el.disabled=false;}
  }else{
    if(el.dataset.feed){
      if(feedTab===el.dataset.feed)return;
      feedTab=el.dataset.feed;
      render();
      document.querySelector('.n-tabs [aria-pressed=true]')?.focus({preventScroll:true});
      return;
    }
    await refreshFeed(true);
  }
});
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',()=>refreshFeed());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshFeed()});
setInterval(()=>{if(!document.hidden)refreshFeed()},60000);
