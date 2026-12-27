(async function(){
'use strict';
const app=document.querySelector('#app');
const h=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
async function api(action,body={}){
  const controller=new AbortController();
  const timer=['load','feed'].includes(action)?setTimeout(()=>controller.abort(),15000):null;
  try{
  const r=await fetch('/api/portal',{method:'POST',headers:{'Content-Type':'application/json','X-Yonetir':'1'},body:JSON.stringify({...body,action}),cache:'no-store',signal:controller.signal});
  const json=await r.json().catch(()=>({error:'Bağlantıyı kontrol edin.'}));
  if(!r.ok)throw Object.assign(Error(json.error||'İşlem başarısız.'),{status:r.status});
  return json;
  } finally {clearTimeout(timer)}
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
      // Fetch immutable workspace code while the server validates the new session.
      void Promise.allSettled([asset('css'),asset('core')]);
      f.reset();
      app.innerHTML='<section class="p-wait" role="status"><strong>PIST | Yönetir</strong><span>Arslan Apartmanı</span><progress aria-label="Yükleniyor"></progress></section>';
      await start();
    }catch(err){f.querySelector('[role=alert]').textContent=err.message;btn.disabled=false;}
  };
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
const files=JSON.parse(document.currentScript.dataset.files);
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
function markSession(yes){
  try{if(yes)localStorage.setItem(hint,'1');else localStorage.removeItem(hint)}catch{}
}
async function start(){
 try{
   const data=await api('load');
   markSession(true);
   await Promise.all([asset('css'),asset('core')]);
   await window.openYonetir({app,h,api,input,tel,submit,logo,data,asset});
 }catch(e){
   if(e.status===401){markSession(false);login(!!invitation);return}
   app.innerHTML='<section class="p-wait" role="alert"><strong>PIST | Yönetir</strong><span>Bağlantı kurulamadı.</span><a href="">Yeniden dene</a></section>';
 }
}
let resume=false;
try{resume=localStorage.getItem(hint)==='1'}catch{}
if(document.body.hasAttribute('data-guest')&&!resume&&!location.search.includes('kart=kontrol')&&!location.search.includes('bildirim='))login(!!invitation);
else await start();
})();
