(async function(){
'use strict';
const app=document.querySelector('#app');
const files=JSON.parse(document.currentScript.dataset.files);
const mark=name=>window.performance?.mark?.('yonetir:'+name);
const h=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
async function api(action,body={}){
  const controller=new AbortController();
  const timer=['load','feed'].includes(action)?setTimeout(()=>controller.abort(),15000):null;
  try{
  const r=await fetch('/api/portal',{method:'POST',headers:{'Content-Type':'application/json','X-Yonetir':'1'},body:JSON.stringify({...body,action}),cache:'no-store',signal:controller.signal});
  const json=await r.json().catch(()=>({error:'Bağlantıyı kontrol edin.'}));
  if(!r.ok)throw Object.assign(Error(json.error||'İşlem başarısız.'),{status:r.status});
  if(action==='logout')markSession(false);
  return json;
  } finally {clearTimeout(timer)}
}
const input=(name,text,type='text',value='',extra='')=>`<label>${text}<input name="${name}" type="${type}" required value="${h(value)}" ${extra}></label>`;
const tel=input('phone','Cep telefonu','tel','','placeholder="05XX XXX XX XX" autocomplete="username" maxlength="24"');
const submit=t=>`<button type="submit" class="p-btn primary">${t}</button>`;
const logo=`<img class="p-logo" width="2038" height="316" src="${h(files.logo)}" alt="PIST Yönetir">`;
// Preserve bookmarked fragment links, including older private activation links.
const paths=Object.freeze({
  "home": "/",
  "members": "/sakinler",
  "dues": "/aidatlar",
  "central": "/merkezi-sistem",
  "alerts": "/bildirimler",
  "bank": "/banka-hareketleri",
  "expenses": "/masraflar",
  "tickets": "/talepler",
  "news": "/duyurular",
  "annual": "/yillik-is-plani",
  "studio": "/yonetim-merkezi",
  "breakdown": "/aidatim-nereye-gidiyor",
  "decisions": "/oylamalar",
  "rules": "/apartman-kurallari",
  "owners": "/kat-malikleri",
  "governance": "/karar-defteri",
  "paperwork": "/evrak-asistani",
  "arrears": "/aidat-ve-gecikme",
  "audit": "/denetim",
  "advisory": "/danismanlik",
  "account": "/hesabim",
  "activation": "/ilk-giris"
});
const fragment=new URLSearchParams(location.hash.slice(1));
const invitation=fragment.get('davet')||(location.pathname===paths.activation&&fragment.get('kod'));
const legacy=location.hash.slice(1);
if(invitation)history.replaceState(null,'',paths.activation);
else if(Object.hasOwn(paths,legacy))history.replaceState(null,'',paths[legacy]+location.search);
const setup=!!invitation||location.pathname===paths.activation;
function passwordField(name,label,extra){
  const id='entry-'+name;
  return `<div class="entry-secret"><label for="${id}">${label}</label>
    <input id="${id}" type="password" name="${name}" required ${extra}>
    <button type="button" data-reveal="${id}" aria-controls="${id}" aria-label="${name==='repeat'?'Şifre tekrarını göster':'Şifreyi göster'}" aria-pressed="false">
      <svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.2"/><path class="eye-line" d="m4 4 16 16"/></svg>
    </button></div>`;
}
function login(activate=false,message='',phone=''){
  document.title=(activate?'İlk giriş':'Giriş')+' · PIST Yönetir';
  app.innerHTML=`<main class="p-entry${activate?' activating':''}"><section><div class="p-photo">${logo}<strong>Arslan Apartmanı</strong></div><form class="p-form">
    <div><small>${activate?'İlk giriş':'Yönetici ve sakin girişi'}</small><h1>${activate?'Hesabınızı etkinleştirin':'Hoş geldiniz'}</h1></div>
    ${tel}${activate?input('code','Tek kullanımlık kod','text',invitation||'','autocomplete="off" autocapitalize="none"'):''}
    ${passwordField('password',activate?'Yeni şifre · En az 10 karakter':'Şifre',activate?'minlength="10" maxlength="128" autocomplete="new-password"':'autocomplete="current-password"')}
    ${activate?passwordField('repeat','Yeni şifreyi tekrar girin','autocomplete="new-password"'):''}
    <div role="alert">${h(message)}</div>${submit(activate?'Şifremi oluştur':'Giriş yap')}
    <button type="button" class="p-btn" data-mode>${activate?'Girişe dön':'İlk kez giriş yapıyorum'}</button>
    <small>İlk giriş veya şifre yenileme için yöneticinizden bağlantı alın.</small>
    </form></section></main>`;
  mark(activate?'invite-ready':'login-ready');
  const f=app.querySelector('form');
  if(phone)f.elements.phone.value=phone;
  const mode=f.querySelector('[data-mode]');
  mode.onclick=()=>{
    if(activate&&location.pathname===paths.activation)history.replaceState(null,'',paths.home);
    login(!activate,'',f.elements.phone.value);
  };
  for(const toggle of f.querySelectorAll('[data-reveal]')){
    const field=document.getElementById(toggle.dataset.reveal);
    toggle.onclick=()=>{
      const show=field.type==='password';
      field.type=show?'text':'password';
      toggle.setAttribute('aria-pressed',String(show));
    };
  }
  f.onsubmit=async e=>{
    e.preventDefault();const v=Object.fromEntries(new FormData(f));
    const btn=f.querySelector('[type=submit]'),title=btn.textContent;
    btn.disabled=mode.disabled=true;btn.textContent=activate?'Hesap açılıyor…':'Giriş yapılıyor…';
    try{
      if(activate&&v.password!==v.repeat)throw Error('Şifreler eşleşmiyor.');
      delete v.repeat;
      mark('sign-in');
      const auth=api(activate?'activate':'login',v);
      preloadPanel();
      await auth;
      markSession(true);
      f.reset();
      app.innerHTML='<section class="p-wait" role="status"><strong>PIST | Yönetir</strong><span>Arslan Apartmanı</span><progress aria-label="Yükleniyor"></progress></section>';
      await start();
    }catch(err){f.querySelector('[role=alert]').textContent=err instanceof TypeError?'Bağlantı kurulamadı. İnternet bağlantınızı kontrol edip yeniden deneyin.':err.message;btn.disabled=mode.disabled=false;btn.textContent=title;}
  };
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
// Fetch only public assets in parallel with auth. Do not apply panel styles
// or execute panel scripts until the server returns a valid session.
let preloaded=false;
function preloadPanel(){
 if(preloaded||!document.body.hasAttribute('data-guest'))return;
 preloaded=true;
 for(const key of ['css','core']){
   const tag=document.createElement('link');
   tag.rel='preload';tag.as=key==='css'?'style':'script';tag.href=files[key];
   document.head.appendChild(tag);
 }
}
const loads=new Map();
function asset(key){
 if(loads.has(key))return loads.get(key);
 const task=new Promise((resolve,reject)=>{
   const css=key==='css',tag=document.createElement(css?'link':'script');
   const timer=setTimeout(()=>tag.onerror(),18000);
   tag.onload=()=>{clearTimeout(timer);resolve()};
   tag.onerror=()=>{clearTimeout(timer);tag.remove();loads.delete(key);reject(Error('Dosya yüklenemedi.'))};
   if(css){tag.rel='stylesheet';tag.href=files[key]}else tag.src=files[key];
   document.head.appendChild(tag);
 });
 loads.set(key,task);return task;
}
// A cross-site entry can omit the Strict session cookie on the HTML request.
// This boolean is only a hint. The API always authenticates the HttpOnly cookie.
const hint='yonetir-resume';
const publicVisit='yonetir-guest';
function markSession(yes){
  try{if(yes){
      localStorage.removeItem(publicVisit);
      localStorage.setItem(hint,'1');
    }else{
      localStorage.removeItem(hint);
      localStorage.setItem(publicVisit,'1');
    }}catch{}
}
async function start(){
 try{
   mark('load-start');
   const pending=api('load');
   preloadPanel();
   const data=await pending;
   mark('data-ready');
   markSession(true);
   await Promise.all([asset('css'),asset('core')]);
   await window.openYonetir({app,h,api,input,tel,submit,logo,data,asset,paths});
   mark('panel-ready');
 }catch(e){
   if(e.status===401){markSession(false);login(setup);return}
   app.innerHTML='<section class="p-wait" role="alert"><strong>PIST | Yönetir</strong><span>Bağlantı kurulamadı.</span><a href="">Yeniden dene</a></section>';
 }
}
// A delayed, cookie-neutral launch can use the sign-in form only if this
// browser showed it before. Missing or inaccessible storage rechecks the API.
let resume=false,knownGuest=false;
try{
  resume=localStorage.getItem(hint)==='1';
  knownGuest=localStorage.getItem(publicVisit)==='1';
}catch{}
const guest=document.body.hasAttribute('data-guest');
const launch=document.body.hasAttribute('data-launch');
if(guest&&!resume&&(!launch||knownGuest)&&!location.search.includes('kart=kontrol')&&!location.search.includes('bildirim=')){
  login(setup);
  if(!launch)markSession(false);
}else await start();

// Registration is independent of notification permission. Never block UI.
if('serviceWorker' in navigator){
  const sw=navigator.serviceWorker;
  const rememberArt=()=>{
    if(!app.querySelector('.p-photo'))return;
    sw.controller?.postMessage({type:'entry-art',compact:matchMedia('(max-width:650px)').matches});
  };
  const register=()=>{
    sw.addEventListener('controllerchange',rememberArt);
    if(sw.controller)rememberArt();
    else sw.register('/sw.js').catch(()=>{});
  };
  if(document.readyState==='complete')register();
  else window.addEventListener('load',register,{once:true});
}
})();
