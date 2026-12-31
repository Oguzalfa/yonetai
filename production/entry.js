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
// Preserve panel bookmarks. Discard obsolete setup links without sending their contents.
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
const legacy=location.hash.slice(1);
if(location.pathname===paths.activation||legacy==='activation'||/^(davet|kod)=/.test(legacy))history.replaceState(null,'',paths.home);
else if(Object.hasOwn(paths,legacy))history.replaceState(null,'',paths[legacy]+location.search);
function passwordField(name,label,extra){
  const id='entry-'+name;
  return `<div class="entry-secret"><label for="${id}">${label}</label>
    <input id="${id}" type="password" name="${name}" required ${extra}>
    <button type="button" data-reveal="${id}" aria-controls="${id}" aria-label="Şifreyi göster" aria-pressed="false">
      <svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.2"/><path class="eye-line" d="m4 4 16 16"/></svg>
    </button></div>`;
}
function login(){
  document.title='Giriş · PIST Yönetir';
  app.innerHTML=`<main class="p-entry"><section><div class="p-photo">${logo}<strong>Arslan Apartmanı</strong></div><form class="p-form">
    <div><small>Yönetici ve sakin girişi</small><h1>Hoş geldiniz</h1></div>
    <a href="/gizlilik.html" target="_blank" rel="noopener" style="font-size:14px;color:#144584;text-decoration:underline">KVKK, gizlilik ve kullanım koşulları</a>
    ${tel}${passwordField('password','Şifre','maxlength="128" autocomplete="current-password"')}
    <div role="alert"></div>${submit('Giriş yap')}
    <small>İlk girişte kayıtlı telefon numaranızı ve yönetimin paylaştığı şifreyi kullanın. Şifrenizi Hesabım bölümünden değiştirebilirsiniz.</small>
    </form></section></main>`;
  mark('login-ready');
  const f=app.querySelector('form');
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
    btn.disabled=true;btn.textContent='Giriş yapılıyor…';
    try{
      mark('sign-in');
      const auth=api('login',v);
      preloadPanel();
      await auth;
      markSession(true);
      f.reset();
      app.innerHTML='<section class="p-wait" role="status"><strong>PIST | Yönetir</strong><span>Arslan Apartmanı</span><progress aria-label="Yükleniyor"></progress></section>';
      await start();
    }catch(err){f.querySelector('[role=alert]').textContent=err instanceof TypeError?'Bağlantı kurulamadı. İnternet bağlantınızı kontrol edip yeniden deneyin.':err.message;btn.disabled=false;btn.textContent=title;}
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
   if(e.status===401){markSession(false);login();return}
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
  login();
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
