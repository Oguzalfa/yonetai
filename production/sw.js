self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>event.waitUntil((async()=>{
  const d=event.data.json();
  const labels={vote:'Oylama katılımınızı bekliyor',result:'Oylama sonuçlandı',decision:'Yeni yönetim kararı',charge:'Yeni aidat kaydı',meeting:'Toplantı bildirimi',reply:'Talebinize yanıt geldi',due:'Aidat hatırlatması',plan:'İş planı güncellendi',notice:'Yeni duyuru',request:'Yeni talep',rule:'Apartman kuralları güncellendi'};
  await self.registration.showNotification('Yönetir · Arslan Apartmanı',{
    body:labels[d.topic]||'Yeni bir bildiriminiz var',icon:'/yonetir-p192.png',tag:d.id,renotify:true,data:{id:d.id}
  });
  await fetch('/api/portal',{method:'POST',headers:{'Content-Type':'application/json','X-Yonetir':'1'},body:JSON.stringify({action:'ack',receipt:d.receipt})}).catch(()=>{});
  for(const win of await self.clients.matchAll({type:'window'}))win.postMessage('feed');
})()));
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/?bildirim='+encodeURIComponent(event.notification.data.id)+'#alerts'));
});
