(async function(){
'use strict';
// A private reset uses the same form. Keep the fragment in memory only,
// remove it from history before loading any assets, and discard it on sign-in.
let setupKey='';
if(location.pathname==='/'&&location.hash.startsWith('#kurulum=')){
  setupKey=/^#kurulum=([A-Za-z0-9_-]{43})$/.exec(location.hash)?.[1]||'';
  history.replaceState(null,'','/');
}
const app=document.querySelector('#app');
const files=JSON.parse(document.currentScript.dataset.files);
// Capture a one-use system prompt even when it arrives before sign-in.
// This browser preference contains no account or subscription data.
const installGuide=(()=>{
  const mode=window.matchMedia?.('(display-mode: standalone)')||{matches:false};
  // Only a standalone launch counts as an open. Fullscreen, a guide view
  // or accepting the installation prompt do not confirm that the app ran.
  const openedStandalone=mode.matches||navigator.standalone===true;
  const reported=new Set();
  let person=null;
  function report(event){
    if(!person||reported.has(event))return;
    reported.add(event);
    // Best effort. The API also checks the signed-in account against person
    // so that a cookie change in a different tab cannot reassign this event.
    api('homeScreen',{event,person}).catch(()=>{});
  }
  const key='yonetir-setup-after-v1';
  const routedLaunch=!!(location.search||location.hash);
  let deferred=null,offered=false,installed=false,after=0;
  try{after=Number(localStorage.getItem(key))||0}catch{}
  const guide={
    update(){},
    panelReady(id){
      if(id!==person)reported.clear();
      person=id;
      if(openedStandalone)report('opened');
    },
    disconnect(){person=null;reported.clear();guide.update=()=>{};},
    get standalone(){return installed||mode.matches||!!navigator.standalone||!!window.matchMedia?.('(display-mode: fullscreen), (display-mode: minimal-ui), (display-mode: window-controls-overlay)')?.matches},
    get offered(){return offered},
    get native(){return !!deferred},
    get paused(){return Date.now()<after},
    // Same device preference: a past timestamp records that the first
    // suggestion was shown. A future one also snoozes the inline card.
    get firstVisit(){
      if(routedLaunch)return false;
      try{return !after&&!localStorage.getItem(key)}catch{return !after}
    },
    introduced(){
      after=Date.now();
      try{localStorage.setItem(key,String(after))}catch{}
    },
    later(){
      after=Date.now()+30*86400000;
      try{localStorage.setItem(key,String(after))}catch{}
    },
    async prompt(){
      const event=deferred;
      deferred=null;
      const result=await event.prompt();
      const choice=result||await event.userChoice;
      if(choice?.outcome==='accepted')installed=true;
      return installed;
    }
  };
  window.addEventListener('beforeinstallprompt',event=>{
    if(guide.standalone||typeof event.prompt!=='function')return;
    event.preventDefault();offered=true;deferred=event;guide.update();
  });
  window.addEventListener('appinstalled',()=>{
    installed=true;deferred=null;
    report('installed');
    guide.update();
  });
  mode.addEventListener?.('change',()=>guide.update());
  return guide;
})();

const mark=name=>window.performance?.mark?.('yonetir:'+name);
const h=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
async function api(action,body={}){
  const controller=new AbortController();
  const timer=['login','load','feed','logout','password','unitBalances'].includes(action)?setTimeout(()=>controller.abort(),15000):null;
  try{
  const r=await fetch('/api/portal',{method:'POST',headers:{'Content-Type':'application/json','X-Yonetir':'1'},body:JSON.stringify({...body,action}),cache:'no-store',signal:controller.signal});
  const json=await r.json().catch(()=>({error:'Bağlantıyı kontrol edin.'}));
  if(!r.ok)throw Object.assign(Error(json.error||'İşlem başarısız.'),{status:r.status});
  if(action==='logout'){markSession(false);clearPanel()}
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
  "building": "/bina-ozeti",
  "members": "/sakinler",
  "dues": "/aidatlar",
  "central": "/merkezi-sistem",
  "alerts": "/bildirimler",
  "bank": "/banka-hareketleri",
  "expenses": "/masraflar",
  "tickets": "/talepler",
  "support": "/teknik-destek",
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
const entryIcon=paths=>`<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">${paths}</svg>`;
// Art is optional. Never delay the form or its handlers for the scene.
function entryGarden(){
  if(files.garden)asset('garden').catch(()=>{});
  return `<div class="p-photo">${logo}<strong>Arslan Apartmanı</strong><yonetir-garden aria-hidden="true"></yonetir-garden></div>`;
}
function bindVisibility(f){
  for(const toggle of f.querySelectorAll('[data-reveal]')){
    const field=document.getElementById(toggle.dataset.reveal);
    toggle.onclick=()=>{
      const show=field.type==='password';
      field.type=show?'text':'password';
      toggle.setAttribute('aria-pressed',String(show));
      toggle.setAttribute('aria-label',show?'Şifreyi gizle':'Şifreyi göster');
    };
  }
}
// No personal information is loaded before an initial password is replaced.
function waitingForManager(){
  markSession(false);
  document.title='Onay bekleniyor · PİST Yönetir';
  app.innerHTML=`<main class="p-entry"><section aria-labelledby="pending-title">
    ${entryGarden()}
    <div class="p-form" data-awaiting-approval>
      <header role="status"><h1 id="pending-title">Yönetim onayı bekleniyor</h1>
        <p>Yönetim ilk girişinizi onayladıktan sonra telefon numaranız ve yeni şifrenizle giriş yapabilirsiniz.</p></header>
      <p>Talep 24 saat geçerlidir. Talebi siz oluşturmadıysanız apartman yönetimine ulaşın.</p>
      <button type="button" class="p-btn primary">Girişe dön</button>
    </div></section></main>`;
  app.querySelector('[data-awaiting-approval] button').onclick=login;
}
// Display only the new request's reference, never a password or a prior request's data.
function waitingForPlatform(reference){
  markSession(false);
  document.title='Kurulum isteği · PİST Yönetir';
  const fresh=typeof reference==='string'&&/^[A-Za-z0-9]{12}$/.test(reference);
  const message=fresh?'Kurulum isteğini oluşturdum · '+reference:'';
  app.innerHTML=`<main class="p-entry"><section aria-labelledby="pending-title">
    ${entryGarden()}
    <div class="p-form" data-awaiting-approval data-platform-pending>
      <header role="status"><h1 id="pending-title" tabindex="-1">${fresh?'Kurulum isteğiniz alındı':'Kurulum onayı bekleniyor'}</h1>
        <p>${fresh?'Aşağıdaki mesajı 24 saat içinde hesabınızı talep ettiğiniz özel sohbete gönderin. Şifrenizi paylaşmayın.':'İsteğiniz 24 saat geçerlidir. Onaydan sonra telefon numaranız ve yeni şifrenizle giriş yapabilirsiniz.'}</p>
      </header>
      ${fresh?`<div data-platform-message style="padding:15px 16px;border:1px solid var(--hairline);border-radius:10px;background:#f3f7fd;font-size:15px;font-weight:600;user-select:all;-webkit-user-select:all">${h(message)}</div>
        <p>Bu referans yalnızca şimdi gösterilir. Onaydan sonra yeni şifrenizle giriş yapabilirsiniz.</p>
        <button type="button" class="p-btn primary" data-copy-message>${entryIcon('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2"/>')}Mesajı kopyala</button>
        <p role="status" data-copy-result hidden></p>`:
        '<p>İsteği siz oluşturmadıysanız veya referansı kaybettiyseniz teknik desteğe ulaşın. Şifrenizi paylaşmayın.</p>'}
      <button type="button" data-return-login ${fresh?'data-cancel':'class="p-btn primary"'}>Girişe dön</button>
    </div></section></main>`;
  const pending=app.querySelector('[data-platform-pending]');
  pending.querySelector('[data-return-login]').onclick=login;
  pending.querySelector('h1').focus({preventScroll:true});
  if(!fresh)return;
  const button=pending.querySelector('[data-copy-message]'),result=pending.querySelector('[data-copy-result]');
  button.onclick=async()=>{
    button.disabled=true;
    try{
      await navigator.clipboard.writeText(message);
      result.textContent='Mesaj kopyalandı. Özel sohbetinize yapıştırıp gönderin.';
    }catch{
      result.textContent='Kopyalanamadı. Yukarıdaki mesajı seçip elle kopyalayın.';
    }finally{result.hidden=false;button.disabled=false}
  };
}
function firstPassword(managerApproval=false,platformSetup=false,directSetup=false){
  const min=platformSetup?15:10,tooShort=`Yeni şifreniz en az ${min} karakter olmalı.`;
  document.title='İlk giriş · PİST Yönetir';
  const field=(name,label,current=false)=>`<div class="entry-field">
    <label for="first-${name}">${label}</label>
    <input name="${name}" id="first-${name}" type="password" required maxlength="128" ${current?'autocomplete="current-password"':`autocomplete="new-password" minlength="${min}"`}>
    ${entryIcon('<rect x="4" y="10" width="16" height="12" rx="2.5"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2.5"/>')}
    <button type="button" data-reveal="first-${name}" aria-controls="first-${name}" aria-label="Şifreyi göster" aria-pressed="false">
      ${entryIcon('<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.2"/><path class="eye-line" d="m4 4 16 16"/>')}
    </button></div>`;
  app.innerHTML=`<main class="p-entry"><section aria-labelledby="first-title">
    ${entryGarden()}
    <form class="p-form" data-first-password>
      <header><h1 id="first-title">Şifrenizi oluşturun</h1><p>En az ${min} karakterli, size özel bir şifre belirleyin.${directSetup?' Yeni şifrenizi iki alana da yazın. Kaydedince sistem paneli açılacak.':platformSetup?' Sonraki adımda kurulum isteğinizi özel sohbetten doğrulayın.':managerApproval?' İlk girişinizi yönetim onaylayacak.':''}</p></header>
      ${field('old','Başlangıç şifresi',true)}
      ${field('password','Yeni şifre')}${field('confirm','Yeni şifre tekrar')}
      <div role="alert"></div>
      ${submit(directSetup?'Şifremi kaydet ve giriş yap':platformSetup?'Kurulum isteği oluştur':managerApproval?'Onaya gönder':'Kaydet ve devam et')}
      <button type="button" data-cancel>Girişe dön</button>
    </form></section></main>`;
  const form=app.querySelector('[data-first-password]');
  bindVisibility(form);
  const alert=form.querySelector('[role=alert]'),cancel=form.querySelector('[data-cancel]'),save=form.querySelector('[type=submit]');
  form.oninput=event=>{alert.textContent='';event.target.setCustomValidity('')};
  form.addEventListener('invalid',event=>{
    const input=event.target;
    if(input.validity.tooShort)input.setCustomValidity(tooShort);
    else if(input.validity.valueMissing)input.setCustomValidity('Bu alanı doldurun.');
  },true);
  const reset=()=>{form.reset();markSession(false);login()};
  const originalLabel=save.textContent;
  const pending=busy=>{save.disabled=cancel.disabled=busy;save.textContent=busy?'Kaydediliyor…':originalLabel};
  cancel.onclick=async()=>{
    cancel.disabled=save.disabled=true;
    try{await api('logout');reset()}catch{pending(false);alert.textContent='Çıkış yapılamadı. Tekrar deneyin.'}
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if(save.disabled)return;
    for(const button of form.querySelectorAll('[data-reveal][aria-pressed=true]'))button.click();
    const {old,password,confirm}=Object.fromEntries(new FormData(form));
    if(password.trim().length<min){alert.textContent=tooShort;return}
    if(old.trim()===password.trim()){alert.textContent='Başlangıç şifresinden farklı bir şifre seçin.';return}
    if(password!==confirm){alert.textContent='Yeni şifreler eşleşmiyor.';return}
    pending(true);alert.textContent='';
    try{
      const result=await api('password',{old,password});
      form.reset();
      if(result.pendingApproval)return platformSetup&&result.platformSetup===true?waitingForPlatform(result.reference):waitingForManager();
      await start();
    }catch(err){
      if(err.status===401){reset();app.querySelector('[role=alert]').textContent='Oturum süresi doldu. Tekrar giriş yapın.';return}
      pending(false);
      alert.textContent=err.status?err.message:'Bağlantı kurulamadı. Tekrar deneyin.';
    }
  };
}
function login(){
  document.title='Giriş · PİST Yönetir';
  app.innerHTML=`<main class="p-entry"><section aria-labelledby="login-title">
    ${entryGarden()}
    <form class="p-form">
      <style>
        .p-entry .p-form .read-notice{display:flex;align-items:center;gap:10px;margin:0;min-height:34px;cursor:pointer;font-weight:450;font-size:13px;line-height:1.45}
        .p-entry .p-form .read-notice input{appearance:auto;accent-color:var(--ink);cursor:pointer;width:20px;min-height:20px;height:20px;flex:none;margin:0;padding:0}
        .p-entry .p-form .read-notice input:focus-visible{outline:2px solid var(--ink);outline-offset:3px}
        .read-notice a{text-underline-offset:3px;font-weight:600}
        .p-entry .p-form:has(.read-notice){gap:14px}
        .p-entry .p-form:has(.read-notice) header{margin-bottom:0}
        @media(max-width:740px){.p-entry .p-form:has(.read-notice){gap:11px}}
        @media(max-width:365px),(max-height:690px){.p-entry .p-form:has(.read-notice){gap:8px;padding-block:16px}}
        @media(max-height:600px) and (max-width:365px){.p-entry .p-form:has(.read-notice){gap:6px;padding-top:10px}}
      </style>
      <header><h1 id="login-title">Hoş geldiniz</h1>
        <p>${setupKey?'Hesabınızı kurmak için telefon numaranızı ve başlangıç şifrenizi girin.':'Yönetici ve sakin girişi'}</p>
      </header>
      <div class="entry-field">
        <label for="entry-phone">Cep telefonu</label>
        <input id="entry-phone" type="tel" inputmode="tel" name="phone" placeholder="05XX XXX XX XX" autocomplete="username" maxlength="24" autocapitalize="none" spellcheck="false" required>
        ${entryIcon('<rect x="5.5" y="2" width="13" height="20" rx="2.5"/><path d="M10.5 18.5h3"/>')}
      </div>
      <div class="entry-field">
        <label for="entry-password">Şifre</label>
        <input id="entry-password" name="password" type="password" autocomplete="current-password" placeholder="Şifrenizi girin" required maxlength="128">
        ${entryIcon('<rect x="4" y="10" width="16" height="12" rx="2.5"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2.5"/>')}
        <button type="button" data-reveal="entry-password" aria-controls="entry-password" aria-label="Şifreyi göster" aria-pressed="false">
          ${entryIcon('<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.2"/><path class="eye-line" d="m4 4 16 16"/>')}
        </button>
      </div>
      <label class="read-notice">
        <input type="checkbox" name="privacy" value="2027-01-01.5" required autocomplete="off">
        <span><a href="/gizlilik.html#aydinlatma" target="_blank" rel="noopener">KVKK Aydınlatma Metni</a>’ni okudum.</span>
      </label>
      <div role="alert"></div>
      <button type="submit" class="p-btn primary"><span>Giriş yap</span>${entryIcon('<path d="M4 12h16m-6-6 6 6-6 6"/>')}</button>
      <details><summary>${entryIcon('<circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.8 2.8 0 1 1 4.1 2.5Q12 12.2 12 14m0 2.5v.1"/>')}Giriş yapamıyorum${entryIcon('<path d="m6 9 6 6 6-6"/>')}</summary>
        <p>İlk girişte kayıtlı cep telefonunuzu ve yönetimin verdiği başlangıç şifresini kullanın. Şifreniz yoksa veya unuttuysanız apartman yönetimine başvurun.</p>
      </details>
      <a class="entry-legal" href="/gizlilik.html" target="_blank" rel="noopener">KVKK, gizlilik ve kullanım koşulları${entryIcon('<path d="M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5M10 14 21 3m-7 0h7v7"/>')}</a>
    </form></section></main>`;
  mark('login-ready');
  const f=app.querySelector('form');
  bindVisibility(f);
  const notice=f.elements.privacy;
  notice.checked=false;
  notice.oninvalid=()=>notice.setCustomValidity('Devam etmek için aydınlatma metnini okuduğunuzu belirtin.');
  notice.onchange=()=>notice.setCustomValidity('');
  f.oninput=()=>{f.querySelector('[role=alert]').textContent='';};
  f.onsubmit=async e=>{
    e.preventDefault();if(!f.reportValidity())return;
    const v=Object.fromEntries(new FormData(f));
    const btn=f.querySelector('[type=submit]'),text=btn.querySelector('span'),title=text.textContent;
    if(btn.disabled)return;
    const alert=f.querySelector('[role=alert]');
    alert.textContent='';
    const eye=f.querySelector('[data-reveal]');
    if(eye.getAttribute('aria-pressed')==='true')eye.click();
    btn.disabled=true;text.textContent='Giriş yapılıyor…';
    try{
      mark('sign-in');
      if(setupKey)v.setupKey=setupKey;
      const auth=api('login',v);
      preloadPanel();
      await auth;
      setupKey='';
      markSession(true);
      f.reset();
      app.innerHTML='<section class="p-wait" role="status"><strong>PIST | Yönetir</strong><span>Arslan Apartmanı</span><progress aria-label="Yükleniyor"></progress></section>';
      await start();
    }catch(err){
      alert.textContent=setupKey&&err.status===401?'Bilgileri kontrol edin. Kurulum bağlantısı kullanılmış veya süresi dolmuş olabilir.':err.name==='AbortError'?'Yanıt gecikti. Bağlantınızı kontrol edip tekrar deneyin.':err instanceof TypeError?'Bağlantı kurulamadı. İnternet bağlantınızı kontrol edip yeniden deneyin.':err.message;
      btn.disabled=false;text.textContent=title;
    }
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
// Reuse the existing sign-in hint solely to dismiss stale views in other tabs.
// It never grants access. The server still authenticates every private request.
function clearPanel(){
  installGuide.disconnect();
  try{
    sessionStorage.removeItem('bank-result');
    sessionStorage.removeItem('checkout-charge');
  }catch{}
  document.querySelectorAll('dialog').forEach(dialog=>dialog.remove());
  document.getElementById('toast')?.replaceChildren();
  document.title='PİST Yönetir';
  app.innerHTML='<section class="p-wait" role="status"><strong>Oturum kapatıldı.</strong><a href="/">Girişe dön</a></section>';
}
window.addEventListener('storage',event=>{
  if(event.key!==hint||event.newValue!==null||event.oldValue!=='1')return;
  if(!app.querySelector('.p-shell,[data-first-password]'))return;
  clearPanel();
  location.replace(paths.home);
});
async function start(){
 try{
   mark('load-start');
   const pending=api('load');
   preloadPanel();
   const data=await pending;
   mark('data-ready');
   markSession(true);
   if(data.pendingApproval===true){if(data.platformSetup===true)waitingForPlatform();else waitingForManager();return}
   if(data.requirePassword===true){firstPassword(data.managerApproval===true,data.platformSetup===true,data.directSetup===true);return}
   await Promise.all([asset('css'),asset('core')]);
   await window.openYonetir({installGuide,app,h,api,input,tel,submit,logo,data,asset,paths});
   mark('panel-ready');
   installGuide.panelReady(data.user.id);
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
if(setupKey){
  login();
}else if(guest&&!resume&&(!launch||knownGuest)&&!location.search.includes('kart=kontrol')&&!location.search.includes('bildirim=')){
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
