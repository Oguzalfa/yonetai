(async function(){
'use strict';
const app=document.querySelector('#app');
const h=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
async function api(action,body={}){
  const r=await fetch('/api/portal',{method:'POST',headers:{'Content-Type':'application/json','X-Yonetir':'1'},body:JSON.stringify({...body,action}),cache:'no-store'});
  const json=await r.json().catch(()=>({error:'Bağlantıyı kontrol edin.'}));
  if(!r.ok)throw Object.assign(Error(json.error||'İşlem başarısız.'),{status:r.status});
  return json;
}
const input=(name,text,type='text',value='',extra='')=>`<label>${text}<input name="${name}" type="${type}" required value="${h(value)}" ${extra}></label>`;
const tel=input('phone','Cep telefonu','tel','','placeholder="05XX XXX XX XX" autocomplete="username" maxlength="24"');
const submit=t=>`<button type="submit" class="p-btn primary">${t}</button>`;
const logo='<img class="p-logo" src="/logo-lockup.svg" alt="PIST Yönetir">';
const invitation=new URLSearchParams(location.hash.slice(1)).get('davet');
if(invitation)history.replaceState(null,'',location.pathname);
function login(activate=false,message=''){
  app.innerHTML=`<main class="p-entry"><section><div class="p-photo">${logo}<strong>Arslan Apartmanı</strong></div><form class="p-form">
    <small>YÖNETİCİ VE SAKİN GİRİŞİ</small><h1>${activate?'Hesabınızı etkinleştirin':'Hoş geldiniz'}</h1>
    ${tel}${activate?input('code','Tek kullanımlık davet kodu','text',invitation||'','autocomplete="off" autocapitalize="none"'):''}
    ${input('password',activate?'Yeni şifre · En az 10 karakter':'Şifre','password','',activate?'minlength="10" maxlength="128" autocomplete="new-password"':'autocomplete="current-password"')}
    ${activate?input('repeat','Yeni şifreyi tekrar girin','password','','autocomplete="new-password"'):''}
    <div role="alert">${h(message)}</div>${submit(activate?'Şifremi oluştur':'Giriş yap')}
    <button type="button" class="p-btn">${activate?'Girişe dön':'Davet kodum var'}</button>
    <small>Yetkiniz hesabınıza göre belirlenir. Davet veya şifre yenileme için yöneticinize başvurun.</small>
    </form></section></main>`;
  const f=app.querySelector('form');
  f.querySelector('[type=button]').onclick=()=>login(!activate);
  f.onsubmit=async e=>{
    e.preventDefault();const v=Object.fromEntries(new FormData(f));
    const btn=f.querySelector('[type=submit]');btn.disabled=true;
    try{
      if(activate&&v.password!==v.repeat)throw Error('Şifreler eşleşmiyor.');
      delete v.repeat;
      await api(activate?'activate':'login',v);
      location.replace('/');
    }catch(err){f.querySelector('[role=alert]').textContent=err.message;btn.disabled=false;}
  };
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
let data;
try{data=await api('load')}catch(e){login(!!invitation,e.status===401?'':e.message);return;}
const {user,modules}=data,admin=user.role==='admin',accounts={[user.role]:user};
const period=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'}).format(new Date()).slice(0,7);
window.portalMembers=Object.fromEntries([['','Hesap atanmadı'],...(data.members||[]).filter(m=>m.active&&m.enrolled).map(m=>[m.id,m.unit+' · '+m.name])]);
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
  const entry=modules[k]||{revision:0};
  modules[k]=entry;
  entry.v=v;
  pending++;toast('');
  queue=queue.then(async()=>{
    if(failed)return;
    try{
      const r=await api('save',{k,v,revision:entry.revision});entry.revision=r.revision;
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
  const all=new Map();
  for(const m of data.members||[])if(m.active)all.set(m.unit,{id:m.id,unit:m.unit,name:m.name,amount:0,status:'Tanımsız'});
  for(const c of data.charges)if(c.period===state.governancePeriod)all.set(c.unit,{...all.get(c.unit),id:c.id,unit:c.unit,amount:Number(c.cents)/100,date:c.due.split('-').reverse().join('.'),status:c.paid?'Ödendi':c.due<todayISO()?'Gecikti':'Bekliyor'});
  return [...all.values()];
}
function residentUnit(){return currentUnits().find(r=>r.unit===user.unit)}
state.units=currentUnits();
/*SHARED*/
const pages={home:['Özet','grid'],dues:['Aidatlar','wallet'],...(admin?{members:['Sakinler','users'],expenses:['Masraf takibi','file']}:{}),tickets:['Talepler','tool'],news:['Duyurular','bell'],annual:['Yıllık iş planı','calendar'],studio:[admin?'Yönetim Merkezi':'Aidatım nereye gidiyor?','activity'],decisions:['Oylamalar','users'],rules:['Apartman kuralları','shield'],owners:['Kat malikleri','building'],...(admin?{governance:['Kararlar ve defter','file'],paperwork:['Evrak asistanı','file'],arrears:['Aidat ve gecikme','clock'],audit:['Denetim','shield'],advisory:['Danışmanlık dosyaları','users']}:{}),account:['Hesabım','users']};
const nav=(k)=>`<button type="button" class="${state.page===k?'chosen':''}" data-go="${k}">${icon(pages[k][1],18)}${pages[k][0]}</button>`;
const card=(t,body)=>`<section class="p-card"><h2>${h(t)}</h2>${body}</section>`;
const form=(a,fields,t,id='')=>`<form class="p-form" data-api="${a}" data-id="${h(id)}">${fields}${submit(t)}<div role="alert"></div></form>`;
const list=(rows,fn)=>rows.map(r=>`<article class="p-item">${fn(r)}</article>`).join('')||'<p>Henüz kayıt yok.</p>';
const text=(n,t)=>`<label>${t}<textarea required name="${n}" maxlength="1800"></textarea></label>`;
const op=(a,id,t)=>`<button type="button" class="p-btn" data-op="${a}" data-id="${h(id)}">${h(t)}</button>`;
const day=d=>dateTR(d.slice(0,10));
const money=c=>dailyFinanceUI.money(Number(c));
function home(){
  const due=data.charges.filter(c=>!c.paid),balance=due.reduce((s,c)=>s+Number(c.cents),0);
  return `<div class="p-welcome"><small>${admin?'YÖNETİCİ':'DAİRE '+h(user.unit)} · ARSLAN APARTMANI</small><h1>Merhaba, ${h(user.name)}</h1>
    <div class="p-tools">${nav('dues') }${nav(admin?'members':'tickets')}${nav(admin?'expenses':'annual')}</div></div>
    <div class="p-stats"><button data-go="dues"><small>${admin?'Tahsil edilecek':'Kalan aidat'}</small><b>${money(balance)}</b></button><button data-go="tickets"><small>Açık talepler</small><b>${data.requests.filter(r=>r.status!=='Tamamlandı').length}</b></button></div>
    ${YStudio.link()}${card('Son duyurular',noticeList(data.notices.slice(0,3)))}
    <div class="p-tools">${Object.keys(pages).slice(1).map(nav).join('')}</div>`;
}
const noticeList=rows=>list(rows,r=>`<small>${day(r.created)}</small><p>${h(r.body)}</p>`);
function members(){
  return card('Sakin davet et',form('invite',input('name','Ad soyad')+tel+input('unit','Daire numarası veya kodu','text','','maxlength="32"'),'Davet oluştur'))+
    card('Daireler ve sakinler',list(data.members,r=>`<strong>Daire ${h(r.unit)} · ${h(r.name)}</strong><p>0${h(r.phone)} · ${r.active?r.enrolled?'Etkin':new Date(r.deadline)<new Date()?'Davet süresi doldu':'Davet bekliyor':'Pasif'}</p><small>Oylama üyelik kodu · ${h(r.id)}</small>
      ${op('renew',r.id,'Yeni davet / şifre sıfırla')}${r.active?op('disable',r.id,'Erişimi kapat'):''}`));
}
function dues(){
  const units=[...new Set((data.members||[]).filter(m=>m.active).map(m=>m.unit))];
  const create=admin?card('Aidat tanımla',units.length?form('charge',`<label>Daire<select name="unit"><option value="">Tüm aktif daireler</option>${units.map(u=>`<option>${h(u)}</option>`).join('')}</select></label>`+input('due','Son ödeme tarihi · Aidat dönemi bu tarihin ayıdır','date',period+'-28')+input('amount','Daire başına tutar (TL)','text','','inputmode="decimal"'),'Aidat oluştur'):nav('members')):'';
  return create+card('Aidat kayıtları',list(data.charges,r=>`<strong>${h(r.unit)} · ${h(r.period)} · ${money(r.cents)}</strong><p>${r.paid?'Tahsil edildi · '+day(r.paid):'Son ödeme · '+day(r.due)+(r.due<todayISO()?' · Gecikti':'')}</p>${admin&&!r.paid?op('paid',r.id,'Tahsilatı kaydet'):''}`));
}
function tickets(){
  return (!admin?card('Yönetime talep ilet',form('request',text('body','Konu ve açıklama'),'Talebi gönder')):'')+
    card('Talepler',list(data.requests,r=>`<strong>Daire ${h(r.unit)} · ${h(r.status)}</strong><small> ${day(r.created)}</small><p>${h(r.body)}</p><p>${h(r.reply)}</p>
      ${admin?form('reply',text('reply','Yönetimin yanıtı')+'<select name="status"><option>İşlemde</option><option>Tamamlandı</option></select>','Yanıtı kaydet',r.id):''}`));
}
function content(){
  if(state.page==='account')return card('Şifre değiştir',form('password',input('old','Mevcut şifre','password')+input('password','Yeni şifre · En az 10 karakter','password','','minlength="10" maxlength="128"'),'Değiştir ve diğer oturumları kapat'))+card(user.name,`<p>${admin?'Yönetici':'Daire '+h(user.unit)} · ${h(user.site)}</p>${op('logout','','Oturumu kapat')}`);
  if(state.page==='home')return home();
  if(state.page==='tickets')return tickets();
  if(state.page==='dues')return dues();
  if(state.page==='studio')return YStudio.page();
  if(state.page==='news')return (admin?card('Duyuru yayımla',form('notice',text('body','Tüm sakinlere'),'Yayımla')):'')+card('Duyurular',noticeList(data.notices));
  if(state.page==='owners')return ownersPage();
  if(!admin){
    if(state.page==='annual')return card('Yıllık iş planı',list(data.works,r=>`<strong>${h(r.title)}</strong><p>${day(r.date)} · ${h(YonetirAnnualPlan.STATUSES[r.status])}</p>`));
    if(state.page==='rules')return card('Daire bildirimleri',list(data.incidents,r=>'<strong>'+h(r.summary)+'</strong>'+r.sharedWarnings.map(w=>'<p>'+h(w.text)+'</p>').join('')+r.replies.map(w=>'<p>'+h(w.text)+'</p>').join('')+(r.stage==='closed'?'<p>'+h(r.resolution)+'</p>':form('incident','<input type="hidden" name="version" value="'+r.version+'">'+text('body','Yanıtınız'),'Yanıtla',r.id))))+card('Apartman kuralları',list(data.published,r=>`<strong>${h(r.title)}</strong><p>${h(r.body)}</p>`));
    if(state.page==='decisions')return card('Görüş oylamaları',list(data.ballots,r=>`<strong>${h(r.title)}</strong><p>${h(r.description)}</p><small>Görüşünüz · ${h(YonetirDecisionVoting.CHOICES[r.choice]||'Henüz yok')}</small>${r.status==='open'?form('vote',`<input type="hidden" name="version" value="${r.version}"><select name="choice"><option value="yes">Kabul</option><option value="no">Ret</option><option value="abstain">Çekimser</option></select>`,'Görüşü kaydet',r.id):''}`));
    return '';
  }
  return ({members,expenses:expensesPage,annual:annualController.page,governance:governancePage,audit:governancePage,decisions:decisionVotingController.page,paperwork:documentController.page,advisory:advisoryController.page,rules:buildingRulesController.page,arrears:arrearsController.page})[state.page]();
}

function render(){
  state.units=currentUnits();
  const main=content();
  app.innerHTML=`<div class="p-shell app-role-${user.role}"><aside class="p-side">${logo}<b>Arslan Apartmanı</b>${Object.keys(pages).map(nav).join('')}</aside>
    <div class="p-body"><header class="p-head"><button data-go="home">${icon('building',19)} Arslan Apartmanı</button><div>${op('reload','','Yenile')}${op('logout','','Çıkış')}</div></header>
    <main class="page page-${state.page}">${main}</main></div><nav class="p-foot">${['home','dues',admin?'members':'news','tickets','studio'].map(nav).join('')}</nav>${modalHTML()}</div>`;
}
function go(k){
  if(!Object.hasOwn(pages,k)){toast('Bu hesaba açık bir işlem değil.');return;}
  state.modal=null;state.page=k;history.replaceState(null,'','#'+k);render();window.scrollTo(0,0);
}
function openModal(type,extra){state.modal={type,...extra};render()}
async function action(a,body={}){
  await queue;if(failed)return;
  const r=await api(a,body);
  if(r.code){
    const url=location.origin+'/#davet='+r.code;
    const dialog=document.createElement('dialog');
    dialog.innerHTML=`<h2>Davet hazır</h2><p>72 saat içinde yalnızca davet edilen kişi kullanabilir. Bağlantıyı şimdi kopyalayıp kişiye özel olarak iletin.</p><textarea readonly>${h(url)}</textarea><button class="p-btn primary">Bağlantıyı kopyala</button><button class="p-btn">Kapat</button>`;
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
    try{
      if(f.dataset.api==='charge'){v.cents=governanceDomain.parseMoney(v.amount);v.period=v.due.slice(0,7);}
      if(['vote','incident'].includes(f.dataset.api))v.version=Number(v.version);
      await action(f.dataset.api,{...v,id:f.dataset.id});
    }catch(err){f.querySelector('[role=alert]').textContent=err.message;btn.disabled=false;}
    return;
  }
  if(!admin)return;
  if(f.id.startsWith('form-gov-'))return submitGovernanceForm(f.id,v);
  handlers[f.id.split('-')[1]]?.submit(f.id,v);
});
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-go],[data-action],[data-op]');
  if(!b)return;
  const {go:to,action:a,id,op:cmd}=b.dataset;
  if(to)return go(to);
  if(cmd){
    if(cmd==='reload'){await queue;location.reload();return;}
    const prompts={disable:'Sakin erişimi ve tüm oturumları kapatılsın mı?',renew:'Eski şifreyi ve açık oturumları iptal edip yeni davet oluşturulsun mu?',paid:'Bu aidatı tahsil ettiğinizi onaylıyor musunuz?'};
    if(prompts[cmd]&&!confirm(prompts[cmd]))return;
    try{b.disabled=true;await action(cmd,{id})}catch(err){toast(err.message);b.disabled=false;}
    return;
  }
  if(!admin||!a)return;
  if(a==='closeModal'||(a==='modalBackdrop'&&b===e.target)){state.modal=null;render();return;}
  if(/^gov[A-Z]/.test(a))return governanceAction(a,id);
  if(/^owner[A-Z]/.test(a))return ownersAction(a);
  if(/^vote[A-Z]/.test(a))return decisionVotingAction(a,id);
  for(const [k,c] of Object.entries(handlers))if(a.startsWith(k)&&/[A-Z]/.test(a[k.length]))return c.action(a,id);
});
go(location.hash.slice(1) in pages&&Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'home');
})();
