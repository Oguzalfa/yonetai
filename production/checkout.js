function checkoutCharge(id){
 return (data.charges||[]).find(r=>r.id===id&&!r.waived_at)||(data.central||[]).find(r=>r.id===id&&!r.waived_at);
}
function focusCheckoutCharge(charge){
 if(!charge||state.page!=='dues')return;
 const type=charge.charge_type==='central'?'central':'dues';
 if(duesView.type===type&&!duesView.month&&duesView.status==='all'&&!duesView.search)return;
 Object.assign(duesView,{type,month:'',status:'all',search:''});
 render();
}
function cardPayment(r){
 if(r.waived_at)return '';
 if(r.receipt)return op('receipt',r.id,'Makbuzu görüntüle');
 if(r.paid||!data.cards)return '';
 if(r.card)return `<div class="bank-pay"><p>Kart işlemi doğrulanıyor. Ödediyseniz tekrar ödemeyin.</p>
  ${admin?'<small>İşlem '+h(r.card.ref)+'</small>':''}
  ${op('cardCheck',r.id,'Ödemeyi kontrol et')}
  ${r.card.resume?op('cardStart',r.id,'Ödemeye devam et'):''}
  ${admin&&r.card.stale&&r.card.state==='open'?op('cardRelease',r.id,'Süresi dolan işlemi kapat'):''}</div>`;
 if(r.charge_type==='dues'&&r.period==='2027-01'&&todayISO()<'2027-01-01')
   return '<small class="du-card-label">'+miniature('cardpay')+' Kartla ödeme · Çok yakında</small>';
 if(admin)return '<small class="du-card-label">'+miniature('cardpay')+' Kartla ödemeye açık</small>';
 const parts=user.name.trim().split(/\s+/),last=parts.length>1?parts.pop():'';
 return `<details class="bank-pay"><summary>${miniature('cardpay')} Kartla öde · ${money(r.cents)}</summary>
 <p>Telefon numaranız ve formdaki bilgiler ödeme kuruluşuna iletilir. Kimlik numaranız Yönetir veritabanına kaydedilmez. <a href="/gizlilik.html" target="_blank" rel="noopener">Gizlilik bilgileri</a></p>
 ${form('cardStart',input('first','Ad','text',parts.join(' '))+input('last','Soyad','text',last)+
 input('email','E-posta','email','','autocomplete="email"')+
 input('identity','T.C. kimlik numarası','text','','inputmode="numeric" autocomplete="off" pattern="[1-9][0-9]{10}" maxlength="11"')+
 input('city','İl','text','','autocomplete="address-level1"')+input('address','Fatura adresi','text','','autocomplete="street-address" maxlength="240"'),
 'Kartla öde · '+money(r.cents),r.id)}</details>`;
}
function showReceipt(r,type){
 if(!r)return;
 const central=(r.charge_type??type)==='central';
 const dialog=document.createElement('dialog');
 dialog.className='payment-receipt';
 const date=new Date(r.issued).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'});
 dialog.innerHTML=`<small>PIST | Yönetir</small><h2>${central?'Merkezi sistem':'Aidat'} tahsilat makbuzu</h2>
 <p>${h(r.building)} · Daire ${h(r.unit)}</p><h2>${money(r.cents)}</h2>
 <dl>${[['Makbuz no','YT-'+String(r.number).padStart(8,'0')],[central?'Fatura dönemi':'Aidat dönemi',r.period==='2026-12-devir'?'Geçmiş dönem borcu':r.period],['Kayıt zamanı',date],['Ödeme yöntemi','Kart'],['Ödeme no',r.payment]].map(([k,v])=>`<dt>${k}</dt><dd>${h(v)}</dd>`).join('')}</dl>
 <p>Ödeme doğrulandı. Bu belge apartman yönetiminin tahsilat kaydıdır.</p>
 <button class="p-btn primary">Yazdır / PDF kaydet</button> <button class="p-btn">Kapat</button>`;
 dialog.querySelector('button').onclick=()=>window.print();
 dialog.querySelector('button:last-child').onclick=()=>dialog.close();
 dialog.onclose=()=>dialog.remove();
 document.body.append(dialog);dialog.showModal();
}
async function cardAction(a,body){
 const charge=checkoutCharge(body.id);
 if(!charge)return toast('Ödeme kaydı bulunamadı. Sayfayı yenileyin.');
 if(a==='receipt'){
   if(charge.charge_type==='central')focusCheckoutCharge(charge);
   return showReceipt(charge.receipt,charge.charge_type);
 }
 if(a==='cardRelease'&&!confirm('İşlem süresinin dolduğunu ve ödeme alınmadığını ödeme kuruluşunun panelinden doğruladınız mı?'))return;
 const r=await api(a,{...body,cents:Number(charge.cents)});
 if(r.url){sessionStorage.setItem('checkout-charge',body.id);location.assign(r.url);return}
 if(['pending','review'].includes(r.state)){toast('Ödeme henüz doğrulanmadı. Tekrar ödemeyin.');return}
 if(r.state==='paid')sessionStorage.setItem('checkout-charge',body.id);
 location.reload();
}
function paymentReturn(){
 const id=sessionStorage.getItem('checkout-charge');
 if(!id||state.page!=='dues')return;
 const c=checkoutCharge(id);
 focusCheckoutCharge(c);
 if(c&&typeof syncAddress==='function')syncAddress(true);
 if(c?.receipt){sessionStorage.removeItem('checkout-charge');showReceipt(c.receipt,c.charge_type)}
 else if(!c?.card){sessionStorage.removeItem('checkout-charge');toast('Kartla tahsilat kaydı bulunamadı.')}
 else if(data.cards)api('cardCheck',{id}).then(r=>{if(['paid','failed','refresh'].includes(r.state))location.reload()}).catch(()=>toast('Ödeme kontrol edilemedi. Tekrar ödemeyin.'));
}
