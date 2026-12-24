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
    el.innerHTML=icon('bell',21)+(n?`<b>${n>99?'99+':n}</b>`:'');
  }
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
function report(r){
  const recipients=r.recipients,ballot=r.topic==='vote',voted=recipients.filter(p=>p.voted).length;
  const read=recipients.filter(p=>p.seen).length;
  const count=recipients.filter(p=>p.received).length;
  return `<details class="n-card"><summary><small>${stamp(r.created)} · ${recipients.length} kişi</small><b>${h(r.title)}</b><span>${read} okudu · ${recipients.length-read} okumadı${ballot?' · '+voted+' oy':''}</span></summary>
    <p>${h(r.body)}</p><p>${count} cihaz alımı doğrulandı${ballot?' · Katılım %'+Math.round(voted*100/recipients.length):''}</p>
    ${r.ends?`<p>Kapanış · ${stamp(r.ends)}</p>`:''}
    ${recipients.map(x=>`<article class="n-person"><b>${h(x.unit)} · ${h(x.name)}</b><small>${labels[x.kind]} · ${!x.active?'Erişim kapalı':x.received?'Cihaza ulaştı':x.accepted?'Gönderim servisi kabul etti':x.device?'Teslim onayı yok':'Telefon izni yok'}</small>
      <span>${x.seen?'Okundu · '+stamp(x.seen):'Okunmadı'}</span>${ballot?`<span>${x.voted?'Oy verdi · '+stamp(x.voted):'Oy vermedi'}</span>`:''}</article>`).join('')}
    ${!r.closed&&(!r.ends||Date.parse(r.ends)>Date.now())&&recipients.some(x=>x.active&&x.device&&!(ballot?x.voted:x.seen))?op('remind',r.id,ballot?'Oy vermeyenlere hatırlat':'Okumayanlara hatırlat'):''}</details>`;
}
function notificationPage(){
  const tabs={mine:'Gelenler',sent:'Takip',compose:'Karar paylaş'};
  const menu=admin?`<div class="n-tabs">${Object.entries(tabs).map(([k,t])=>`<button data-feed="${k}" aria-pressed="${feedTab===k}">${t}</button>`).join('')}</div>`:'';
  let body='';
  if(feedTab==='compose'&&admin){
    const units=[...new Set(data.members.filter(x=>x.active).map(x=>x.unit))];
    body=card('Yönetim kararı',form('decision',input('title','Karar başlığı')+text('body','Paylaşılacak karar metni')+
      `<label>Alıcılar<select name="audience"><option value="owner">Kat malikleri</option><option value="all">Tüm sakinler</option><option value="tenant">Kiracılar</option><option value="proxy">Yetkili vekiller</option><option value="family">Aile üyeleri</option>${units.length?'<option value="unit">Belirli bir daire</option>':''}</select></label>
      <label class="n-unit" hidden>Daire<select name="unit">${units.map(x=>`<option>${h(x)}</option>`).join('')}</select></label><small>Seçili hesapların kutusuna kaydedilir. İzin veren telefonlara bildirim gider. Resmî tebligat veya imza yerine geçmez.</small>`,'Kararı yayımla'));
  }else if(feedTab==='sent'&&admin){
    body='<p>Okundu bilgisi, kişinin bildirimi açtığını gösterir. Cihaz alımı ve oy katılımı ayrıca izlenir.</p>'+ (feed.sent.map(report).join('')||card('Gönderim geçmişi','<p>Alıcısı olan ilk paylaşımınız burada görünecek.</p>'));
  }else{
    body=feed.mine.map(r=>`<details class="n-card ${r.seen?'':'fresh'}" data-receipt="${r.id}"><summary><small>${stamp(r.created)} · <span>${r.seen?'Okundu':'Yeni'}</span></small><b>${h(r.title)}</b></summary><p>${h(r.body)}</p>
      ${r.ends?`<p>Kapanış · ${stamp(r.ends)}</p>`:''}
      ${r.route!=='alerts'?`<button class="p-btn" data-target="${h(r.route)}" data-proposal="${h(r.source)}">${r.topic==='vote'&&!r.closed&&!r.voted?'Oylamaya git':'Ayrıntılara git'}</button>`:''}</details>`).join('')||card('Henüz bildirim yok','<p>Yeni bildirimleriniz burada görünecek.</p>');
  }
  return `<div class="n-center"><div class="h-title"><h1>Bildirimler</h1><button data-refresh-feed>Yenile</button></div>
    <section class="n-push">${pushBox()}</section>${menu}${body}</div>`;
}
async function refreshFeed(draw=false){
  try{
    await queue;feed=await api('feed');updateBadge();
    if(draw&&state.page==='alerts')render();
  }catch(err){if(err.status===401)location.reload();else if(draw)toast(err.message);}
}
document.addEventListener('toggle',async e=>{
  const el=e.target;
  if(!el.matches('details[data-receipt].fresh')||!el.open)return;
  const row=feed.mine.find(r=>r.id===el.dataset.receipt);
  try{
    await api('read',{id:row.id});row.seen=new Date().toISOString();
    el.classList.remove('fresh');el.querySelector('summary span').textContent='Okundu';updateBadge();
  }catch(err){toast(err.message)}
},true);
document.addEventListener('change',e=>{
  if(e.target.name==='audience')document.querySelector('.n-unit').hidden=e.target.value!=='unit';
});
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-push],[data-feed],[data-refresh-feed],[data-target]');
  if(!el)return;
  if(el.dataset.target){
    const dest=new URL('/',location.origin);
    if(el.dataset.target==='decisions'&&el.dataset.proposal)dest.searchParams.set('oy',el.dataset.proposal);
    dest.searchParams.set('open',String(Date.now()));dest.hash=el.dataset.target;location.assign(dest);return;
  }
  if(el.hasAttribute('data-push')){
    el.disabled=true;
    try{await allowPush()}catch{toast('Cihaz bağlanamadı. Tarayıcı iznini kontrol edin.')}finally{el.disabled=false;}
  }else{
    if(el.dataset.feed)feedTab=el.dataset.feed;
    await refreshFeed(true);
  }
});
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',()=>refreshFeed());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshFeed()});
setInterval(()=>{if(!document.hidden)refreshFeed()},60000);
