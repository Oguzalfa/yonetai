self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>event.waitUntil((async()=>{
  const d=event.data.json();
  const labels={vote:'Oylama katılımınızı bekliyor',result:'Oylama sonuçlandı',decision:'Yeni yönetim kararı',charge:'Yeni ödeme kaydı',meeting:'Toplantı bildirimi',reply:'Talebinize yanıt geldi',due:'Ödeme hatırlatması',plan:'İş planı güncellendi',notice:'Yeni duyuru',request:'Yeni talep',rule:'Apartman kuralları güncellendi'};
  await self.registration.showNotification('Yönetir · Arslan Apartmanı',{
    body:labels[d.topic]||'Yeni bir bildiriminiz var',icon:'/app192.png',tag:d.id,renotify:true,data:{id:d.id}
  });
  await fetch('/api/portal',{method:'POST',headers:{'Content-Type':'application/json','X-Yonetir':'1'},body:JSON.stringify({action:'ack',receipt:d.receipt})}).catch(()=>{});
  for(const win of await self.clients.matchAll({type:'window'}))win.postMessage('feed');
})()));
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/bildirimler?bildirim='+encodeURIComponent(event.notification.data.id)));
});

// Always prefer a current navigation. On slow connections give returning
// visitors a usable public start screen while the connection is opening.
// Neither the last HTML response nor private data is stored by this worker.
const launch=/*PUBLIC_LAUNCH*/null;
if(launch){
  // Only the two public images used at this viewport. The page supplies a
  // breakpoint, never a URL. This also works when the HTTP cache is evicted.
  const artCache='yonetir-entry-art';
  const paths=new Set(Object.values(launch.art).filter(path=>path.startsWith('/static/')));
  async function remember(path){
    if(!paths.has(path))return;
    const cache=await caches.open(artCache);
    if(await cache.match(path))return;
    const image=await fetch(path,{cache:'force-cache',credentials:'omit',redirect:'error'});
    if(image.status===200&&image.headers.get('content-type')?.startsWith('image/')&&
       image.headers.get('cache-control')?.includes('immutable')){
      await cache.put(path,image);
    }
  }
  self.addEventListener('message',event=>{
    if(event.data?.type!=='entry-art')return;
    const photo=event.data.compact?launch.art.compact:launch.art.residence;
    event.waitUntil(Promise.allSettled([remember(launch.art.logo),remember(photo)]));
  });
  self.addEventListener('activate',event=>{
    event.waitUntil((async()=>{
      const cache=await caches.open(artCache);
      const old=(await cache.keys()).filter(r=>!paths.has(new URL(r.url).pathname));
      await Promise.all(old.map(r=>cache.delete(r)));
    })().catch(()=>{}));
    if(self.registration.navigationPreload){
      event.waitUntil(self.registration.navigationPreload.enable().catch(()=>{}));
    }
  });
  self.addEventListener('fetch',event=>{
    const request=event.request;
    if(request.method!=='GET')return;
    const url=new URL(request.url);
    if(url.origin!==self.location.origin)return;
    if(request.destination==='image'&&!url.search&&paths.has(url.pathname)){
      event.respondWith((async()=>{
        try{
          const hit=await caches.match(url.pathname,{cacheName:artCache});
          if(hit)return hit;
        }catch{}
        return fetch(request);
      })());
      return;
    }
    if(request.mode!=='navigate')return;
    // Consume the browser's parallel request even for paths with no fallback.
    const network=event.preloadResponse
      ?event.preloadResponse.then(response=>response||fetch(request))
      :fetch(request);
    if(!launch.paths.includes(url.pathname)||url.search||request.cache==='reload'||request.cache==='no-cache'||request.cache==='no-store'){
      event.respondWith(network);
      return;
    }
    const view=()=>new Response(launch.html,{headers:launch.headers});
    let timer;
    const slow=new Promise(resolve=>{timer=setTimeout(()=>resolve(view()),650)});
    event.waitUntil(network.then(()=>{},()=>{}));
    event.respondWith(Promise.race([network.catch(view),slow]).finally(()=>clearTimeout(timer)));
  });
}
