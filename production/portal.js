window.openYonetir=async function(host){
'use strict';
const {app,h,api,input,tel,submit,logo,data,asset,paths}=host;
const {user,modules}=data,admin=user.role==='admin',platform=admin&&user.platform===true,accounts={[user.role]:user};
const period=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'}).format(new Date()).slice(0,7);
/*ALERTS*/
window.portalMembers=Object.fromEntries([['','Hesap atanmadı'],...(data.members||[]).filter(m=>m.active&&m.enrolled&&['owner','proxy'].includes(m.kind)).map(m=>[m.id,m.unit+' · '+m.name+' · '+labels[m.kind]])]);
const empty={
  'yonetir-annual-plan-v1':{version:1,revision:0,works:[]},
  'yonetir-governance-v1':{version:1,revision:0,meetings:[],expenses:[],findings:[],events:[]},
  'yonetir-advisory-v1':{version:1,revision:0,cases:[],events:[]}
};
let queue=Promise.resolve(),pending=0,failed=false;
function toast(t){
  if(failed)return;
  const el=document.querySelector('#toast');
  el.className='toast-msg show';el.textContent=pending?'Sunucuya kaydediliyor…':t;
  clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.className='',3500);
}
function sync(k,v){
  if(!admin||failed)throw Error('Yenileyip tekrar deneyin.');
  const ends=document.querySelector('[data-ballot-end]')?.value;
  const entry=modules[k]||{revision:0};
  modules[k]=entry;
  entry.v=v;
  pending++;toast('');
  queue=queue.then(async()=>{
    if(failed)return;
    try{
      const r=await api('save',{k,v,ends,revision:entry.revision});entry.revision=r.revision;
      pending--;if(!pending)toast('Sunucuya kaydedildi.');
    }catch(e){
      failed=true;pending=0;
      document.querySelector('#toast').className='';
      const dialog=document.createElement('dialog');
      dialog.innerHTML=`<p>Değişiklik kaydedilmedi. ${h(e.message)}</p><button class="p-btn">Güncel veriyi yükle</button>`;
      dialog.oncancel=e=>e.preventDefault();dialog.querySelector('button').onclick=()=>location.reload();document.body.append(dialog);dialog.showModal();
    }
  });
}
window.addEventListener('beforeunload',e=>{if(pending){e.preventDefault();e.returnValue='';}});
window.portalStore={
  getItem:k=>modules[k]?.v??(Object.hasOwn(empty,k)?JSON.stringify(empty[k]):null),
  setItem:sync,removeItem:k=>sync(k,'null')
};
window.portalFile=async(operation,id,file)=>{
  if(operation==='get'){
    const r=await api('file',{id});
    return new File([Uint8Array.from(atob(r.data),c=>c.charCodeAt(0))],r.name,{type:r.mime});
  }
  if(operation==='delete'){await queue;if(!failed)return api('remove',{id});return;}
  if(file.size>3000000)throw Error('Dosya boyutu 3 MB sınırını aşıyor.');
  const encoded=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=no;reader.readAsDataURL(file)});
  await api('upload',{id,name:file.name,mime:file.type,data:encoded});
};
const state={role:user.role,page:'home',units:[],tickets:data.requests,modal:null,governancePeriod:period};
const premiumController={current:()=>({planCode:'PLUS',planVersion:YonetirPlans.CURRENT_VERSION})};
const residentUnitCode=()=>user.unit;
function currentUnits(){
  const today=todayISO();
  const all=new Map();
  for(const m of data.members||[])if(m.active)all.set(m.unit,{id:m.id,unit:m.unit,name:m.name,amount:0,status:'Tanımsız'});
  for(const c of data.charges)if(c.period===state.governancePeriod)all.set(c.unit,{...all.get(c.unit),id:c.id,unit:c.unit,amount:Number(c.cents)/100,date:c.due.split('-').reverse().join('.'),status:c.paid?'Ödendi':c.due<today?'Gecikti':'Bekliyor'});
  return [...all.values()];
}
function residentUnit(){return currentUnits().find(r=>r.unit===user.unit)}
// Keep controller state for the lifetime of the signed-in panel.
function deferredController(create){
  let value;
  return new Proxy({}, {get(_,key){value??=create();return value[key]}});
}
/*SHARED*/
const finance=admin||['owner','tenant'].includes(user.kind);
// Mark balances using amounts in cents, never localized labels or row positions.
const debtAttr=amount=>amount>0?' data-outstanding':'';
const overdue=r=>!r.paid&&!isOpeningBalance(r)&&r.due<todayISO();
/*BANK*/
const pages={alerts:['Bildirimler','bell'],home:[platform?'Sistem paneli':'Özet','grid'],...(platform?{building:['Bina özeti','building']}:{}),dues:['Aidatlar','wallet'],...(admin?{bank:['Banka hareketleri','credit'],members:['Sakinler','users'],expenses:['Masraf takibi','file']}:{}),tickets:['Bina talepleri','message'],support:['Uygulama teknik desteği','headset'],news:['Duyurular','bell'],annual:['Yıllık iş planı','calendar'],studio:[admin?'Yönetim Merkezi':'Aidatım nereye gidiyor?','activity'],decisions:['Oylamalar','users'],rules:['Apartman kuralları','shield'],owners:['Kat malikleri','building'],...(admin?{governance:['Kararlar ve defter','file'],paperwork:['Evrak asistanı','file'],arrears:['Aidat ve gecikme','clock'],audit:['Denetim','shield'],advisory:['Danışmanlık dosyaları','users']}:{}),account:['Hesabım','users']};
const nav=(k)=>`<button type="button" class="${state.page===k?'chosen':''}" data-go="${k}">${miniature(k,glyph(k))}${pages[k][0]}</button>`;
const card=(t,body)=>`<section class="p-card"><h2>${h(t)}</h2>${body}</section>`;
const form=(a,fields,t,id='')=>`<form class="p-form" data-api="${a}" data-id="${h(id)}">${fields}${submit(t)}<div role="alert"></div></form>`;
const list=(rows,fn)=>rows.map(r=>`<article class="p-item">${fn(r)}</article>`).join('')||'<p>Henüz kayıt yok.</p>';
const text=(n,t)=>`<label>${t}<textarea required name="${n}" maxlength="1800"></textarea></label>`;
const op=(a,id,t)=>`<button type="button" class="p-btn" data-op="${a}" data-id="${h(id)}">${h(t)}</button>`;
const day=d=>dateTR(d.slice(0,10));
const money=c=>dailyFinanceUI.money(Number(c));
const shortName=user.name.trim().split(/\s+/)[0];
const initials=user.name.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toLocaleUpperCase('tr');
const dock=platform?[['home','Sistem','grid'],['tickets','Destek','message'],['building','Bina','building'],['members','Sakinler','users']]:admin?[['home','Özet','home'],['dues','Aidatlar'],['members','Sakinler'],['tickets','Talepler','message']]:[['home','Evim','home'],['dues','Aidatım'],['tickets','Talepler','message'],['news','Duyurular']];
Object.assign(PATHS,{
uiScales:'<path d="M12 3v17M7 21h10M4 6h16M5 6l-3 8h6L5 6Zm14 0-3 8h6l-3-8ZM2 14a3 3 0 0 0 6 0m8 0a3 3 0 0 0 6 0"/>',
  uiBook:'<path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14M6 9h2m8 0h2"/>',
  uiMeeting:'<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="10" r="2"/><circle cx="19" cy="10" r="2"/><path d="M9 12a3 3 0 0 1 6 0M2 17l5-2h10l5 2-4 4H6l-4-4Z"/>',
  uiOutgoing:'<rect x="2" y="8" width="14" height="12" rx="2"/><path d="M2 12h6m-2 4h2m4-4L21 3m-7 0h7v7"/>',
  uiCalculator:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h.1m3.9 0h.1m3.9 0h.1M8 14h.1m3.9 0h.1M8 18h.1m3.9 0h.1M16 14v4"/>',
  uiAudit:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v3M7 7h6m-6 4h2"/><circle cx="15" cy="15" r="4.5"/><path d="m18.5 18.5 3 3"/>',
  uiLink:'<path d="m9 15 6-6m-4 8-2 2a4.24 4.24 0 0 1-6-6l4-4a4.24 4.24 0 0 1 5-1m1-1 2-2a4.24 4.24 0 0 1 6 6l-4 4a4.24 4.24 0 0 1-5 1"/>',
  uiInfo:'<circle cx="12" cy="12" r="9"/><path d="M12 7.5h.1M11 11h1v5h1"/>',
  uiFolder:'<path d="M2 7a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7Zm0 4h20"/>',
  uiMissing:'<path d="M4 8V5a2 2 0 0 1 2-2h8l6 6v3m0 4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7M14 3v6h6M9 14h6"/>',
  uiSignature:'<path d="M2 18c3-5 5-10 7-9 2 1-4 9-2 9 1 0 4-5 5-4s-2 4 0 4l3-2 2 2h5M13 11l1-4 5-5 3 3-5 5-4 1Z"/>',
  uiList:'<path d="M4 5h.1M8 5h12M4 12h.1M8 12h12M4 19h.1M8 19h12"/>',
  uiLock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/>',
  uiLayers:'<path d="m2 7 10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5"/>',
  uiClip:'<path d="M18 10 10 18a4.24 4.24 0 1 1-6-6l9-9a5.66 5.66 0 0 1 8 8L11 21M8 14l8-8"/>',
  uiBudget:'<ellipse cx="9" cy="6" rx="6" ry="3"/><path d="M3 6v11c0 1.7 2.7 3 6 3m6-14v3M3 11c0 1.5 2.5 3 6 3"/><circle cx="16.5" cy="16.5" r="5"/>',
  uiShare:'<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.5 10.5 7-4m-7 7 7 4"/>',
  uiNotice:'<path d="M10 20H3V4h13l4 4v3M7 8h5m-5 4h3"/><circle cx="17" cy="17" r="5"/><path d="M17 14.5v2.5m0 2.5h.1"/>',
  uiDifference:'<path d="M3 6h10m-5-4v8m4 8h9M4 20 20 4"/>',
  uiFlow:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><path d="M6.5 10v5a2.5 2.5 0 0 0 2.5 2.5h5M10 14l4 3.5-4 3.5"/>',
  uiElection:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-1a7 7 0 0 1 11-5m1 3 2.5 2.5 5-6"/>',
  uiPie:'<path d="M10 3a9 9 0 1 0 11 11H10V3Zm4-1v8h8a9 9 0 0 0-8-8Z"/>',
  uiPercent:'<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M4 20 20 4"/>',
  uiArchive:'<rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9m-10 5h4"/>',
  uiVersions:'<rect x="8" y="3" width="13" height="14" rx="2"/><path d="M4 8v11a2 2 0 0 0 2 2h10M12 8h5m-5 4h3"/>',
  uiEmpty:'<path d="M3 13 7 5h10l4 8v6H3v-6Zm0 0h6a3 3 0 0 0 6 0h6"/>',
  headset:'<path d="M3 14v-2a9 9 0 0 1 18 0v4a5 5 0 0 1-5 5h-3"/><rect x="3" y="11" width="4" height="7" rx="1.5"/><rect x="17" y="11" width="4" height="7" rx="1.5"/><path d="M11 21h2"/>',
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  settings:'<path d="m10 2-.6 2.3-2.1 1.2-2.2-.6-2 3.5 1.6 1.7v3.8l-1.6 1.7 2 3.5 2.2-.6 2.1 1.2L10 22h4l.6-2.3 2.1-1.2 2.2.6 2-3.5-1.6-1.7v-3.8l1.6-1.7-2-3.5-2.2.6-2.1-1.2L14 2z"/><circle cx="12" cy="12" r="3.25"/>',
  history:'<path d="M3 11a9 9 0 1 1 2.1 7M3 5v6h6M12 7v5l3 2"/>',
  outflow:'<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10l-7-7v7h7M8 15h8"/>',
  receipt:'<path d="M5 21V3l3 1.5L12 3l4 1.5L19 3v18l-3-1.5-4 1.5-4-1.5L5 21Z"/><path d="M9 9h6M9 13h3"/>',
  scan:'<path d="M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3m0 8v3q0 2-2 2h-3m-8 0H5q-2 0-2-2v-3M3 12h18M8 8h8m-8 8h5"/>',
  horn:'<path d="M4 9h5l11-5v16L9 15H4q-2 0-2-3t2-3ZM9 9v6M5 15l2 6h3l-1-6"/>',
  addPerson:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m3-14v6m-3-3h6"/>',
  poll:'<path d="M3 14h3L3 19v2h18v-2l-3-5h3M6 16h12M5 3h14v13H5zM9 9l2 2 4-4"/>',
  bank:'<path d="m2 8 10-5 10 5v1H2zM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20"/>',
  refresh:'<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>',
  checklist:'<rect x="5" y="5" width="15" height="16" rx="2"/><path d="M9 5V3h7v2M9 11l1.5 1.5L14 9M9 17h7"/>',
  pinboard:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h5v6H7zM15.5 9H17m-1.5 4H17"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  pen:'<path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M7 17l1-5L18 2l4 4-10 10-5 1zM15 5l4 4"/>'
});
const glyphs={home:platform?'grid':'home',news:'horn',tickets:'message',bank:'bank',expenses:'receipt',decisions:'poll',account:'profile',paperwork:'pen',governance:'copy',audit:'chart'};
const glyph=k=>glyphs[k]||pages[k][1];
// The same destination keeps its picture across the dock, directory and cards.
// Each sheet lists its cells from left to right, top to bottom.
const miniatures=new Map([['system','ym-system'],['cardpay','ym-cardpay']]);
for(const [sheet,columns,names] of [
  ['home',3,['building','dues','tickets','news','menu','central','balance','transfer','receipt']],
  ['notices',3,['alerts','meeting','voteResult','reply','techReply','incident','monthDues','units','unitStatus']],
  ['office',4,['members','support',null,'account','wallet','clock','decisions','owners',
              'studio','annual','rules','paperwork','advisory','audit','phone','governance']],
  ['finance',4,['management','messages','documents','finance','bank','expenses','arrears','breakdown',
               'overview','collected','outstanding','carry','outflow','missingFile','paid','late']],
  ['actions',4,['addResident','notice','charge','addExpense','scan','statement','payment','newRequest',
               'active','online','login','install','push','password','meterFile','readOnly']]
]){
  names.forEach((name,index)=>name&&miniatures.set(name,
    'ym-'+sheet+' ym-cell-'+index+' ym-x'+index%columns+' ym-y'+Math.floor(index/columns)));
}
function miniature(name,fallback=name,size=18){
  if(name==='home')name=platform?'system':admin?'overview':'building';
  if(name==='studio'&&!admin)name='breakdown';
  const classes=miniatures.get(name);
  return classes?'<i class="ym-mini '+classes+'" aria-hidden="true"></i>':icon(fallback,size);
}
const amountLabel=c=>(Number(c)/100).toLocaleString('tr-TR',{minimumFractionDigits:c%100?2:0,maximumFractionDigits:2})+' ₺';
// Keep the three navigation surfaces in the same order. A route can only be
// indexed if the current account can already open it.
const groups=[
  ['finance','Finans','wallet',admin?['dues','expenses','bank','arrears']:['dues','studio']],
  ['messages','İletişim','message',['tickets','news','alerts','support']],
  ['building','Yönetim','building',admin?[...(platform?['building']:[]),'members','owners','rules','annual','studio']:['decisions','rules','annual','owners']],
  ['documents','Kararlar ve evrak','copy',['decisions','governance','paperwork','audit','advisory']]
].filter(([id])=>admin||id!=='documents')
 .map(([id,title,sign,keys])=>({id,title,sign,keys:keys.filter(k=>Object.hasOwn(pages,k))}))
 .filter(group=>group.keys.length);
const groupFor=key=>groups.find(g=>g.keys.includes(key));
let lastGroup=groups[0].id;
const aliases={
  home:platform?'sistem admini kullanıcı hesapları oturumlar':'ana sayfa evim',building:'bina özeti aidat mali durum yönetim',dues:'tahsilat kartla ödeme makbuz borç hesap aidatım merkezi sistem fatura ısınma',
  expenses:'fiş oku fatura yükle gider masraf ekle',bank:'ekstre yükle excel csv eşleştirme',
  arrears:'ihtar faiz gecikme tazminatı tebligat',tickets:'destek yardım bina yönetimi arıza bildir talep ilet şikayet oluştur ortak alan asansör bakım',
  support:'yardım aplikasyon teknik destek uygulama sorunu hata bildir teknik destek giriş hesap bildirim ödeme ekranı',
  news:'ilan duyuru yaz bina panosu paylaş yayımla',alerts:'takip gelen okundu bildirim yönetim kararı paylaş gönder',
  members:'sakin ekle daire telefon kiracı malik',owners:'kurul malik vekil',
  rules:'yönetmelik mevzuat kural ihlal bildirim',annual:'yapılacak işler takvim bakım plan',
  studio:admin?'puan teklifler nakit akışı arşiv':'gider masraf dağılımı harcama',
  decisions:'anket oylama oy ver sonuçlar',governance:'toplantı tutanak defter karar',
  paperwork:'belge hazırla tutanak yazdır',audit:'denetçi kontrol',advisory:'hukuk avukat dosya',
  account:'şifremi değiştir parola profil oturum çıkış'
};
const normalizeTerm=s=>s.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').trim();
const routeIndex=new Map(Object.keys(pages).map(key=>[key,
  normalizeTerm([pages[key][0],groupFor(key)?.title,aliases[key]].join(' '))]));
const dockPage=()=>state.page==='support'?'tickets':state.page;
const compact=(k,title,sign)=>`<button type="button" data-go="${k}" class="${dockPage()===k?'chosen':''}" ${dockPage()===k?'aria-current="page"':''}>${miniature(k,sign||glyph(k),21)}<span>${title}</span></button>`;
function directoryLink(key,place,hint=''){
  const current=key===state.page&&!(place==='sheet'&&key==='dues'&&finance&&duesView.type==='central');
  const showTotal=place==='home'&&key==='dues'&&admin;
  return `<button type="button" class="dir-link${current?' chosen':''}" data-go="${key}" ${showTotal?'data-month=""':''} ${current?'aria-current="page"':''}>
    ${miniature(key,glyph(key))}<span>${h(pages[key][0])}${hint?`<small>${h(hint)}</small>`:''}</span>${place==='side'?'':icon('chevron',15)}</button>`;
}
function directoryItems(place,hints={}){
  const side=place==='side';
  const central=state.page==='dues'&&duesView.type==='central';
  const active=groupFor(state.page)?.id||lastGroup;
  return `<div class="dir-items ${place==='home'?'home-menu-items':place==='sheet'?'h-links':'side-links'}" data-place="${place}">
    ${side?directoryLink('home',place):''}
    ${groups.map(group=>`<details data-section="${group.id}" ${group.id===active?'open':''}>
      <summary>${miniature(group.id==='building'?'management':group.id,group.sign,20)}<span>${group.title}</span>${icon('down',16)}</summary>
      <div class="dir-options">${group.keys.map(key=>directoryLink(key,place,hints[key])+(key==='dues'&&finance&&place==='sheet'?`<button class="dir-link${central?' chosen':''}" ${central?'aria-current="page"':''} data-go="dues" data-charge-type="central" data-month="${h(focusMonth)}">${miniature('central')}<span>Merkezi sistem</span>${icon('chevron',15)}</button>`:'')).join('')}</div>
    </details>`).join('')}
    <div class="dir-account">${place==='sheet'?directoryLink('home',place):''}${directoryLink('account',place)}</div>
    ${side?'':'<p class="dir-empty" role="status" hidden>Bu aramayla eşleşen işlem yok.</p>'}
  </div>`;
}
function directorySearch(){
  return `<div class="dir-search">${icon('search',18)}<input type="search" placeholder="İşlem ara" aria-label="İşlem ara" autocomplete="off" enterkeyhint="search" spellcheck="false">
    <button type="button" aria-label="Aramayı temizle" data-dir-clear hidden>${icon('close',17)}</button></div>`;
}
function homeMenu(balance,score){
  const hints=admin?{
    dues:'Toplam alacak · '+amountLabel(balance)+' (tüm dönemler)',
    expenses:'Masraf ekle, fiş veya fatura yükle',bank:'Excel veya CSV ekstresi yükle',
    arrears:'Geciken aidatları ve ihtarları izle',
    studio:score==='—'?'Teklifler ve nakit akışı':'Bina puanı · '+score+'/100'
  }:{};
  return `<nav class="home-menu board-pane directory" aria-label="Tüm işlemler">
    <div class="dir-head"><h2>Tüm işlemler</h2>${directorySearch()}</div>
    ${directoryItems('home',hints)}</nav>`;
}
function expandGroup(item){
  const list=item.parentElement;
  if(item.open){
    if(getComputedStyle(list).display!=='grid')item.open=false;
    return;
  }
  for(const other of list.querySelectorAll('details'))other.open=other===item;
  lastGroup=item.dataset.section;
  // Opening a group below a long list can move its title above the sticky header.
  if(list.dataset.place==='side'||getComputedStyle(list).display==='grid')return;
  const sheet=list.closest('dialog');
  const top=(sheet||document).querySelector(sheet?'.dir-head':'.p-head').getBoundingClientRect().bottom;
  if(item.querySelector('summary').getBoundingClientRect().top<top)
    item.querySelector('summary').scrollIntoView({block:'nearest'});
}
function filterDirectory(root){
  const input=root.querySelector('input');
  const terms=normalizeTerm(input.value).split(/\s+/).filter(Boolean);
  const filtering=terms.length>0;
  const list=root.querySelector('.dir-items');
  if(filtering&&!root.classList.contains('filtering'))list.dataset.previous=list.querySelector('details[open]')?.dataset.section??'';
  root.classList.toggle('filtering',filtering);
  root.querySelector('[data-dir-clear]').hidden=!input.value;
  let found=0;
  for(const link of list.querySelectorAll('[data-go]')){
    const haystack=link.dataset.chargeType==='central'?'merkezi sistem fatura isinma':(link.dataset.go==='dues'?routeIndex.get('dues').replace('merkezi sistem fatura isinma',''):routeIndex.get(link.dataset.go));
    link.hidden=!terms.every(term=>haystack.includes(term));
    if(!link.hidden)found++;
  }
  for(const group of list.querySelectorAll('details')){
    group.hidden=!group.querySelector('button:not([hidden])');
    group.open=filtering?!group.hidden:group.dataset.section===(list.dataset.previous??lastGroup);
  }
  const account=list.querySelector('.dir-account');
  account.hidden=!account.querySelector('button:not([hidden])');
  list.querySelector('.dir-empty').hidden=found>0;
  if(root.matches('dialog'))root.scrollTop=0;
}
function directoryEvents(root){
  const input=root.querySelector('input');
  input.addEventListener('input',()=>filterDirectory(root));
  root.querySelector('[data-dir-clear]').onclick=()=>{
    input.value='';filterDirectory(root);input.focus({preventScroll:true});
  };
  root.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'&&input.value){
      e.preventDefault();root.querySelector('[data-dir-clear]').click();return;
    }
    if(e.target===input&&e.key==='Enter'){
      e.preventDefault();
      if(input.value.trim())root.querySelector('.dir-link:not([hidden])')?.click();
      return;
    }
    if(!['ArrowDown','ArrowUp'].includes(e.key)||!(e.target===input||e.target.matches('.dir-link')))return;
    const visible=[...root.querySelectorAll('.dir-link')].filter(btn=>btn.getClientRects().length);
    const index=visible.indexOf(e.target);
    e.preventDefault();
    if(e.key==='ArrowUp'&&index<=0)input.focus();
    else visible[index+(e.key==='ArrowDown'?1:-1)]?.focus();
  });
}
function menu(){
  if(document.querySelector('dialog.h-sheet[open]'))return;
  const sheet=document.createElement('dialog');
  sheet.className='h-sheet directory';
  sheet.setAttribute('aria-label','Tüm işlemler');
  sheet.innerHTML=`<div class="dir-head"><div class="h-title"><h2>Tüm işlemler</h2><button type="button" aria-label="Kapat" data-dismiss>${icon('close',21)}</button></div>
    ${directorySearch()}</div>${directoryItems('sheet')}${op('logout','','Oturumu kapat')}`;
  document.body.append(sheet);
  directoryEvents(sheet);
  sheet.addEventListener('close',()=>sheet.remove());
  sheet.addEventListener('click',e=>{
    if(e.target.closest('[data-dismiss],[data-go]'))return sheet.close();
    if(e.target===sheet){
      const box=sheet.getBoundingClientRect();
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)sheet.close();
    }
  });
  sheet.showModal();
  if(matchMedia('(min-width:851px)').matches)sheet.querySelector('input').focus();
}

// Short, separate first lines are titles. Plain text notices keep their full message.
function newsParts(entry){
  const raw=entry.body.trim();
  const [lead,...rest]=raw.split(/\n\s*\n/);
  const titled=lead.length<=100&&rest.length&&rest.join('').trim();
  const kind=lead.toLocaleLowerCase('tr');
  const [label,sign]=kind.startsWith('yönetim kararı')?['Yönetim kararı','file']:
    kind.startsWith('yapılacak işler')?['İş planı','calendar']:['Duyuru','horn'];
  return {label,sign,title:titled?lead.replace(/^(?:Yönetim kararı|Sakinlere duyuru)\s*·\s*/i,''):'',body:titled?rest.join('\n\n'):raw};
}
// A small streetscape for the building summary, drawn once. The view is decorative,
// all information about actual homes and payments is in the controls beside it.
const motionPreference=window.matchMedia?.('(prefers-reduced-motion: reduce)');
let cachedStreet;
function streetscape(light,still){
  if(cachedStreet?.light===light&&cachedStreet.still===still)return cachedStreet.markup;
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const night=light==='night',sunset=light==='evening',morning=light==='morning';
  const sky=night?['#10274c','#4c7097']:sunset?['#a6b6d2','#ffcc98']:morning?['#c4deee','#fff0cc']:['#92c8ec','#e7f4ff'];
  const sun=morning?'#ffc465':sunset?'#ff9556':'#fff8cf';
  const sunY=morning?107:sunset?126:57;
  const floor=(i,variant)=>{
    const blind=(i+variant)%3===0;
    const left=variant?10:69;
    const plant=(i+variant)%2===0;
    return `<g transform="translate(0,${i*27})">
      <path fill="#d8d8c7" d="M0 0H113V3H0z"/>
      <g fill="#214364">
        ${[10,32,72,92].map((x,k)=>`<g transform="translate(${x},5)">
          <path d="M0 0H13V${(k<2)===!!variant?20:16}H0z"/>
          <path d="M1 1H6V15H1z M7 1H12V15H7z" fill="${night?((i*3+k+variant)%5<3?'#ffd791':'#324d6b'):(i+k)%4===0?'#efbf86':'#7298a8'}"/>
          <path fill="#fffae5" opacity=".6" d="M1 1H5L1 12ZM12 1V14H10Z"/>
          ${blind&&k%2?'<path fill="#fffbeb" d="M0 0H13V5H0z"/>':''}
        </g>`).join('')}
      </g>
      <path fill="#b7ae9b" d="M7 21H25V22H7zM30 21H47V22H30zM69 21H87V22H69zM90 21H108V22H90z"/>
      <g transform="translate(${left-4},0)">
        ${plant?'<path fill="#2e6c5a" d="M25 20Q18 17 20 14T25 16Q24 9 28 10T29 17Q36 12 35 16T29 21Z"/><path fill="#bf6946" d="M24 19H32L31 24H25Z"/>':''}
        <path d="M-2 15H47V25H-2Z" fill="#284360" opacity=".22"/>
        <path stroke="#1e3953" stroke-width="1.25" fill="none" d="M-2 24V15H47V24${repeat(10,j=>`M${j*4.5+2} 15V24`)}"/>
        <path d="M-4 24H48V27H-4Z" fill="#fffcf0"/>
        <path d="M-4 27H48L44 30H1Z" fill="#2d5068" opacity=".34"/>
        ${blind?'<path d="M1 4H44L50 9H-4Z" fill="#cf7047"/><path d="M-4 9H50" stroke="#813d32" stroke-width="2"/><path d="M8 4L5 9M23 4V9M38 4L41 9" stroke="#ffd2a3" stroke-width="3"/>':''}
      </g>
    </g>`;
  };
  const block=(x,y,n,alt)=>`<g transform="translate(${x},${y})">
    <path fill="#849eab" d="M86 -10V-19H101V-5z"/>
    <path fill="#314b67" d="M84 -18H103V-21H84z"/>
    <path stroke="#324e68" d="M40 0V-27M34 -25H47M37 -22H44"/>
    <path fill="#ba6445" d="M-6 0L11 -12H128L117 0Z"/>
    <path fill="#7c4537" d="M107 -12H128L163 10L119 1Z"/>
    <path fill="${alt?'#f6dab5':'#fff3dc'}" d="M0 0H113V${n*27+35}H0Z"/>
    <path fill="#91a7b1" d="M113 0L155 9V${n*27+35}H113Z"/>
    <path fill="#476278" d="M111 0L157 9V14L111 5Z"/>
    <path fill="#fef8e7" d="M-6 0H117V3H-6Z"/>
    <path fill="#294562" d="M-6 -2H117V0H-6Z"/>
    <g transform="translate(0,3)">${repeat(n,i=>floor(i,alt))}</g>
    <path fill="${alt?'#ae6b50':'#c88561'}" d="M50 3H65V${n*27+4}H50Z"/>
    ${repeat(n,i=>`<g transform="translate(0,${i*27+10})">
      <path fill="#435e72" d="M54 0H61V13H54ZM120 3L129 5V20L120 18ZM138 7L148 9V24L138 22Z"/>
      <path stroke="#c1d7dd" stroke-width="1.2" d="M55 0V13M121 4V18M139 8V22"/>
      <path stroke="#536d7c" stroke-width=".9" d="M113 20L155 28"/>
    </g>`)}
    <g transform="translate(0,${n*27+3})">
      <path fill="#264767" d="M0 0H113V31H0Z"/>
      <path fill="#a4b5ae" d="M5 5H42V24H5ZM73 5H108V24H73Z"/>
      <path stroke="#fff7e4" stroke-width="3" d="M14 5V25M22 5V25M31 5V25M82 5V25M91 5V25M99 5V25"/>
      <path fill="#20354d" d="M43 1H72V31H43z"/>
      <path fill="#cc845c" d="M49 9H57V31H49zM58 9H66V31H58z"/>
      <path fill="#ebe6d5" d="M40 0H75V5H40z"/>
      <text x="58" y="-5" text-anchor="middle" font-size="10" fill="white" font-weight="bold">${alt?'B':'A'}</text>
    </g></g>`;
  // Each tree bends around its own roots. Nearby crowns catch the same breeze
  // a little apart, with a smaller movement for the narrow cypresses.
  const sway=(x,slender=false)=>still?'':` style="animation:wind ${slender?8.4:7.6}s ease-in-out -${(6-x/110).toFixed(2)}s infinite;--lean:${slender?1.6:2.8}deg"`;
  const tree=(x,y,k,col,tip)=>`<g transform="translate(${x},${y}) scale(${k})"><g${sway(x)}>
    <path fill="${col}" d="M1 -14C-18 -9 -25 -19 -22 -32C-35 -40 -25 -53 -18 -53C-17 -69 -5 -68 -3 -74C8 -79 20 -69 19 -57Q35 -48 23 -36Q22 -14 1 -14Z"/>
    <path fill="${tip}" d="M-21 -27Q-19 -43 -10 -40Q-14 -54 -7 -52Q-6 -65 0 -64Q6 -74 14 -68Q3 -83 -9 -72Q-22 -66 -21 -55Q-34 -42 -21 -27Z"/>
    <path d="M0 3L2 -52M0 -19L-14 -43M1 -26L15 -44M-8 -32L-8 -46" stroke="#233d4d" stroke-width="2" fill="none"/>
  </g></g>`;
  const cypress=(x,k)=>`<g transform="translate(${x},247) scale(${k})"><g${sway(x,true)}><path d="M0 -12C-15 -12 -6 -93 0 -109C4 -95 17 -13 0 -12" fill="#236061"/><path d="M0 3V-67" stroke="#1b4240" stroke-width="2"/></g></g>`;
  // Animate only the decorative SVG. No page-level animation loop, and no
  // running animations in the image when the device requests less motion.
  const motion=still?'':`<style>
    @keyframes wind {
      0%,100% {transform:skewX(.35deg)}
      18% {transform:skewX(calc(-1 * var(--lean)))}
      32% {transform:skewX(-.55deg)}
      45% {transform:skewX(calc(-.73 * var(--lean)))}
      69% {transform:skewX(var(--lean))}
      84% {transform:skewX(-.4deg)}
    }
    @keyframes ripple {to {transform:translateX(6px);opacity:.45}}
    .glint {animation:ripple 3.4s ease-in-out infinite alternate}
    @keyframes crossing {from {transform:translateX(-122px)} to {transform:translateX(177px)}}
    .ferry {animation:crossing 54s linear -26s infinite}
    ${night?`
    @keyframes shimmer {from {opacity:.48} to {opacity:1}}
    .stars {animation:shimmer 3.8s ease-in-out infinite alternate}
    .stars:nth-child(even) {animation-duration:5.2s;animation-delay:-4s}`:`
    @keyframes drift {to {transform:translateX(-54px)}}
    .cloud {animation:drift 50s ease-in-out -8s infinite alternate}
    @keyframes flight {
      0% {transform:translate(570px,43px)}
      14% {transform:translate(479px,58px)}
      24% {transform:translate(414px,45px)}
      36% {transform:translate(336px,26px)}
      49% {transform:translate(251.5px,23px)}
      62% {transform:translate(167px,41px)}
      81% {transform:translate(43.5px,61px)}
      100% {transform:translate(-80px,49px)}
    }
    .flock {animation:flight 26s linear infinite}
    @keyframes beat {
      0%,42%,81%,100% {transform:scaleY(.72)}
      48%,64% {transform:scaleY(1.16)}
      56%,72% {transform:scaleY(-.65)}
    }
    .wings {animation:beat 3.6s ease-in-out infinite}`}
  </style>`;
  const gull=(x,y,k,delay)=>`<g transform="translate(${x},${y}) scale(${k})">
    <path d="M-4 .4Q-2 -2 1 -.6L5 .6L.4 1.4Z"/>
    <path class="wings" style="animation-delay:-${delay}s" d="M-14 -4Q-6 -9 .1 -1Q5 -10 14 -7Q6 -6 1 1H-1Q-5 -5 -14 -4Z"/>
  </g>`;
  const flock=(x,y,delay,birds)=>`<g class="flock" transform="translate(${x},${y})" style="animation-delay:-${delay}s">${birds}</g>`;
  // Render an engraved horizon, water and the suspension bridge behind
  // the two blocks. Only the right side is painted, leaving space for totals.
  const bridge=night?'#7195ad':sunset?'#b67f70':'#6997aa';
  const distant=night?'#294866':sunset?'#e4b596':'#a2c8d1';
  const drawing=`<svg viewBox="0 0 540 248" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sky" gradientUnits="userSpaceOnUse" x2="0" y2="165"><stop stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
      <linearGradient id="water"><stop stop-color="${night?'#32608b':sunset?'#e6b08e':'#acd3d5'}" stop-opacity="0"/><stop offset=".34" stop-color="${night?'#32608b':sunset?'#f1ad84':'#9ccbd9'}"/></linearGradient>
      <linearGradient id="hills"><stop stop-color="${distant}" stop-opacity="0"/><stop stop-color="${distant}" offset=".35"/></linearGradient>
      ${night?'<radialGradient id="halo"><stop stop-color="#ffe3a3"/><stop offset="1" stop-color="#ffedbe" stop-opacity="0"/></radialGradient>':''}
    </defs>
    ${motion}
    <rect width="540" height="248" fill="url(#sky)"/>
    ${night?`<g fill="#fff6d7">
      ${[
        [[31,21],[93,66],[121,27],[157,91],[192,56],[228,17],[311,11],[372,50],[402,64],[491,21],[523,85]],
        [[53,58],[84,18],[141,54],[165,24],[204,87],[281,23],[351,22],[389,73],[421,15],[482,70],[527,33]]
      ].map((points,j)=>`<g class="stars">
        ${points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${.9+((i+j)%4)*.32}"/>`).join('')}
        <path transform="translate(${j?505:396} ${j?50:31})" d="M0 -5Q.6 -.6 4 0Q.6 .6 0 5Q-.6 .6 -4 0Q-.6 -.6 0 -5Z"/>
      </g>`).join('')}
      <circle cx="448" cy="44" r="68" fill="url(#halo)" opacity=".4"/>
      <circle cx="448" cy="44" r="26" fill="#2d496d"/>
      <path fill="#fff5cb" d="M448 18A26 26 0 1 0 473 51A22 22 0 0 1 448 18Z"/>
      <path fill="#ffe5a2" opacity=".6" d="M429 30Q415 65 457 68A26 26 0 0 1 429 30Z"/>
      <circle cx="431" cy="46" r="3" fill="#edd6a9" opacity=".55"/>
      <circle cx="441" cy="59" r="2" fill="#edd6a9" opacity=".55"/>
    </g>`:`<g>
      <g fill="${sun}" transform="translate(0,${sunY-90})">
       <circle cx="151" cy="90" r="85" opacity=".09"/><circle cx="151" cy="90" r="62" opacity=".18"/><circle cx="151" cy="90" r="43"/>
      </g>
      <path class="cloud" d="M46 96H142Q133 90 125 91Q121 79 108 83Q102 83 98 89H80Q75 92 46 96ZM389 47H542L522 44H503Q493 30 479 35Q466 20 449 37Q431 34 425 41Z" fill="#fffdf4" opacity=".82"/>
      <g fill="${sunset?'#3d435d':'#344e66'}">
        ${flock(433,50,5.5,gull(0,0,1.08,.6)+gull(35,-11,.76,1.1)+gull(55,10,.9,2.3))}
        ${flock(164,39,16.3,gull(0,0,.83,1.9)+gull(29,-6,.62,2.6))}
        ${flock(74,57,23.4,gull(0,6,.72,.9))}
      </g>
    </g>`}
    <path fill="url(#hills)" d="M-8 167L55 149L78 150L124 131L157 132L192 116L225 120L281 106L326 127L421 104L512 120L541 107V148H-8Z"/>
    <g fill="${night?'#375977':sunset?'#be907c':'#8eb1bd'}">
      ${repeat(36,i=>`<rect x="${40+i*6}" y="${145-(i*7)%11}" width="6.1" height="${3+(i*7)%11}"/>`)}
      <path d="M193 143V116H197V143M193 116L195 106L197 116Z M175 136Q181 116 189 136ZM481 135V125H508V109H519V119H544V169H481Z"/>
    </g>
    <path fill="url(#water)" d="M-6 148H260V248H-6Z"/>
    <g fill="none" stroke="${bridge}" stroke-width="1.3">
      <path d="M-8 123Q44 121 78 91Q148 154 218 91L228 94M-8 130H231" />
      <path stroke-width="3.5" d="M77 150V86M83 151V88M77 97H83M216 152V86M221 154V88M216 96H222"/>
      ${repeat(17,i=>`<path stroke-width=".75" d="M${84+7.9*i} 130V${122.5-((i-8)**2)*.4}"/>`)}
    </g>
    <g stroke="${night?'#bbd5e8':'#fff1d3'}" stroke-width="1.8" opacity=".8">
      <path d="M129 153h34m-28 4h15m-2 3h17m-42 4h36m-29 5h15m-93 4h16m-21 4h9m119-16h11"/>
      <path class="glint" d="M166 151h8M104 163h14M149 167h13M109 174h26M132 178h9M53 160h28M192 156h8"/>
    </g>
    <g class="ferry">
      <path d="M42 173h59M56 176h18" stroke="#fff" stroke-width="1.3" opacity=".65"/>
      <path d="M67 167h38l-6 5H73Z M74 165v-5h22v5Z" fill="${night?'#ffc972':'#fcfaf2'}"/>
      <path d="M80 160v-4h7v4M72 166h27" stroke="#324f62" stroke-width="2"/>
    </g>
    <path d="M7 248Q65 197 138 186Q175 167 214 172H540V248Z" fill="${night?'#214859':'#85aba3'}"/>
    <path d="M13 248Q80 219 148 209Q179 188 228 189V248Z" fill="#517d70"/>

    ${cypress(184,1.23)}${cypress(164,.77)}${cypress(491,1.23)}${tree(92,245,.69,'#719e84','#acb986')}
    <g>${block(349,103,4,1)}${block(216,51,6,0)}
      ${night||sunset?`<path fill="${night?'#082c55':'#be6448'}" opacity="${night?0.53:0.14}" d="M216 51L229 39H344L370 56V91H478L504 109V249H216Z"/>`:''}
    </g>
    ${night?[[216,51,6],[349,103,4]].map(([x,y,n],v)=>repeat(n,i=>[10,32,72,92].map((dx,j)=>
      (i*3+j+v)%5<3&&(v===0||dx>25)?`<path fill="#ffdb94" d="M${x+dx+1} ${y+i*27+9}h5v14h-5zM${x+dx+7} ${y+i*27+9}h5v14h-5z"/>`:'').join(''))).join(''):''}
    ${tree(217,247,1.16,'#518979','#9eb777')}${tree(160,250,.83,'#256365','#529579')}
    ${tree(334,247,.84,'#367667','#80a174')}${cypress(358,.88)}${cypress(372,1.06)}
    ${tree(456,244,.71,'#28665b','#5e9674')}${tree(526,245,1.18,'#15575b','#43846b')}
    <path fill="#244e52" d="M22 248Q45 238 69 239Q75 222 92 232Q101 214 119 229Q146 225 147 244H202Q205 225 228 234Q240 224 246 242L280 244L309 242Q320 228 335 234Q345 218 360 236Q390 222 399 244H437Q448 223 471 227Q480 212 495 225L550 231V255Z"/>
    <path fill="none" stroke="#193d55" stroke-width="2" d="M88 247H548M183 245V199M385 245V193"/>
    ${night?'<g fill="url(#halo)" opacity=".65"><circle cx="183" cy="197" r="14"/><circle cx="385" cy="190" r="16"/></g>':''}
    <g fill="${night?'#ffcf72':'#fff4ce'}" stroke="#25435c" stroke-width="1.6"><circle cx="183" cy="197" r="4"/><circle cx="385" cy="190" r="4"/></g>
  </svg>`;
  // A single cached image avoids rebuilding each individual window on navigation.
  const markup=`<img class="street" width="540" height="248" alt="" src="data:image/svg+xml,${encodeURIComponent(drawing)}">`;
  cachedStreet={light,still,markup};
  return markup;
}

const buildingClock=new Intl.DateTimeFormat('tr-TR',{
  timeZone:'Europe/Istanbul',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'
});
const greetings=[
  [6,'night','İyi geceler'],[12,'morning','Günaydın'],[17,'day','İyi günler'],
  [21,'evening','İyi akşamlar'],[24,'night','İyi geceler']
];
let greetingTimer;
function syncDaylight(){
  clearTimeout(greetingTimer);
  const shell=app.querySelector('.yportal');
  if(!shell)return;
  const now=new Date();
  const {hour,minute,second}=Object.fromEntries(buildingClock.formatToParts(now).map(t=>[t.type,Number(t.value)]));
  const [until,light,title]=greetings.find(([end])=>hour<end);
  // Update only the greeting and artwork. Never remount forms or reload records.
  const still=!!motionPreference?.matches;
  if(shell.dataset.light!==light||cachedStreet?.still!==still){
    shell.dataset.light=light;
    const message=shortName?title+', '+shortName:title;
    for(const node of shell.querySelectorAll('[data-greeting]'))node.textContent=message;
    const scenes=shell.querySelectorAll('.ys-scene');
    const source=scenes[0];
    if(source){
      source.innerHTML=streetscape(light,still);
      for(const scene of scenes){
        scene.dataset.light=light;
        if(scene!==source)scene.replaceChildren(source.firstElementChild.cloneNode());
      }
    }
  }
  if(!document.hidden){
    const delay=((until-hour)*3600-minute*60-second)*1000-now.getMilliseconds();
    greetingTimer=setTimeout(syncDaylight,delay+50);
  }
}
motionPreference?.addEventListener?.('change',syncDaylight);
document.addEventListener('visibilitychange',syncDaylight);
window.addEventListener('pageshow',syncDaylight);
window.addEventListener('focus',syncDaylight);

function previewNews(){
  if(!data.notices.length)return `<div class="board-empty">Henüz duyuru yayımlanmadı.${admin?'<button data-go="news" data-fast="notice">Duyuru yaz</button>':''}</div>`;
  return data.notices.slice(0,3).map((r,i)=>{
    const n=newsParts(r);
    const stamp=new Date(r.created).toLocaleDateString('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'long'});
    const lead=n.body.split('\n').map(s=>s.trim()).find(s=>s&&!/^değerli |^sayın /i.test(s))||'';
    return `<button class="board-row board-story" data-go="news" data-story="${i}" data-kind="${n.sign}">
      <span><small><em>${icon(n.sign,14)}${n.label}</em> <time>${h(stamp)}</time></small><b>${h(n.title||lead)}</b>
      ${n.title&&lead?`<span class="story-line">${h(lead)}</span>`:''}</span>${icon('chevron',16)}</button>`;
  }).join('');
}
// Show only the units with a bill in the selected period.
function byBlock(charges,today,month){
  if(!admin||!charges.length)return '';
  const rows=new Map();
  for(const c of charges){
    const match=/^([A-ZÇĞİÖŞÜ]+)-(\d+)$/i.exec(c.unit);
    const group=match?match[1]+' Blok':'Daireler';
    if(!rows.has(group))rows.set(group,[]);
    rows.get(group).push({code:c.unit,label:match?match[2]:c.unit,kind:c.paid?'paid':c.due<today?'late':'waiting'});
  }
  const words={paid:'Ödendi',waiting:'Bekliyor',late:'Gecikti'};
  const statusIcons={paid:'check',waiting:'clock',late:'alert'};
  const groups=[...rows.keys()].sort((a,b)=>a.localeCompare(b,'tr'));
  const lines=groups.map(title=>{
    const units=rows.get(title).sort((a,b)=>a.code.localeCompare(b.code,'tr',{numeric:true}));
    return `<div class="block-line"><div><strong>${h(title)}</strong><small>${units.filter(u=>u.kind==='paid').length} / ${units.length} ödendi</small></div>
    <div class="unit-list">${units.map(u=>`<button data-go="dues" data-month="${h(month)}" data-unit-search="${h(u.code)}" data-pay-state="${u.kind}" aria-label="${h(u.code)} · ${words[u.kind]}">${icon(statusIcons[u.kind],14)}${h(u.label)}</button>`).join('')}</div></div>`;
  }).join('');
  return `<details class="block-view"><summary>${miniature('units')} Dairelere göre tahsilat <span>${charges.length} daire</span>${icon('down',16)}</summary>
    <div class="block-notes">${Object.entries(words).map(([kind,title])=>`<span data-pay-state="${kind}">${icon(statusIcons[kind],15)}${title}</span>`).join('')}</div>
    ${lines}</details>`;
}

// A statement can exist even when this resident is exempt or has no invoice.
// Keep pre-created January rows for duplicate detection in the charge editor.
const isOpeningBalance=r=>r.period==='2026-12-devir';
const visibleDues=()=>todayISO()<'2027-01-01'?data.charges.filter(r=>r.period!=='2027-01'):data.charges;
const billRows=(type=duesView.type)=>type==='central'?(data.central||[]):visibleDues();
const billMonths=()=>[...new Set([period,...[...visibleDues(),...(data.central||[]),...(data.billingStatus||[]).filter(r=>r.charge_type!=='dues'||r.period!=='2027-01'||todayISO()>='2027-01-01')].map(r=>r.period)])].sort().reverse();
const exemptionsAt=month=>(data.exemptions||[]).filter(e=>e.from_period<=month&&(!e.to_period||month<=e.to_period));
const exempt=(unit,month)=>exemptionsAt(month).some(e=>e.unit===unit);
const byCode=(a,b)=>a.unit.localeCompare(b.unit,'tr',{numeric:true});
const billDate=iso=>new Date(iso+'T12:00:00Z').toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Istanbul'});
function billWindow(month,rows,type){
  if(month==='2026-12-devir')return '31 Aralık 2026 itibarıyla devreden bakiye';
  if(!rows.length)return type==='central'?'Kesimden sonra 2 gün':'';
  if(type==='dues'&&month==='2027-01'&&rows.every(r=>r.due==='2027-01-05'))return '1–5 Ocak 2027';
  const dates=new Set(rows.map(r=>r.due));
  return dates.size===1?'Son gün '+billDate(rows[0].due):'Vadelere bak';
}
function billStrip(month){
  function entry(type,title){
    const rows=billRows(type).filter(r=>r.period===month);
    const open=rows.filter(r=>!r.paid);
    const isDue=type==='dues';
    const waiver=isDue?exemptionsAt(month):[];
    const waived=!admin&&waiver.some(e=>e.unit===user.unit);
    const tone=waived?'neutral':!rows.length?'empty':!open.length?'clear':open.some(r=>r.due<todayISO())?'late':'open';
    const label=waived?'Muaf':!rows.length?(isDue?'Kayıt yok':'Fatura bekleniyor'):admin?open.length+' borçlu'+(waiver.length?' · '+waiver.length+' muaf':''):open.length?'Borçlu':'Borçsuz';
    const detail=waived?'Huzur hakkı':billWindow(month,rows,type);
    return `<button type="button" data-go="dues" data-charge-type="${type}" data-month="${h(month)}" data-tone="${tone}">
      <span>${title}${icon('chevron',15)}</span><b>${label}</b><small>${h(detail)}</small></button>`;
  }
  return `<div class="billing-strip">${entry('dues','Aidat')}${entry('central','Merkezi sistem')}</div>`;
}
// A private, on-demand table. No shared amounts in bootstrap, storage or period filters.
// Use only the account supplied for this signed-in building.
function transferAccount(){
  const t=data.transfer;
  return finance&&(admin||user.unit)&&t&&typeof t.iban==='string'&&/^TR\d{24}$/.test(t.iban)&&
    typeof t.bank==='string'&&t.bank.trim()&&typeof t.holder==='string'&&t.holder.trim()?t:null;
}
function transferLink(){
  const t=transferAccount();
  return t?`<button type="button" class="yt-transfer" data-transfer-open aria-haspopup="dialog">
    ${miniature('transfer')}<b>Havale / EFT</b><span>${h(t.bank)}</span>${icon('chevron',17)}
  </button>`:'';
}
function cardComingSoon(){
  if(data.cards||!finance||(!admin&&!user.unit))return '';
  return `<div class="du-card-soon">${miniature('cardpay')}<b>Kartla ödeme</b><span>Çok yakında</span></div>`;
}
function transferDialog(){
  const t=transferAccount();
  if(!t||document.querySelector('[data-transfer-dialog]'))return;
  const dlg=document.createElement('dialog');
  dlg.dataset.transferDialog='';
  dlg.setAttribute('aria-labelledby','yt-transfer-title');
  dlg.innerHTML=`<header><div><h2 id="yt-transfer-title">Havale / EFT</h2>
    <p>${miniature('transfer')} ${h(t.bank)}</p></div>
    <button type="button" data-transfer-close aria-label="Kapat" autofocus>${icon('close',20)}</button>
  </header>
  <div class="yt-fields">
    <div><span>Alıcı adı</span>
      <button type="button" data-transfer-copy="holder" aria-label="Alıcı adını kopyala" title="Alıcı adını kopyala">${icon('copy',18)}</button>
      <strong>${h(t.holder)}</strong></div>
    <div><span>IBAN</span><strong dir="ltr" data-transfer-iban>${h(t.iban.match(/.{1,4}/g).join(' '))}</strong></div>
  </div>
  <button type="button" data-transfer-copy="iban">${icon('copy',18)} IBAN’ı kopyala</button>
  <p role="status" aria-live="polite"></p>
  <input hidden readonly dir="ltr" data-transfer-manual autocomplete="off">
  <p class="yt-note">Ödemeyi banka uygulamanızdan yapın. Açıklamaya ${!admin&&user.unit?'<b>'+h(user.unit)+'</b> daire kodunu':'blok ve daire numarasını'}, dönemi ve ödeme türünü (aidat, geçmiş borç veya merkezi sistem) yazın.</p>`;
  const get=s=>dlg.querySelector(s),status=get('[role="status"]'),manual=get('[data-transfer-manual]');
  let pending=false;
  async function copy(field){
    if(pending||!dlg.open||(field!=='iban'&&field!=='holder'))return;
    pending=true;
    const value=t[field],label=field==='iban'?'IBAN':'Alıcı adı';
    status.textContent='';manual.hidden=true;manual.value='';
    try{
      await navigator.clipboard.writeText(value);
      if(dlg.open)status.textContent=label+' kopyalandı.';
    }catch{
      if(!dlg.open)return;
      // A selectable, ungrouped value remains available if clipboard permission is denied.
      const prev=document.activeElement;
      manual.value=value;manual.setAttribute('aria-label',label);manual.hidden=false;
      manual.focus();manual.select();manual.setSelectionRange(0,value.length);
      let copied=false;
      try{copied=document.execCommand('copy')}catch{}
      if(copied){manual.hidden=true;manual.value='';prev?.focus();status.textContent=label+' kopyalandı.'}
      else status.textContent='Otomatik kopyalanamadı. Aşağıdaki metni seçip kopyalayın.';
    }finally{pending=false}
  }
  const close=()=>dlg.close(),conceal=()=>{if(document.hidden)close()};
  get('[data-transfer-close]').onclick=close;
  manual.onclick=()=>manual.select();
  dlg.onclick=e=>{
    const button=e.target.closest('[data-transfer-copy]');
    if(button){copy(button.dataset.transferCopy);return}
    if(e.target!==dlg)return;
    const r=dlg.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  };
  dlg.addEventListener('close',()=>{
    document.removeEventListener('visibilitychange',conceal);
    window.removeEventListener('pagehide',close);
    window.removeEventListener('popstate',close);
    dlg.remove();
  },{once:true});
  document.addEventListener('visibilitychange',conceal);
  window.addEventListener('pagehide',close);
  window.addEventListener('popstate',close);
  document.body.append(dlg);dlg.showModal();
}


function unitBalanceLink(){
  return finance&&(admin||user.unit)?`<button type="button" class="ub-trigger" data-unit-balances aria-haspopup="dialog">
    <span class="ub-symbol">${miniature('balance')}</span><span><b>Güncel borç durumu</b><small>Tüm dairelerin borçlarını gör</small></span>${icon('chevron',17)}
  </button>`:'';
}
function unitBalanceDialog(){
  if(!finance||document.querySelector('[data-unit-dialog]'))return;
  const dlg=document.createElement('dialog');
  dlg.dataset.unitDialog='';
  dlg.setAttribute('aria-labelledby','ub-heading');
  dlg.innerHTML=`<div class="ub-head">
    <div><h2 id="ub-heading">Güncel borç durumu</h2><p>${h(user.site)}<span data-unit-month></span></p></div>
    <button type="button" aria-label="Kapat" data-unit-close autofocus>${icon('close',20)}</button>
  </div>
  <p class="ub-help">Geçmiş dönem, devri ve eski aidatları içerir. Merkezi sistem tüm dönemleri kapsar.</p>
  <div class="ub-tools">
    <label class="ub-query">${icon('search',16)}<input type="search" aria-label="Blok veya daire ara" placeholder="Blok veya daire ara" data-unit-query autocomplete="off"></label>
    <label class="ub-filter"><input type="checkbox" data-unit-debt> Borçlular</label>
  </div>
  <div class="ub-meta"><span role="status" data-unit-count></span><button type="button" data-unit-refresh>${icon('refresh',15)} Yenile</button></div>
  <div class="ub-scroll" tabindex="0" aria-label="Daire borç tablosu">
    <table aria-label="Dairelere göre güncel borçlar">
      <thead></thead><tbody></tbody>
    </table>
    <p class="ub-blank" hidden></p>
  </div>
  <div class="ub-sum" hidden><span></span><strong></strong></div>
  <div class="ub-foot">${icon('shield',15)}<span>Bu liste yalnızca bina içindir. Üçüncü kişilerle paylaşmayın.</span></div>`;
  const get=key=>dlg.querySelector(key);
  const body=get('tbody'),note=get('.ub-blank'),count=get('[data-unit-count]'),search=get('[data-unit-query]'),debt=get('[data-unit-debt]'),refresh=get('[data-unit-refresh]');
  const heading=get('thead'),scope=get('[data-unit-month]'),sum=get('.ub-sum');
  let rows=null,stamp='',columns=[];
  const amount=value=>{
    if(typeof value!=='string'||!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value)))throw Error();
    return Number(value);
  };
  function setColumns(month){
    scope.textContent=' · '+duesMonth(month);
    const name=new Date(month+'-15T12:00:00Z').toLocaleDateString('tr-TR',{month:'long',timeZone:'Europe/Istanbul'});
    const future=rows.some(r=>r.future>0);
    dlg.toggleAttribute('data-future',future);
    columns=[['past','Geçmiş dönem'],['dues',name+' aidatı'],['central','Merkezi sistem']];
    if(future)columns.push(['future','Gelecek aidatlar']);
    columns.push(['cents','Toplam borç']);
    heading.innerHTML='<tr>'+['Blok','Daire',...columns.map(c=>c[1])].map(title=>'<th scope="col">'+h(title)+'</th>').join('')+'</tr>';
  }
  function clear(message){
    rows=null;stamp='';body.replaceChildren();heading.replaceChildren();
    scope.textContent='';count.textContent='';note.hidden=false;note.textContent=message;
    sum.hidden=true;sum.firstElementChild.textContent='';sum.lastElementChild.textContent='';
  }
  const key=value=>normalizeTerm(value).replace(/[^a-z0-9]/g,'');
  function paint(){
    if(!rows)return;
    const needle=key(search.value),match=rows.filter(x=>(!debt.checked||x.cents>0)&&(!needle||key(x.unit).includes(needle)||key(x.block+x.door.replace(/^0+/, '')).includes(needle)));
    body.innerHTML=match.map(x=>`<tr data-unit-row ${x.unit===user.unit?'data-mine':''}>
      <td>${h(x.block)}</td><td>${h(x.door)}${x.unit===user.unit?'<small>Dairem</small>':''}</td>
      ${columns.map(([field,label])=>`<td class="ub-amount${x[field]?'':' ub-zero'}" data-label="${h(label)}">${h(amountLabel(x[field]))}</td>`).join('')}
    </tr>`).join('');
    const total=match.reduce((acc,r)=>acc+BigInt(r.cents),0n);
    sum.hidden=!match.length;
    sum.toggleAttribute('data-outstanding',total>0n);
    sum.firstElementChild.textContent=match.length+' dairenin toplam borcu';
    const fraction=Number(total%100n);
    sum.lastElementChild.textContent=(total/100n).toLocaleString('tr-TR')+(fraction?','+String(fraction).padStart(2,'0'):'')+' ₺';
    count.textContent=match.length+' daire · '+stamp;
    note.hidden=!!match.length;
    note.textContent=rows.length?'Filtreye uygun daire yok.':'Kayıtlı daire bulunmuyor.';
    get('.ub-scroll').scrollTop=0;
  }
  async function read(){
    if(refresh.disabled)return;
    refresh.disabled=true;clear('Güncel tutarlar alınıyor…');
    dlg.setAttribute('aria-busy','true');
    try{
      const snapshot=await api('unitBalances',{person:user.id});
      if(!dlg.open)return;
      if(!Array.isArray(snapshot.units)||!Number.isFinite(Date.parse(snapshot.asOf))||
         !/^20\d{2}-(0[1-9]|1[0-2])$/.test(snapshot.month))throw Error();
      stamp=new Date(snapshot.asOf).toLocaleString('tr-TR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Istanbul'});
      rows=snapshot.units.map(r=>{
        const unit=r.unit,cents=amount(r.cents),past=amount(r.past),dues=amount(r.dues),central=amount(r.central),future=amount(r.future);
        if(typeof unit!=='string'||past+dues+central+future!==cents)throw Error();
        const parts=/^(.+?)[ -]+(\d+[a-zçğıöşü]?)$/iu.exec(unit);
        return {unit,block:parts?parts[1]:'—',door:parts?parts[2]:unit,past,dues,central,future,cents};
      }).sort(byCode);
      setColumns(snapshot.month);
      paint();
    }catch(err){
      if(!dlg.open)return;
      if(err.status===401||err.status===403){
        dlg.close();location.replace(paths.home);return;
      }
      clear('Liste alınamadı. Yenile düğmesiyle tekrar deneyin.');
    }finally{
      dlg.setAttribute('aria-busy','false');refresh.disabled=false;
    }
  }
  const close=()=>dlg.close();
  const conceal=()=>{if(document.hidden)close()};
  dlg.addEventListener('close',()=>{
    clear('');dlg.remove();
    document.removeEventListener('visibilitychange',conceal);
    window.removeEventListener('pagehide',close);
    window.removeEventListener('popstate',close);
  },{once:true});
  document.addEventListener('visibilitychange',conceal);
  window.addEventListener('pagehide',close);
  window.addEventListener('popstate',close);
  search.oninput=paint;debt.onchange=paint;refresh.onclick=read;get('[data-unit-close]').onclick=close;
  dlg.onclick=e=>{
    if(e.target!==dlg)return;
    const r=dlg.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  };
  document.body.append(dlg);dlg.showModal();read();
}


function billInfo(){
  const month=duesView.month||focusMonth,type=duesView.type;
  const rows=billRows().filter(r=>r.period===month);
  const statuses=(data.billingStatus||[]).filter(s=>s.period===month&&s.charge_type===type).sort(byCode);
  const waiver=type==='dues'?exemptionsAt(month).sort(byCode):[];
  const note=waiver.length?`<p class="bill-relief">${admin?h(waiver.map(e=>e.unit).join(', '))+' · ':''}${h(waiver[0].reason)} · Aidattan muaf</p>`:'';
  const guide=type==='central'&&!rows.length?'Fatura bekleniyor · Son ödeme, kesim tarihinden 2 gün sonra.':billWindow(month,rows,type);
  return `<div class="bill-hint">${!duesView.month?`<strong>${duesMonth(month)}</strong>`:''}${guide?`<span>${h(guide)}</span>`:''}${note}</div>`+
    meterReconciliation()+(statuses.length?`<details class="bill-status"><summary>${miniature('unitStatus')} Dairelerin borç durumu ${icon('down',16)}</summary>
      <div>${statuses.map(s=>`<span><b>${h(s.unit)}</b> <em data-debt="${s.debtor}">${s.debtor?'Borçlu':'Borçsuz'}</em></span>`).join('')}</div></details>`:'');
}
// This report prints its title and count *after* the amounts in the PDF stream.
// Restore physical reading order, then validate the complete statement before use.
function parseMeterReport(pages){
  const fail=message=>{throw new Error(message)};
  const integer=value=>{
    if(!/^(?:\d{1,12}|\d{1,3}(?:\.\d{3}){1,3})$/.test(value))fail('Payölçer raporundaki sayı biçimi okunamadı.');
    return Number(value.replaceAll('.',''));
  };
  const money=value=>{
    if(!/^₺\d[.\d]*,\d{2}$/.test(value))fail('TL tutarları ₺1.234,56 biçiminde olmalı.');
    const [tl,kr]=value.slice(1).split(',');
    const amount=integer(tl)*100+Number(kr);
    if(!Number.isSafeInteger(amount))fail('Payölçer raporundaki tutarı kontrol edin.');
    return amount;
  };
  const clean=s=>s.normalize('NFC').replace(/[–−—]/g,'-').replace(/\s+/g,' ').replace(/₺ /g,'₺').trim();
  const lines=[];
  if(typeof pages==='string')pages=pages.split(/\r?\n/);
  if(!Array.isArray(pages))fail('Payölçer raporu okunamadı.');
  for(const page of pages){
    if(typeof page==='string'){lines.push(clean(page));continue}
    if(!Array.isArray(page)||page.length>25000)fail('Bu sayfa beklenen payölçer biçiminde değil.');
    const parts=[];
    for(const item of page){
      if(typeof item?.str!=='string'||!item.str.trim())continue;
      const x=item.transform?.[4],y=item.transform?.[5];
      if(!Number.isFinite(x)||!Number.isFinite(y))fail('Raporun sütunları belirlenemedi.');
      parts.push({x,y,s:item.str});
    }
    if(!parts.length)fail('Sayfada seçilebilir metin bulunamadı. Orijinal payölçer PDF’sini kullanın.');
    parts.sort((a,b)=>b.y-a.y);
    for(let start=0,end;start<parts.length;start=end){
      end=start+1;
      while(end<parts.length&&parts[start].y-parts[end].y<2)end++;
      lines.push(clean(parts.slice(start,end).sort((a,b)=>a.x-b.x).map(p=>p.s).join(' ')));
    }
  }
  const rows=[],seen=new Set();
  let title=false,header=false,summary;
  for(const line of lines){
    if(!line)continue;
    if(summary)fail('Genel toplamdan sonra ek veri var. Tek dönemin raporunu seçin.');
    if(line==='ISITMA KALORİMETRESİ'){title=true;continue}
    if(line.replace('M²','M2')==='BLOK AD M2 DURUM İLK ENDEKS SON ENDEKS TÜKETİM HESAPLANAN TÜKETİM PAYI ISITMA ALAN PAYI HİZMET BEDELİ TOPLAM'){
      header=true;continue;
    }
    if(!header||!title)fail('Isıtma kalorimetresi başlığı veya sütunları bulunamadı. Orijinal raporu seçin.');
    const tail=/^Genel toplam \((\d{1,5}) daire\) (\S+) - - (\S+) kWh - (\S+) (\S+) (\S+) (\S+)$/i.exec(line);
    if(tail){
      summary={count:Number(tail[1]),area:integer(tail[2]),consumption:integer(tail[3]),usage:money(tail[4]),common:money(tail[5]),service:money(tail[6]),cents:money(tail[7])};
      continue;
    }
    const fields=line.split(' ');
    const n=rows.length+1;
    if(fields.length!==13||!/^[A-ZÇĞİÖŞÜ]$/.test(fields[0])||fields[1]!=='Daire'||!/^\d{1,4}$/.test(fields[2])||Number(fields[2])===0)
      fail(n+'. satırın blok, daire veya sütunları okunamadı.');
    const unit=fields[0]+'-'+String(Number(fields[2])).padStart(2,'0');
    if(seen.has(unit))fail('Aynı blok ve daire birden fazla satırda geçiyor.');
    seen.add(unit);
    const area=integer(fields[3]),status=fields[4],first=integer(fields[5]),last=integer(fields[6]),consumption=integer(fields[7]);
    const estimated=fields[8]==='-'?null:integer(fields[8]);
    if(!area||!['NORMAL','EMSAL'].includes(status)||(status==='NORMAL')!==(estimated===null))
      fail(n+'. satırın alan, durum veya hesaplanan tüketim bilgisi geçersiz.');
    if(last-first!==consumption)fail(n+'. satırda endeks farkı ile tüketim uyuşmuyor.');
    const [usage,common,service,cents]=fields.slice(9).map(money);
    if(!cents||cents>1e11||usage+common+service!==cents)fail(n+'. satırdaki paylar ile toplam tutarı kontrol edin.');
    rows.push({unit,area,status,first,last,consumption,estimated,usage,common,service,cents});
  }
  if(!rows.length||!summary)fail('Daireler ve genel toplam birlikte okunamadı. Eksiksiz ve seçilebilir bir PDF kullanın.');
  if(summary.count!==rows.length)fail('Rapordaki daire sayısı ile okunan satır sayısı uyuşmuyor.');
  for(const field of ['area','consumption','usage','common','service','cents']){
    if(rows.reduce((sum,r)=>sum+r[field],0)!==summary[field])fail('Raporun genel toplamları satırlarla uyuşmuyor. Dosyayı kontrol edin.');
  }
  return {rows,cents:summary.cents};
}


// Read only on a manager's device. The PDF and its name are never posted.
const meterDrafts=new WeakMap();
function meterTools(){
  return `<div class="pm-import">
    <label class="pm-file">${miniature('meterFile')} Payölçer PDF’si seç<input type="file" accept="application/pdf,.pdf" aria-label="Payölçer PDF’si seç" data-meter-file></label>
    <small>Isıtma kalorimetresi raporu · En fazla 5 MB</small>
    <div class="pm-message" role="status" data-meter-message></div>
    <button type="button" data-meter-clear hidden>Raporu kaldır</button>
  </div>`;
}
function meterLines(row){
  const fmt=n=>Number(n).toLocaleString('tr-TR');
  return [
    ['Okuma',row.status==='EMSAL'?'Emsal':'Normal'],
    ['Isıtma alanı',fmt(row.area)+' m²'],
    ['İlk / son endeks',fmt(row.first)+' / '+fmt(row.last)],
    ['Tüketim',fmt(row.consumption)+' kWh'],
    ...(row.estimated==null?[]:[['Hesaplanan tüketim',fmt(row.estimated)+' kWh']]),
    ['Tüketim payı',amountLabel(row.usage)],['Isıtma alan payı',amountLabel(row.common)],['Hizmet bedeli',amountLabel(row.service)]
  ];
}
async function readMeterPDF(file){
  if(!file.size||file.size>5*1024*1024||!file.name.toLowerCase().endsWith('.pdf'))throw Error('En fazla 5 MB boyutunda bir PDF seçin.');
  const pages=[];
  let task;
  try{
    const pdfjs=await import('/reader/meter-4.10.38.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc='/reader/meter-worker-4.10.38.mjs';
    task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,disableFontFace:true,useSystemFonts:false,stopAtErrors:true});
    const pdf=await task.promise;
    if(pdf.numPages>12)throw Error();
    for(let n=1;n<=pdf.numPages;n++){
      const page=await pdf.getPage(n);
      pages.push((await page.getTextContent()).items);
      page.cleanup();
    }
  }catch{
    throw Error('PDF açılamadı. Bağlantınızı kontrol edin ve şifresiz, metni seçilebilen bir rapor deneyin.');
  }finally{if(task)await task.destroy().catch(()=>{})}
  return parseMeterReport(pages);
}
function meterPairs(rows){
  return rows.map(({unit,cents})=>`<div><span>${h(unit)}</span><b>${h(amountLabel(cents))}</b></div>`).join('');
}
function meterSum(rows){
  return rows.reduce((sum,row)=>sum+row.cents,0);
}
// A partial allocation is never preselected. It can only leave extra rows aside
// when every active unit is accounted for. Missing units still block import.
function unmatchedMeterRows({items,extra,missing}){
  if(!extra.length)return '';
  const canSeparate=admin&&!platform&&!missing.length&&items.length>0;
  return `<section class="pm-extra" aria-label="Eşleşmeyen daireler">
    <div class="pm-pairs">
      <div><strong>Eşleşmeyen daireler</strong><strong>${h(amountLabel(meterSum(extra)))}</strong></div>
      ${meterPairs(extra)}
    </div>
    ${canSeparate?`<label class="pm-separate"><input type="checkbox" autocomplete="off" data-meter-exclude>
      <span>Bu satırları ayrı tut. Yalnızca eşleşen ${items.length} daireye toplam <strong>${h(amountLabel(meterSum(items)))}</strong> borç yaz.</span></label>
      <p>Daire kodları ve tutarlar yönetici özetinde saklanır. Bu paylar diğer dairelere dağıtılmaz.</p>`:''}
  </section>`;
}
function meterReconciliation(){
  if(!admin||platform||duesView.type!=='central')return '';
  const entries=(data.meterReconciliations||[]).filter(r=>!duesView.month||r.period===duesView.month);
  return entries.map(r=>`<details class="pm-saved" data-meter-reconciliation>
    <summary><span>${h(duesMonth(r.period))} · Ayrı tutulan paylar</span><strong>${h(amountLabel(meterSum(r.excluded)))}</strong></summary>
    <div class="pm-pairs">
      <div><span>Rapor toplamı</span><b>${h(amountLabel(r.reportTotal))}</b></div>
      <div><span>Dairelere yansıtılan</span><b>${h(amountLabel(r.allocated))}</b></div>
      <div><span>Fatura kesimi</span><b>${h(day(r.invoiceDate))}</b></div>
    </div>
    <div class="pm-pairs">${meterPairs(r.excluded)}</div>
    <p>Bu satırlar borç ve tahsilat toplamlarına dahil edilmedi.</p>
  </details>`).join('');
}
function showMeterDraft(f,draft){
  const {report,items,extra,missing}=draft;
  const total=key=>amountLabel(report.rows.reduce((sum,r)=>sum+r[key],0));
  const fig=(name,n)=>'<div><span>'+h(name)+'</span><strong>'+h(n)+'</strong></div>';
  f.querySelector('[data-meter-preview]').innerHTML=`
    <section class="pm-totals">
      ${fig('Rapordaki daire',report.rows.length)}
      ${fig('Tüketim payı',total('usage'))}
      ${fig('Isıtma alan payı',total('common'))}
      ${fig('Hizmet bedeli',total('service'))}
      ${fig('Rapor toplamı',total('cents'))}
    </section>
    <p class="pm-matched">${items.length} / ${report.rows.length} daire eşleşti</p>
    ${unmatchedMeterRows(draft)}
    ${missing.length?'<p class="pm-warn">Raporda eksik · '+missing.map(h).join(', ')+'</p>':''}
    <div class="pm-rows">${report.rows.map(row=>`<details${extra.includes(row)?' class="pm-unmatched"':''}>
      <summary><b>${h(row.unit)}</b><span>${row.status==='EMSAL'?'Emsal':''}</span><b>${h(amountLabel(row.cents))}</b>${icon('down',14)}</summary>
      <dl>${meterLines(row).map(([k,v])=>'<dt>'+h(k)+'</dt><dd>'+h(v)+'</dd>').join('')}</dl>
    </details>`).join('')}</div>
    <div class="pm-alert" data-meter-issue role="status"></div>`;
}
function previewMeterInvoice(f,draft,deadline){
  const period=f.elements.period.value;
  const billed=new Set(billRows('central').filter(r=>r.period===period).map(r=>r.unit));
  const {items,extra,missing}=draft;
  const conflict=items.filter(row=>billed.has(row.unit));
  const summary=items.length+' daire · '+money(items.reduce((a,x)=>a+x.cents,0));
  const separate=admin&&!platform&&!missing.length&&items.length>0&&extra.length>0&&
    f.querySelector('[data-meter-exclude]')?.checked===true;
  const issue=missing.length||!items.length?'Raporda eksik daire var. Tüm aktif daireler eşleşmeden kayıt yapılamaz.':
    conflict.length?'Bu dönem için daha önce kaydedilen daireler var. Tekrar kayıt yapılamaz.':
    extra.length&&!separate?(platform?'Eşleşmeyen satırları bina yöneticisi incelemeli.':'Eşleşmeyen satırları kontrol edin.'):
    !period||!f.elements.invoice_date.value?'Fatura dönemini ve kesim tarihini seçin.':'';
  f.querySelector('[data-meter-issue]').textContent=issue;
  f.querySelector('.bill-total').textContent='Eşleşen tutar · '+summary;
  f.querySelector('[type=submit]').disabled=!!issue||!!f.dataset.saving;
  const meterExcluded=separate?extra.map(({unit,cents})=>({unit,cents})):undefined;
  return {items,summary,deadline,invalid:!!issue,issue,meterTotal:draft.report.cents,meterExcluded};
}
function toggleMeter(f,active){
  f.toggleAttribute('data-meter-mode',active);
  f.querySelector('[data-meter-clear]').hidden=!active;
  f.querySelector('[data-meter-preview]').hidden=!active;
  f.querySelector('[data-meter-file]').disabled=active;
  if(!active){
    meterDrafts.delete(f);
    f.querySelector('[data-meter-preview]').replaceChildren();
    f.querySelector('[data-meter-message]').textContent='';
    f.querySelector('[type=submit]').disabled=false;
    invoicePreview(f);
  }
}
document.addEventListener('change',async e=>{
  if(!admin||!e.target.matches('[data-meter-file]'))return;
  const input=e.target,file=input.files?.[0],f=input.form;
  input.value='';
  if(!file||!f||input.disabled)return;
  const note=f.querySelector('[data-meter-message]');
  if([...f.querySelectorAll('[data-amount-unit]')].some(i=>i.value.trim())){
    note.textContent='Elle girdiğiniz tutarlar korunuyor. PDF seçmeden önce bu alanları temizleyin.';return;
  }
  const submit=f.querySelector('[type=submit]');
  note.textContent='Rapor cihazınızda okunuyor…';input.disabled=true;submit.disabled=true;f.dataset.meterPending='';
  try{
    const report=await readMeterPDF(file);
    if(!f.isConnected)return;
    const units=new Set([...f.querySelectorAll('[data-amount-unit]')].map(i=>i.dataset.amountUnit));
    const seen=new Set(report.rows.map(row=>row.unit));
    const draft={report,items:report.rows.filter(r=>units.has(r.unit)),extra:report.rows.filter(r=>!units.has(r.unit)),missing:[...units].filter(u=>!seen.has(u))};
    showMeterDraft(f,draft);meterDrafts.set(f,draft);
    toggleMeter(f,true);
    note.textContent='Önizleme hazır. Henüz borç oluşturulmadı.';
    for(const field of [f.elements.period,f.elements.invoice_date]){
      field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));
    }
  }catch(err){
    if(!f.isConnected)return;
    toggleMeter(f,false);
    note.textContent=err.message||'Rapor okunamadı.';
  }finally{delete f.dataset.meterPending}
});
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-meter-clear]');
  if(btn&&admin)toggleMeter(btn.form,false);
});


function invoiceEditor(units){
  const month=duesView.month||focusMonth;
  const billed=new Set(billRows('central').filter(x=>x.period===month).map(x=>x.unit));
  return card('Merkezi sistem faturası',units.length?form('central',`
    ${meterTools()}
    <label>Fatura dönemi<input type="month" name="period" required value="${h(month)}"></label>
    <label>Fatura kesim tarihi<input type="date" name="invoice_date" max="${todayISO()}" required></label>
    <div class="bill-deadline" aria-live="polite">Son ödeme, kesimden 2 gün sonra.</div>
    <div data-meter-preview hidden></div>
    <small class="pm-manual">Daire paylarını TL olarak girin. Boş bıraktığınız dairelere borç yazılmaz. Aidat muafiyeti bu faturayı kapsamaz.</small>
    <div class="bill-amounts">${units.map(u=>`<label>${h(u)}<input inputmode="decimal" autocomplete="off" data-amount-unit="${h(u)}" ${billed.has(u)?'disabled placeholder="Kayıtlı"':'placeholder="0,00"'}></label>`).join('')}</div>
    <strong class="bill-total" aria-live="polite">0 daire · ${money(0)}</strong>`,'Faturayı kaydet'):nav('members'));
}
function invoicePreview(editor){
  const {period:month,invoice_date:date}=editor.elements;
  const billed=new Set(billRows('central').filter(x=>x.period===month.value).map(x=>x.unit));
  const next=new Date(date.value+'T12:00:00Z');
  next.setUTCDate(next.getUTCDate()+2);
  const deadline=Number.isFinite(+next)?billDate(next.toISOString().slice(0,10)):'';
  editor.querySelector('.bill-deadline').textContent=deadline?'Son ödeme · '+deadline:'Son ödeme, kesimden 2 gün sonra.';
  if(meterDrafts.has(editor))return previewMeterInvoice(editor,meterDrafts.get(editor),deadline);
  const items=[];
  let total=0,invalid=false;
  for(const input of editor.querySelectorAll('[data-amount-unit]')){
    const unit=input.dataset.amountUnit;
    input.disabled=billed.has(unit);
    input.placeholder=input.disabled?'Kayıtlı':'0,00';
    input.setCustomValidity('');
    if(!input.value.trim()||input.disabled)continue;
    try{
      const cents=governanceDomain.parseMoney(input.value.trim());
      if(!Number.isSafeInteger(cents)||cents<=0)throw new Error();
      items.push({unit,cents});total+=cents;
    }catch{invalid=true;input.setCustomValidity('Pozitif bir TL tutarı girin.')}
  }
  const summary=items.length+' daire · '+money(total);
  editor.querySelector('.bill-total').textContent=invalid?'İşaretli tutarı kontrol edin.':summary;
  return {items,summary,deadline,invalid};
}

let focusMonth=period;
function managementLink(){
  return user.management?'<button type="button" class="mg-link" data-op="management">'+miniature('readOnly')+'<span>Yönetim paneli</span><small>Salt okunur</small>'+icon('chevron',16)+'</button>':'';
}
let managementView=null;
async function showManagement(month=period){
  if(!user.management||admin)return;
  const turn=++navigation;
  state.modal=null;state.page='home';syncAddress();
  managementView={busy:true};render();window.scrollTo(0,0);
  try{
    const result=await api('managementSummary',{period:month});
    if(turn!==navigation||!app.querySelector('.mg-view'))return;
    managementView=result;
  }catch(error){
    if(turn!==navigation||!app.querySelector('.mg-view'))return;
    if(error.status===403||error.status===401){location.replace(paths.home);return}
    managementView={error:true,month};
  }
  render();
  app.querySelector('.mg-view h1')?.focus({preventScroll:true});
}
function managementPage(m){
  const back='<button class="mg-back" data-go="home">'+icon('arrow',16)+' Sakin ekranına dön</button>';
  const title='<div class="mg-head"><h1 tabindex="-1">Yönetim paneli</h1><small>Salt okunur</small></div>';
  const frame=body=>'<div class="ya mg-view">'+back+title+body+'</div>';
  if(m.busy)return frame('<div class="ya-card" role="status">Yönetim özeti yükleniyor…</div>');
  if(m.error)return frame('<section class="ya-card" role="alert">Özet yüklenemedi. <button data-op="management">Yeniden dene</button></section>');
  const months=new Set([period,m.month,...m.periods]);
  for(let i=1;i<12;i++)months.add(yaMonth(period,-i));
  const options=[...months].sort().reverse().map(p=>'<option value="'+h(p)+'" '+(m.month===p?'selected':'')+'>'+h(duesMonth(p))+'</option>').join('');
  const sum=field=>m.rows.reduce((n,r)=>n+r[field],0);
  const count=status=>m.rows.filter(r=>r.status===status).length;
  const pct=m.billed?'%'+(100*m.collected/m.billed).toLocaleString('tr-TR',{maximumFractionDigits:1}):'Aidat kaydı yok';
  const kpi=(label,value,note,main=false,open=false)=>'<article class="ya-kpi'+(main?' ya-main':'')+'"><span>'+label+'</span><strong'+debtAttr(open&&value)+'>'+(value===null?'—':amountLabel(value))+'</strong><small>'+note+'</small></article>';
  const status={waived:'Muaf',paid:'Ödendi',due:'Borçlu',empty:'Kayıt yok'};
  const rows=m.rows.map(r=>'<div class="mg-row"><strong>'+h(r.unit)+'</strong>'+
    [['Aidat',r.dues],['Devir',r.carry],['Merkezi sistem',r.central],['Toplam',r.dues+r.carry+r.central]].map(([label,value])=>'<span data-label="'+label+'"'+debtAttr(value)+'>'+amountLabel(value)+'</span>').join('')+
    '<span><em class="ya-tag ya-'+r.status+'">'+status[r.status]+'</em></span></div>').join('');
  return frame('<div class="mg-tools"><label>'+icon('calendar',17)+'<select data-mg-period aria-label="Yönetim dönemi">'+options+'</select></label><button data-op="management">'+icon('refresh',16)+' Yenile</button></div>'+
    '<div class="ya-kpis">'+kpi('Tahsil edilen',m.billed?m.collected:null,pct,true)+
    kpi('Dönem aidatı',m.billed||null,(count('paid')+count('due'))+' daire · '+count('waived')+' muaf')+
    kpi('Kalan aidat',m.billed?m.billed-m.collected:null,'Devir hariç',false,true)+
    kpi('Geçmiş devir',sum('carry'),'Ödenmeyen devir',false,true)+kpi('Gider',m.cost,m.cost===null?'Gider kaydı yok':'Seçili dönem')+'</div>'+
    '<section class="ya-card mg-ledger"><h2>Dairelere göre kalan borç</h2><p>'+count('paid')+' ödedi · '+count('due')+' borçlu · '+count('waived')+' muaf</p>'+
    '<div class="mg-row mg-labels"><b>Daire</b><b>Aidat</b><b>Devir</b><b>Merkezi sistem</b><b>Toplam</b><b>Aidat durumu</b></div>'+
    (rows||'<p>Görüntülenecek daire yok.</p>')+'<p>Toplam, seçili dönemin ödenmemiş aidat ve merkezi sistem tutarları ile geçmiş devirden oluşur.</p></section>'+
    '<section class="ya-card">Tüm dönemlerde açık talep sayısı <b>'+m.openRequests+'</b></section>');
}
document.addEventListener('change',event=>{
  if(event.target.matches('[data-mg-period]'))showManagement(event.target.value);
});
// The API scopes the system snapshot to the signed-in platform administrator.
// Directory filters live only in this page, never in the URL or browser storage.
const systemFilter={query:'',status:''};
let systemBusy=false;
const systemName=a=>a.id===user.id||a.role==='platform'?'Sistem admini':a.role==='admin'?'Bina yöneticisi':labels[a.kind]||'Sakin';
const systemStatus=a=>!a.active?'Pasif':!a.enrolled?'Giriş tanımsız':a.initial?'İlk giriş':'Etkin';
// A missing observation is not evidence of a rejected permission or an uninstall.
function systemActivity(a){
  const recorded=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?v:null;
  const last=recorded(a.lastLogin),installed=recorded(a.homeInstalledAt),opened=recorded(a.homeOpenedAt);
  const devices=Number.isSafeInteger(a.pushDevices)&&a.pushDevices>=0?a.pushDevices:null;
  return {
    last,installed,opened,devices,activated:recorded(a.pushActivatedAt),
    login:last?true:a.loginKnown===false?null:false,
    home:installed||opened?true:(a.homeKnown??a.loginKnown)===false?null:false,
    push:devices===null?null:devices>0
  };
}
const systemSignals=[
  ['login','login','Giriş yapanlar','Giriş kaydı olmayanlar'],
  ['home','install','Ana ekran kaydı','Ana ekran kaydı olmayanlar'],
  ['push','push','Bildirim aboneleri','Bildirim aboneliği olmayanlar']
];
function systemQuickFilters(accounts){
  const activity=accounts.map(systemActivity);
  return systemSignals.map(([key,glyph,label])=>{
    const available=activity.some(r=>r[key]!==null);
    const count=activity.filter(r=>r[key]===true).length;
    return `<button type="button" data-sys-filter="${key}" aria-pressed="${systemFilter.status===key}" ${available?'':'disabled'}>
      ${miniature(glyph)}<span>${label}</span><strong>${available?count:'—'}</strong>
    </button>`;
  }).join('');
}
function sessionCount(account){
  const count=Number(account.sessions);
  return account.active&&account.enrolled&&!account.initial&&Number.isSafeInteger(count)&&count>0?count:0;
}
function systemRows(accounts){
  const words=normalizeTerm(systemFilter.query).split(/\s+/).filter(Boolean);
  const mode=systemFilter.status;
  const rows=accounts.filter(a=>{
    if(mode==='active'&&!a.active||mode==='online'&&!sessionCount(a)||mode==='pending'&&(!a.active||a.enrolled&&!a.initial)||mode==='inactive'&&a.active)return false;
    const signal=systemSignals.find(([key])=>mode===key||mode==='no-'+key);
    if(signal&&systemActivity(a)[signal[0]]!==(mode===signal[0]))return false;
    const text=normalizeTerm([a.name,a.unit,systemName(a),systemStatus(a)].join(' '));
    return words.every(word=>text.includes(word));
  });
  const memberIds=new Set((data.members||[]).map(m=>m.id));
  const formatter=new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
  const html=rows.map(a=>{
    const resident=a.role==='resident'&&memberIds.has(a.id);
    const openedSessions=sessionCount(a);
    const {last,login,installed,opened,home,devices,activated}=systemActivity(a);
    const date=v=>h(formatter.format(new Date(v)));
    const missing=known=>known===null?'Bilgi alınamadı':'Kayıt yok';
    const evidence=(opened?`<span>Açılış · ${date(opened)}</span>`:'')+
      (installed?`<span>Kurulum onayı · ${date(installed)}</span>`:'');
    const subscription=devices===null?'Bilgi alınamadı':devices===0?'Abonelik yok':devices+' cihaz kayıtlı';
    const badge=systemStatus(a);
    const owner=a.id===user.id;
    const display=h(a.name);
    return `<li class="sy-row">
      <div class="sy-account">
        <strong>${display}${owner?' (siz)':''}</strong>
        <small>${h([a.unit,systemName(a)].filter(Boolean).join(' · '))}</small>
        <span class="sy-status" data-tone="${a.active?badge==='Etkin'?'ok':'wait':'off'}">${badge}</span>
      </div>
      <div class="sy-evidence"><small>Son giriş</small><div>${last?date(last):missing(login)}<small class="sy-sessions">${openedSessions?openedSessions+' oturum kaydı':'Açık oturum yok'}</small></div></div>
      <div class="sy-evidence"><small>Ana ekran</small><div>${evidence||missing(home)}</div></div>
      <div class="sy-evidence"><small>Bildirim</small><div class="${devices>0?'sy-subscribed':''}">${subscription}${activated?`<small>İlk kayıt · ${date(activated)}</small>`:""}</div></div>
      <div class="sy-actions">
        ${resident?`<button type="button" data-go="members" data-support-member="${h(a.id)}" aria-label="${display} hesabını yönet">Yönet ${icon('chevron',14)}</button>`:''}
        ${!owner&&openedSessions>0?`<button type="button" data-sys-end="${h(a.id)}" aria-label="${display} için oturumları kapat">Oturumları kapat</button>`:''}
      </div>
    </li>`;
  }).join('');
  return {html,total:rows.length};
}
function systemHome(){
  const system=data.system;
  if(!Array.isArray(system?.accounts))return '<div class="sy"><section class="sy-card" role="alert">Sistem verileri alınamadı. <button data-op="reload" type="button">Yeniden dene</button></section></div>';
  const {accounts,sites,manager}=system;
  const active=accounts.filter(a=>a.active).length;
  const open=accounts.map(sessionCount).filter(count=>count>0);
  const records=open.reduce((sum,count)=>sum+count,0);
  const updated=Number.isFinite(Date.parse(system.asOf))?new Date(system.asOf).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul',hour:'2-digit',minute:'2-digit',day:'numeric',month:'short'}):'';
  const buildingCases=data.requests.filter(r=>!isSupport(r)&&r.status!=='Tamamlandı');
  const cases=supportCases().filter(r=>r.status!=='Tamamlandı').slice(0,3);
  const current=sites.find(s=>s.id===user.building)||sites.find(s=>s.name===user.site);
  const options=[['','Tüm hesaplar'],['active','Aktif hesaplar'],['online','Oturumu açık hesaplar'],['pending','İlk giriş bekleyenler'],['inactive','Pasif hesaplar'],
    ...systemSignals.flatMap(([key,,positive,negative])=>[[key,positive],['no-'+key,negative]])];
  const rows=systemRows(accounts);
  return `<div class="sy">
    <div class="sy-heading">
      <div><h1>Sistem paneli</h1><p>Sistem admini · ${h(user.name)}${updated?'<time datetime="'+h(system.asOf)+'">Son güncelleme '+h(updated)+'</time>':''}</p></div>
      <button class="sy-link" type="button" data-sys-refresh>${icon('refresh',16)} Yenile</button>
    </div>
    <div class="sy-metrics">
      <button type="button" data-go="tickets"><span>${miniature('tickets')} Bina talepleri</span><strong>${buildingCases.length}</strong><small>Açık talep ${icon('chevron',14)}</small></button>
      <button type="button" data-sys-filter="active"><span>${miniature('active')} Aktif hesaplar</span><strong>${active}</strong><small>${accounts.length} hesap içinde ${icon('chevron',14)}</small></button>
      <button type="button" data-sys-filter="online"><span>${miniature('online')} Oturumu açık hesaplar</span><strong>${open.length}</strong><small>${records} oturum kaydı ${icon('chevron',14)}</small></button>
    </div>
    <div class="sy-split">
      <section class="sy-card">
        <div class="sy-cap"><h2>Bina talepleri</h2><button type="button" data-go="tickets">Tümü ${icon('chevron',14)}</button></div>
        ${buildingCases.slice(0,3).map(r=>`<button type="button" class="sy-case" data-go="tickets" data-sys-case="${h(r.id)}">
          <span><b>${h(r.body.split('\n')[0])}</b><small>${h(r.unit||'Yönetim')} · ${h(stamp(r.created))}</small></span>
          <span class="sy-status" data-tone="wait">${h(r.status)}</span>${icon('chevron',15)}
        </button>`).join('')||'<p class="sy-empty">'+icon('check',18)+' Açık bina talebi yok.</p>'}
        ${supportLink()}
        ${cases.map(r=>`<button type="button" class="sy-case sy-technical" data-go="support" data-sys-case="${h(r.id)}">
          <span><b>${h(r.body.slice(supportPrefix.length).split('\n')[0])}</b><small>${h(r.unit||'Yönetim')} · ${h(stamp(r.created))}</small></span>
          <span class="sy-status" data-tone="wait">${h(r.status)}</span>${icon('chevron',15)}
        </button>`).join('')}
      </section>
      <section class="sy-card">
        <div class="sy-cap"><h2>Bina yönetimi</h2><span>${sites.length} bina</span></div>
        <div class="sy-site">
          <strong>${miniature('building')} ${h(current?.name||user.site)}</strong>
          <small>Bina yöneticisi</small>
          <b>${manager?h(manager.name)+(manager.active?'':' · Pasif'):'Atanmadı'}</b>
          ${manager?.phone?`<span>${h(displayPhone(manager.phone))}</span>`:''}
          <div><button class="sy-link" type="button" data-go="building">Bina özeti ${icon('chevron',14)}</button><button class="sy-link" type="button" data-go="dues">${miniature('dues')} Aidatlar</button></div>
        </div>
      </section>
    </div>
    <section class="sy-card sy-directory" aria-labelledby="sy-accounts">
      <div class="sy-cap">
        <h2 id="sy-accounts">Kullanıcı hesapları <span data-sys-count aria-live="polite">${rows.total}</span></h2>
        <div class="sy-tools">
          <label>${icon('search',16)}<input type="search" data-sys-query aria-label="İsim, daire veya rol ara" placeholder="İsim, daire veya rol" value="${h(systemFilter.query)}" autocomplete="off"></label>
          <select data-sys-status aria-label="Hesap durumu">${options.map(([value,label])=>`<option value="${value}" ${value===systemFilter.status?'selected':''}>${label}</option>`).join('')}</select>
        </div>
      </div>
      <div class="sy-quick" role="group" aria-label="Hesapları kullanıma göre filtrele">${systemQuickFilters(accounts)}</div>
      <details class="sy-explain">
        <summary>Bu kayıtlar ne anlama geliyor?</summary>
        <p>Son giriş, başarılı telefon ve şifre doğrulamasını gösterir. Oturumu açık hesaplarda siz de dahil her hesap bir kez sayılır. Geçici kurulum oturumları ve pasif hesaplar bu sayıya girmez.</p>
        <p>Bir hesapta birden fazla oturum kaydı olabilir. Uygulama kapalıyken de oturum 14 güne kadar açık kalabilir. Bu sayı anlık çevrimiçi kullanıcı sayısını göstermez.</p>
        <p>Ana ekran sütununda ilk kurulum onayı ve uygulamanın kendi penceresinde ilk açılışı gösterilir. Önceki kurulumlar görünmeyebilir. Kayıt, uygulamanın hâlâ yüklü olduğunu göstermez.</p>
        <p>Bildirim sayısı, etkin aboneliği olan hesapları gösterir. İlk kayıt tarihi, abonelik sonlanınca da görünür. Bir hesabın birden çok kayıtlı cihazı olabilir. Telefonun anlık izin durumu ve bildirim teslimi ayrıca doğrulanamaz. Saatler Türkiye saatidir.</p>
      </details>
      <ul data-sys-rows>${rows.html}</ul>
      <p class="sy-empty" data-sys-empty ${rows.total?'hidden':''}>Eşleşen hesap yok.</p>
    </section>
  </div>`;
}
function wireSystem(){
  const root=app.querySelector('.sy'),query=root?.querySelector('[data-sys-query]');
  if(!query)return;
  const list=root.querySelector('[data-sys-rows]'),filter=root.querySelector('[data-sys-status]');
  function pending(value){
    root.setAttribute('aria-busy',String(value));
    for(const b of root.querySelectorAll('[data-sys-end],[data-sys-refresh]'))b.disabled=value;
  }
  function search(){
    systemFilter.query=query.value;systemFilter.status=filter.value;
    const result=systemRows(data.system.accounts);
    list.innerHTML=result.html;
    root.querySelector('[data-sys-empty]').hidden=result.total>0;
    root.querySelector('[data-sys-count]').textContent=result.total;
    for(const b of root.querySelectorAll('.sy-quick button'))b.setAttribute('aria-pressed',String(filter.value===b.dataset.sysFilter));
    pending(systemBusy);
  }
  query.oninput=search;filter.onchange=search;
  pending(systemBusy);
  root.onclick=async e=>{
    const button=e.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-sys-filter')){
      if(button.closest('.sy-quick')){
        filter.value=filter.value===button.dataset.sysFilter?'':button.dataset.sysFilter;
        search();
        return;
      }
      filter.value=button.dataset.sysFilter;query.value='';search();
      root.querySelector('.sy-directory').scrollIntoView({block:'start'});
      filter.focus({preventScroll:true});
      return;
    }
    const id=button.dataset.sysEnd;
    if(systemBusy||(!id&&!button.hasAttribute('data-sys-refresh')))return;
    if(id){
      const account=data.system.accounts.find(a=>a.id===id);
      if(!account||account.id===user.id||!sessionCount(account))return;
      if(!confirm([account.name,account.unit].filter(Boolean).join(' · ')+' için tüm açık oturumlar kapatılsın mı? Kullanıcının tekrar giriş yapması gerekecek.'))return;
    }
    systemBusy=true;pending(true);
    let ended=false;
    try{
      if(id){
        await api('endSessions',{id});ended=true;
      }
      const snapshot=await api('load');
      if(snapshot.user?.id!==user.id||snapshot.user.role!=='admin'||snapshot.user.platform!==true||snapshot.user.building!==user.building)return location.replace(paths.home);
      if(!Array.isArray(snapshot.system?.accounts))throw Error('Sistem verileri alınamadı.');
      data.system=snapshot.system;
      if(root.isConnected){
        data.requests=state.tickets=snapshot.requests;
        data.members=snapshot.members;
        feed=snapshot.feed;
        render();
      }
      toast(ended?'Oturumlar kapatıldı.':'Sistem verileri güncellendi.');
    }catch(error){
      if(error.status===401)return location.replace(paths.home);
      toast(ended?'Oturumlar kapatıldı. Listeyi yenileyin.':error.message||'İşlem tamamlanamadı.');
    }finally{
      systemBusy=false;
      const live=app.querySelector('.sy');
      live?.setAttribute('aria-busy','false');
      for(const b of live?.querySelectorAll('[data-sys-end],[data-sys-refresh]')||[])b.disabled=false;
    }
  };
}

function home(){return platform?systemHome():admin?adminHome():user.management&&managementView?managementPage(managementView):residentHome()}

document.addEventListener('change',e=>{
  if(!e.target.matches('[data-board-month]'))return;
  focusMonth=e.target.value;render();
  document.querySelector('[data-board-month]')?.focus({preventScroll:true});
});

function noticeList(rows){
  if(!rows.length)return '<p>Henüz bir duyuru yayımlanmadı.</p>';
  return list(rows,r=>{
    const n=newsParts(r);
    const when=new Date(r.created).toLocaleDateString('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'long',year:'numeric'});
    const law=/634 sayılı Kat Mülkiyeti Kanunu/i.test(n.body)
      ?'<a class="news-law" href="https://www.mevzuat.gov.tr/MevzuatMetin/1.5.634.htm" target="_blank" rel="noopener noreferrer">634 sayılı Kat Mülkiyeti Kanunu’nu oku</a>':'';
    return `<div class="news-entry" tabindex="-1"><div><i class="news-icon" data-kind="${n.sign}">${miniature(n.sign==='file'?'governance':n.sign==='calendar'?'annual':'news')}</i><span><small>${n.label} · ${h(when)}</small>${n.title?'<strong>'+h(n.title)+'</strong>':''}</span></div><p>${h(n.body)}</p>${law}</div>`;
  });
}

const rosterKey=value=>String(value??'').toLocaleLowerCase('tr').normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i').replace(/[^a-z0-9]/g,'').replace(/^([ab])0+(?=\d)/,'$1');
const phoneInput=n=>n.startsWith('+')?n:'0'+n;
const displayPhone=n=>n?.startsWith('+')?n:n?'0'+n.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/,'$1 $2 $3 $4'):'Telefon bekleniyor';
const initialField=()=>input('password','Başlangıç şifresi · En az 10 karakter','password','','minlength="10" maxlength="128" autocomplete="new-password"');
const canConfirmManagement=r=>r?.active&&r.enrolled&&!r.initial&&r.kind==='owner'&&r.management==='pending';
function rosterSummary(active){
  const units=new Set(active.map(m=>m.unit)),missing=active.filter(m=>!m.phone);
  const waiting=active.filter(m=>m.approvalId).length;
  const roles=active.filter(canConfirmManagement).length;
  return `<b>${units.size} daire</b><span>${active.length} sakin</span>${waiting?'<span>'+waiting+' ilk giriş onayı bekliyor</span>':''}${roles?'<span>'+roles+' yönetim yetkisi onay bekliyor</span>':''}${missing.length?'<span>'+missing.length+' eksik telefon</span>':''}`;
}
function members(){
  const active=data.members.filter(m=>m.active);
  const units=new Set(active.map(m=>m.unit));
  const blocks=[...new Set([...units].map(u=>/^([A-ZÇĞİÖŞÜ]+)-\d+$/.exec(u)?.[1]).filter(Boolean))].sort();
  const filter=`<div class="roster-summary">${rosterSummary(active)}</div>
    <div class="roster-tools p-form"><label>Daire, isim veya telefon<input type="search" data-roster-search autocomplete="off" placeholder="Daire veya kişi ara"></label>
    <label>Filtre<select data-roster-filter><option value="">Tüm kayıtlar</option>
    ${blocks.map(b=>`<option value="${h(b)}">${h(b)} Blok · ${[...units].filter(u=>u.startsWith(b+'-')).length} daire</option>`).join('')}
    <option value="missing">Telefon eksik</option><option value="noPassword">Şifre yok</option><option value="initial">İlk giriş bekleniyor</option>
    ${active.some(m=>m.approvalId)?'<option value="approval">İlk giriş onayı bekleyenler</option>':''}
    <option value="managementPending">Bekleyen yönetim yetkileri</option>
    <option value="owner">Kat malikleri</option><option value="tenant">Kiracılar</option></select></label></div>
    <p role="status" data-roster-result hidden></p>`;
  return card('Sakin ekle',form('addResident',input('name','Ad soyad')+tel+kindsSelect()+input('unit','Daire numarası veya kodu','text','','maxlength="32"')+
    initialField()+'<small>Sakin bu telefon ve şifreyle giriş yapabilir. Şifreyi kendisiyle özel olarak paylaşın. Otomatik mesaj gönderilmez.</small>','Kaydet'))+
    card('Daireler ve sakinler',filter+list(data.members,memberItem));
}
function memberItem(r){
      const status=!r.active?'Pasif':!r.phone?'Telefon eksik':!r.enrolled?'Şifre yok':r.approvalId?'Onay bekliyor':r.initial?'İlk giriş bekleniyor':'Etkin';
      const edit=r.active&&(!r.enrolled||r.initial)?`<details><summary>${r.phone?'Ad veya telefon düzelt':'Telefon ekle'}</summary>${form('contact',
        input('name','Ad soyad','text',r.name,'maxlength="90"')+input('phone','Cep telefonu','tel',r.phone?phoneInput(r.phone):'','autocomplete="off" maxlength="24"')+
        (r.phone?'<small>Telefon numarası değişirse açık oturumlar kapatılır.</small>':''),'Kaydet',r.id)}</details>`:'';
      const access=!r.phone?'':`<details class="member-access"><summary>Giriş ayarları</summary>
        ${r.active&&r.enrolled&&r.initial&&r.approvalId?`<form class="p-form" data-api="firstDecision" data-id="${h(r.id)}">
          <strong>${r.management==='pending'?'İlk giriş ve yönetim erişimi onayı':'İlk giriş onayı'}</strong>
          <small>Kayıtlı numarayı arayıp talebi sakinin başlattığını doğrulayın. Şifresini istemeyin.</small>
          <button class="p-btn primary" type="submit" data-first-decision="approve">İlk girişi onayla</button>
          <button class="p-btn" type="submit" data-first-decision="reject">Talebi reddet</button>
          <div role="alert"></div>
        </form>`:''}
        ${form('resetResident',initialField()+'<small>Yeni şifreyi yalnızca bu sakinle paylaşın. Eski şifre ve açık oturumlar iptal edilir.</small>',!r.active?'Erişimi yeniden aç':r.enrolled?'Şifreyi sıfırla':'İlk şifreyi belirle',r.id)}
        ${canConfirmManagement(r)?op('approveManagement',r.id,'Yönetim erişimini onayla'):''}
        ${r.management?op('revokeManagement',r.id,'Yönetim erişimini kaldır'):''}
        ${r.active?op('disable',r.id,'Erişimi kapat'):''}</details>`;
      return `<div class="member-id"><span class="unit-mark">${h(r.unit)}</span><span><strong>${h(r.name)}</strong><small>${labels[r.kind]} · ${h(displayPhone(r.phone))}</small>${r.management?'<small class="management-status">'+(r.management==='pending'?(r.initial?'Yönetim yetkisi · Kişisel şifre bekleniyor':'Yönetim yetkisi · Onay bekliyor'):'Yönetim erişimi etkin')+'</small>':''}</span>
        ${status?`<em data-stage="${r.active&&r.enrolled?'active':'missing'}">${status}</em>`:''}</div>
        ${edit}<details><summary>Hesap türünü düzenle</summary>${form('kind',kindsSelect(r.kind),'Kaydet',r.id)}</details>${access}`;

}
function filterRoster(e){
  if(!e.target.matches('[data-roster-filter],[data-roster-search]'))return;
  const key=rosterKey(document.querySelector('[data-roster-search]').value);
  const mode=document.querySelector('[data-roster-filter]').value;
  let count=0;
  document.querySelectorAll('.page-members .p-item').forEach((item,i)=>{
    const r=data.members[i];
    const match=!mode||(mode==='missing'?r.active&&!r.phone:mode==='noPassword'?r.active&&r.phone&&!r.enrolled:mode==='initial'?r.active&&r.enrolled&&r.initial:mode==='approval'?r.active&&!!r.approvalId:
      mode==='managementPending'?r.active&&r.management==='pending':['owner','tenant'].includes(mode)?mode===r.kind:r.unit.startsWith(mode+'-'));
    item.hidden=!match||![r.unit,r.name,displayPhone(r.phone)].some(v=>rosterKey(v).includes(key));
    if(!item.hidden)count++;
  });
  const result=document.querySelector('[data-roster-result]');
  result.hidden=!key&&!mode;
  result.textContent=count?count+' kayıt bulundu.':'Eşleşen sakin bulunamadı.';
}
document.addEventListener('input',filterRoster);
document.addEventListener('change',filterRoster);
/*CHECKOUT*/
// Keep filtering local. Switching months and searching must not erase an unfinished payment form.
const billParams=new URLSearchParams(location.search);
const duesView={type:billParams.get('odemetur')==='central'?'central':'dues',
  month:billParams.has('open')?'':data.billingStatus?.length?focusMonth:admin&&data.charges.some(r=>r.period===period)?period:'',status:'all',search:''};
const duesMonth=key=>key==='2026-12-devir'?'Geçmiş dönemden devreden borç':key?new Date(key+'-15T12:00:00Z').toLocaleDateString('tr-TR',{month:'long',year:'numeric',timeZone:'Europe/Istanbul'}):'Tüm dönemler';
function replaceBills(fresh){
  for(const key of ['charges','central','billingStatus','exemptions','meterReconciliations'])data[key]=fresh[key]||[];
}
function canLeaveInvoice(){
  return !document.querySelector('form[data-meter-mode]')&&![...document.querySelectorAll('form[data-api="central"] [data-amount-unit],form[data-api="charge"] [name=amount]')].some(x=>x.value.trim())||
    confirm('Kaydetmediğiniz tutarlar silinecek. Devam edilsin mi?');
}
function duesConfirm(id){
  const r=billRows().find(x=>x.id===id);
  return r?'Daire '+r.unit+' · '+duesMonth(r.period)+'\n'+money(r.cents)+' tutarındaki '+(r.period==='2026-12-devir'?'geçmiş dönem borcunu':r.charge_type==='central'?'merkezi sistem ödemesini':'aidatı')+' tahsil ettiğinizi onaylıyor musunuz?':'Bu ödemeyi aldığınızı onaylıyor musunuz?';
}
const duesSearchMatch=query=>(/^[A-ZÇĞİÖŞÜ]+-\d+$/i.test(duesView.search.trim())
    ?query.split(' ')[0]===rosterKey(duesView.search):query.includes(rosterKey(duesView.search)));
const duesMatches=(month,status,query)=>(!duesView.month||month===duesView.month)&&
  (duesView.status==='all'||duesView.status===status||(duesView.status==='open'&&status!=='paid'))&&duesSearchMatch(query);
function duesOverview(){
  const search=admin&&duesView.search.trim();
  const selected=new Set();
  if(search){
    for(const m of data.members)if(m.active&&duesSearchMatch(rosterKey(m.unit)+' '+rosterKey(m.name)))selected.add(m.unit);
  }
  const rows=billRows().filter(r=>(!duesView.month||r.period===duesView.month)&&
    (!search||selected.has(r.unit)||duesSearchMatch(rosterKey(r.unit))));
  const units=new Set(rows.map(r=>r.unit));
  const scope=search?(units.size===1?'Daire '+h(rows[0].unit):units.size+' daire'):'';

  const sum=xs=>xs.reduce((s,r)=>s+Number(r.cents),0);
  const total=sum(rows),paid=sum(rows.filter(r=>r.paid)),balance=total-paid;
  const today=todayISO(),late=sum(rows.filter(r=>!r.paid&&!isOpeningBalance(r)&&r.due<today));
  const pct=total?Math.min(balance?99:100,Math.round(100*paid/total)):0;
  const caption=admin?(total?'%'+pct+' tahsil edildi':'Kayıt yok'):'Daire '+h(user.unit);
  return `<div class="du-top"><span>${admin?(scope?scope+' · Tahsil edilen':'Tahsil edilen'):'Ödenecek tutar'}</span>
    <strong${debtAttr(!admin&&balance)}>${money(admin?paid:balance)}</strong><span>${caption}</span></div>
    ${admin&&total?`<progress value="${paid}" max="${total}" aria-label="Tahsilat oranı"></progress>`:''}
    <div class="du-totals"><span>${admin?(duesView.type==='central'?'Dairelere yansıtılan':duesView.month==='2026-12-devir'?'Devreden borç':'Toplam aidat'):'Ödenen'}<b>${money(admin?total:paid)}</b></span>
    <span${!admin&&late?' class="du-late"':''}>${admin?'Kalan':'Geciken'}<b${debtAttr(admin?balance:late)}>${money(admin?balance:late)}</b></span></div>`;
}

function nextDuesDate(units){
  // Suggest the first unassigned fifth, leaving the actual date editable.
  const day=new Date(period+'-05T12:00:00Z');
  if(todayISO().slice(-2)>'05')day.setUTCMonth(day.getUTCMonth()+1);
  const billed=new Set(data.charges.map(r=>r.period+'/'+r.unit));
  while(units.length){
    const month=day.toISOString().slice(0,7);
    const eligible=units.filter(u=>!exempt(u,month));
    if(!eligible.length||!eligible.every(u=>billed.has(month+'/'+u)))break;
    day.setUTCMonth(day.getUTCMonth()+1);
  }
  return day.toISOString().slice(0,10);
}
function dues(){
  if(!finance)return card('Aidatlar','<p>Aidat bilgilerini dairenin maliki ve kiracısı görüntüleyebilir.</p>');
  const today=todayISO(),members=(data.members||[]).filter(m=>m.active);
  const names=new Map();
  for(const m of members){
    const residents=names.get(m.unit)||[];
    if(m.name&&!residents.includes(m.name))residents.push(m.name);
    names.set(m.unit,residents);
  }
  const units=[...names.keys()].sort((a,b)=>a.localeCompare(b,'tr',{numeric:true}));
  const months=[...new Set([...billMonths(),focusMonth])].filter(p=>duesView.type==='dues'||p!=='2026-12-devir').sort().reverse();
  const options=(items,chosen)=>items.map(([key,label])=>`<option value="${h(key)}"${chosen===key?' selected':''}>${h(label)}</option>`).join('');
  const central=duesView.type==='central';
  const create=admin&&central?invoiceEditor(units):admin?card('Aidat tanımla',units.length?form('charge',`<label>Daire<select name="unit"><option value="">Tüm uygun daireler</option>${options(units.map(u=>[u,u]),'')}</select></label>`+
    input('due','Son ödeme tarihi','date',nextDuesDate(units))+
    input('amount','Daire başına tutar (TL)','text','','inputmode="decimal" placeholder="0,00"')+
    '<small class="du-preview" aria-live="polite">Muaf ve kayıtlı daireler otomatik atlanır.</small>','Aidat oluştur'):nav('members')):'';
  let count=0;
  // Group management entries by period. Residents see the first bill due first.
  const byUnit=new Intl.Collator('tr',{numeric:true});
  const ordered=billRows().slice().sort((a,b)=>{
    if(admin)return b.period.localeCompare(a.period)||byUnit.compare(a.unit,b.unit);
    if(!!a.paid!==!!b.paid)return a.paid?1:-1;
    return a.paid?b.period.localeCompare(a.period):a.due.localeCompare(b.due);
  });
  const records=ordered.map(r=>{
    const state=r.paid?'paid':isOpeningBalance(r)?'carry':r.due<today?'late':'waiting';
    const status=r.paid?'Borçsuz':state==='carry'?'Borçlu · Devir':state==='late'?'Borçlu · Gecikti':'Borçlu';
    const residents=names.get(r.unit)||[];
    const query=[r.unit,...residents].map(name=>rosterKey(name)).join(' ');
    const visible=duesMatches(r.period,state,query);
    if(visible)count++;
    const stamp=new Date(r.paid||r.due).toLocaleDateString('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'short',year:'numeric'});
    const label='Daire '+r.unit+' · '+duesMonth(r.period);
    return `<article class="p-item du-row" data-charge-id="${h(r.id)}" aria-label="${h(label)}" data-period="${h(r.period)}" data-payment="${state}" data-match="${h(query)}" ${visible?'':'hidden'}>
      ${admin?`<div class="du-detail"><strong>Daire ${h(r.unit)}</strong>${residents.length?`<span>${h(residents.join(', '))}</span>`:''}</div>`:''}
      <div class="du-when">${admin?`<span>${duesMonth(r.period)}</span>`:`<strong>${duesMonth(r.period)}</strong>`}
        ${central&&r.invoice_date?'<small>Kesim · '+h(day(r.invoice_date))+'</small>':''}
        <small>${r.paid?'Ödendi':r.period==='2026-12-devir'?'Devir tarihi':'Son ödeme'} · ${h(stamp)}</small></div>
      <div class="du-amount"><strong>${money(r.cents)}</strong><span>${icon(r.paid?'check':state==='late'?'alert':'clock',14)} ${status}</span></div>
      ${r.disputed?'<b class="du-dispute">Kart ödemesini ödeme kuruluşunun panelinde inceleyin.</b>':''}
      ${admin&&!r.paid&&!r.card?`<button type="button" class="p-btn du-take" data-op="paid" data-id="${h(r.id)}" aria-label="Tahsilatı kaydet · ${h(label)} · ${money(r.cents)}">Tahsilatı kaydet</button>`:''}
      ${cardPayment(r)}
    </article>`;
  }).join('');
  return create+`<section class="p-card du-ledger">
    <div class="du-summary">
      <div class="bill-tabs" role="group" aria-label="Ödeme türü">
        <button data-bill-tab="dues" aria-pressed="${!central}">Aidat</button>
        <button data-bill-tab="central" aria-pressed="${central}">Merkezi sistem</button>
        <button data-bill-refresh aria-label="Ödemeleri yenile" title="Ödemeleri yenile">${icon('refresh',17)}</button>
      </div>
      <div class="du-head"><h1>${central?'Merkezi sistem':admin?'Aidatlar':'Aidatlarım'}</h1>
        <select aria-label="Ödeme dönemi" data-du-month>${options(['',...months].map(k=>[k,duesMonth(k)]),duesView.month)}</select></div>
      <div class="du-figures" aria-live="polite">${duesOverview()}</div>
      <div data-billing-info>${billInfo()}</div>
      ${unitBalanceLink()}
      ${transferLink()}
      ${cardComingSoon()}
    </div>
    <div class="du-list">
      <div class="du-caption"><h2>${central?(admin?'Fatura kayıtları':'Faturalarım'):admin?'Aidat kayıtları':'Aidat kayıtlarım'}</h2><span role="status" data-du-count>${count} kayıt</span></div>
      <div class="du-filter p-form">
      ${admin?`<label><span class="du-sr">Daire veya sakin</span><input data-du-query type="search" value="${h(duesView.search)}" placeholder="Daire veya isim" autocomplete="off"></label>`:''}
      <label><span class="du-sr">Ödeme durumu</span><select data-du-status>${options([['all','Tüm durumlar'],['open','Borçlu'],['paid','Borçsuz'],['late','Gecikti'],['waiting','Vadesi geçmedi']],duesView.status)}</select></label></div>
      <div class="du-empty" ${count?'hidden':''}>${records?'Bu seçimle eşleşen kayıt yok.':central?'Henüz fatura kaydı yok.':'Henüz aidat kaydı yok.'}
      ${records?'<button type="button" data-du-reset class="p-btn">Tümünü göster</button>':''}</div>
      ${records}
    </div></section>`;
}

function filterDues(event){
  const el=event.target, ledger=el.closest('.page-dues .du-ledger');
  if(!ledger)return;
  const month=ledger.querySelector('[data-du-month]'),status=ledger.querySelector('[data-du-status]'),search=ledger.querySelector('[data-du-query]');
  if(el.closest('[data-du-reset]')){
    month.value='';status.value='all';if(search)search.value='';
    month.focus();
  }
  duesView.month=month.value;duesView.status=status.value;duesView.search=search?.value||'';
  ledger.querySelector('.du-figures').innerHTML=duesOverview();
  if(el===month||el.closest('[data-du-reset]')){
    ledger.querySelector('[data-billing-info]').innerHTML=billInfo();
    const editor=document.querySelector('form[data-api="central"]');
    if(editor&&!meterDrafts.has(editor)&&![...editor.querySelectorAll('[data-amount-unit]')].some(x=>x.value)){
      editor.elements.period.value=duesView.month==='2026-12-devir'?focusMonth:duesView.month||focusMonth;invoicePreview(editor);
    }
  }
  let count=0;
  for(const row of ledger.querySelectorAll('.du-row')){
    row.hidden=!duesMatches(row.dataset.period,row.dataset.payment,row.dataset.match);
    if(!row.hidden)count++;
  }
  ledger.querySelector('[data-du-count]').textContent=count+' kayıt';
  ledger.querySelector('.du-empty').hidden=count>0;
}
document.addEventListener('change',e=>{if(e.target.matches('[data-du-month],[data-du-status]'))filterDues(e)});
document.addEventListener('click',e=>{if(e.target.closest('[data-du-reset]'))filterDues(e)});
document.addEventListener('input',e=>{
  if(e.target.matches('[data-du-query]'))return filterDues(e);
  const invoice=e.target.closest('.page-dues form[data-api="central"]');
  if(invoice&&!invoice.dataset.saving)return invoicePreview(invoice);
  const editor=e.target.closest('.page-dues form[data-api="charge"]');
  if(!editor)return;
  const {unit,due,amount}=editor.elements, month=due.value.slice(0,7);
  const billed=new Set(data.charges.filter(r=>r.period===month).map(r=>r.unit));
  const count=new Set(data.members.filter(m=>m.active&&(!unit.value||m.unit===unit.value)&&!billed.has(m.unit)&&!exempt(m.unit,month)).map(m=>m.unit)).size;
  let cents=0;
  try{cents=governanceDomain.parseMoney(amount.value)}catch{}
  editor.querySelector('.du-preview').textContent=month?duesMonth(month)+' · '+
    (count?count+' daire'+(cents?' · Toplam '+money(cents*count):''):'Seçili daireler muaf veya kayıtlı.'):'Son ödeme tarihini seçin.';
});

const supportPrefix='[Teknik destek] ';
const supportTopics=['Giriş ve hesap','Bildirimler','Ödeme ekranı','Uygulama hatası','Diğer'];
const isSupport=r=>r.body.startsWith(supportPrefix);
const supportCases=()=>data.requests.filter(r=>isSupport(r)&&(admin||user.unit&&r.unit===user.unit));
const openCases=()=>supportCases().filter(r=>r.status!=='Tamamlandı').length;
function supportLink(){
  const count=openCases();
  return `<button type="button" class="support-link" data-go="support">${miniature('support')}<span>Uygulama teknik desteği</span>${count?`<small>${count} açık</small>`:''}${icon('chevron',16)}</button>`;
}
function tickets(technical=false){
  const create=technical?card('Uygulama sorunu bildir',form('request',
    `<label>Konu<select name="category" required><option value="">Konu seçin</option>${supportTopics.map(t=>`<option>${h(t)}</option>`).join('')}</select></label>
    <label>Sorununuz<textarea name="body" maxlength="1700" rows="5" required aria-describedby="support-note" placeholder="Hangi ekranda ne oldu?"></textarea></label>
    <small id="support-note">Şifrenizi veya kart bilgilerinizi paylaşmayın.</small>`,'Talebi gönder')):
    admin?'':card('Bina yönetimine talep ilet',form('request',
      '<label>Talebiniz<textarea name="body" required maxlength="1800" rows="4" placeholder="Örneğin, giriş katında asansör düğmesi çalışmıyor."></textarea></label>',
      'Bina yönetimine gönder'));
  // The API supplies only the signed-in person's or managed building's records.
  const rows=(technical?supportCases():data.requests.filter(r=>!isSupport(r)))
    .sort((a,b)=>Number(a.status==='Tamamlandı')-Number(b.status==='Tamamlandı'));
  const controls=technical?`<div class="support-tools">
    <button type="button" data-go="tickets">${miniature('tickets')} Bina taleplerine dön</button>
    ${rows.length?`<select data-support-filter aria-label="Destek talebinin durumu"><option value="">Tüm durumlar</option>
      ${['Yeni','İşlemde','Tamamlandı'].map(v=>`<option>${v}</option>`).join('')}</select>`:''}
  </div>` :'';
  const empty=technical?'Henüz uygulama destek talebi yok.':admin?'Şu anda sakinlerden gelen bir talep yok.':'Oluşturduğunuz talepleri ve yönetimin yanıtlarını burada görebilirsiniz.';
  const entries=list(rows,r=>{
    const response=admin?`<details><summary>${r.reply?'Yanıtı düzenle':'Yanıtla'} veya durumu güncelle</summary>${form('reply',
      `<label>Durum<select name="status">${['İşlemde','Tamamlandı'].map(v=>`<option ${v===r.status?'selected':''}>${v}</option>`).join('')}</select></label><label>Yanıtınız<textarea required name="reply" maxlength="1800">${h(r.reply||'')}</textarea></label>`,'Kaydet',r.id)}</details>`:'';
    const [topic,...lines]=technical?r.body.slice(supportPrefix.length).split('\n'):[];
    const source=r.unit?'Daire '+r.unit:'Yönetim';
    const title=technical?topic||'Teknik destek':source;
    const member=technical&&admin&&r.requester?data.members.find(m=>m.id===r.requester):null;
    const manage=member?`<button type="button" class="support-link" data-go="members" data-support-member="${h(member.id)}">${icon('profile',16)}<span>${h(member.name)} · Hesabı yönet</span>${icon('chevron',16)}</button>`:'';
    const stampText=technical&&admin?source+' · '+stamp(r.created):stamp(r.created);
    return `<div class="ticket-title"><strong>${h(title)}</strong><span class="ticket-status" data-ticket="${h(r.status)}">${h(r.status)}</span></div>
      <small>${h(stampText)}</small><p>${h(technical?lines.join('\n'):r.body)}</p>${manage}${r.reply?`<p class="ticket-reply"><b>${technical?'Teknik destek yanıtı':'Bina yönetiminin yanıtı'}</b>${h(r.reply)}</p>`:''}${response}`;
  });
  const title=technical?'Uygulama teknik desteği':admin?'Bina yönetimine gelen talepler':'Bina yönetimine taleplerim';
  const inbox=card(title,controls+(rows.length?entries:`<p>${empty}</p>`)+
    (technical&&rows.length?'<p hidden data-support-empty role="status">Bu durumda talep yok.</p>':''));
  return create+inbox+(technical?'':supportLink());
}
function wireSupport(){
  const filter=app.querySelector('[data-support-filter]');
  if(!filter)return;
  filter.onchange=()=>{
    let visible=0;
    for(const item of app.querySelectorAll('.page-support .p-item')){
      item.hidden=!!filter.value&&item.querySelector('[data-ticket]').dataset.ticket!==filter.value;
      if(!item.hidden)visible++;
    }
    app.querySelector('[data-support-empty]').hidden=visible>0;
  };
}

function content(){
  if(admin&&state.page==='bank')return bankPage();
  if(state.page==='alerts')return notificationPage();
  if(state.page==='account')return managementLink()+card('Gizlilik ve başvurular',`<a href="/gizlilik.html" target="_blank" rel="noopener" style="font-size:14px;color:#144584;text-decoration:underline">KVKK, gizlilik ve kullanım koşulları</a>`)+card(user.name,`<p>${platform?'Sistem admini':admin?'Yönetici':labels[user.kind]+' · Daire '+h(user.unit)} · ${h(user.site)}</p>${supportLink()}${op('logout','','Oturumu kapat')}`)+card('Şifre değiştir',form('password',input('old',user.initial?'Mevcut şifre (başlangıç şifresi)':'Mevcut şifre','password','','maxlength="128" autocomplete="current-password"')+input('password','Yeni şifre · En az '+(platform?15:10)+' karakter','password','','minlength="'+(platform?15:10)+'" maxlength="128" autocomplete="new-password"'),'Değiştir ve diğer oturumları kapat'));
  if(state.page==='home')return home();
  if(platform&&state.page==='building')return adminHome();
  if(state.page==='tickets')return tickets();
  if(state.page==='support')return tickets(true);
  if(state.page==='dues')return dues();
  if(state.page==='studio')return YStudio.page();
  if(state.page==='news')return (admin?card('Duyuru yayımla',form('notice',text('body','Tüm sakinlere'),'Yayımla')):'')+card('Duyurular',(admin?`<button class="board-compose" data-go="alerts" data-compose-decision>${icon('file',17)} Yönetim kararı paylaş ${icon('chevron',14)}</button>`:'')+noticeList(data.notices));
  if(state.page==='owners')return ownersPage();
  if(!admin){
    if(state.page==='annual')return card('Yıllık iş planı',list(data.works,r=>`<strong>${h(r.title)}</strong><p>${day(r.date)} · ${h(YonetirAnnualPlan.STATUSES[r.status])}</p>`));
    if(state.page==='rules')return card('Daire bildirimleri',list(data.incidents,r=>'<strong>'+h(r.summary)+'</strong>'+r.sharedWarnings.map(w=>'<p>'+h(w.text)+'</p>').join('')+r.replies.map(w=>'<p>'+h(w.text)+'</p>').join('')+(r.stage==='closed'?'<p>'+h(r.resolution)+'</p>':form('incident','<input type="hidden" name="version" value="'+r.version+'">'+text('body','Yanıtınız'),'Yanıtla',r.id))))+card('Apartman kuralları',list(data.published,r=>`<strong>${h(r.title)}</strong><p>${h(r.body)}</p>`));
    if(state.page==='decisions')return card('Görüş oylamaları',list(data.ballots,r=>`<strong data-ballot-id="${h(r.id)}">${h(r.title)}</strong><p>${h(r.description)}</p><small>Görüşünüz · ${h(YonetirDecisionVoting.CHOICES[r.choice]||'Henüz yok')}</small>${r.status==='open'?form('vote',`<input type="hidden" name="version" value="${r.version}"><label>Görüşünüz<select name="choice" required><option disabled value="" ${r.choice?'':'selected'}>Bir seçenek seçin</option>${['yes','no','abstain'].map(k=>`<option value="${k}" ${r.choice===k?'selected':''}>${h(YonetirDecisionVoting.CHOICES[k])}</option>`).join('')}</select></label>`,r.choice?'Görüşümü güncelle':'Görüşümü kaydet',r.id):''}`));
    return '';
  }
  // The directory must work on a fresh visit before the management bundle loads.
  if(state.page==='members')return members();
  return ({expenses:expensesPage,annual:annualController.page,governance:governancePage,audit:governancePage,decisions:decisionVotingController.page,paperwork:documentController.page,advisory:advisoryController.page,rules:buildingRulesController.page,arrears:arrearsController.page})[state.page]();
}

function adaptWorkspace(scroll){
  const directory=document.querySelector('.home-menu');
  if(directory)directoryEvents(directory);
  const side=document.querySelector('.p-side');
  side.scrollTop=scroll;
  const selected=side.querySelector('.chosen');
  if(selected){
    selected.setAttribute('aria-current','page');
    if(side.clientHeight&&(selected.offsetTop<scroll||selected.offsetTop+selected.offsetHeight>scroll+side.clientHeight))
      side.scrollTop=selected.offsetTop-side.clientHeight/2;
  }
  const table=document.querySelector('.svc-package-table table');
  if(table){
    const names=[...table.tHead.rows[0].cells].map(c=>c.firstChild.textContent);
    for(const row of table.tBodies[0].rows)for(const cell of row.querySelectorAll('td'))cell.dataset.plan=names[cell.cellIndex];
  }
  const page=document.querySelector('main.page');
  const editor=page.querySelector(':scope > .p-card:first-child > form:is([data-api=addResident],[data-api=charge],[data-api=central],[data-api=notice],[data-api=request])');
  if(!editor||!page.querySelector(':scope > .p-card:nth-child(2)'))return;
  page.classList.add('has-editor');
  const heading=editor.previousElementSibling;
  const trigger=document.createElement('button');
  trigger.className='editor-toggle';
  trigger.type='button';
  trigger.setAttribute('aria-expanded',String(editor.dataset.api!=='central'&&!page.querySelector('.p-item')));
  editor.id='record-editor';
  trigger.setAttribute('aria-controls',editor.id);
  trigger.innerHTML=icon('plus',18)+(editor.dataset.api==='central'?'Payölçer PDF’si veya fatura ekle':h(heading.textContent));
  trigger.onclick=()=>trigger.setAttribute('aria-expanded',String(trigger.getAttribute('aria-expanded')!=='true'));
  editor.before(trigger);
  if(editor.dataset.api==='charge')editor.elements.due.dispatchEvent(new Event('input',{bubbles:true}));
}
document.addEventListener('keydown',event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&!document.querySelector('dialog[open],.modal-backdrop')){
    event.preventDefault();menu();
  }
});
// Offer setup after sign-in, without interrupting payment returns, changing
// focus or invoking a system prompt outside a direct user gesture.
const deviceGuide=host.installGuide;
const onAndroid=/Android/i.test(navigator.userAgent);
let setupPending=false,showSteps=false;
// Promote the same device controls only on a clean mobile home launch.
// Capture the original address before openAddress() normalises deep links.
function normalDeviceLaunch(){
  if(!(ios||onAndroid)||!deviceGuide?.firstVisit||location.hash||location.search)return false;
  if(location.pathname!==paths.home)return false;
  try{return !sessionStorage.getItem('checkout-charge')&&!sessionStorage.getItem('bank-result')}catch{return false}
}
function showDeviceWelcome(){
  const box=app.querySelector('.page-home .device-guide');
  if(!box||state.page!=='home'||navigation!==1||state.modal||setupPending||document.hidden||
    document.querySelector('dialog[open],.modal-backdrop,[aria-modal="true"]')||!deviceGuide.firstVisit)return;
  const dialog=document.createElement('dialog');
  if(typeof dialog.showModal!=='function')return;
  dialog.className='fd-welcome';
  dialog.setAttribute('aria-labelledby','fd-title');
  dialog.setAttribute('aria-describedby','fd-note');
  dialog.innerHTML=`<header>${logo}<button type="button" aria-label="Kapat">${icon('close',20)}</button></header>
    <div class="fd-system">${ios?'iPhone ve iPad':'Android'}</div>
    <h2 id="fd-title" tabindex="-1" autofocus></h2><p id="fd-note"></p>`;
  dialog.querySelector('header button').onclick=()=>dialog.close();
  dialog.onclick=e=>{
    if(e.target!==dialog)return;
    const b=dialog.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
  };
  dialog.onclose=()=>{
    if(!dialog.isConnected)return;
    dialog.remove();
    showSteps=false;
    drawDeviceGuide();
    app.querySelector('.device-guide button,.h-bell')?.focus({preventScroll:true});
  };
  dialog.append(box);
  app.append(dialog);
  try{
    drawDeviceGuide();
    dialog.showModal();
    deviceGuide.introduced();
  }catch{
    dialog.remove();
    drawDeviceGuide();
  }
}
function dressDeviceWelcome(dialog,box,install,push,native){
  const title=install?'Yönetir’i ana ekranınıza ekleyelim mi?':'Bildirimleri açalım mı?';
  const note=install?
    ios?'Safari’de ana ekranınıza ekleyin. Sonra Yönetir’i simgesinden açarak bildirimlere izin verebilirsiniz.':
      push?'Yönetir’e tek dokunuşla ulaşın. Duyurular ve talep yanıtları için bildirimleri de açabilirsiniz.':
      'Yönetir’e telefonunuzdaki uygulama simgesinden tek dokunuşla ulaşın.':
    'Duyurular ve talep yanıtları bu cihaza gelsin. İstediğiniz zaman Bildirimler’den kapatabilirsiniz.';
  dialog.querySelector('#fd-title').textContent=title;
  dialog.querySelector('#fd-note').textContent=note;
  box.querySelector('.dg-copy').remove();
  const add=box.querySelector('[data-dg-install]'),notify=box.querySelector('[data-dg-push]');
  if(add){
    const share='<svg width="19" height="19" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V2m-4 4 4-4 4 4M7 10H4v12h16V10h-3"/></svg>';
    add.innerHTML=(ios?share:icon('download',19))+(native?'Ana ekrana ekle':showSteps?'Adımları gizle':'Ekleme adımlarını göster');
    add.parentElement.prepend(add);
    if(!native){
      const instructions=box.querySelector('#dg-steps');
      const items=ios?['Safari’de <b>Paylaş</b> simgesine dokunun.', '<b>Ana Ekrana Ekle</b> seçeneğini açıp <b>Ekle</b>’ye dokunun.', 'Yönetir’i yeni simgesinden açın. Bildirim iznini buradan verebilirsiniz.']:
        ['Bu sayfayı Chrome’da açın.', 'Sağ üstteki <b>⋮</b> menüsünden <b>Ana ekrana ekle</b> veya <b>Uygulamayı yükle</b> seçeneğini seçin.', 'Telefondaki ekleme isteğini onaylayın.'];
      instructions.innerHTML='<ol>'+items.map(item=>'<li>'+item+'</li>').join('')+'</ol>';
      add.after(instructions);
    }
  }
  if(notify)notify.innerHTML=icon('bell',19)+'Bildirimleri aç';
}

function drawDeviceGuide(){
  if(!deviceGuide)return;
  const onHome=state.page==='home';
  const anchor=app.querySelector(onHome?'.ya-title,.yr-title,.sy-heading':'.n-center .n-push');
  if(!anchor)return;
  const push=onHome&&!needsInstall&&supportsPush&&data.pushKey&&!device&&Notification.permission==='default';
  const install=!deviceGuide.standalone&&(deviceGuide.native||ios||onAndroid||!onHome&&deviceGuide.offered);
  const prior=app.querySelector('.device-guide');
  const welcome=prior?.closest('dialog.fd-welcome');
  if((onHome&&deviceGuide.paused)||(!push&&!install)||(!onHome&&needsInstall)){
    welcome?.close();
    prior?.remove();
    return;
  }
  const box=prior||document.createElement('aside');
  box.className='device-guide';
  box.setAttribute('aria-label','Cihaz ayarları');
  const native=deviceGuide.native;
  const title=push?'Bildirimleri açmak ister misiniz?':ios||onAndroid?'Yönetir’i ana ekrana ekleyin':'Yönetir’i yükleyin';
  const subtitle=push?'Duyurular ve talep yanıtları bu cihaza gelsin.':
    needsInstall?'iPhone ve iPad’de bildirimler için Yönetir’i ana ekran simgesinden açın.':'Yönetir’e uygulama simgesinden erişin.';
  const steps=ios?'Safari’de Paylaş’a, ardından “Ana Ekrana Ekle” ve “Ekle”ye dokunun. Simgeyi açıp Bildirimler’den izin verin.':
    onAndroid?'Chrome’da ⋮ menüsünü açıp “Ana ekrana ekle” veya “Uygulamayı yükle”yi seçin. Bu seçenek yoksa adresi Chrome’da açın.':
    'Adres çubuğundaki yükleme simgesini veya tarayıcı menüsündeki uygulama yükleme seçeneğini kullanın.';
  const how=push?'Ana ekrana ekle':'Nasıl eklerim?';
  const help=install&&!native&&showSteps;
  box.innerHTML=`<div class="dg-copy">${icon(push?'bell':'plus',20)}<div><b>${title}</b><span>${subtitle}</span></div></div>
    <div class="dg-actions">
      ${push?'<button type="button" data-dg-push>Bildirimleri aç</button>':''}
      ${install?`<button type="button" data-dg-install${native?'':' aria-expanded="'+help+'" aria-controls="dg-steps"'}>${native?(ios||onAndroid?'Ana ekrana ekle':'Yükle'):help?'Adımları gizle':how}</button>`:''}
      ${onHome?'<button type="button" data-dg-later>Daha sonra</button>':''}
    </div>
    ${install&&!native?`<div id="dg-steps"${help?'':' hidden'}>${steps}</div>`:''}`;
  if(welcome)dressDeviceWelcome(welcome,box,install,push,native);
  if(!prior)anchor.after(box);
  for(const button of box.querySelectorAll('button'))button.disabled=setupPending;
  box.onclick=async e=>{
    const btn=e.target.closest('button');
    if(!btn||setupPending)return;
    if(btn.hasAttribute('data-dg-later')){
      deviceGuide.later();welcome?.close();box.remove();return;
    }
    if(btn.hasAttribute('data-dg-install')&&!deviceGuide.native){
      showSteps=!showSteps;
      box.querySelector('#dg-steps').hidden=!showSteps;
      btn.setAttribute('aria-expanded',String(showSteps));
      if(welcome){
        btn.lastChild.nodeValue=showSteps?'Adımları gizle':'Ekleme adımlarını göster';
        if(showSteps)box.querySelector('#dg-steps').scrollIntoView({block:'nearest'});
      }else btn.textContent=showSteps?'Adımları gizle':how;
      return;
    }
    setupPending=true;
    for(const button of box.querySelectorAll('button'))button.disabled=true;
    try{
      if(btn.hasAttribute('data-dg-push')){
        if(device||Notification.permission!=='default')return;
        await allowPush();
        if(!device)deviceGuide.later();
        toast(device?'Bildirimler açıldı.':'Bildirimler kapalı. Bildirimler bölümünden ayarlayabilirsiniz.');
      }else{
        showSteps=false;
        if(!await deviceGuide.prompt())deviceGuide.later();
      }
    }catch{
      welcome?.close();
      toast('İşlem tamamlanamadı. Bildirimler bölümünden tekrar deneyin.');
    }finally{
      setupPending=false;drawDeviceGuide();
    }
  };
}
if(deviceGuide)deviceGuide.update=drawDeviceGuide;

function render(){
  document.querySelector('[data-unit-dialog]')?.close();
  document.querySelector('[data-transfer-dialog]')?.close();
  const sideScroll=document.querySelector('.p-side')?.scrollTop||0;
  if(state.page==='home'||platform&&state.page==='building')state.governancePeriod=period;
  state.units=currentUnits();
  const main=content();
  const active=dock.some(d=>d[0]===dockPage());
  app.innerHTML=`<div class="p-shell app-role-${user.role}"><aside class="p-side">${logo}<nav aria-label="Ana menü">${directoryItems('side')}</nav></aside>
    <div class="p-body"><header class="p-head"><button data-go="home" class="h-brand" aria-label="Ana sayfa"><i>${icon(state.page==='home'?'building':'arrow',20)}</i><span>${h(user.site)}<small>${state.page==='home'?'PIST Yönetir':h(pages[state.page][0])}</small></span></button>
    <div><button class="desktop-search" data-search-menu aria-label="İşlem ara">${icon('search',18)} İşlem ara <kbd>${/Mac/.test(navigator.platform)?'⌘ K':'Ctrl K'}</kbd></button><button class="h-bell" data-go="alerts" aria-label="Bildirimler">${miniature('alerts')}</button><button class="h-person" data-go="account" aria-label="Hesabım">${h(initials)}</button></div></header>
    <main class="page page-${state.page}${platform&&state.page==='building'?' page-home':''}${state.page==='support'?' page-tickets':''}">${main}</main></div><nav class="p-foot" aria-label="Ana menü">${dock.map(d=>compact(...d)).join('')}<button class="${active?'':'chosen'}" data-open-menu>${miniature('menu')}<span>Menü</span></button></nav>${modalHTML()}</div>`;

  adaptWorkspace(sideScroll);
  if(state.page==='support')wireSupport();
  if(platform&&state.page==='home')wireSystem();
  if(!admin&&state.page==='home')wireResidentNotices();
  updateBadge();
  const publish=document.querySelector('#form-voting-publish');
  if(publish)publish.insertAdjacentHTML('afterbegin','<label class="field">Kapanış günü · İsteğe bağlı<input type="date" data-ballot-end></label><p>Türkiye saatiyle 09.00’da oy alımı durur. Tarihi boş bırakırsanız oylamayı siz kapatırsınız. Yayımladığınızda uygun malik ve belgeli vekil hesaplarına bildirim gider.</p>');
  const meeting=document.querySelector('#form-gov-meeting');
  if(meeting)meeting.insertAdjacentHTML('afterbegin','<p>Başlık ve gündem kaydedildiğinde malik ve yetkili vekillere bildirilir. Özel bilgi eklemeyin.</p>');
   if(typeof decorateSections==='function')decorateSections();
   if(typeof decorateShell==='function')decorateShell();
   drawDeviceGuide();
}
function routePath(key){
  if(key==='dues'&&duesView.type==='central')return paths.central;
  if(key==='studio'&&!admin)return paths.breakdown;
  return Object.hasOwn(paths,key)?paths[key]:paths.home;
}
function syncAddress(replace=false){
  const path=routePath(state.page);
  if(replace||path!==location.pathname||location.search||location.hash)
    history[replace||location.pathname===path?'replaceState':'pushState'](null,'',path);
  document.title=(path===paths.central?'Merkezi sistem':pages[state.page][0])+' · PIST Yönetir';
}
async function openAddress(first=false){
  const slug=location.pathname.replace(/\/+$/,'')||'/';
  const legacy=location.hash.slice(1);
  let key=Object.hasOwn(paths,legacy)?legacy:Object.keys(paths).find(k=>paths[k]===slug);
  const central=key==='central'||(key==='dues'&&new URLSearchParams(location.search).get('odemetur')==='central');
  if(central)key='dues';
  if(key==='breakdown')key='studio';
  if(!Object.hasOwn(pages,key))key='home';
  if(!first&&state.page==='dues'&&!canLeaveInvoice()){syncAddress(true);return;}
  if(key==='dues')Object.assign(duesView,{type:central?'central':'dues',search:'',status:'all'});
  await go(key,true);
}
window.addEventListener('popstate',()=>openAddress());
let navigation=0;
const ready=new Set();
async function go(k,replace=false){
  const turn=++navigation;
  managementView=null;
  const feature=k==='bank'?'bank':admin?(['governance','audit','expenses','owners','studio','annual','paperwork','decisions','rules','advisory','arrears'].includes(k)?'workspace':null):(['owners','decisions'].includes(k)?k:null);
  if(feature&&!ready.has(feature)){
    app.setAttribute('aria-busy','true');
    try{
      await asset(feature);ready.add(feature);
      if(turn!==navigation)return false;
    }catch{
      if(turn===navigation){
        if(!app.querySelector('.p-shell'))go('home',true);
        toast('Bölüm yüklenemedi. Tekrar deneyin.');
      }
      return false;
    }finally{app.removeAttribute('aria-busy')}
  }
  if(!Object.hasOwn(pages,k)){toast('Bu hesaba açık bir işlem değil.');return;}
  state.modal=null;state.page=k;syncAddress(replace);render();window.scrollTo(0,0);
}
function openModal(type,extra){state.modal={type,...extra};render()}
// Roster edits have already been committed when this starts. A retry only reads.
const rosterEdits=new Set(['approveManagement','revokeManagement','contact','kind','resetResident','disable','addResident','firstDecision']);
async function refreshRoster(actionName,id){
  const locate=()=>[...app.querySelectorAll('.page-members form[data-api],.page-members [data-op]')]
    .find(f=>(f.dataset.api||f.dataset.op)===actionName&&f.dataset.id===(id||''));
  const current=locate();
  if(current){
    const status=current.querySelector('[role=alert]');
    if(status)status.textContent='Kaydedildi. Güncel bilgiler alınıyor…';
    const submit=current.querySelector('[type=submit]');
    if(submit)submit.disabled=true;
    for(const password of current.querySelectorAll('input[type=password]'))password.value='';
  }
  try{
    const snapshot=await api('load');
    const actor=snapshot?.user;
    if(!actor)throw Error('Eksik yanıt.');
    if(!admin||actor.id!==user.id||actor.role!=='admin'||actor.building!==user.building){
      return expireRoster();
    }
    if(platform){
      if(actor.platform!==true)return expireRoster();
      data.system=snapshot.system;
    }
    if(!Array.isArray(snapshot.members))throw Error('Liste alınamadı.');
    if(actionName==='addResident'){
      data.members=snapshot.members;
      for(const key of Object.keys(window.portalMembers))if(key)delete window.portalMembers[key];
      data.members.forEach(updateMemberLabel);
      if(state.page==='members'){
        const term=app.querySelector('[data-roster-search]')?.value||'';
        const filter=app.querySelector('[data-roster-filter]')?.value||'';
        render();
        app.querySelector('[data-roster-search]').value=term;
        app.querySelector('[data-roster-filter]').value=filter;
      }
    }else{
      const member=snapshot.members.find(row=>row.id===id);
      const index=data.members.findIndex(row=>row.id===id);
      if(!member||index<0)throw Error('Kayıt bulunamadı.');
      data.members[index]=member;
      updateMemberLabel(member);
      // Keep the mounted list, filters, scroll and drafts of other members.
      const row=app.querySelectorAll('.page-members .p-item')[index];
      if(row){
        const template=document.createElement('template');
        template.innerHTML=memberItem(member);
        const updated=template.content;
        const panel=row.querySelector('.ysx-member-panel');
        const identity=updated.querySelector('.member-id');
        const toggle=row.querySelector('.ysx-member-options');
        if(toggle)identity.append(toggle);
        row.querySelector('.member-id').replaceWith(identity);
        if(panel)panel.replaceChildren(...updated.children);
        else row.replaceChildren(identity,...updated.children);
        const active=data.members.filter(m=>m.active);
        const summary=app.querySelector('.page-members .roster-summary');
        if(summary)summary.innerHTML=rosterSummary(active);
      }
    }
    app.querySelector('[data-roster-filter]')?.dispatchEvent(new Event('change',{bubbles:true}));
    toast('Sakin bilgileri güncellendi.');
  }catch(error){
    if(error.status===401||error.status===403)return expireRoster();
    const message='Kaydedildi ancak liste yenilenemedi.';
    const form=locate();
    if(!form){toast(message);return;}
    const box=form.querySelector('[role=alert]')||form.parentElement.querySelector('[data-refresh-status]')||document.createElement('div');
    if(!box.isConnected){box.dataset.refreshStatus='';box.setAttribute('role','alert');form.after(box)}
    box.textContent=message+' ';
    const retry=document.createElement('button');
    retry.type='button';retry.className='p-btn';retry.textContent='Bilgileri yeniden al';
    retry.onclick=()=>{retry.disabled=true;refreshRoster(actionName,id);};
    box.append(retry);
  }
  function updateMemberLabel(member){
    if(member.active&&member.enrolled&&['owner','proxy'].includes(member.kind))
      window.portalMembers[member.id]=member.unit+' · '+member.name+' · '+labels[member.kind];
    else delete window.portalMembers[member.id];
  }
  function expireRoster(){
    app.innerHTML='<section class="p-wait" role="alert"><strong>Oturum değişti.</strong><a href="/">Girişe dön</a></section>';
    location.replace(paths.home);
  }
}
async function action(a,body={}){
  await queue;if(failed)return;
  if(a==='logout'&&device){body.endpoint=device.endpoint;await device.unsubscribe().catch(()=>{});navigator.clearAppBadge?.().catch(()=>{});}
  if(['cardStart','cardCheck','cardRelease','receipt'].includes(a))return cardAction(a,body);
  if(a==='contact'){
    const row=data.members.find(m=>m.id===body.id);
    body={...body,previousName:row.name,previousPhone:row.phone};
  }
  const r=await api(a,body);
  if(rosterEdits.has(a)){
    if(!r?.ok)throw Error('İşlem doğrulanamadı. Lütfen kaydı kontrol edin.');
    return refreshRoster(a,body.id);
  }
  if(a==='logout'){location.replace(paths.home);return;}
  if(a==='decision'||a==='remind'){
    feedTab='sent';await refreshFeed(true);toast(a==='decision'?r.count+' kişinin bildirim kutusuna eklendi.':'Hatırlatma sıraya alındı.');return;
  }
  if(['paid','charge','central','request','reply','notice'].includes(a)){
    // Re-read authoritative rows without replacing the page or outstanding module edits.
    try{
      const fresh=await api('load');
      if(fresh.user.id!==user.id||fresh.user.kind!==user.kind||fresh.user.unit!==user.unit)return location.reload();
      if(platform){
        if(fresh.user.platform!==true||fresh.user.building!==user.building)return location.replace(paths.home);
        data.system=fresh.system;
      }
      data.requests=state.tickets=fresh.requests;
      replaceBills(fresh);
      if(a==='charge'||a==='central'){focusMonth=body.period;Object.assign(duesView,{month:body.period,type:a==='charge'?'dues':'central',status:'all',search:''});}
      data.notices=fresh.notices;
      feed=fresh.feed;
      render();toast('Kaydedildi.');
    }catch{location.reload()}
    return;
  }
  if(a==='password'){
    user.initial=false;render();toast('Şifreniz değiştirildi. Diğer oturumlar kapatıldı.');return;
  }
  location.reload();
}
const handlers={arr:arrearsController,br:buildingRulesController,voting:decisionVotingController,annual:annualController,doc:documentController,svc:advisoryController};
document.addEventListener('submit',async e=>{
  const f=e.target;
  if(f.dataset.studio)return;
  e.preventDefault();
  const v=Object.fromEntries(new FormData(f));
  if(f.dataset.api){
    if(f.dataset.api==='central'&&f.dataset.saving)return;
    const btn=f.querySelector('[type=submit]');btn.disabled=true;
    const logout=f.dataset.api==='password'&&document.querySelector('[data-op=logout]');
    if(logout){logout.disabled=true;btn.textContent='Şifre değiştiriliyor…';}
    try{
      if(f.dataset.api==='firstDecision'){
        const person=data.members.find(m=>m.id===f.dataset.id);
        const decision=e.submitter?.dataset.firstDecision;
        if(!person?.approvalId||!['approve','reject'].includes(decision)){btn.disabled=false;return;}
        const prompt=decision==='approve'?'Kayıtlı numaradan sakini doğruladınız mı? Onaylarsanız yeni şifresiyle giriş yapabilir.':'İlk giriş talebi reddedilsin mi? Sakin yeniden başvurabilir.';
        v.confirmManagement=decision==='approve'&&person.management==='pending';
        const note=v.confirmManagement?'\nDaire bazlı borçları içeren salt okunur yönetim paneli de açılacak.':'';
        if(!confirm(person.unit+' · '+person.name+'\n'+prompt+note)){btn.disabled=false;return;}
        v.approvalId=person.approvalId;
        v.decision=decision;
        for(const button of f.querySelectorAll('button'))button.disabled=true;
      }
      if(f.dataset.api==='resetResident'){
        const person=data.members.find(m=>m.id===f.dataset.id);
        if(!person||!confirm(person.unit+' · '+person.name+' için yeni başlangıç şifresi kaydedilsin mi? Eski şifre ve açık oturumlar iptal edilecek.')){btn.disabled=false;return;}
      }
      if(f.dataset.api==='decision'&&!confirm('Karar metnini seçilen alıcılarla paylaşmak istediğinizi onaylıyor musunuz?')){btn.disabled=false;return;}
      if(f.dataset.api==='central'){
        if(f.hasAttribute('data-meter-pending'))throw Error('Rapor okunuyor. Lütfen bekleyin.');
        const {items,summary,deadline,invalid,issue,meterTotal,meterExcluded}=invoicePreview(f);
        if(issue)throw Error(issue);
        if(meterTotal!==undefined){v.meterTotal=meterTotal;btn.disabled=true;}
        if(invalid||!items.length)throw new Error('En az bir daire için geçerli bir tutar girin.');
        let review='';
        if(meterExcluded){
          v.meterExcluded=meterExcluded;
          v.meterExclusionConfirmed=true;
          review='\nRapor toplamı · '+money(meterTotal)+'\nAyrı tutulacak · '+money(meterSum(meterExcluded))+
            ' ('+meterExcluded.map(r=>r.unit).join(', ')+')\nBu paylar dağıtılmayacak.\n';
        }
        const question=meterExcluded
          ?'Yalnızca eşleşen '+items.length+' dairenin kendi payını kaydedip bu dairelerin sakinlerine bildirmek istiyor musunuz?'
          :'Girilen paylar borç olarak kaydedilecek ve ilgili sakinlere bildirilecek. Onaylıyor musunuz?';
        if(!confirm(duesMonth(v.period)+' · Merkezi sistem\n'+summary+' · Son ödeme '+deadline+review+'\n'+question)){btn.disabled=false;return;}
        f.dataset.saving='true';
        v.items=items;
      }
      if(f.dataset.api==='charge'){v.cents=governanceDomain.parseMoney(v.amount);v.period=v.due.slice(0,7);}
      if(['vote','incident'].includes(f.dataset.api))v.version=Number(v.version);
      if(rosterEdits.has(f.dataset.api)){
        if(f.dataset.saving)return;
        f.dataset.saving='true';
        f.querySelector('[role=alert]').textContent='Kaydediliyor…';
      }
      await action(f.dataset.api,{...v,id:f.dataset.id});
    }catch(err){
      delete f.dataset.saving;
      if(f.dataset.api==='firstDecision')for(const button of f.querySelectorAll('button'))button.disabled=false;
      f.querySelector('[role=alert]').textContent=err.message;btn.disabled=false;
      if(logout){logout.disabled=false;btn.textContent='Değiştir ve diğer oturumları kapat';}
    }
    return;
  }
  if(!admin)return;
  // A named field such as the annual work item's "id" can mask HTMLFormElement.id.
  const formId=f.getAttribute('id')||'';
  if(formId==='form-voting-publish'){
    const end=f.querySelector('[data-ballot-end]');
    if(end.value&&new Date(end.value+'T09:00:00+03:00')<=new Date()){toast('İleri bir kapanış tarihi seçin.');return;}
  }
  if(formId.startsWith('form-gov-'))return submitGovernanceForm(formId,v);
  handlers[formId.split('-')[1]]?.submit(formId,v);
});
document.addEventListener('click',async e=>{
  if(e.target.closest('[data-transfer-open]')){transferDialog();return}
  if(e.target.closest('[data-unit-balances]')){unitBalanceDialog();return}
  const tab=e.target.closest('[data-bill-tab]'), refresh=e.target.closest('[data-bill-refresh]');
  if(tab||refresh){
    if(tab&&duesView.type===tab.dataset.billTab)return;
    if(!canLeaveInvoice())return;
    if(refresh){
      refresh.disabled=true;
      try{
        const fresh=await api('load');
        if(fresh.user.id!==user.id||fresh.user.kind!==user.kind||fresh.user.unit!==user.unit)return location.reload();
        replaceBills(fresh);
        if(state.page!=='dues')return;
      }catch{refresh.disabled=false;toast('Ödemeler yenilenemedi. Tekrar deneyin.');return;}
    }else Object.assign(duesView,{type:tab.dataset.billTab,status:'all',search:''});
    if(tab)syncAddress();
    render();
    document.querySelector('[data-bill-tab][aria-pressed=true]')?.focus({preventScroll:true});
    return;
  }
  const summary=e.target.closest('.dir-items summary');
  if(summary){
    e.preventDefault();
    expandGroup(summary.parentElement);
    return;
  }
  if(e.target.closest('[data-directory]')){
    const dir=document.querySelector('.home-menu');
    if(dir.classList.contains('filtering')){dir.querySelector('input').value='';filterDirectory(dir);}
    dir.querySelector('summary').focus({preventScroll:true});
    dir.scrollIntoView({block:'start'});
    return;
  }
  if(e.target.closest('[data-open-menu],[data-search-menu]'))return menu();
  const b=e.target.closest('[data-go],[data-action],[data-op]');
  if(!b)return;
  const {go:to,action:a,id,op:cmd}=b.dataset;
  if(to){
    if(state.page==='dues'&&!canLeaveInvoice())return;
    if(b.closest('.dir-items'))lastGroup=groupFor(to)?.id||lastGroup;
    if(to==='alerts'){
      feedTab=admin&&b.hasAttribute('data-compose-decision')?'compose':'mine';
      unreadOnly=b.hasAttribute('data-inbox-row');
      if(await go(to)!==false&&feedTab==='mine')refreshFeed(true);
      return;
    }
    if(to==='dues'&&!b.hasAttribute('data-month'))Object.assign(duesView,{type:'dues',month:focusMonth,status:'all',search:''});
    if(to==='dues'&&b.hasAttribute('data-month')){
      duesView.type=b.dataset.chargeType||'dues';
      Object.assign(duesView,{month:b.dataset.month,status:b.dataset.status||'all',search:admin?b.dataset.unitSearch||'':''});
    }
    if(admin&&to==='expenses'&&b.dataset.expenseMonth)state.governancePeriod=b.dataset.expenseMonth;
    if(await go(to)===false||state.page!==to)return;
    if(platform&&['tickets','support'].includes(to)&&b.dataset.sysCase){
      const form=[...app.querySelectorAll('main.page-tickets form[data-api=reply]')].find(row=>row.dataset.id===b.dataset.sysCase);
      if(form){
        form.closest('details').open=true;
        form.querySelector('textarea')?.focus({preventScroll:true});
        form.closest('.p-item')?.scrollIntoView({block:'center'});
      }
    }
    if(admin&&to==='members'&&b.dataset.supportMember){
      const member=data.members.find(m=>m.id===b.dataset.supportMember);
      const item=[...app.querySelectorAll('.page-members form[data-api=kind]')].find(f=>f.dataset.id===member?.id)?.closest('.p-item');
      if(member&&item){
        const search=app.querySelector('[data-roster-search]');
        search.value=member.unit;search.dispatchEvent(new Event('input',{bubbles:true}));
        const toggle=item.querySelector('.ysx-member-options');
        if(toggle?.getAttribute('aria-expanded')==='false')toggle.click();
        toggle?.focus({preventScroll:true});
        item.scrollIntoView({block:'center'});
      }
    }
    if(to==='members'&&b.dataset.rosterMode){
      const filter=document.querySelector('[data-roster-filter]');
      filter.value=b.dataset.rosterMode;filterRoster({target:filter});
    }
    if(to==='news'&&b.hasAttribute('data-story')){
      const story=document.querySelectorAll('.news-entry')[Number(b.dataset.story)];
      if(story){story.focus({preventScroll:true});story.scrollIntoView({block:'center'});}
    }
    const fast=b.dataset.fast;
    if(admin&&['govExpense','govScan'].includes(fast))governanceAction(fast);
    if(['request','notice','addResident','charge'].includes(fast)){
      document.querySelector('.editor-toggle')?.setAttribute('aria-expanded','true');
      document.querySelector('.p-form input,.p-form textarea')?.focus();
    }
    return;
  }
  if(cmd){
    if(cmd==='management'){await showManagement(managementView?.month);return;}
    if(cmd==='reload'){await queue;location.reload();return;}
    if(cmd==='approveManagement'){
      const person=data.members?.find(m=>m.id===id);
      if(!canConfirmManagement(person)||!confirm(person.unit+' · '+person.name+'\nKayıtlı numaradan kimliği doğruladıysanız salt okunur yönetim erişimini onaylayın. Bu yetki diğer dairelerin borçlarını da gösterir.'))return;
      try{b.disabled=true;await action(cmd,{id,confirmManagement:true})}catch(err){toast(err.message)}finally{b.disabled=false}
      return;
    }
    const prompts={revokeManagement:'Yönetim paneli erişimi kaldırılsın mı? Sakin hesabı açık kalacak.',remind:'Uygun kişilere telefon hatırlatması gönderilsin mi?',disable:'Sakin erişimi ve tüm oturumları kapatılsın mı?',paid:cmd==='paid'?duesConfirm(id):''};
    if(prompts[cmd]&&!confirm(prompts[cmd]))return;
    try{b.disabled=true;await action(cmd,{id});b.disabled=false}catch(err){toast(err.message);b.disabled=false;}
    return;
  }
  if(!admin||!a)return;
  if(a==='closeModal'||(a==='modalBackdrop'&&b===e.target)){state.modal=null;render();return;}
  if(/^gov[A-Z]/.test(a))return governanceAction(a,id);
  if(/^owner[A-Z]/.test(a))return ownersAction(a);
  if(/^vote[A-Z]/.test(a))return decisionVotingAction(a,id);
  for(const [k,c] of Object.entries(handlers))if(a.startsWith(k)&&/[A-Z]/.test(a[k.length]))return c.action(a,id);
});
// View model derived from the role-scoped portal response. All money stays in kuruş.
function yaMonth(key,n){
 const [y,m]=key.split('-').map(Number);
 return new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7);
}
function yaSum(items){return items.reduce((s,v)=>s+Number(v.cents),0)}
function yaOpen(items){return yaSum(items.filter(r=>!r.paid))}
function yaModel(month){
 if(!admin)return null;
 const all=visibleDues().filter(r=>!r.waived_at);
 const dues=all.filter(r=>r.period===month);
 const central=(data.central||[]).filter(r=>r.period===month&&!r.waived_at);
 // A closing entry is carried into the next period. Ordinary monthly charges never enter this subtotal.
 const carry=all.filter(r=>isOpeningBalance(r)&&r.period.slice(0,7)<month);
 const paid=dues.filter(r=>r.paid),open=dues.filter(r=>!r.paid);
 const units=[...new Set([...(data.members||[]).filter(m=>m.active).map(m=>m.unit),...dues.map(r=>r.unit),...carry.map(r=>r.unit),...central.map(r=>r.unit),...exemptionsAt(month).map(e=>e.unit)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr',{numeric:true}));
 const waived=units.filter(u=>exempt(u,month)&&!dues.some(r=>r.unit===u));
 const total=yaSum(dues), collected=yaSum(paid);
 const pct=total?Math.min(open.length?99.9:100,Math.round(collected/total*1000)/10):null;
 const expense=m=>{
   if(!governanceStore||governanceStorageError||governanceStale)return null;
   try{return governanceDomain.summary(governanceStore,{...governanceContext(),period:m})}catch{return null}
 };
 const costs=expense(month);
 const trend=Array.from({length:6},(_,i)=>{
   const key=yaMonth(month,i-5), entries=all.filter(r=>r.period===key),stats=expense(key);
   return {key,income:entries.length?yaSum(entries.filter(r=>r.paid)):null,out:stats?.expenseCount?stats.totalExpenseCents:null};
 });
 const recent=[...paid,...central.filter(r=>r.paid)].sort((a,b)=>new Date(b.paid)-new Date(a.paid));
 const rows=units.map(unit=>{
   const own=list=>list.filter(r=>r.unit===unit),d=own(dues),c=own(central),b=own(carry);
   const amount=yaOpen(d)+yaOpen(b)+yaOpen(c);
   const kind=waived.includes(unit)?'waived':!d.length?'empty':yaOpen(d)?'due':'paid';
   return {unit,d,c,b,amount,kind,records:[...d,...b,...c]};
 });
 return {month,dues,paid,open,central,carry,waived,total,collected,pct,costs,trend,recent,rows};
}
function yaLink(month,status='all',type='dues',unit=''){
 return 'data-go="dues" data-month="'+h(month)+'" data-status="'+status+'" data-charge-type="'+type+'" data-unit-search="'+h(unit)+'"';
}
function yaChart(model){
 const list=model.trend;
 const points=list.flatMap(m=>[m.income,m.out]).filter(v=>v!==null);
 if(!points.length)return '<div class="ya-empty">Bu aralıkta tahsilat veya gider kaydı yok.</div>';
 const max=Math.max(...points,100), magnitude=10**Math.floor(Math.log10(max/4)),step=Math.ceil(max/4/magnitude)*magnitude;
 const x=i=>52+i*78, y=v=>148-(v/(4*step))*131;
 const abbr=n=>(n>=100000?(n/100000).toLocaleString('tr-TR',{maximumFractionDigits:1})+' bin':(n/100).toLocaleString('tr-TR'));
 let svg='<svg viewBox="0 0 476 180" preserveAspectRatio="none" aria-hidden="true">';
 for(let i=0;i<=4;i++)svg+='<path d="M47 '+y(i*step)+'H462" stroke="#e4eaf2" stroke-dasharray="3 3"/><text x="38" y="'+(y(i*step)+4)+'" text-anchor="end">'+abbr(i*step)+'</text>';
 for(const [key,color] of [['income','#2058ac'],['out','#8199bd']]){
  let segment=[];
  function draw(){
   if(!segment.length)return;
   const path='M'+segment.map(p=>p.join(',')).join('L');
   if(key==='income'&&segment.length>1)svg+='<path d="'+path+'V148H'+segment[0][0]+'Z" fill="#eaf1fd" opacity=".74"/>';
   svg+='<path d="'+path+'" fill="none" stroke="'+color+'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';
   for(const [cx,cy] of segment)svg+='<circle cx="'+cx+'" cy="'+cy+'" r="3.8" fill="white" stroke="'+color+'" stroke-width="2.3"/>';
   segment=[];
  }
  list.forEach((m,i)=>{if(m[key]==null)draw();else segment.push([x(i),y(m[key])])});draw();
 }
 list.forEach((m,i)=>svg+='<text x="'+x(i)+'" y="173" text-anchor="middle">'+duesMonth(m.key).slice(0,3)+'</text>');
 const info=m=>duesMonth(m.key)+' · Aidat '+(m.income===null?'—':amountLabel(m.income))+' · Gider '+(m.out===null?'—':amountLabel(m.out));
 return '<div class="ya-plot">'+svg+'</svg><div class="ya-zones">'+list.map(m=>'<button type="button" data-ya-period="'+m.key+'" aria-label="'+info(m)+'"><span>'+info(m)+'</span></button>').join('')+'</div></div>';
}
function yaRing(m){
 const parts=[['Ödendi',m.paid.length,'#164481',yaLink(m.month,'paid')],['Borçlu',m.open.length,'#cf354b',yaLink(m.month,'open')],['Muaf',m.waived.length,'#d5deeb','data-ya-filter="waived"']];
 const total=parts.reduce((n,p)=>n+p[1],0);
 let start=0;
 const arcs=parts.map(([,n,c])=>{
   const len=total?100*n/total:0,offset=start;start+=len;
   return len?'<circle cx="60" cy="60" r="50" fill="none" stroke="'+c+'" stroke-width="14" pathLength="100" stroke-dasharray="'+Math.max(.1,len-(len===100?0:.7))+' 100" stroke-dashoffset="'+(-offset)+'" transform="rotate(-90 60 60)"/>':'';
 }).join('');
 return '<div class="ya-distribution"><button class="ya-ring" '+yaLink(m.month)+'><svg viewBox="0 0 120 120" aria-hidden="true">'+(arcs||'<circle cx="60" cy="60" r="50" fill="none" stroke="#edf1f6" stroke-width="14"/>')+'</svg><span><b>'+total+'</b>daire</span></button><div>'+parts.map(([label,n,c,link])=>'<button '+link+'><i style="background:'+c+'"></i>'+label+' <b>'+n+'</b></button>').join('')+'</div></div>';
}
function yaRows(model,opts){
 const q=normalizeTerm(opts.q).replace(/[^a-z0-9]/g,'').replace(/^([a-z]+)([0-9])$/,'$10$2');
 const list=model.rows.filter(r=>(!q||normalizeTerm(r.unit).replace(/[^a-z0-9]/g,'').includes(q))&&(!opts.block||r.unit.split('-')[0]===opts.block)&&(!opts.kind||r.kind===opts.kind||opts.kind==='carry'&&yaOpen(r.b)>0||opts.kind==='any'&&r.amount>0));
 const pagesCount=Math.max(1,Math.ceil(list.length/8));
 opts.page=Math.min(Math.max(1,opts.page),pagesCount);
 const sumCell=(title,rs)=>{
   const amount=yaOpen(rs);
   return '<span data-label="'+title+'"'+debtAttr(amount)+'>'+(rs.length?amountLabel(amount):'—')+'</span>';
 };
 return '<div class="ya-thead"><span>Daire</span><span>Aidat</span><span>Devir</span><span>Merkezi sistem</span><span>Toplam borç</span><span>Aidat durumu</span><span></span></div>'+
 (list.slice((opts.page-1)*8,opts.page*8).map(r=>'<button class="ya-tr" data-ya-unit="'+h(r.unit)+'"><strong>'+h(r.unit)+'</strong>'+
 sumCell('Dönem aidatı',r.d)+sumCell('Devir',r.b)+sumCell('Merkezi sistem',r.c)+'<b data-label="Toplam borç"'+debtAttr(r.amount)+'>'+amountLabel(r.amount)+'</b><span><em class="ya-tag ya-'+r.kind+'">'+({due:r.d.some(overdue)?'Gecikti':'Borçlu',paid:'Ödendi',waived:'Muaf',empty:'Kayıt yok'})[r.kind]+'</em></span>'+icon('chevron',14)+'</button>').join('')||'<div class="ya-empty">Bu filtreye uygun daire yok.</div>')+
 '<div class="ya-pager"><span>'+list.length+' daire</span><button data-ya-page="-1" aria-label="Önceki sayfa" '+(opts.page===1?'disabled':'')+'>'+icon('chevron',15)+'</button>'+opts.page+' / '+pagesCount+'<button data-ya-page="1" aria-label="Sonraki sayfa" '+(opts.page===pagesCount?'disabled':'')+'>'+icon('chevron',15)+'</button></div>';
}
function adminHome(){
 if(!admin)return '';
 const m=yaModel(focusMonth),mon=m.month;
 const periods=new Set([period,mon,...billMonths(),...(governanceStore?.expenses||[]).map(e=>e.period)].filter(p=>/^\d{4}-(0[1-9]|1[0-2])$/.test(p)));
 for(let i=0;i<12;i++)periods.add(yaMonth(period,-i));
 const periodList=[...periods].sort().reverse();
 const devir=yaOpen(m.carry),nCarry=m.carry.filter(r=>!r.paid).length;
 const expenseLink='data-go="expenses" data-expense-month="'+h(mon)+'"';
 const missing=(data.members||[]).filter(r=>r.active&&!r.phone).length;
 const late=visibleDues().filter(r=>!r.paid&&!r.waived_at&&!isOpeningBalance(r)&&r.due<todayISO());
 const ticketCount=data.requests.filter(t=>!isSupport(t)&&t.status!=='Tamamlandı').length;
 const centralLeft=m.central.filter(r=>!r.paid);
 const kpi=(label,amount,sign,link,note,cls='')=>'<button class="ya-kpi '+cls+'" '+link+'><span>'+miniature(sign,sign,17)+label+icon('chevron',14)+'</span><strong'+debtAttr((sign==='outstanding'||sign==='carry')&&amount)+'>'+(amount==null?'—':amountLabel(amount))+'</strong><small>'+note+'</small></button>';
 const task=(sign,label,note,end,link,outstanding=false)=>'<button class="ya-task" '+link+'>'+miniature(sign,sign,17)+'<span>'+label+'<small>'+h(note)+'</small></span><b'+debtAttr(outstanding)+'>'+h(end)+'</b>'+icon('chevron',14)+'</button>';
 const receipt=r=>'<button class="ya-payment" data-ya-unit="'+h(r.unit)+'" data-ya-id="'+h(r.id)+'">'+miniature(r.receipt?'receipt':'paid')+'<span>'+h(r.unit)+' · '+(r.charge_type==='central'?'Merkezi sistem':'Aidat')+'<small>'+new Date(r.paid).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+'</small></span><b>+'+amountLabel(r.cents)+'</b>'+icon('chevron',14)+'</button>';
 const blocks=[...new Set(m.rows.map(u=>u.unit.split('-')[0]))];
 const pct=m.pct===null?'—':'%'+m.pct.toLocaleString('tr-TR');

 const opts={q:'',block:'',kind:'',page:1};
 const latest=m.recent.slice(0,5);
 const openCentral=centralLeft.length;
 return `<div class="ya">
  <div class="ya-title"><div><h1 data-greeting></h1><p>Yönetim özeti · ${m.rows.length} daire</p></div>
  <span class="ys-scene" aria-hidden="true"></span>
  <div class="ya-tools"><label>${icon('calendar',17)}<select data-board-month aria-label="Özet dönemi">${periodList.map(p=>'<option value="'+p+'" '+(p===mon?'selected':'')+'>'+duesMonth(p)+'</option>').join('')}</select>${icon('down',16)}</label>
  <details class="ya-create"><summary>${icon('plus',17)} Yeni işlem ${icon('down',15)}</summary>
    <div><button ${yaLink(mon,'open')}>${miniature('payment')} Tahsilat kaydet</button><button ${yaLink(mon)} data-fast="charge">${miniature('charge')} Aidat tanımla</button><button ${expenseLink} data-fast="govExpense">${miniature('addExpense')} Masraf ekle</button><button ${expenseLink} data-fast="govScan">${miniature('scan')} Fiş oku</button><button data-go="bank">${miniature('statement')} Ekstre yükle</button><button data-go="news" data-fast="notice">${miniature('notice')} Duyuru yaz</button><button data-go="members" data-fast="addResident">${miniature('addResident')} Sakin ekle</button></div>
  </details></div></div>
  <div class="ya-kpis">
    ${kpi('Tahsil edilen',m.dues.length?m.collected:null,'collected',yaLink(mon,'paid'),'<span class="ya-meter"><i style="width:'+(m.pct||0)+'%"></i></span>'+pct,'ya-main')}
    ${kpi('Dönem aidatı',m.dues.length?m.total:null,'monthDues',yaLink(mon),m.dues.length?m.dues.length+' daire · '+m.waived.length+' muaf':'Aidat tanımlanmadı')}
    ${kpi('Kalan aidat',m.dues.length?m.total-m.collected:null,'outstanding',yaLink(mon,'open'),m.open.length?m.open.length+' daire · Devir hariç':m.dues.length?'Tamamı ödendi':'Kayıt yok')}
    ${kpi('Geçmiş devir',devir,'carry','data-ya-filter="carry"',nCarry?nCarry+' daire · Açık bakiye':'Devreden borç yok')}
    ${kpi('Dönem gideri',m.costs?.expenseCount?m.costs.totalExpenseCents:null,'outflow',expenseLink,!m.costs?'Veri alınamadı':m.costs.expenseCount?m.costs.expenseCount+' masraf kaydı':'Gider kaydı yok')}
  </div>
  <div class="ya-middle">
   <section class="ya-card ya-trend"><div class="ya-cap"><h2>Tahsilat ve gider</h2><small>Son 6 ay</small></div><div class="ya-key"><i></i>Aidat tahsilatı<i></i>Gider <small>₺ · Dönem bazında</small></div>${yaChart(m)}</section>
   <section class="ya-card ya-ratio"><div class="ya-cap"><h2>Aidat durumu</h2><button aria-label="Aidat durumunu aç" ${yaLink(mon)}>${icon('chevron')}</button></div>${yaRing(m)}</section>
   <section class="ya-card ya-work"><div class="ya-cap"><h2>Takip listesi</h2><button title="Verileri yenile" aria-label="Verileri yenile" data-op="reload">${icon('refresh',16)}</button></div>
    ${task('central','Merkezi sistem',m.central.length?openCentral+' açık ödeme':'Fatura bekleniyor',m.central.length?amountLabel(yaOpen(m.central)):'—',yaLink(mon,openCentral?'open':'all','central'),openCentral)}
    ${task('tickets','Bina talepleri','Açık talepler',ticketCount,'data-go="tickets"')}
    ${late.length?task('late','Geciken aidatlar','Tüm dönemler · Devir hariç',amountLabel(yaSum(late)),yaLink('','late'),true):''}
    ${missing?task('phone','Eksik telefon','Sakinler',missing,'data-go="members" data-roster-mode="missing"'):''}
    ${task('missingFile','Eksik belgeler','Masraf kayıtları',m.costs?.missingEvidence??'—',expenseLink)}
    ${supportLink()}
   </section>
  </div>
  <div class="ya-lower">
   <section class="ya-card ya-table"><div class="ya-cap"><h2>Dairelere göre tahsilat</h2><div class="ya-table-tools"><label>${icon('search',15)}<input type="search" placeholder="Daire ara" aria-label="Daire ara" data-ya-q></label><button type="button" data-ya-filters>${icon('filter',16)} Filtrele</button></div></div>
    <p class="ya-hint">Toplam borca yalnızca ödenmemiş aidat, devir ve merkezi sistem tutarları dahildir.</p>
    ${unitBalanceLink()}
    <div class="ya-active" hidden></div><div class="ya-rows">${yaRows(m,opts)}</div>
   </section>
   <section class="ya-card ya-payments"><div class="ya-cap"><h2>Son tahsilatlar</h2><button data-ya-all>Tümü ${icon('chevron',15)}</button></div>${latest.map(receipt).join('')||'<div class="ya-empty">Bu dönemde ödeme yok.</div>'}</section>
  </div>
  <template id="ya-options">${blocks.map(b=>'<option value="'+h(b)+'">'+h(b)+' Blok</option>').join('')}</template>
 </div>`;
}
function wireAdmin(){
 if(!admin)return;
 const root=app.querySelector('.ya');if(!root)return;
 const m=yaModel(focusMonth),opts={q:'',block:'',kind:'',page:1};
 const query=root.querySelector('[data-ya-q]'),table=root.querySelector('.ya-table'),add=root.querySelector('.ya-create');
 const types=[['','Tüm durumlar'],['due','Aidat borcu var'],['paid','Aidat ödendi'],['waived','Muaf'],['carry','Devir borcu var'],['any','Toplam borcu var']];
 function refresh(reset=true){
  if(reset)opts.page=1;
  const badge=root.querySelector('.ya-active');
  badge.hidden=!opts.kind&&!opts.block;
  badge.innerHTML='<button data-ya-clear>'+h([opts.block&&opts.block+' Blok',opts.kind&&types.find(t=>t[0]===opts.kind)[1]].filter(Boolean).join(' · '))+icon('close',13)+'</button>';
  root.querySelector('.ya-rows').innerHTML=yaRows(m,opts);
 }
 query.oninput=()=>{opts.q=query.value;refresh()};
 function panel(title,content,mode=''){
  const dlg=document.createElement('dialog');
  dlg.className='ya-dialog '+mode;dlg.setAttribute('aria-label',title);
  dlg.innerHTML='<div class="ya-dhead"><h2>'+h(title)+'</h2><button data-ya-close aria-label="Kapat">'+icon('close',21)+'</button></div>'+content;
  document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove());
  dlg.addEventListener('click',e=>{
    if(e.target.closest('[data-ya-close],[data-go]'))dlg.close();
    else if(e.target===dlg){const b=dlg.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dlg.close()}
  });
  dlg.showModal();return dlg;
 }
 function filters(){
  const dlg=panel('Daireleri filtrele','<label>Blok<select><option value="">Tüm bloklar</option>'+root.querySelector('#ya-options').innerHTML+'</select></label><label>Ödeme durumu<select>'+types.map(([v,k])=>'<option value="'+v+'">'+k+'</option>').join('')+'</select></label><footer><button data-reset>Temizle</button><button data-apply>Filtreyi uygula</button></footer>','ya-filter');
  const [block,kind]=dlg.querySelectorAll('select');block.value=opts.block;kind.value=opts.kind;
  dlg.querySelector('[data-reset]').onclick=()=>{kind.value=block.value=''};
  dlg.querySelector('[data-apply]').onclick=()=>{opts.block=block.value;opts.kind=kind.value;refresh();dlg.close()};
 }
 function detail(code,id){
   const row=m.rows.find(r=>r.unit===code);if(!row)return;
   const label=r=>isOpeningBalance(r)?'Geçmiş devir':r.charge_type==='central'?'Merkezi sistem':'Dönem aidatı';
   const date=r=>r.paid?new Date(r.paid).toLocaleDateString('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'short',year:'numeric'}):day(r.due);
   const info=r=>(r.paid?'Ödendi':isOpeningBalance(r)?'Devir':overdue(r)?'Gecikti':'Son ödeme')+' · '+date(r);
   const dlg=panel('Daire '+row.unit,'<div class="ya-detail"><div><small>'+duesMonth(m.month)+' · Açık toplam</small><strong'+debtAttr(row.amount)+'>'+amountLabel(row.amount)+'</strong>'+(row.kind==='waived'?'<p>Aidattan muaf</p>':'')+(row.records.map((r,i)=>'<button data-rec="'+i+'"><span>'+label(r)+'<small>'+info(r)+'</small></span><b'+debtAttr(!r.paid&&r.cents)+'>'+amountLabel(r.cents)+'</b>'+icon('chevron',15)+'</button>').join('')||'<p>Bu dönem kayıt yok.</p>')+'</div><section></section></div>','ya-doc');
   function preview(i){
     const r=row.records[i],dest=dlg.querySelector('section');
     dlg.querySelectorAll('[data-rec]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.rec)===i)));
     if(!r){dest.innerHTML='<p>Önizlenecek işlem yok.</p>';return}
     const rec=r.receipt?.unit===r.unit?r.receipt:null;
     const entries=[['Bina',user.site],['Daire',r.unit],['İşlem',label(r)],['Dönem',duesMonth(r.period)],['Durum',r.paid?'Ödendi':'Ödenmedi'],[r.paid?'Ödeme tarihi':isOpeningBalance(r)?'Devir tarihi':'Vade',date(r)]];
     if(rec)entries.push(['Makbuz no','YT-'+String(rec.number).padStart(8,'0')]);
     dest.innerHTML='<article>'+logo+'<h3>'+(rec?'Makbuz önizlemesi':'İşlem ayrıntısı')+'</h3><dl>'+entries.map(([k,v])=>'<dt>'+h(k)+'</dt><dd>'+h(v)+'</dd>').join('')+'</dl><b'+debtAttr(!r.paid&&r.cents)+'>'+amountLabel(r.cents)+'</b></article><footer><button '+yaLink(r.period,'all',r.charge_type||'dues',r.unit)+'>Kaydı aç</button>'+(rec?'<button data-print>Makbuzu aç</button>':'')+'</footer>';
     if(rec)dest.querySelector('[data-print]').onclick=()=>{dlg.close();showReceipt(rec,r.charge_type)};
   }
   dlg.querySelectorAll('[data-rec]').forEach(b=>b.onclick=()=>preview(Number(b.dataset.rec)));
   preview(Math.max(0,row.records.findIndex(r=>r.id===id)));
 }
 function all(){
   const dlg=panel('Son tahsilatlar · '+duesMonth(m.month),m.recent.map((r,i)=>'<button class="ya-record" data-pay="'+i+'"><span>'+h(r.unit)+' · '+(r.charge_type==='central'?'Merkezi sistem':'Aidat')+'<small>'+new Date(r.paid).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'})+'</small></span><b>'+amountLabel(r.cents)+'</b>'+icon('chevron',14)+'</button>').join('')||'<p>Bu dönemde ödeme yok.</p>');
   dlg.querySelectorAll('[data-pay]').forEach(b=>b.onclick=()=>{const r=m.recent[Number(b.dataset.pay)];dlg.close();detail(r.unit,r.id)});
 }
 add.addEventListener('keydown',e=>{if(e.key==='Escape')add.open=false});
 add.addEventListener('focusout',()=>setTimeout(()=>{if(!add.contains(document.activeElement))add.open=false},100));
 root.addEventListener('click',e=>{
  if(!add.contains(e.target))add.open=false;
  const b=e.target.closest('button');if(!b)return;
  const ds=b.dataset;
  if(ds.yaPeriod){focusMonth=ds.yaPeriod;render()}
  if(ds.yaUnit)detail(ds.yaUnit,ds.yaId);
  if(ds.yaPage){opts.page+=Number(ds.yaPage);refresh(false);table.scrollIntoView({block:'start'})}
  if('yaFilters' in ds)filters();
  if('yaAll'in ds)all();
  if('yaClear'in ds||ds.yaFilter){opts.kind=ds.yaFilter||'';opts.block='';opts.q=query.value='';refresh();table.scrollIntoView({block:'start'})}
 });
}

// Keep the two newest posts plus the latest of each kind. Archive indices
// remain stable when opening a slide, even if other posts have been skipped.
let lastNotice=null;
function residentNotices(entries,dateLabel){
  if(!entries.length)return '<p class="yr-blank">Henüz bir duyuru yok.</p>';
  const chosen=[],extra=[],seen=new Set();
  for(let i=0;i<entries.length&&seen.size<3;i++){
    const parts=newsParts(entries[i]);
    if(i<2||!seen.has(parts.sign)){
      chosen.push({i,parts});seen.add(parts.sign);
    }else if(!extra.length)extra.push({i,parts});
  }
  const slides=chosen.length<3?chosen.concat(extra):chosen;
  const cards=slides.map(({i,parts})=>{
    const {label,body}=parts;
    const lines=body.split('\n').map(s=>s.trim()).filter(Boolean);
    const title=parts.title||lines.shift()||label;
    const preview=lines.filter(s=>!/^değerli |^sayın /i.test(s)).join(' ');
    return `<button type="button" class="yr-row yr-notice" data-go="news" data-story="${i}">
      <span class="yr-note-meta">${h(label)}<time>${h(dateLabel(entries[i].created))}</time></span>
      <span class="yr-note-title"><b>${h(title)}</b>${icon('chevron',16)}</span>
      ${preview?'<span class="yr-note-preview">'+h(preview)+'</span>':''}
    </button>`;
  }).join('');
  if(slides.length===1)return cards;
  return `<div class="yr-rail">${cards}</div>
    <div class="yr-note-nav">
      <div class="yr-note-dots">${slides.map(({parts},index)=>`<button type="button" data-yr-dot="${index}" aria-label="${index+1}. paylaşım · ${h(parts.label)}"></button>`).join('')}</div>
      <span aria-live="polite" aria-atomic="true"></span>
      <button type="button" data-yr-prev aria-label="Önceki duyuru">${icon('chevron',17)}</button>
      <button type="button" data-yr-next aria-label="Sonraki duyuru">${icon('chevron',17)}</button>
    </div>`;
}

function wireResidentNotices(){
  const section=app.querySelector('.yr-news'),rail=section?.querySelector('.yr-rail');
  if(!rail)return;
  const cards=[...rail.children],dots=[...section.querySelectorAll('[data-yr-dot]')];
  const prev=section.querySelector('[data-yr-prev]'),next=section.querySelector('[data-yr-next]');
  const status=section.querySelector('[aria-live]'),end=cards.length-1;
  let current=-1;
  const clamp=i=>Math.min(end,Math.max(0,i));
  function select(i){
    if(i===current)return;
    current=i;lastNotice=data.notices[Number(cards[i].dataset.story)];
    prev.disabled=i===0;next.disabled=i===end;
    cards.forEach((card,index)=>{
      card.tabIndex=index===i?0:-1;
      dots[index].setAttribute('aria-current',String(index===i));
    });
    status.textContent=(i+1)+' / '+cards.length;
  }
  function move(index,keyboard=false){
    const i=clamp(index);
    select(i);
    if(keyboard)cards[i].focus({preventScroll:true});
    rail.scrollTo({left:i*rail.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  const restored=cards.findIndex(card=>data.notices[Number(card.dataset.story)]===lastNotice);
  select(Math.max(0,restored));
  if(current)rail.scrollLeft=current*rail.clientWidth;
  prev.onclick=()=>move(current-1);
  next.onclick=()=>move(current+1);
  dots.forEach((dot,i)=>{dot.onclick=()=>move(i)});
  rail.addEventListener('scroll',()=>{
    if(rail.clientWidth&&rail.isConnected)select(clamp(Math.round(rail.scrollLeft/rail.clientWidth)));
  },{passive:true});
  section.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    const target={ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:end};
    if(!Object.hasOwn(target,e.key))return;
    e.preventDefault();move(target[e.key],true);
  });
}

// Render only the signed-in household. The server remains the authority for role and payment eligibility.
function residentHome(){
  const dateLabel=(value,year=false)=>new Date(value).toLocaleDateString('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'long',...(year?{year:'numeric'}:{})});
  const badge=(sign)=>`<span class="yr-glyph">${miniature(sign,sign,19)}</span>`;
  const jump=(target,caption)=>`<button type="button" class="yr-link" data-go="${target}">${caption} ${icon('chevron',15)}</button>`;
  const row=(link,sign,title,note,end='',kind='')=>`<button type="button" class="yr-row" ${link}>${badge(sign)}<span class="yr-copy"><b>${h(title)}</b>${note?`<small>${h(note)}</small>`:''}</span>${end?`<span class="yr-sum ${kind}">${h(end)}</span>`:''}${icon('chevron',16)}</button>`;
  const choices=(data.ballots||[]).filter(b=>b.status==='open'&&!b.choice);
  const tickets=(data.requests||[]).filter(t=>!isSupport(t)&&(!t.unit||t.unit===user.unit));
  const waiting=tickets.filter(t=>t.status!=='Tamamlandı');
  const reminders=[
    user.initial?row('data-go="account"','password','Şifremi değiştir','İlk giriş şifrenizi yenileyin'):'',
  ].join('');
  const building=`<section class="yr-card">
     <div class="yr-head"><h2>Bina yönetimi</h2></div>
     ${row('data-go="rules"','rules','Apartman kuralları','Yayımlanan kurallar ve bildirimler')}
     ${row('data-go="decisions"','decisions','Oylamalar',choices.length?choices.length+' açık oylama':'Görüş ve kararlar')}
     ${row('data-go="annual"','annual','Yıllık iş planı',data.works?.length?data.works.length+' çalışma planlandı':'Planlanan çalışmalar')}
   </section>`;
  const activity=`<section class="yr-card">
    <div class="yr-head"><h2>Bina taleplerim</h2>${jump('tickets','Tümü')}</div>
    <button type="button" class="yr-building-request" data-go="tickets" data-fast="request">${miniature('newRequest')}<span>Bina yönetimine yaz</span>${icon('chevron',16)}</button>
    ${[...waiting,...tickets.filter(t=>t.status==='Tamamlandı')].slice(0,2).map(t=>row('data-go="tickets"','tickets',t.body.split('\n')[0],dateLabel(t.created)+' · '+t.status)).join('')||'<p class="yr-blank">Henüz talep iletmediniz.</p>'}
    ${supportLink()}
  </section>
  ${reminders?`<section class="yr-card"><div class="yr-head"><h2>Gündemim</h2></div>${reminders}</section>`:''}`;
  const summary=(caption,total,detail,link,text,open=0,late=false)=>`<section class="yr-hero">
    <div class="yr-balance">
      <p>${caption}</p>
      <div><strong${debtAttr(open)}>${h(total)}</strong><small${late?' class="yr-overdue"':''}>${h(detail)}</small></div>
      <button type="button" class="yr-cta" ${link}>${text} ${icon('chevron',16)}</button>
    </div>
    <section class="yr-news" aria-label="Duyurular">
      <div class="yr-head"><h2>${miniature('news')} Duyurular</h2>${jump('news','Tümü')}</div>
      ${residentNotices(data.notices||[],dateLabel)}
    </section>
  </section>`;
  function financePanel(){
    if(!finance||!user.unit)return [summary('Gelen kutusu',String(unread()),'Okunmamış bildirim','data-go="alerts"','Bildirimleri aç'),building];
    const mine=r=>r.unit===user.unit&&!r.waived_at;
    const dues=visibleDues().filter(mine), central=(data.central||[]).filter(mine);
    const all=[...dues,...central];
    const sum=list=>list.reduce((total,r)=>total+Number(r.cents),0);
    const open=all.filter(r=>!r.paid);
    const byDue=(a,b)=>a.due.localeCompare(b.due);
    const ordinary=open.filter(r=>!isOpeningBalance(r)).sort(byDue);
    const first=ordinary[0]||open[0];
    const late=ordinary.filter(r=>r.due<todayISO());
    const go=(type,month,status='all')=>`data-go="dues" data-charge-type="${type}" data-month="${h(month)}" data-status="${status}"`;
    const target=first?go(first.charge_type==='central'?'central':'dues',first.period,'open'):go('dues','');
    const dueNote=!first?'Ödenmemiş borcunuz yok':!ordinary.length?'Yalnızca devreden borç':late.length?'Geciken tutar · '+amountLabel(sum(late)):'En yakın son ödeme · '+billDate(first.due);
    const top=summary('Toplam borcum · Tüm dönemler',amountLabel(sum(open)),dueNote,target,first?(data.cards?(first.charge_type==='central'?'Faturayı öde':isOpeningBalance(first)?'Devri öde':'Aidatı öde'):'Borcu incele'):'Hesap hareketleri',sum(open),late.length>0);
    const available=[...new Set([period,...all.filter(r=>!isOpeningBalance(r)).map(r=>r.period)])].sort().reverse();
    const month=available.includes(focusMonth)?focusMonth:period;
    const picker=`<label class="yr-select">${icon('calendar',15)} ${h(duesMonth(month))} ${icon('down',14)}
      <select aria-label="Daire hesap dönemi" data-board-month>${available.map(p=>`<option value="${h(p)}"${p===month?' selected':''}>${h(duesMonth(p))}</option>`).join('')}</select></label>`;
    const monthly=(type,items,title,sign)=>{
      const chosen=items.filter(r=>r.period===month), pending=chosen.filter(r=>!r.paid).sort(byDue);
      const waived=type==='dues'&&exempt(user.unit,month)&&!chosen.length;
      const note=waived?'Aidattan muafsınız':!chosen.length?(type==='dues'?'Aidat tanımlanmadı':'Fatura bekleniyor'):!pending.length?'Ödendi · '+amountLabel(sum(chosen)):(overdue(pending[0])?'Gecikti · ':'Son ödeme · ')+billDate(pending[0].due);
      return row(go(type,month),sign,title,note,chosen.length?amountLabel(sum(pending)):'—',pending.length?'yr-due':chosen.length?'yr-paid':'');
    };
    const balances=dues.filter(isOpeningBalance);
    const dueList=`<section class="yr-card">
      <div class="yr-head"><h2>Dönem borçları</h2>${picker}</div>
      ${monthly('dues',dues,'Aidat','dues')}
      ${monthly('central',central,'Merkezi sistem','central')}
    </section>`;
    const carry=balances.length?`<section class="yr-card yr-carry">${row(go('dues',balances[0].period),'carry','Geçmiş dönem devri',balances.some(r=>!r.paid)?'Dönem aidatından ayrı':'Ödendi',amountLabel(sum(balances.filter(r=>!r.paid))),balances.some(r=>!r.paid)?'yr-due':'yr-paid')}</section>`:'';
    const payments=all.filter(r=>r.paid).sort((a,b)=>new Date(b.paid)-new Date(a.paid));
    const history=`<section class="yr-card yr-history">
      <div class="yr-head"><h2>Son ödemeler</h2></div>
      ${payments.slice(0,3).map(r=>{
        const type=r.charge_type==='central'?'central':'dues';
        const receipt=r.receipt&&r.receipt.unit===user.unit&&r.id;
        const action=receipt?`data-op="receipt" data-id="${h(r.id)}"`:go(type,r.period,'paid');
        return row(action,receipt?'receipt':'paid',isOpeningBalance(r)?'Devreden borç':duesMonth(r.period)+(type==='central'?' · Merkezi sistem':' · Aidat'),dateLabel(r.paid,true)+(receipt?' · Makbuzu aç':' · Ödendi'),amountLabel(r.cents),'yr-paid');
      }).join('')||'<p class="yr-blank">Henüz bir ödeme kaydı yok.</p>'}
    </section>`;
    return [top,unitBalanceLink()+transferLink()+cardComingSoon()+dueList+carry+history];
  }
  const [hero,accounts]=financePanel();
  return `<div class="yr-home">
    <div class="yr-title"><div><h1 data-greeting></h1><small>${h(labels[user.kind]||'Sakin')} · Daire ${h(user.unit)}</small></div>
      <span class="ys-scene" aria-hidden="true"></span>
      <button type="button" class="yr-new" data-go="tickets" data-fast="request">${icon('plus',18)} Yönetime yaz</button>
    </div>
    ${managementLink()}
    <div class="yr-grid">${hero}<div class="yr-col">${accounts}</div><div class="yr-col yr-side">${activity}${finance&&user.unit?building:''}</div></div>
  </div>`;
}

// Post-render enhancements reuse the mounted forms, view selectors and access decisions.
function decorateSections(){
  const page=app.querySelector('main.page:not(.page-home)');
  if(!page||page.hasAttribute('data-enhanced'))return;
  page.setAttribute('data-enhanced','');
  page.classList.add('ysx');
  // Shared modules can suggest destinations unavailable in this portal or role.
  for(const link of page.querySelectorAll('.owners-shortcut[data-go], [data-go="premium"]')){
    const key=link.dataset.go;
    if(!Object.hasOwn(pages,key)){link.remove();continue}
    const badge=link.querySelector(':scope > span:first-child');
    if(badge&&link.matches('.owners-shortcut'))badge.innerHTML=miniature(key,glyph(key));
  }
  const make=(tag,cls,content='')=>{
    const node=document.createElement(tag);
    node.className=cls;if(tag==='button')node.type='button';
    node.innerHTML=content;return node;
  };
  function sheet(title,body,trigger,kind=''){
    const dialog=make('dialog','ysx-dialog '+kind);
    dialog.setAttribute('aria-label',title);
    const head=make('div','ysx-dialog-head','<h2>'+h(title)+'</h2>');
    const close=make('button','ysx-dismiss',icon('close',18));
    close.setAttribute('aria-label','Kapat');close.onclick=()=>dialog.close();
    head.append(close);dialog.append(head,body);
    dialog.onclose=()=>{dialog.remove();if(trigger?.isConnected)trigger.focus({preventScroll:true});};
    dialog.onclick=e=>{
      const r=dialog.getBoundingClientRect();
      if(e.target===dialog&&(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom))dialog.close();
    };
    page.append(dialog);
    dialog.showModal();
    return dialog;
  }
  function mobileFilters(place,controls){
    if(!place)return;
    const button=make('button','ysx-open-filter');
    const fields=controls.map(([selector,label,reset])=>[page.querySelector(selector),label,reset]).filter(f=>f[0]);
    if(!fields.length)return;
    const update=()=>{
      const count=fields.filter(([control,,reset])=>control.value!==reset&&!control.matches('[data-du-month]')).length;
      button.innerHTML=icon('filter',16)+'Filtrele'+(count?' · '+count:'');
    };
    update();place.after(button);
    button.onclick=()=>{
      const body=make('div','ysx-filter-fields');
      const copies=fields.map(([control,label])=>{
        const holder=make('label','',h(label));
        const copy=control.cloneNode(true);
        for(const attr of [...copy.attributes])if(attr.name.startsWith('data-')||['id','name'].includes(attr.name))copy.removeAttribute(attr.name);
        copy.value=control.value;
        holder.append(copy);body.append(holder);return copy;
      });
      const buttons=make('div','ysx-buttons');
      const reset=make('button','ysx-secondary','Temizle');
      const apply=make('button','ysx-primary','Sonuçları göster');
      buttons.append(reset,apply);body.append(buttons);
      const dialog=sheet('Filtreler',body,button,'ysx-filter');
      reset.onclick=()=>fields.forEach(([,label,initial],i)=>{copies[i].value=initial;});
      apply.onclick=()=>{
        fields.forEach(([field],i)=>field.value=copies[i].value);
        const field=fields[0][0];
        field.dispatchEvent(new Event('change',{bubbles:true}));update();dialog.close();
      };
    };
    page.addEventListener('input',update);
    page.addEventListener('change',update);
    page.addEventListener('click',e=>{if(e.target.closest('[data-du-reset]'))queueMicrotask(update);});
  }
  // Display Turkish calendar values even on a browser whose native picker uses en-US.
  const renderDates=[];
  for(const date of page.querySelectorAll('#governance-period,form[data-api="charge"] input[type="date"],form[data-api="central"] input:is([type="date"],[type="month"])')){
    const wrap=make('span','ysx-date');
    const display=make('span','ysx-date-display');
    display.setAttribute('aria-hidden','true');
    date.before(wrap);wrap.append(date,display);
    const sync=()=>{
      const v=date.value;
      display.textContent=!v?'':date.type==='month'?duesMonth(v):day(v);
    };
    date.addEventListener('input',sync);date.addEventListener('change',sync);
    sync();renderDates.push(sync);
  }
  if(renderDates.length){
    const update=e=>{if(e.target.closest('[data-du-month],[data-du-reset]'))queueMicrotask(()=>renderDates.forEach(fn=>fn()));};
    page.addEventListener('change',update);page.addEventListener('click',update);
  }
  const trigger=page.querySelector('.editor-toggle');
  if(trigger&&page.querySelector('.p-item'))trigger.setAttribute('aria-expanded','false');
  if(state.page==='members'&&admin){
    mobileFilters(page.querySelector('.roster-tools'),[['[data-roster-filter]','Kayıt türü',''],['[data-roster-search]','Daire, isim veya telefon','']]);
    // Exact apartment references cannot also match higher-numbered neighbours.
    const refine=e=>{
      if(!e.target.matches('[data-roster-filter],[data-roster-search]'))return;
      const term=page.querySelector('[data-roster-search]').value.trim();
      if(!/^[A-ZÇĞİÖŞÜ]+-\d+$/i.test(term))return;
      queueMicrotask(()=>{
        if(!page.isConnected)return;
        let count=0;
        page.querySelectorAll('.p-item').forEach(item=>{
          if(!item.hidden&&rosterKey(item.querySelector('.unit-mark')?.textContent)!==rosterKey(term))item.hidden=true;
          if(!item.hidden)count++;
        });
        const result=page.querySelector('[data-roster-result]');
        result.textContent=count?count+' kayıt bulundu.':'Eşleşen sakin bulunamadı.';
      });
    };
    page.addEventListener('input',refine);page.addEventListener('change',refine);
    page.querySelectorAll('.p-item').forEach(item=>{
      const id=item.querySelector('.member-id');
      if(!id)return;
      const settings=[...item.querySelectorAll(':scope > details')];
      if(!settings.length)return;
      const btn=make('button','ysx-member-options',icon('settings',16)+'<span>Yönet</span>');
      btn.setAttribute('aria-label',(id.querySelector('.unit-mark')?.textContent||'Daire')+' · Hesabı yönet');
      const panel=make('div','ysx-member-panel');
      panel.append(...settings);panel.hidden=true;item.append(panel);id.append(btn);
      btn.setAttribute('aria-expanded','false');
      btn.onclick=()=>{panel.hidden=!panel.hidden;btn.setAttribute('aria-expanded',String(!panel.hidden));};
    });
  }
  if(state.page==='dues'&&finance){
    const crumb=app.querySelector('.p-head .h-brand small');
    if(crumb&&duesView.type==='central')crumb.textContent='Merkezi sistem';
    const month=page.querySelector('[data-du-month]');
    if(month&&month.value!==duesView.month){
      month.value=duesView.type==='central'&&duesView.month==='2026-12-devir'?focusMonth:'';
      filterDues({target:month});
    }
    mobileFilters(page.querySelector('.du-filter'),[['[data-du-month]','Dönem',''],['[data-du-status]','Ödeme durumu','all'],['[data-du-query]','Daire veya isim','']]);
    const ledger=page.querySelector('.du-ledger');
    if(ledger){
      const summary=ledger.querySelector('.du-summary'),heading=ledger.querySelector('.du-head');
      const monthTitle=make('span','ysx-month-title','');
      monthTitle.textContent='Dönem';
      if(heading&&month)month.before(monthTitle);
      const updateSummary=()=>{
        if(!month)return;
        if(duesView.type==='dues'&&!duesView.month){
          const label=summary.querySelector('.du-totals span:first-child');
          if(admin&&label?.firstChild?.nodeType===3)label.firstChild.textContent='Aidat ve devir';
        }
      };
      updateSummary();
      ['change','input','click'].forEach(evt=>ledger.addEventListener(evt,e=>{
        if(e.target.closest('[data-du-month],[data-du-status],[data-du-query],[data-du-reset]'))queueMicrotask(updateSummary);
      }));
    }
    const charges=billRows();
    const byId=new Map(charges.map(r=>[r.id,r]));
    const byUnit=new Map(charges.map(r=>[JSON.stringify([r.unit,r.period]),r]));
    for(const row of page.querySelectorAll('.du-row')){
      const unit=admin?row.querySelector('.du-detail strong')?.textContent.replace(/^Daire /,''):user.unit;
      const rec=byId.get(row.dataset.chargeId)||byUnit.get(JSON.stringify([unit,row.dataset.period]));
      if(!rec||rec.waived_at||rec.unit!==unit||(!admin&&rec.unit!==user.unit))continue;
      const orig=row.querySelector(admin?'.du-detail strong':'.du-when strong');
      if(!orig)continue;
      const open=make('button','ysx-record',h(orig.textContent)+icon('chevron',14));
      open.setAttribute('aria-label',row.getAttribute('aria-label')+' · İşlem ayrıntısı');
      orig.replaceWith(open);
      open.onclick=()=>{
        const central=rec.charge_type==='central';
        const lines=[['Bina',user.site],['Daire',rec.unit],['Tür',central?'Merkezi sistem':isOpeningBalance(rec)?'Devir':'Aidat'],['Dönem',duesMonth(rec.period)]];
        if(central&&rec.meter)lines.push(...meterLines(rec.meter));
        if(rec.invoice_date)lines.push(['Fatura kesimi',day(rec.invoice_date)]);
        if(rec.due)lines.push([isOpeningBalance(rec)?'Devir tarihi':'Son ödeme',day(rec.due)]);
        const receipt=rec.receipt;
        const body=make('div','ysx-record-box');
        const table=rows=>'<dl>'+rows.map(([label,value])=>'<dt>'+h(label)+'</dt><dd>'+h(value)+'</dd>').join('')+'</dl>';
        const left=make('section','ysx-detail','<small>'+h(rec.paid?'Tahsil edildi':rec.card?'İşlem bekliyor':overdue(rec)?'Gecikti':'Açık tutar')+'</small><strong'+debtAttr(!rec.paid&&rec.cents)+'>'+h(money(rec.cents))+'</strong>'+table(lines));
        const right=make('aside','ysx-paper');
        if(receipt&&String(receipt.unit)===String(rec.unit)){
          right.innerHTML=logo+'<h3>Tahsilat makbuzu</h3><p>'+h(receipt.building)+'</p>'+table([['Makbuz no','YT-'+String(receipt.number).padStart(8,'0')],['Daire',receipt.unit],['Tarih',stamp(receipt.issued)],['Yöntem','Kart'],['Tutar',money(receipt.cents)]]);
          const printButton=make('button','ysx-primary',icon('receipt',16)+'Makbuzu aç');
          printButton.onclick=()=>{dialog.close();showReceipt(receipt,rec.charge_type);};
          right.append(printButton);
        }else{
          right.innerHTML='<h3>Hareketler</h3>'+table([[rec.paid?'Tahsilat':'Durum',rec.paid?stamp(rec.paid):rec.card?'Ödeme kontrol ediliyor':'Ödeme bekleniyor']])+'<p>'+h(rec.paid?'Bu tahsilat için kayıtlı kart makbuzu yok.':'Tahsilat henüz tamamlanmadı.')+'</p>';
        }
        body.append(left,right);const dialog=sheet('Ödeme ayrıntısı',body,open,'ysx-payment');
      };
    }
  }
  if(state.page==='paperwork'&&admin){
    const editor=page.querySelector('form#form-doc-editor');
    if(editor){
      const aside=make('aside','ysx-draft');
      aside.innerHTML='<div class="ysx-draft-label">'+icon('pen',18)+'Taslak önizlemesi</div>';
      const paper=make('div','ysx-paper');
      aside.append(paper);
      const frame=make('div','ysx-draft-frame');
      editor.before(frame);frame.append(editor,aside);
      const read=()=>{
        const field=name=>editor.elements.namedItem(name)?.value?.trim()||'';
        const block=(label,value)=>'<div><b>'+h(label)+'</b><p>'+h(value||'Henüz belirtilmedi')+'</p></div>';
        const meeting=[field('firstMeetingOn')&&day(field('firstMeetingOn')),field('firstMeetingTime'),field('venue')].filter(Boolean);
        const title=field('title')||frame.closest('.doc-panel')?.querySelector('h2')?.textContent||'Belge taslağı';
        paper.innerHTML='<small>'+h(field('buildingName')||user.site)+'</small><h3>'+h(title)+'</h3>'+
          block('Hazırlayan',field('proposerName'))+block('Toplantı',meeting.join(' · '))+
          block('Gündem',field('agenda'))+block('Taslak metin',field('decisionText'));
      };
      read();editor.addEventListener('input',read);editor.addEventListener('change',read);
    }
  }
}

function decorateShell(){
 const root=app.querySelector('.p-shell'),side=root.querySelector('.p-side'),head=root.querySelector('.p-head');
 root.classList.add('yportal');
 const emblem=side.querySelector('img');
 if(emblem)emblem.outerHTML='<button data-go="home" class="ys-brand" aria-label="PIST Yönetir ana sayfa">'+emblem.outerHTML+'</button>';
 const site=head.querySelector('.h-brand'),acct=head.querySelector('.h-person');
 if(platform&&state.page==='home'){
   site.setAttribute('aria-label','Sistem admini · Hesabım');
   site.setAttribute('data-go','account');
   site.classList.add('ys-site');
   site.innerHTML='<i>'+logo+miniature('system')+'</i><span>Sistem admini</span>';
 }else if(state.page==='home'){
   site.removeAttribute('data-go');site.classList.add('ys-site');site.setAttribute('aria-label','Aktif bina · '+user.site);
   site.setAttribute('aria-expanded','false');
   site.innerHTML='<i>'+logo+miniature('building')+'</i><span>'+h(user.site)+'</span>'+icon('down',14);
   site.insertAdjacentHTML('afterend','<div hidden class="ys-pop"><small>Yetkili olduğunuz bina</small><button type="button" data-go="home">'+icon('check',16)+h(user.site)+'</button></div>');
   const pop=site.nextElementSibling;
   site.onclick=()=>{pop.hidden=!pop.hidden;site.setAttribute('aria-expanded',String(!pop.hidden))};
   root.addEventListener('click',e=>{if(!site.contains(e.target)){pop.hidden=true;site.setAttribute('aria-expanded','false')}});
   root.addEventListener('keydown',e=>{if(e.key==='Escape'){pop.hidden=true;site.setAttribute('aria-expanded','false')}});
 }
 acct.innerHTML='<b>'+h(initials)+'</b><span>'+h(user.name)+'<small>'+(platform?'Sistem admini':admin?'Yönetici':h(user.unit)+' · '+h(labels[user.kind]))+'</small></span>'+icon('chevron',15);
 const search=head.querySelector('.desktop-search');
 search.innerHTML=icon('search',17)+'<span>İşlem ara</span><kbd>'+(/Mac/.test(navigator.platform)?'⌘ K':'Ctrl K')+'</kbd>';
 const nav=side.querySelector('.dir-items');
 nav.querySelector('[data-go="home"]').innerHTML=miniature('home')+'<span>'+pages.home[0]+'</span>';
 nav.querySelector('[data-section="building"] summary span').textContent='Yönetim';
 if(admin&&state.page==='home')nav.querySelector('[data-section="messages"]').open=true;
 const links=nav.querySelector('[data-section="finance"] .dir-options');
 if(finance){
   const central=state.page==='dues'&&duesView.type==='central';
   if(central){let b=links.querySelector('[data-go="dues"]');b.classList.remove('chosen');b.removeAttribute('aria-current')}
   links.querySelector('[data-go="dues"]').insertAdjacentHTML('afterend','<button class="dir-link '+(central?'chosen':'')+'" data-go="dues" data-charge-type="central" data-month="'+h(focusMonth)+'" '+(central?'aria-current="page"':'')+'>'+miniature('central')+'<span>Merkezi sistem</span></button>');
 }
 const mark=document.createElement('div');mark.className='ys-mark';
 mark.innerHTML='<div class="ys-scene" aria-hidden="true"></div>'+
   (state.page==='home'?'<b>'+h(user.site)+'</b>':'<b data-greeting></b>')+
   '<small>'+(platform?'Sistem admini':admin?'Yönetici paneli':'Sakin paneli')+'</small>';
 side.append(mark);
 syncDaylight();
 if(admin&&state.page===(platform?'building':'home')&&typeof wireAdmin==='function')wireAdmin();
}

const targetVote=new URLSearchParams(location.search).get('oy');
const firstHomeLaunch=normalDeviceLaunch();
await openAddress(true);
if(firstHomeLaunch)showDeviceWelcome();
connectDevice();
paymentReturn();
if(admin&&sessionStorage.getItem('bank-result')){toast(sessionStorage.getItem('bank-result'));sessionStorage.removeItem('bank-result')}
if(initialAlert){
  const detail=[...document.querySelectorAll('[data-receipt]')].find(d=>d.dataset.receipt===initialAlert);
  if(detail){detail.open=true;detail.scrollIntoView({block:'center'});}
}
if(targetVote){
  const target=[...document.querySelectorAll('[data-ballot-id]')].find(el=>el.dataset.ballotId===targetVote);
  target?.scrollIntoView({block:'center'});
}
};
