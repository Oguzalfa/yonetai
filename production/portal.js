window.openYonetir=async function(host){
'use strict';
const {app,h,api,input,tel,submit,logo,data,asset}=host;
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
const nav=(k)=>`<button type="button" class="${state.page===k?'chosen':''}" data-go="${k}">${icon(pages[k][1],18)}${pages[k][0]}</button>`;
const card=(t,body)=>`<section class="p-card"><h2>${h(t)}</h2>${body}</section>`;
const form=(a,fields,t,id='')=>`<form class="p-form" data-api="${a}" data-id="${h(id)}">${fields}${submit(t)}<div role="alert"></div></form>`;
const list=(rows,fn)=>rows.map(r=>`<article class="p-item">${fn(r)}</article>`).join('')||'<p>Henüz kayıt yok.</p>';
const text=(n,t)=>`<label>${t}<textarea required name="${n}" maxlength="1800"></textarea></label>`;
const op=(a,id,t)=>`<button type="button" class="p-btn" data-op="${a}" data-id="${h(id)}">${h(t)}</button>`;
const day=d=>dateTR(d.slice(0,10));
const money=c=>dailyFinanceUI.money(Number(c));
const groups=[
  ['Günlük işlemler',['home','alerts','members','tickets','news','annual']],
  ['Finans',['dues','bank','expenses','arrears','audit']],
  ['Apartman yönetimi',['studio','decisions','rules','owners','governance','paperwork','advisory']],
  ['Kişisel',['account']]
];
const compact=(k,title,sign)=>`<button type="button" data-go="${k}" class="${state.page===k?'chosen':''}">${icon(sign||pages[k][1],21)}<span>${title}</span></button>`;
const links=()=>groups.map(([group,keys])=>{
  const visible=keys.filter(k=>Object.hasOwn(pages,k));
  return visible.length?`<section><small>${group}</small>${visible.map(nav).join('')}</section>`:'';
}).join('');
const shortName=user.name.trim().split(/\s+/)[0];
const initials=user.name.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toLocaleUpperCase('tr');
const dock=admin?[['home','Özet','home'],['dues','Aidatlar'],['members','Sakinler'],['tickets','Talepler','message']]:[['home','Evim','home'],['dues','Aidatım'],['tickets','Talepler','message'],['news','Duyurular']];
const quick=(to,t,sign,extra='')=>`<button data-go="${to}" data-fast="${extra}"><i>${icon(sign,23)}</i><span>${t}</span></button>`;
function homeMenu(){
  const order=['dues','bank','expenses','tickets','members','news','annual','decisions','rules','studio','owners','governance','paperwork','arrears','audit','advisory','alerts','account'];
  const signs={news:'mail',decisions:'check',account:'settings',paperwork:'spark',advisory:'message',audit:'chart',governance:'copy'};
  const keys=[...new Set([...order,...Object.keys(pages)])].filter(k=>k!=='home'&&Object.hasOwn(pages,k));
  return `<nav class="home-menu" aria-label="Ana sayfa işlemleri">
    <div class="home-menu-title"><h2>Menü</h2><button type="button" data-search-menu>${icon('search',16)} İşlem ara</button></div>
    <div class="home-menu-items">${keys.map(k=>`<button type="button" data-go="${k}">${icon(signs[k]||pages[k][1],23)}<span>${h(pages[k][0])}</span></button>`).join('')}</div>
  </nav>`;
}
function home(){
  const today=todayISO();
  const month=new Date(period+'-15').toLocaleDateString('tr-TR',{month:'long',year:'numeric'});
  const monthly=data.charges.filter(c=>c.period===period);
  const sum=rows=>rows.reduce((s,c)=>s+Number(c.cents),0);
  const paid=sum(monthly.filter(c=>c.paid)),expected=sum(monthly);
  const balance=sum(data.charges.filter(c=>!c.paid));
  const open=data.requests.filter(r=>r.status!=='Tamamlandı');
  const residents=data.members?.filter(m=>m.active)||[];
  const enrolled=residents.filter(m=>m.enrolled).length;
  const overdue=data.charges.filter(c=>!c.paid&&c.due<today);
  const expenses=admin&&governanceStore?governanceDomain.summary(governanceStore,{...governanceContext(),period}):null;
  const section=(title,to,body)=>`<section class="h-block"><div class="h-title"><h2>${title}</h2>${to?`<button data-go="${to}">Tümü ${icon('chevron',14)}</button>`:''}</div>${body}</section>`;
  const row=(to,sign,title,detail,count='')=>`<button class="h-row" data-go="${to}"><i>${icon(sign,19)}</i><span><b>${h(title)}</b><small>${h(detail)}</small></span>${count?`<em>${h(count)}</em>`:''}${icon('chevron',16)}</button>`;
  const actions=admin?
    quick('expenses','Masraf ekle','file','govExpense')+quick('members','Sakin davet et','users','invite')+quick('news','Duyuru yaz','bell','notice')+quick('expenses','Fiş oku','credit','govScan'):
    quick('tickets','Talep aç','plus','request')+quick('annual','İş planı','calendar')+quick('decisions','Oylama','users')+quick('studio','Giderler','chart');
  const score=admin?YStudio.score():'—';
  const tasks=[];
  if(admin)tasks.push(row('bank','credit','Banka hareketleri','Excel veya CSV ekstresi yükleyin'));
  if(unread())tasks.push(row('alerts','bell','Yeni bildirimler','Gelen kutusunu açın',unread()));
  if(needsInstall||supportsPush&&data.pushKey&&Notification.permission!=='granted')tasks.push(row('alerts','bell','Telefon bildirimlerini açın','Kararlar ve oylamalar için izin verin'));
  const nextDue=!admin&&data.charges.reduce((first,c)=>
    !c.paid&&c.due>=today&&(!first||c.due<first.due)?c:first,null);
  if(nextDue&&!admin)tasks.push(row('dues','calendar','Sıradaki aidat',day(nextDue.due)+' · '+money(nextDue.cents)));
  if(admin&&!residents.length)tasks.push(row('members','users','İlk sakini davet edin','Daire ve telefon bilgileriyle başlayın'));
  if(admin&&residents.length>enrolled)tasks.push(row('members','clock','Davetler','Etkinleştirme bekleyen hesaplar',residents.length-enrolled));
  if(admin&&residents.length&&!monthly.length)tasks.push(row('dues','wallet','Aidat tanımlayın',month+' dönemi'));
  if(overdue.length)tasks.push(row('dues','clock','Geciken aidatlar',money(sum(overdue)),overdue.length));
  if(open.length)tasks.push(row('tickets','message','Açık talepler',open[0].body.slice(0,70),open.length));
  if(expenses?.missingEvidence)tasks.push(row('expenses','file','Eksik belge özetleri',month,expenses.missingEvidence));
  if(!admin&&data.ballots.some(x=>x.status==='open'&&!x.choice))tasks.push(row('decisions','users','Açık oylama','Görüşünüzü paylaşın'));
  if(!admin&&data.works.length)tasks.push(row('annual','calendar','İş planı',data.works.length+' iş yayımlandı'));
  const news=data.notices.length?list(data.notices.slice(0,2),r=>`<small>${day(r.created)}</small><p>${h(r.body.slice(0,150))}${r.body.length>150?'…':''}</p>`):
    row('news','bell',admin?'İlk duyuruyu yazın':'Yeni duyuru yok',admin?'Tüm sakinlerle paylaşın':'Yönetim duyuruları burada görünecek');
  const ratio=expected?Math.round(100*paid/expected):0;
  return `<div class="h-home">
    <div class="h-intro"><div><small>${admin?'Yönetici':'Daire '+h(user.unit)} · ${month}</small><h1>Merhaba, ${h(shortName)}</h1></div><button data-op="reload" aria-label="Verileri yenile"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/></svg></button></div>
    <div class="h-layout"><div>${finance?`<button class="h-summary" data-go="dues"><svg class="h-tower" aria-hidden="true" viewBox="0 0 100 108" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round">
      <path d="M4 104h92M12 104V29L54 9l24 13v82M54 9v95M78 49l12 7v48M27 104V85l13-3v22"/>
      ${[0,1,2,3].map(n=>`<path d="M19 ${35+14*n}l27 ${-12+2*n}v7l-27 ${11-2*n}zM61 ${23+15*n}l10 5v7l-10-5z"/>`).join('')}
    </svg><span class="h-total"><small>${admin?'Bu ay tahsil edilen':'Toplam aidat borcum'} ${icon('arrow',15)}</small><strong>${money(admin?paid:balance)}</strong>
      ${admin&&expected?`<progress max="100" value="${ratio}"></progress><span>%${ratio} tahsil edildi</span>`:`<span>${monthly.length?'Bu ay ödenen '+money(paid):'Bu ay aidat tanımlanmadı'}</span>`}</span>
      <span class="h-sub"><span>${admin?'Bu ayın tahakkuku':'Bu ayın aidatı'}<b>${money(expected)}</b></span><span>${admin?'Toplam alacak':'Geciken tutar'}<b>${money(admin?balance:sum(overdue))}</b></span></span></button>`:`<button class="h-summary" data-go="alerts"><span class="h-total"><small>${h(labels[user.kind])}</small><strong>Bildirimler</strong><span>${unread()} okunmamış</span></span></button>`}
    <section class="h-short"><h2>Hızlı işlemler</h2><div>${actions}</div></section>
    ${admin?`<button class="h-studio" data-go="studio"><i style="--rate:${Number(score)||0}%"><b>${h(score)}</b></i><span><strong>Yönetim Merkezi</strong><small>${score==='—'?'Bina puanı için kayıt bekleniyor':'Bina sağlık puanı · '+score+'/100'}<br>Teklifler, arşiv ve nakit akışı</small></span>${icon('chevron',17)}</button>`:''}${section('Takip listesi','',tasks.join('')||row('tickets','check','Bekleyen işlem yok','Talepleri görüntüle'))}</div>
    <div>${homeMenu()}
    ${section('Duyurular','news',news)}
    ${admin?section('Bu ayın giderleri','expenses',row('expenses','chart',expenses?money(expenses.totalExpenseCents):'Giderler alınamadı',expenses?expenses.expenseCount+' masraf kaydı':'Masrafları inceleyin')):''}</div></div></div>`;
}
function menu(){
  const sheet=document.createElement('dialog');
  sheet.className='h-sheet';
  sheet.setAttribute('aria-label','Tüm işlemler');
  sheet.innerHTML=`<div><div class="h-title"><h2>Menü</h2><button aria-label="Kapat" data-dismiss>${icon('close',22)}</button></div>
    <label>${icon('search',18)}<input type="search" placeholder="İşlem ara" aria-label="İşlem ara"></label></div>
    <div class="h-links">${links()}<p hidden>Eşleşen işlem bulunamadı.</p>${op('logout','','Oturumu kapat')}</div>`;
  document.body.append(sheet);
  sheet.addEventListener('close',()=>sheet.remove());
  sheet.onclick=e=>{if(e.target.closest('[data-dismiss],[data-go]')||e.target===sheet)sheet.close()};
  sheet.querySelector('input').oninput=e=>{
    const norm=s=>s.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i');
    const needle=norm(e.target.value.trim());
    for(const b of sheet.querySelectorAll('[data-go]'))b.hidden=!norm(b.textContent).includes(needle);
    for(const group of sheet.querySelectorAll('section'))group.hidden=!group.querySelector('button:not([hidden])');
    sheet.querySelector('p').hidden=!!sheet.querySelector('section:not([hidden])');
  };
  sheet.showModal();
  if(matchMedia('(min-width: 851px)').matches)sheet.querySelector('input').focus();
}

const noticeList=rows=>list(rows,r=>`<small>${day(r.created)}</small><p>${h(r.body)}</p>`);
const rosterKey=value=>String(value??'').toLocaleLowerCase('tr').normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i').replace(/[^a-z0-9]/g,'').replace(/^([ab])0+(?=\d)/,'$1');
const displayPhone=n=>n?'0'+n.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/,'$1 $2 $3 $4'):'Telefon bekleniyor';
function members(){
  const active=data.members.filter(m=>m.active),missing=active.filter(m=>!m.phone);
  const units=new Set(active.map(m=>m.unit));
  const blocks=[...new Set([...units].map(u=>/^([A-ZÇĞİÖŞÜ]+)-\d+$/.exec(u)?.[1]).filter(Boolean))].sort();
  const filter=`<div class="roster-summary"><b>${units.size} daire</b><span>${active.filter(m=>m.enrolled).length} etkin hesap</span><span>${missing.length} eksik telefon</span></div>
    <div class="roster-tools p-form"><label>Daire, isim veya telefon<input type="search" data-roster-search autocomplete="off" placeholder="Sakin ara"></label>
    <label>Filtre<select data-roster-filter><option value="">Tüm kayıtlar</option>
    ${blocks.map(b=>`<option value="${h(b)}">${h(b)} Blok · ${[...units].filter(u=>u.startsWith(b+'-')).length} daire</option>`).join('')}
    <option value="missing">Telefon eksik</option><option value="pending">Etkinleştirme bekliyor</option>
    <option value="owner">Kat malikleri</option><option value="tenant">Kiracılar</option></select></label></div>
    <p role="status" data-roster-result hidden></p>`;
  return card('Sakin davet et',form('invite',input('name','Ad soyad')+tel+kindsSelect()+input('unit','Daire numarası veya kodu','text','','maxlength="32"'),'Davet oluştur'))+
    card('Daireler ve sakinler',filter+list(data.members,r=>{
      const status=!r.active?'Pasif':r.enrolled?'Etkin':!r.phone?'Giriş kapalı':!r.deadline?'Davet oluşturulmadı':new Date(r.deadline)<new Date()?'Davet süresi doldu':'Davet bekliyor';
      const edit=r.active&&!r.enrolled?`<details><summary>${r.phone?'Ad veya telefon düzelt':'Telefon ekle'}</summary>${form('contact',
        input('name','Ad soyad','text',r.name,'maxlength="90"')+input('phone','Cep telefonu','tel',r.phone?'0'+r.phone:'','autocomplete="off" maxlength="24"')+
        '<small>Değişiklik önceki davet bağlantısını iptal eder.</small>','Kaydet',r.id)}</details>`:'';
      const invite=!r.phone?'':r.active&&!r.enrolled?op('firstInvite',r.id,r.deadline?'Daveti yenile':'Davet oluştur'):op('renew',r.id,'Yeni davet / şifre sıfırla');
      return `<strong>Daire ${h(r.unit)} · ${h(r.name)}</strong><small>${labels[r.kind]} · ${status}</small><p>${h(displayPhone(r.phone))}</p>
        ${edit}<details><summary>Hesap türünü düzenle</summary>${form('kind',kindsSelect(r.kind),'Kaydet',r.id)}</details>${invite}${r.active&&r.phone?op('disable',r.id,'Erişimi kapat'):''}`;
    }));
}
function filterRoster(e){
  if(!e.target.matches('[data-roster-filter],[data-roster-search]'))return;
  const key=rosterKey(document.querySelector('[data-roster-search]').value);
  const mode=document.querySelector('[data-roster-filter]').value;
  let count=0;
  document.querySelectorAll('.page-members .p-item').forEach((item,i)=>{
    const r=data.members[i];
    const match=!mode||(mode==='missing'?r.active&&!r.phone:mode==='pending'?r.active&&!r.enrolled&&r.phone:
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
function dues(){
  const today=todayISO();
  if(!finance)return card('Aidatlar','<p>Aidat bilgilerini dairenin maliki ve kiracısı görüntüleyebilir.</p>');
  const units=[...new Set((data.members||[]).filter(m=>m.active).map(m=>m.unit))];
  const create=admin?card('Aidat tanımla',units.length?form('charge',`<label>Daire<select name="unit"><option value="">Tüm aktif daireler</option>${units.map(u=>`<option>${h(u)}</option>`).join('')}</select></label>`+input('due','Son ödeme tarihi · Aidat dönemi bu tarihin ayıdır','date',period+'-28')+input('amount','Daire başına tutar (TL)','text','','inputmode="decimal"'),'Aidat oluştur'):nav('members')):'';
  return create+(!data.cards?card('Kartla ödeme',admin?'iyzico mağaza bağlantısı bekleniyor. Bağlantı kurulduğunda tüm açık aidatlar otomatik olarak kartla ödemeye açılır.':'Kartla ödeme henüz etkin değil.'):'')+card('Aidat kayıtları',list(data.charges,r=>`<strong>${h(r.unit)} · ${h(r.period)} · ${money(r.cents)}</strong><p>${r.paid?'Tahsil edildi · '+day(r.paid):'Son ödeme · '+day(r.due)+(r.due<today?' · Gecikti':'')}</p>${r.disputed?'<b>Kart ödemesini iyzico panelinde inceleyin.</b>':''}${admin&&!r.paid&&!r.card?op('paid',r.id,'Tahsilatı kaydet'):''}${cardPayment(r)}`));
}
function tickets(){
  return (!admin?card('Yönetime talep ilet',form('request',text('body','Konu ve açıklama'),'Talebi gönder')):'')+
    card('Talepler',list(data.requests,r=>`<strong>Daire ${h(r.unit)} · ${h(r.status)}</strong><small> ${day(r.created)}</small><p>${h(r.body)}</p><p>${h(r.reply)}</p>
      ${admin?form('reply',text('reply','Yönetimin yanıtı')+'<select name="status"><option>İşlemde</option><option>Tamamlandı</option></select>','Yanıtı kaydet',r.id):''}`));
}
function content(){
  if(admin&&state.page==='bank')return bankPage();
  if(state.page==='alerts')return notificationPage();
  if(state.page==='account')return card(user.name,`<p>${admin?'Yönetici':labels[user.kind]+' · Daire '+h(user.unit)} · ${h(user.site)}</p>${op('logout','','Oturumu kapat')}`)+card('Şifre değiştir',form('password',input('old','Mevcut şifre','password')+input('password','Yeni şifre · En az 10 karakter','password','','minlength="10" maxlength="128"'),'Değiştir ve diğer oturumları kapat'));
  if(state.page==='home')return home();
  if(state.page==='tickets')return tickets();
  if(state.page==='dues')return dues();
  if(state.page==='studio')return YStudio.page();
  if(state.page==='news')return (admin?card('Duyuru yayımla',form('notice',text('body','Tüm sakinlere'),'Yayımla')):'')+card('Duyurular',noticeList(data.notices));
  if(state.page==='owners')return ownersPage();
  if(!admin){
    if(state.page==='annual')return card('Yıllık iş planı',list(data.works,r=>`<strong>${h(r.title)}</strong><p>${day(r.date)} · ${h(YonetirAnnualPlan.STATUSES[r.status])}</p>`));
    if(state.page==='rules')return card('Daire bildirimleri',list(data.incidents,r=>'<strong>'+h(r.summary)+'</strong>'+r.sharedWarnings.map(w=>'<p>'+h(w.text)+'</p>').join('')+r.replies.map(w=>'<p>'+h(w.text)+'</p>').join('')+(r.stage==='closed'?'<p>'+h(r.resolution)+'</p>':form('incident','<input type="hidden" name="version" value="'+r.version+'">'+text('body','Yanıtınız'),'Yanıtla',r.id))))+card('Apartman kuralları',list(data.published,r=>`<strong>${h(r.title)}</strong><p>${h(r.body)}</p>`));
    if(state.page==='decisions')return card('Görüş oylamaları',list(data.ballots,r=>`<strong data-ballot-id="${h(r.id)}">${h(r.title)}</strong><p>${h(r.description)}</p><small>Görüşünüz · ${h(YonetirDecisionVoting.CHOICES[r.choice]||'Henüz yok')}</small>${r.status==='open'?form('vote',`<input type="hidden" name="version" value="${r.version}"><select name="choice"><option value="yes">Kabul</option><option value="no">Ret</option><option value="abstain">Çekimser</option></select>`,'Görüşü kaydet',r.id):''}`));
    return '';
  }
  // The directory must work on a fresh visit before the management bundle loads.
  if(state.page==='members')return members();
  return ({expenses:expensesPage,annual:annualController.page,governance:governancePage,audit:governancePage,decisions:decisionVotingController.page,paperwork:documentController.page,advisory:advisoryController.page,rules:buildingRulesController.page,arrears:arrearsController.page})[state.page]();
}

function adaptWorkspace(scroll){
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
  const editor=page.querySelector(':scope > .p-card:first-child > form:is([data-api=invite],[data-api=charge],[data-api=notice],[data-api=request])');
  if(!editor||!page.querySelector(':scope > .p-card:nth-child(2)'))return;
  page.classList.add('has-editor');
  const heading=editor.previousElementSibling;
  const trigger=document.createElement('button');
  trigger.className='editor-toggle';
  trigger.type='button';
  trigger.setAttribute('aria-expanded',String(!page.querySelector('.p-item')));
  editor.id='record-editor';
  trigger.setAttribute('aria-controls',editor.id);
  trigger.innerHTML=icon('plus',18)+h(heading.textContent);
  trigger.onclick=()=>trigger.setAttribute('aria-expanded',String(trigger.getAttribute('aria-expanded')!=='true'));
  editor.before(trigger);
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
  app.innerHTML=`<div class="p-shell app-role-${user.role}"><aside class="p-side">${logo}${links()}</aside>
    <div class="p-body"><header class="p-head"><button data-go="home" class="h-brand"><i>${icon(state.page==='home'?'building':'arrow',20)}</i><span>${h(user.site)}<small>${state.page==='home'?'Yönetir':h(pages[state.page][0])}</small></span></button>
    <div><button class="desktop-search" data-search-menu aria-label="İşlem ara">${icon('search',18)} İşlem ara <kbd>${/Mac/.test(navigator.platform)?'⌘ K':'Ctrl K'}</kbd></button><button class="h-bell" data-go="alerts" aria-label="Bildirimler">${icon('bell',21)}</button><button class="h-person" data-go="account" aria-label="Hesabım">${h(initials)}</button></div></header>
    <main class="page page-${state.page}">${main}</main></div><nav class="p-foot" aria-label="Ana menü">${dock.map(d=>compact(...d)).join('')}<button class="${active?'':'chosen'}" data-open-menu>${icon('grid',20)}<span>Menü</span></button></nav>${modalHTML()}</div>`;

  adaptWorkspace(sideScroll);
  updateBadge();
  const publish=document.querySelector('#form-voting-publish');
  if(publish)publish.insertAdjacentHTML('afterbegin','<label class="field">Kapanış günü · İsteğe bağlı<input type="date" data-ballot-end></label><p>Türkiye saatiyle 09.00’da oy alımı durur. Tarihi boş bırakırsanız oylamayı siz kapatırsınız. Yayımladığınızda uygun malik ve belgeli vekil hesaplarına bildirim gider.</p>');
  const meeting=document.querySelector('#form-gov-meeting');
  if(meeting)meeting.insertAdjacentHTML('afterbegin','<p>Başlık ve gündem kaydedildiğinde malik ve yetkili vekillere bildirilir. Özel bilgi eklemeyin.</p>');
}
let navigation=0;
const ready=new Set();
async function go(k){
  const turn=++navigation;
  const feature=k==='bank'?'bank':admin?(['governance','audit','expenses','owners','studio','annual','paperwork','decisions','rules','advisory','arrears'].includes(k)?'workspace':null):(['owners','decisions'].includes(k)?k:null);
  if(feature&&!ready.has(feature)){
    app.setAttribute('aria-busy','true');
    try{
      await asset(feature);ready.add(feature);
      if(turn!==navigation)return false;
    }catch{
      if(turn===navigation){
        if(!app.querySelector('.p-shell'))go('home');
        toast('Bölüm yüklenemedi. Tekrar deneyin.');
      }
      return false;
    }finally{app.removeAttribute('aria-busy')}
  }
  if(!Object.hasOwn(pages,k)){toast('Bu hesaba açık bir işlem değil.');return;}
  state.modal=null;state.page=k;history.replaceState(null,'','#'+k);render();window.scrollTo(0,0);
}
function openModal(type,extra){state.modal={type,...extra};render()}
async function action(a,body={}){
  await queue;if(failed)return;
  if(a==='logout'&&device){body.endpoint=device.endpoint;await device.unsubscribe().catch(()=>{});navigator.clearAppBadge?.().catch(()=>{});}
  if(['cardStart','cardCheck','cardRelease','receipt'].includes(a))return cardAction(a,body);
  if(a==='firstInvite'||a==='contact'){
    const row=data.members.find(m=>m.id===body.id);
    if(a==='firstInvite')body={...body,name:row.name,phone:row.phone};
    else body={...body,previousName:row.name,previousPhone:row.phone};
  }
  const r=await api(a,body);
  if(a==='decision'||a==='remind'){
    feedTab='sent';await refreshFeed(true);toast(a==='decision'?r.count+' kişinin bildirim kutusuna eklendi.':'Hatırlatma sıraya alındı.');return;
  }
  if(['paid','charge','request','reply','notice'].includes(a)){
    // Re-read authoritative rows without replacing the page or outstanding module edits.
    try{
      const fresh=await api('load');
      if(fresh.user.id!==user.id||fresh.user.kind!==user.kind||fresh.user.unit!==user.unit)return location.reload();
      data.requests=state.tickets=fresh.requests;
      data.charges=fresh.charges;
      data.notices=fresh.notices;
      feed=fresh.feed;
      render();toast('Kaydedildi.');
    }catch{location.reload()}
    return;
  }
  if(r.code){
    const url=location.origin+'/#davet='+r.code;
    const recipient=data.members.find(m=>m.id===body.id)||body;
    const contact=h([recipient.unit,recipient.name,recipient.phone].filter(Boolean).join(' · '));
    const dialog=document.createElement('dialog');
    dialog.innerHTML=`<h2>Davet hazır</h2><p><strong>${contact}</strong></p><p>72 saat içinde yalnızca davet edilen kişi kullanabilir. Bağlantıyı şimdi kopyalayıp kişiye özel olarak iletin.</p><textarea readonly>${h(url)}</textarea><button class="p-btn primary">Bağlantıyı kopyala</button><button class="p-btn">Kapat</button>`;
    document.body.append(dialog);
    dialog.querySelector('button').onclick=async e=>{try{await navigator.clipboard.writeText(url);e.target.textContent='Kopyalandı'}catch{dialog.querySelector('textarea').select()}};
    dialog.querySelector('button:last-child').onclick=()=>dialog.close();
    dialog.onclose=()=>location.reload();dialog.showModal();
  }else location.reload();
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
      if(f.dataset.api==='decision'&&!confirm('Karar metnini seçilen alıcılarla paylaşmak istediğinizi onaylıyor musunuz?')){btn.disabled=false;return;}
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
  if(e.target.closest('[data-open-menu],[data-search-menu]'))return menu();
  const b=e.target.closest('[data-go],[data-action],[data-op]');
  if(!b)return;
  const {go:to,action:a,id,op:cmd}=b.dataset;
  if(to){
    if(to==='alerts'){await go(to);refreshFeed(true);return;}
    if(await go(to)===false)return;
    const fast=b.dataset.fast;
    if(admin&&['govExpense','govScan'].includes(fast))governanceAction(fast);
    if(['request','notice','invite'].includes(fast)){
      document.querySelector('.editor-toggle')?.setAttribute('aria-expanded','true');
      document.querySelector('.p-form input,.p-form textarea')?.focus();
    }
    return;
  }
  if(cmd){
    if(cmd==='reload'){await queue;location.reload();return;}
    const prompts={remind:'Uygun kişilere telefon hatırlatması gönderilsin mi?',disable:'Sakin erişimi ve tüm oturumları kapatılsın mı?',renew:'Eski şifreyi ve açık oturumları iptal edip yeni davet oluşturulsun mu?',paid:'Bu aidatı tahsil ettiğinizi onaylıyor musunuz?'};
    if(cmd==='firstInvite'&&data.members.find(m=>m.id===id)?.deadline&&!confirm('Önceki bağlantı iptal edilsin ve yeni davet hazırlansın mı?'))return;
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
if(initialAlert||targetVote)history.replaceState(null,'',location.pathname+location.hash);
await go(location.hash.slice(1) in pages&&Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'home');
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
