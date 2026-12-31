window.openYonetir=async function(host){
'use strict';
const {app,h,api,input,tel,submit,logo,data,asset,paths}=host;
const {user,modules}=data,admin=user.role==='admin',accounts={[user.role]:user};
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
/*BANK*/
const pages={alerts:['Bildirimler','bell'],home:['Özet','grid'],dues:['Aidatlar','wallet'],...(admin?{bank:['Banka hareketleri','credit'],members:['Sakinler','users'],expenses:['Masraf takibi','file']}:{}),tickets:['Talepler','tool'],news:['Duyurular','bell'],annual:['Yıllık iş planı','calendar'],studio:[admin?'Yönetim Merkezi':'Aidatım nereye gidiyor?','activity'],decisions:['Oylamalar','users'],rules:['Apartman kuralları','shield'],owners:['Kat malikleri','building'],...(admin?{governance:['Kararlar ve defter','file'],paperwork:['Evrak asistanı','file'],arrears:['Aidat ve gecikme','clock'],audit:['Denetim','shield'],advisory:['Danışmanlık dosyaları','users']}:{}),account:['Hesabım','users']};
const nav=(k)=>`<button type="button" class="${state.page===k?'chosen':''}" data-go="${k}">${icon(glyph(k),18)}${pages[k][0]}</button>`;
const card=(t,body)=>`<section class="p-card"><h2>${h(t)}</h2>${body}</section>`;
const form=(a,fields,t,id='')=>`<form class="p-form" data-api="${a}" data-id="${h(id)}">${fields}${submit(t)}<div role="alert"></div></form>`;
const list=(rows,fn)=>rows.map(r=>`<article class="p-item">${fn(r)}</article>`).join('')||'<p>Henüz kayıt yok.</p>';
const text=(n,t)=>`<label>${t}<textarea required name="${n}" maxlength="1800"></textarea></label>`;
const op=(a,id,t)=>`<button type="button" class="p-btn" data-op="${a}" data-id="${h(id)}">${h(t)}</button>`;
const day=d=>dateTR(d.slice(0,10));
const money=c=>dailyFinanceUI.money(Number(c));
const shortName=user.name.trim().split(/\s+/)[0];
const initials=user.name.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toLocaleUpperCase('tr');
const dock=admin?[['home','Özet','home'],['dues','Aidatlar'],['members','Sakinler'],['tickets','Talepler','message']]:[['home','Evim','home'],['dues','Aidatım'],['tickets','Talepler','message'],['news','Duyurular']];
Object.assign(PATHS,{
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
const glyphs={home:'home',news:'horn',tickets:'message',bank:'bank',expenses:'receipt',decisions:'poll',account:'settings',paperwork:'pen',governance:'copy',audit:'chart'};
const glyph=k=>glyphs[k]||pages[k][1];
const amountLabel=c=>(Number(c)/100).toLocaleString('tr-TR',{minimumFractionDigits:c%100?2:0,maximumFractionDigits:2})+' ₺';
// Keep the three navigation surfaces in the same order. A route can only be
// indexed if the current account can already open it.
const groups=[
  ['finance','Finans','wallet',admin?['dues','expenses','bank','arrears']:['dues','studio']],
  ['messages','İletişim','message',['tickets','news','alerts']],
  ['building','Bina yönetimi','building',admin?['members','owners','rules','annual','studio']:['decisions','rules','annual','owners']],
  ['documents','Kararlar ve evrak','copy',['decisions','governance','paperwork','audit','advisory']]
].filter(([id])=>admin||id!=='documents')
 .map(([id,title,sign,keys])=>({id,title,sign,keys:keys.filter(k=>Object.hasOwn(pages,k))}))
 .filter(group=>group.keys.length);
const groupFor=key=>groups.find(g=>g.keys.includes(key));
let lastGroup=groups[0].id;
const aliases={
  home:'ana sayfa evim',dues:'tahsilat kartla ödeme makbuz borç hesap aidatım merkezi sistem fatura ısınma',
  expenses:'fiş oku fatura yükle gider masraf ekle',bank:'ekstre yükle excel csv eşleştirme',
  arrears:'ihtar faiz gecikme tazminatı tebligat',tickets:'arıza bildir talep ilet şikayet oluştur',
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
const compact=(k,title,sign)=>`<button type="button" data-go="${k}" class="${state.page===k?'chosen':''}" ${state.page===k?'aria-current="page"':''}>${icon(sign||pages[k][1],21)}<span>${title}</span></button>`;
function directoryLink(key,place,hint=''){
  const current=key===state.page;
  const showTotal=place==='home'&&key==='dues'&&admin;
  return `<button type="button" class="dir-link${current?' chosen':''}" data-go="${key}" ${showTotal?'data-month=""':''} ${current?'aria-current="page"':''}>
    ${icon(glyph(key),18)}<span>${h(pages[key][0])}${hint?`<small>${h(hint)}</small>`:''}</span>${place==='side'?'':icon('chevron',15)}</button>`;
}
function directoryItems(place,hints={}){
  const side=place==='side';
  const active=groupFor(state.page)?.id||lastGroup;
  return `<div class="dir-items ${place==='home'?'home-menu-items':place==='sheet'?'h-links':'side-links'}" data-place="${place}">
    ${side?directoryLink('home',place):''}
    ${groups.map(group=>`<details data-section="${group.id}" ${group.id===active?'open':''}>
      <summary>${icon(group.sign,20)}<span>${group.title}</span>${icon('down',16)}</summary>
      <div class="dir-options">${group.keys.map(key=>directoryLink(key,place,hints[key])).join('')}</div>
    </details>`).join('')}
    <div class="dir-account">${place==='sheet'&&state.page!=='home'?directoryLink('home',place):''}${directoryLink('account',place)}</div>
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
    const haystack=routeIndex.get(link.dataset.go);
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
let cachedStreet;
function streetscape(light){
  if(cachedStreet?.light===light)return cachedStreet.markup;
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const night=light==='night',sunset=light==='evening';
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
  const tree=(x,y,k,col,tip)=>`<g transform="translate(${x},${y}) scale(${k})">
    <path fill="${col}" d="M1 -14C-18 -9 -25 -19 -22 -32C-35 -40 -25 -53 -18 -53C-17 -69 -5 -68 -3 -74C8 -79 20 -69 19 -57Q35 -48 23 -36Q22 -14 1 -14Z"/>
    <path fill="${tip}" d="M-21 -27Q-19 -43 -10 -40Q-14 -54 -7 -52Q-6 -65 0 -64Q6 -74 14 -68Q3 -83 -9 -72Q-22 -66 -21 -55Q-34 -42 -21 -27Z"/>
    <path d="M0 3L2 -52M0 -19L-14 -43M1 -26L15 -44M-8 -32L-8 -46" stroke="#233d4d" stroke-width="2" fill="none"/>
  </g>`;
  const cypress=(x,k)=>`<g transform="translate(${x},247) scale(${k})"><path d="M0 -12C-15 -12 -6 -93 0 -109C4 -95 17 -13 0 -12" fill="#236061"/><path d="M0 3V-67" stroke="#1b4240" stroke-width="2"/></g>`;
  // Render an engraved horizon, water and the suspension bridge behind
  // the two blocks. Only the right side is painted, leaving space for totals.
  const bridge=night?'#7195ad':sunset?'#b67f70':'#6997aa';
  const distant=night?'#294866':sunset?'#e4b596':'#a2c8d1';
  const drawing=`<svg viewBox="0 0 540 248" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="water"><stop stop-color="${night?'#32608b':sunset?'#e6b08e':'#acd3d5'}" stop-opacity="0"/><stop offset=".34" stop-color="${night?'#32608b':sunset?'#f1ad84':'#9ccbd9'}"/></linearGradient>
      <linearGradient id="hills"><stop stop-color="${distant}" stop-opacity="0"/><stop stop-color="${distant}" offset=".35"/></linearGradient>
    </defs>
    ${night?`<g fill="#ffefcc">
      <path d="M151 35A31 31 0 1 0 178 78A31 31 0 0 1 151 35Z"/>
      ${repeat(22,i=>`<circle cx="${42+(i*71)%489}" cy="${17+(i*43)%115}" r="${.8+(i%4)*.26}"/>`)}
    </g>`:`<g>
      <g fill="${sunset?'#f29354':'#fbc46c'}">
       <circle cx="151" cy="90" r="85" opacity=".09"/><circle cx="151" cy="90" r="62" opacity=".18"/><circle cx="151" cy="90" r="43"/>
      </g>
      <path d="M46 96H142Q133 90 125 91Q121 79 108 83Q102 83 98 89H80Q75 92 46 96ZM389 47H542L522 44H503Q493 30 479 35Q466 20 449 37Q431 34 425 41Z" fill="#fffdf4" opacity=".82"/>
      <g stroke="#40536b" fill="none" stroke-width="1.7" stroke-linecap="round"><path d="M133 28q7 -1 10 4q2 -5 9 -6M83 53q4 -2 8 3q2 -4 6 -4M164 45q6 0 8 4q2 -4 8 -5"/></g>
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
    <path d="M129 153h34m-28 4h15m-2 3h17m-42 4h36m-29 5h15m-93 4h16m-21 4h9m119-16h11" stroke="#fff1d3" stroke-width="1.8" opacity=".74"/>
    <path d="M67 167h38l-6 5H73Z M74 165v-5h22v5Z" fill="#fcfaf2"/>
    <path d="M80 160v-4h7v4M72 166h27" stroke="#324f62" stroke-width="2"/>
    <path d="M7 248Q65 197 138 186Q175 167 214 172H540V248Z" fill="${night?'#214859':'#85aba3'}"/>
    <path d="M13 248Q80 219 148 209Q179 188 228 189V248Z" fill="#517d70"/>

    ${cypress(184,1.23)}${cypress(164,.77)}${cypress(491,1.23)}${tree(92,245,.69,'#719e84','#acb986')}
    <g>${block(349,103,4,1)}${block(216,51,6,0)}
      ${night?'<path fill="#062e55" opacity=".26" d="M216 51L229 39H344L370 56V91H478L504 109V249H216Z"/>':''}
    </g>
    ${tree(217,247,1.16,'#518979','#9eb777')}${tree(160,250,.83,'#256365','#529579')}
    ${tree(334,247,.84,'#367667','#80a174')}${cypress(358,.88)}${cypress(372,1.06)}
    ${tree(456,244,.71,'#28665b','#5e9674')}${tree(526,245,1.18,'#15575b','#43846b')}
    <path fill="#244e52" d="M22 248Q45 238 69 239Q75 222 92 232Q101 214 119 229Q146 225 147 244H202Q205 225 228 234Q240 224 246 242L280 244L309 242Q320 228 335 234Q345 218 360 236Q390 222 399 244H437Q448 223 471 227Q480 212 495 225L550 231V255Z"/>
    <path fill="none" stroke="#193d55" stroke-width="2" d="M88 247H548M183 245V199M385 245V193"/>
    <g fill="${night?'#ffcf72':'#fff4ce'}" stroke="#25435c" stroke-width="1.6"><circle cx="183" cy="197" r="4"/><circle cx="385" cy="190" r="4"/></g>
  </svg>`;
  // A single cached image avoids rebuilding each individual window on navigation.
  const markup=`<img class="street" width="540" height="248" alt="" src="data:image/svg+xml,${encodeURIComponent(drawing)}">`;
  cachedStreet={light,markup};
  return markup;
}

function localLight(){
  const hour=Number(new Date().toLocaleTimeString('tr-TR',{timeZone:'Europe/Istanbul',hour:'2-digit',hourCycle:'h23'}));
  const light=hour<6||hour>=21?'night':hour>=17?'evening':'day';
  const hello=(hour>=6&&hour<12?'Günaydın':hour>=17?'İyi akşamlar':'Merhaba')+', '+h(shortName);
  return {hello,light};
}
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
  return `<details class="block-view"><summary>${icon('building',18)} Dairelere göre tahsilat <span>${charges.length} daire</span>${icon('down',16)}</summary>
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
function billInfo(){
  const month=duesView.month||focusMonth,type=duesView.type;
  const rows=billRows().filter(r=>r.period===month);
  const statuses=(data.billingStatus||[]).filter(s=>s.period===month&&s.charge_type===type).sort(byCode);
  const waiver=type==='dues'?exemptionsAt(month).sort(byCode):[];
  const note=waiver.length?`<p class="bill-relief">${admin?h(waiver.map(e=>e.unit).join(', '))+' · ':''}${h(waiver[0].reason)} · Aidattan muaf</p>`:'';
  const guide=type==='central'&&!rows.length?'Fatura bekleniyor · Son ödeme, kesim tarihinden 2 gün sonra.':billWindow(month,rows,type);
  return `<div class="bill-hint">${!duesView.month?`<strong>${duesMonth(month)}</strong>`:''}${guide?`<span>${h(guide)}</span>`:''}${note}</div>`+
    (statuses.length?`<details class="bill-status"><summary>${icon('building',17)} Dairelerin borç durumu ${icon('down',16)}</summary>
      <div>${statuses.map(s=>`<span><b>${h(s.unit)}</b> <em data-debt="${s.debtor}">${s.debtor?'Borçlu':'Borçsuz'}</em></span>`).join('')}</div></details>`:'');
}
function invoiceEditor(units){
  const month=duesView.month||focusMonth;
  const billed=new Set(billRows('central').filter(x=>x.period===month).map(x=>x.unit));
  return card('Merkezi sistem faturası',units.length?form('central',`
    <label>Fatura dönemi<input type="month" name="period" required value="${h(month)}"></label>
    <label>Fatura kesim tarihi<input type="date" name="invoice_date" max="${todayISO()}" required></label>
    <div class="bill-deadline" aria-live="polite">Son ödeme, kesimden 2 gün sonra.</div>
    <small>Daire paylarını TL olarak girin. Boş bıraktığınız dairelere borç yazılmaz. Aidat muafiyeti bu faturayı kapsamaz.</small>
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
function home(){
  const today=todayISO();
  const periods=billMonths().filter(p=>p!=='2026-12-devir');
  if(!periods.includes(focusMonth))focusMonth=period;
  const monthly=visibleDues().filter(c=>c.period===focusMonth);
  const sum=rows=>rows.reduce((s,c)=>s+Number(c.cents),0);
  const paid=sum(monthly.filter(c=>c.paid)),expected=sum(monthly),remaining=expected-paid;
  const unpaid=visibleDues().filter(c=>!c.paid);
  const carried=unpaid.filter(isOpeningBalance);
  const ordinary=unpaid.filter(c=>!isOpeningBalance(c));
  const balance=sum(unpaid);
  const overdue=ordinary.filter(c=>c.due<today);
  const pending=ordinary.filter(c=>c.due>=today).sort((a,b)=>a.due.localeCompare(b.due));
  const open=data.requests.filter(r=>r.status!=='Tamamlandı');
  const residents=data.members?.filter(m=>m.active)||[];
  const missing=residents.filter(m=>!m.phone);
  const expenses=admin&&governanceStore?governanceDomain.summary(governanceStore,{...governanceContext(),period:focusMonth}):null;
  const month=duesMonth(focusMonth);
  const countPaid=monthly.filter(c=>c.paid).length;
  const pct=expected?Math.min(remaining?99:100,Math.round(100*paid/expected)):0;
  const goMonth=`data-go="dues" data-month="${admin?h(focusMonth):''}"`;
  const actions=admin?[
    ['expenses','Masraf ekle','receipt','govExpense'],['members','Daireler','building',''],['news','Duyuru yaz','horn','notice'],['expenses','Fiş oku','scan','govScan']
  ]:[
    [finance?'dues':'studio',finance?'Aidatlarım':'Giderler',finance?'wallet':'chart',''],['tickets','Talep ilet','pen','request'],['decisions','Oylamalar','poll',''],['annual','İş planı','calendar','']
  ];
  const tasks=[];
  const task=(key,sign,title,detail,count='',extra='')=>tasks.push(`<button type="button" class="board-row" data-go="${key}" ${extra}><i>${icon(sign,20)}</i><span><b>${h(title)}</b><small>${h(detail)}</small></span>${count?`<em>${h(count)}</em>`:''}${icon('chevron',16)}</button>`);

  if(!admin&&user.initial)task('account','settings','Şifremi değiştir','Başlangıç şifrenizi yalnızca sizin bildiğiniz bir şifreyle değiştirin.');
  if(finance&&carried.length)task('dues','wallet','Geçmiş dönemden devreden borç',amountLabel(sum(carried)),admin?carried.length:'','data-month="2026-12-devir" data-status="open"');
  if(finance&&overdue.length)task('dues','clock',admin?'Geciken aidatlar':'Geciken aidatım',amountLabel(sum(overdue))+' · Devir hariç',overdue.length,'data-month="" data-status="late"');
  if(finance&&!admin&&pending.length)task('dues','calendar','Sonraki aidat',day(pending[0].due)+' · '+amountLabel(pending[0].cents),'','data-month="'+h(pending[0].period)+'"');
  if(open.length)task('tickets','message','Açık talepler',open[0].body.slice(0,84),open.length);
  if(admin){
    if(missing.length)task('members','phone','Eksik telefon bilgisi','Numarası eksik kayıtları tamamlayın',missing.length,'data-roster-mode="missing"');
    if(!residents.length)task('members','users','İlk sakini ekleyin','Telefon ve daire bilgilerini ekleyin','','data-fast="addResident"');
    if(residents.length&&!monthly.length)task('dues','wallet','Aidat tanımlayın',month,'','data-month="'+h(focusMonth)+'" data-fast="charge"');
    if(expenses?.missingEvidence)task('expenses','file','Eksik masraf belgeleri',month,expenses.missingEvidence,'data-expense-month="'+h(focusMonth)+'"');

  }
  if(!admin&&data.ballots.some(x=>x.status==='open'&&!x.choice))task('decisions','poll','Açık oylama','Görüşünüzü paylaşın');
  if(!admin&&data.works.length)task('annual','calendar','İş planı',data.works.length+' çalışma yayımlandı');
  if(needsInstall||supportsPush&&data.pushKey&&Notification.permission!=='granted')task('alerts','phone','Telefon bildirimlerini açın','Kararlar ve duyurular için izin verin');
  const empty=!tasks.length;
  const inboxRow=`<button class="board-row" data-go="alerts" data-inbox-row ${unread()?'':'hidden'}><i>${icon('bell',20)}</i><span><b>Okunmamış bildirimler</b></span><em data-unread-number>${unread()}</em>${icon('chevron',16)}</button>`;
  if(admin)tasks.push(inboxRow);else tasks.unshift(inboxRow);
  if(empty)tasks.push(`<div class="board-empty" data-tasks-empty ${unread()?'hidden':''}>Bekleyen bir işiniz yok.</div>`);
  const {hello,light}=localLight();
  const progress=monthly.length?`${countPaid} / ${monthly.length} daire ödedi`:'Bu ay için aidat tanımlanmadı';
  const sub=admin?progress:!balance?'Ödenmemiş aidat yok':carried.length?'Devreden borç '+amountLabel(sum(carried)):overdue.length?'Geciken tutar '+amountLabel(sum(overdue)):'Son ödeme '+day(pending[0].due);
  const context=admin?'Tahsil edilen aidat':'Aidat borcum · Tüm dönemler';
  const amount=amountLabel(admin?paid:balance);
  const hero=finance?`<button type="button" class="board-hero" ${goMonth}>
      <span class="board-lead">${context} ${icon('chevron',16)}</span>
      <strong class="${amount.length>11?'long-amount':''}">${amount.slice(0,-2)} <span>₺</span></strong>
      ${admin&&expected?`<progress aria-label="Tahsilat oranı" max="${expected}" value="${paid}"></progress>`:''}
      <span class="board-meter">${admin&&expected?`<b>%${pct}</b>`:''}${sub}</span>
    </button>`:`<button type="button" data-go="alerts" class="board-hero"><span class="board-lead">Gelen kutusu ${icon('chevron',16)}</span><strong data-unread-number>${unread()}</strong><span class="board-meter">Okunmamış bildirim</span></button>`;
  const pair=finance?`<div class="board-pair">
    <button ${goMonth}><span>${admin?'Toplam aidat':month+' aidatı'}</span><b>${amountLabel(expected)}</b></button>
    <button ${goMonth}><span>${admin?'Kalan alacak':'Bu dönem ödenen'}</span><b>${amountLabel(admin?remaining:paid)}</b></button>
    ${admin?`<button data-go="expenses" data-expense-month="${h(focusMonth)}"><span>Giderler</span><b>${expenses?amountLabel(expenses.totalExpenseCents):'—'}</b></button>`:''}</div>`:'';
  const score=admin?YStudio.score():'—';
  const date=new Date().toLocaleDateString('tr-TR',{timeZone:'Europe/Istanbul',weekday:'long',day:'numeric',month:'long'});
  const monthPicker=finance?`<label class="board-month">${icon('calendar',17)}<span>${month}</span>${icon('down',15)}
    <select data-board-month aria-label="Özet dönemi">${periods.map(p=>`<option value="${h(p)}"${focusMonth===p?' selected':''}>${duesMonth(p)}</option>`).join('')}</select></label>`:'';
  return `<div class="board">
    <div class="board-head">
      <div><h1>${hello}</h1><small>${admin?'Yönetici':h(labels[user.kind])+' · '+h(user.unit)}<span> / </span>${date}</small></div>
      <div class="board-head-actions">${monthPicker}<button data-op="reload" aria-label="Verileri yenile" title="Yenile">${icon('refresh',18)}</button></div>
    </div>
    <section class="statement" aria-label="${admin?'Aidat ve gider özeti':'Hesabım'}">
      <div class="skyline" data-light="${light}">${streetscape(light)}${hero}</div>
      ${pair}
      ${finance?billStrip(focusMonth):''}
      ${byBlock(monthly,today,focusMonth)}
    </section>
    <section class="board-actions" aria-label="Hızlı işlemler">
      ${actions.map(([key,t,sign,fast])=>`<button type="button" data-go="${key}" data-fast="${fast}" ${key==='dues'?'data-month=""':''}>${icon(sign,23)}<span>${t}</span></button>`).join('')}
      <button class="board-directory" data-directory>${icon('grid',21)}<span>Tüm işlemler</span></button>
    </section>
    <div class="board-grid">
      <section class="board-pane board-tasks"><div class="board-cap"><h2>${icon('checklist',20)}${admin?'Takip listesi':'Gündemim'}</h2>${admin?`<button data-go="members">${new Set(residents.map(m=>m.unit)).size} daire ${icon('chevron',14)}</button>`:''}</div>${tasks.join('')}</section>
      <section class="board-pane board-news"><div class="board-cap"><h2>${icon('pinboard',20)}Bina panosu</h2><button data-go="news">Tümü ${icon('chevron',14)}</button></div>${previewNews()}</section>
    </div>
    ${homeMenu(balance,score)}
  </div>`;
}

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
    return `<div class="news-entry" tabindex="-1"><div><i class="news-icon" data-kind="${n.sign}">${icon(n.sign,20)}</i><span><small>${n.label} · ${h(when)}</small>${n.title?'<strong>'+h(n.title)+'</strong>':''}</span></div><p>${h(n.body)}</p></div>`;
  });
}

const rosterKey=value=>String(value??'').toLocaleLowerCase('tr').normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i').replace(/[^a-z0-9]/g,'').replace(/^([ab])0+(?=\d)/,'$1');
const phoneInput=n=>n.startsWith('+')?n:'0'+n;
const displayPhone=n=>n?.startsWith('+')?n:n?'0'+n.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/,'$1 $2 $3 $4'):'Telefon bekleniyor';
const initialField=()=>input('password','Başlangıç şifresi · En az 10 karakter','password','','minlength="10" maxlength="128" autocomplete="new-password"');
function members(){
  const active=data.members.filter(m=>m.active),missing=active.filter(m=>!m.phone);
  const units=new Set(active.map(m=>m.unit));
  const blocks=[...new Set([...units].map(u=>/^([A-ZÇĞİÖŞÜ]+)-\d+$/.exec(u)?.[1]).filter(Boolean))].sort();
  const filter=`<div class="roster-summary"><b>${units.size} daire</b><span>${active.length} sakin</span>${missing.length?'<span>'+missing.length+' eksik telefon</span>':''}</div>
    <div class="roster-tools p-form"><label>Daire, isim veya telefon<input type="search" data-roster-search autocomplete="off" placeholder="Daire veya kişi ara"></label>
    <label>Filtre<select data-roster-filter><option value="">Tüm kayıtlar</option>
    ${blocks.map(b=>`<option value="${h(b)}">${h(b)} Blok · ${[...units].filter(u=>u.startsWith(b+'-')).length} daire</option>`).join('')}
    <option value="missing">Telefon eksik</option>
    <option value="owner">Kat malikleri</option><option value="tenant">Kiracılar</option></select></label></div>
    <p role="status" data-roster-result hidden></p>`;
  return card('Sakin ekle',form('addResident',input('name','Ad soyad')+tel+kindsSelect()+input('unit','Daire numarası veya kodu','text','','maxlength="32"')+
    initialField()+'<small>Sakin bu telefon ve şifreyle giriş yapabilir. Şifreyi kendisiyle özel olarak paylaşın. Otomatik mesaj gönderilmez.</small>','Kaydet'))+
    card('Daireler ve sakinler',filter+list(data.members,r=>{
      const status=!r.active?'Pasif':!r.phone?'Telefon eksik':r.enrolled?'Etkin':'';
      const edit=r.active&&(!r.enrolled||r.initial)?`<details><summary>${r.phone?'Ad veya telefon düzelt':'Telefon ekle'}</summary>${form('contact',
        input('name','Ad soyad','text',r.name,'maxlength="90"')+input('phone','Cep telefonu','tel',r.phone?phoneInput(r.phone):'','autocomplete="off" maxlength="24"')+
        (r.phone?'<small>Telefon numarası değişirse açık oturumlar kapatılır.</small>':''),'Kaydet',r.id)}</details>`:'';
      const access=!r.phone?'':`<details class="member-access"><summary>Giriş ayarları</summary>
        ${form('resetResident',initialField()+'<small>Yeni şifreyi yalnızca bu sakinle paylaşın. Eski şifre ve açık oturumlar iptal edilir.</small>',r.active?'Şifreyi sıfırla':'Erişimi yeniden aç',r.id)}
        ${r.active?op('disable',r.id,'Erişimi kapat'):''}</details>`;
      return `<div class="member-id"><span class="unit-mark">${h(r.unit)}</span><span><strong>${h(r.name)}</strong><small>${labels[r.kind]} · ${h(displayPhone(r.phone))}</small></span>
        ${status?`<em data-stage="${r.active&&r.phone?'active':'missing'}">${status}</em>`:''}</div>
        ${edit}<details><summary>Hesap türünü düzenle</summary>${form('kind',kindsSelect(r.kind),'Kaydet',r.id)}</details>${access}`;
    }));
}
function filterRoster(e){
  if(!e.target.matches('[data-roster-filter],[data-roster-search]'))return;
  const key=rosterKey(document.querySelector('[data-roster-search]').value);
  const mode=document.querySelector('[data-roster-filter]').value;
  let count=0;
  document.querySelectorAll('.page-members .p-item').forEach((item,i)=>{
    const r=data.members[i];
    const match=!mode||(mode==='missing'?r.active&&!r.phone:
      ['owner','tenant'].includes(mode)?mode===r.kind:r.unit.startsWith(mode+'-'));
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
  for(const key of ['charges','central','billingStatus','exemptions'])data[key]=fresh[key]||[];
}
function canLeaveInvoice(){
  return ![...document.querySelectorAll('form[data-api="central"] [data-amount-unit],form[data-api="charge"] [name=amount]')].some(x=>x.value.trim())||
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
    <strong>${money(admin?paid:balance)}</strong><span>${caption}</span></div>
    ${admin&&total?`<progress value="${paid}" max="${total}" aria-label="Tahsilat oranı"></progress>`:''}
    <div class="du-totals"><span>${admin?(duesView.type==='central'?'Fatura toplamı':duesView.month==='2026-12-devir'?'Devreden borç':'Toplam aidat'):'Ödenen'}<b>${money(admin?total:paid)}</b></span>
    <span${!admin&&late?' class="du-late"':''}>${admin?'Kalan':'Geciken'}<b>${money(admin?balance:late)}</b></span></div>`;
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
  const months=billMonths().filter(p=>duesView.type==='dues'||p!=='2026-12-devir');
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
    return `<article class="p-item du-row" aria-label="${h(label)}" data-period="${h(r.period)}" data-payment="${state}" data-match="${h(query)}" ${visible?'':'hidden'}>
      ${admin?`<div class="du-detail"><strong>Daire ${h(r.unit)}</strong>${residents.length?`<span>${h(residents.join(', '))}</span>`:''}</div>`:''}
      <div class="du-when">${admin?`<span>${duesMonth(r.period)}</span>`:`<strong>${duesMonth(r.period)}</strong>`}
        ${central&&r.invoice_date?'<small>Kesim · '+h(day(r.invoice_date))+'</small>':''}
        <small>${r.paid?'Ödendi':r.period==='2026-12-devir'?'Devir tarihi':'Son ödeme'} · ${h(stamp)}</small></div>
      <div class="du-amount"><strong>${money(r.cents)}</strong><span>${icon(r.paid?'check':state==='late'?'alert':'clock',14)} ${status}</span></div>
      ${r.disputed?'<b class="du-dispute">Kart ödemesini iyzico panelinde inceleyin.</b>':''}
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
    </div>
    <div class="du-list">
      <div class="du-caption"><h2>${central?(admin?'Fatura kayıtları':'Faturalarım'):admin?'Aidat kayıtları':'Aidat kayıtlarım'}</h2><span role="status" data-du-count>${count} kayıt</span></div>
      <div class="du-filter p-form">
      ${admin?`<label><span class="du-sr">Daire veya sakin</span><input data-du-query type="search" value="${h(duesView.search)}" placeholder="Daire veya isim" autocomplete="off"></label>`:''}
      <label><span class="du-sr">Ödeme durumu</span><select data-du-status>${options([['all','Tüm durumlar'],['open','Borçlu'],['paid','Borçsuz'],['late','Gecikti'],['waiting','Vadesi geçmedi']],duesView.status)}</select></label></div>
      <div class="du-empty" ${count?'hidden':''}>${records?'Bu seçimle eşleşen kayıt yok.':central?'Henüz fatura kaydı yok.':'Henüz aidat kaydı yok.'}
      ${records?'<button type="button" data-du-reset class="p-btn">Tümünü göster</button>':''}</div>
      ${records}
      ${data.cards?'':`<p class="du-note">${icon('credit',18)} ${admin?'Kartla ödeme için iyzico mağaza bağlantısı bekleniyor.':'Kartla ödeme henüz etkin değil.'}</p>`}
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
    if(editor&&![...editor.querySelectorAll('[data-amount-unit]')].some(x=>x.value)){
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
  if(invoice)return invoicePreview(invoice);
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

function tickets(){
  const create=admin?'':card('Yönetime talep ilet',form('request',text('body','Talebiniz'),'Talep gönder'));
  const rows=data.requests.slice().sort((a,b)=>Number(a.status==='Tamamlandı')-Number(b.status==='Tamamlandı'));
  return create+card('Talepler',rows.length?list(rows,r=>{
    const response=admin?`<details><summary>${r.reply?'Yanıtı düzenle':'Yanıtla'} veya durumu güncelle</summary>${form('reply',
      `<label>Durum<select name="status">${['İşlemde','Tamamlandı'].map(v=>`<option ${v===r.status?'selected':''}>${v}</option>`).join('')}</select></label><label>Yanıtınız<textarea required name="reply" maxlength="1800">${h(r.reply||'')}</textarea></label>`,'Kaydet',r.id)}</details>`:'';
    return `<div class="ticket-title"><strong>Daire ${h(r.unit)}</strong><span class="ticket-status" data-ticket="${h(r.status)}">${h(r.status)}</span></div>
      <small>${h(stamp(r.created))}</small><p>${h(r.body)}</p>${r.reply?`<p class="ticket-reply"><b>Yönetimin yanıtı</b>${h(r.reply)}</p>`:''}${response}`;
  }):`<p>${admin?'Şu anda sakinlerden gelen bir talep yok.':'Oluşturduğunuz talepleri ve yönetimin yanıtlarını burada görebilirsiniz.'}</p>`);
}

function content(){
  if(admin&&state.page==='bank')return bankPage();
  if(state.page==='alerts')return notificationPage();
  if(state.page==='account')return card('Gizlilik ve başvurular',`<a href="/gizlilik.html" target="_blank" rel="noopener" style="font-size:14px;color:#144584;text-decoration:underline">KVKK, gizlilik ve kullanım koşulları</a>`)+card(user.name,`<p>${admin?'Yönetici':labels[user.kind]+' · Daire '+h(user.unit)} · ${h(user.site)}</p>${op('logout','','Oturumu kapat')}`)+card('Şifre değiştir',form('password',input('old',user.initial?'Mevcut şifre (başlangıç şifresi)':'Mevcut şifre','password','','maxlength="128" autocomplete="current-password"')+input('password','Yeni şifre · En az 10 karakter','password','','minlength="10" maxlength="128" autocomplete="new-password"'),'Değiştir ve diğer oturumları kapat'));
  if(state.page==='home')return home();
  if(state.page==='tickets')return tickets();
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
  trigger.innerHTML=icon('plus',18)+h(heading.textContent);
  trigger.onclick=()=>trigger.setAttribute('aria-expanded',String(trigger.getAttribute('aria-expanded')!=='true'));
  editor.before(trigger);
  if(editor.dataset.api==='charge')editor.elements.due.dispatchEvent(new Event('input',{bubbles:true}));
}
document.addEventListener('keydown',event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&!document.querySelector('dialog[open],.modal-backdrop')){
    event.preventDefault();menu();
  }
});
function render(){
  const sideScroll=document.querySelector('.p-side')?.scrollTop||0;
  if(state.page==='home')state.governancePeriod=period;
  state.units=currentUnits();
  const main=content();
  const active=dock.some(d=>d[0]===state.page);
  app.innerHTML=`<div class="p-shell app-role-${user.role}"><aside class="p-side">${logo}<nav aria-label="Ana menü">${directoryItems('side')}</nav></aside>
    <div class="p-body"><header class="p-head"><button data-go="home" class="h-brand" aria-label="Ana sayfa"><i>${icon(state.page==='home'?'building':'arrow',20)}</i><span>${h(user.site)}<small>${state.page==='home'?'PIST Yönetir':h(pages[state.page][0])}</small></span></button>
    <div><button class="desktop-search" data-search-menu aria-label="İşlem ara">${icon('search',18)} İşlem ara <kbd>${/Mac/.test(navigator.platform)?'⌘ K':'Ctrl K'}</kbd></button><button class="h-bell" data-go="alerts" aria-label="Bildirimler">${icon('bell',21)}</button><button class="h-person" data-go="account" aria-label="Hesabım">${h(initials)}</button></div></header>
    <main class="page page-${state.page}">${main}</main></div><nav class="p-foot" aria-label="Ana menü">${dock.map(d=>compact(...d)).join('')}<button class="${active?'':'chosen'}" data-open-menu>${icon('grid',20)}<span>Menü</span></button></nav>${modalHTML()}</div>`;

  adaptWorkspace(sideScroll);
  updateBadge();
  const publish=document.querySelector('#form-voting-publish');
  if(publish)publish.insertAdjacentHTML('afterbegin','<label class="field">Kapanış günü · İsteğe bağlı<input type="date" data-ballot-end></label><p>Türkiye saatiyle 09.00’da oy alımı durur. Tarihi boş bırakırsanız oylamayı siz kapatırsınız. Yayımladığınızda uygun malik ve belgeli vekil hesaplarına bildirim gider.</p>');
  const meeting=document.querySelector('#form-gov-meeting');
  if(meeting)meeting.insertAdjacentHTML('afterbegin','<p>Başlık ve gündem kaydedildiğinde malik ve yetkili vekillere bildirilir. Özel bilgi eklemeyin.</p>');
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
async function action(a,body={}){
  await queue;if(failed)return;
  if(a==='logout'&&device){body.endpoint=device.endpoint;await device.unsubscribe().catch(()=>{});navigator.clearAppBadge?.().catch(()=>{});}
  if(['cardStart','cardCheck','cardRelease','receipt'].includes(a))return cardAction(a,body);
  if(a==='contact'){
    const row=data.members.find(m=>m.id===body.id);
    body={...body,previousName:row.name,previousPhone:row.phone};
  }
  const r=await api(a,body);
  if(a==='logout'){location.replace(paths.home);return;}
  if(a==='decision'||a==='remind'){
    feedTab='sent';await refreshFeed(true);toast(a==='decision'?r.count+' kişinin bildirim kutusuna eklendi.':'Hatırlatma sıraya alındı.');return;
  }
  if(['paid','charge','central','request','reply','notice'].includes(a)){
    // Re-read authoritative rows without replacing the page or outstanding module edits.
    try{
      const fresh=await api('load');
      if(fresh.user.id!==user.id||fresh.user.kind!==user.kind||fresh.user.unit!==user.unit)return location.reload();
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
    const btn=f.querySelector('[type=submit]');btn.disabled=true;
    const logout=f.dataset.api==='password'&&document.querySelector('[data-op=logout]');
    if(logout){logout.disabled=true;btn.textContent='Şifre değiştiriliyor…';}
    try{
      if(f.dataset.api==='resetResident'){
        const person=data.members.find(m=>m.id===f.dataset.id);
        if(!person||!confirm(person.unit+' · '+person.name+' için yeni başlangıç şifresi kaydedilsin mi? Eski şifre ve açık oturumlar iptal edilecek.')){btn.disabled=false;return;}
      }
      if(f.dataset.api==='decision'&&!confirm('Karar metnini seçilen alıcılarla paylaşmak istediğinizi onaylıyor musunuz?')){btn.disabled=false;return;}
      if(f.dataset.api==='central'){
        const {items,summary,deadline,invalid}=invoicePreview(f);
        if(invalid||!items.length)throw new Error('En az bir daire için geçerli bir tutar girin.');
        if(!confirm(duesMonth(v.period)+' · Merkezi sistem\n'+summary+' · Son ödeme '+deadline+'\nGirilen paylar borç olarak kaydedilecek ve ilgili sakinlere bildirilecek. Onaylıyor musunuz?')){btn.disabled=false;return;}
        v.items=items;
      }
      if(f.dataset.api==='charge'){v.cents=governanceDomain.parseMoney(v.amount);v.period=v.due.slice(0,7);}
      if(['vote','incident'].includes(f.dataset.api))v.version=Number(v.version);
      await action(f.dataset.api,{...v,id:f.dataset.id});
    }catch(err){
      f.querySelector('[role=alert]').textContent=err.message;btn.disabled=false;
      if(logout){logout.disabled=false;btn.textContent='Değiştir ve diğer oturumları kapat';}
    }
    return;
  }
  if(!admin)return;
  if(f.id==='form-voting-publish'){
    const end=f.querySelector('[data-ballot-end]');
    if(end.value&&new Date(end.value+'T09:00:00+03:00')<=new Date()){toast('İleri bir kapanış tarihi seçin.');return;}
  }
  if(f.id.startsWith('form-gov-'))return submitGovernanceForm(f.id,v);
  handlers[f.id.split('-')[1]]?.submit(f.id,v);
});
document.addEventListener('click',async e=>{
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
    if(to==='dues'&&!b.hasAttribute('data-month'))duesView.type='dues';
    if(to==='dues'&&b.hasAttribute('data-month')){
      duesView.type=b.dataset.chargeType||'dues';
      Object.assign(duesView,{month:b.dataset.month,status:b.dataset.status||'all',search:admin?b.dataset.unitSearch||'':''});
    }
    if(admin&&to==='expenses'&&b.dataset.expenseMonth)state.governancePeriod=b.dataset.expenseMonth;
    if(await go(to)===false||state.page!==to)return;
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
    if(cmd==='reload'){await queue;location.reload();return;}
    const prompts={remind:'Uygun kişilere telefon hatırlatması gönderilsin mi?',disable:'Sakin erişimi ve tüm oturumları kapatılsın mı?',paid:cmd==='paid'?duesConfirm(id):''};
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
const targetVote=new URLSearchParams(location.search).get('oy');
await openAddress(true);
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
