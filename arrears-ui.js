/* Local, reviewable arrears calculations. This controller never posts charges or sends notices. */
(function (root) {
  'use strict';
  var domain = root.YonetirArrears, KEY = 'yonetir-arrears-v1';
  function create(host) {
    var h = host.helpers.esc, icon = host.helpers.icon, date = host.helpers.dateTR;
    var storage = host.storage || {getItem:function(k){return root.localStorage.getItem(k);},setItem:function(k,v){root.localStorage.setItem(k,v);}};
    var store = null, raw = null, error = '', stale = false, selected = null, form = null;
    function ctx(){return host.context();}
    function allowed(){return ['admin','advisor','lawyer','auditor'].includes(ctx().role);}
    function planProblem(){try{var c=ctx();root.YonetirPlans.getPlan(c.planCode,c.planVersion);return '';}catch(e){return 'Paket kaydı doğrulanamadı. Paket ve Kontroller alanından geçerli kapsamı seçin. Hesap kayıtları değiştirilmedi.';}}
    function entitled(){var c=ctx();return !planProblem()&&root.YonetirPlans.hasFeature(c.planCode,'collections.operational_followup',c.planVersion);}
    function editable(){return ['admin','advisor'].includes(ctx().role)&&entitled();}
    function reviewer(){return ['advisor','lawyer'].includes(ctx().role)&&entitled();}
    function money(cents){var n=BigInt(cents);return '₺'+(n/100n).toLocaleString('tr-TR')+','+String(n%100n).padStart(2,'0');}
    function decimal(cents){var n=BigInt(cents);return String(n/100n)+','+String(n%100n).padStart(2,'0');}
    function parseMoney(value){
      var s=String(value||'').trim();
      if(!/^\d+(?:[.,]\d{1,2})?$/.test(s))throw new Error('Tutarı binlik ayırıcı kullanmadan yazın. Örnek: 4750,00');
      var p=s.replace(',','.').split('.'), n=BigInt(p[0])*100n+BigInt((p[1]||'').padEnd(2,'0'));
      if(n>BigInt(Number.MAX_SAFE_INTEGER))throw new Error('Tutar güvenli hesap sınırını aşıyor.');
      return Number(n);
    }
    function btn(text,action,id,primary,disabled){return '<button type="button" class="btn'+(primary?' primary':'')+'" data-action="'+action+'"'+(id?' data-id="'+h(id)+'"':'')+(disabled?' disabled':'')+'>'+h(text)+'</button>';}
    function field(label,name,value,attrs){return '<label class="field">'+h(label)+'<input name="'+name+'" value="'+h(value==null?'':value)+'" '+(attrs||'')+'></label>';}
    function check(name,value,label){return '<label class="arr-check"><input type="checkbox" name="'+name+'" value="true"'+(value===true||value==='true'?' checked':'')+'><span>'+h(label)+'</span></label>';}
    function read(){
      try{raw=storage.getItem(KEY);var next=raw===null?domain.createStore():JSON.parse(raw);domain.validateStore(next);store=next;error='';stale=false;}
      catch(e){store=null;error='Hesap kayıtları açılamadı. Mevcut veri değiştirilmedi. '+e.message;}
    }
    function records(){return store&&allowed()?domain.select(store,ctx()).calculations:[];}
    function record(id){return records().find(function(r){return r.id===id;})||null;}
    function readOnlyNote(){return !entitled()?'<div class="arr-notice">Bu pakette mevcut hesap kayıtları okunabilir. Yeni hesap ve inceleme için ödeme takibi kapsamı gerekir.</div>':'';}
    function blockerList(c){return c.blockers.length?'<section class="arr-basis"><h3>İnceleme öncesi tamamlanacaklar</h3><ul>'+c.blockers.map(function(b){return '<li>'+h(b.message)+'</li>';}).join('')+'</ul></section>':'<div class="arr-notice arr-ready">Dayanak alanları tamamlandı. Danışman veya avukat hesap varsayımlarını inceleyebilir.</div>';}
    function breakdown(c){return '<div class="arr-breakdown"><div><span>Başlangıç anaparası</span><strong>'+money(c.principalCents)+'</strong></div><div><span>Anaparaya ayrılan ödeme</span><strong>− '+money(c.allocatedPaymentCents)+'</strong></div><div><span>Kalan anapara</span><strong>'+money(c.remainingPrincipalCents)+'</strong></div><div><span>Gecikme tazminatı önizlemesi</span><strong>'+money(c.compensationCents)+'</strong></div><div class="arr-total"><span>İnceleme toplamı</span><strong>'+money(c.candidateTotalCents)+'</strong></div></div>';}
    function segments(c){return '<div class="arr-table-wrap"><table class="arr-table"><caption>Gün ve anapara dökümü</caption><thead><tr><th>Dönem</th><th>Gün</th><th>Anapara</th><th>Hesap payı</th></tr></thead><tbody>'+c.segments.map(function(s){return '<tr><td>'+h(date(s.from))+'<small>'+h(date(s.to))+' öncesine kadar</small></td><td>'+s.days+'</td><td>'+money(s.principalCents)+'</td><td>'+money(s.compensationCents)+'</td></tr>';}).join('')+'</tbody></table></div>';}
    function detail(r){
      var c=r.calculation,i=r.input,actions='';
      if(editable())actions+=btn('Hesabı düzenle','arrEdit',r.id);
      if(reviewer()&&r.status==='draft')actions+=btn('Hesabı incele','arrReview',r.id,true,!c.reviewReady);
      actions+=btn('Çıktı ve ihtar taslağı','arrPrint',r.id);
      if(editable())actions+=btn('Danışmanlık dosyası aç','arrHandoff',r.id,false,!c.remainingPrincipalCents);
      return '<article class="arr-detail"><div class="arr-detail-head"><div><span class="arr-eyebrow">'+h(i.unit)+' · Sürüm '+r.version+'</span><h2>'+h(i.title)+'</h2><p>Vade '+h(date(i.dueOn))+' · '+c.totalDays+' günlük hesap</p></div><span class="arr-status'+(r.status==='reviewed'?' reviewed':'')+'">'+(r.status==='reviewed'?'Hesap incelendi':'İnceleme bekliyor')+'</span></div>'+breakdown(c)+'<div class="arr-actions">'+actions+'</div>'+blockerList(c)+'<div class="arr-method"><div>'+icon('uiCalculator',20)+'</div><div><h3>Hesabın yöntemi açık</h3><p>Aylık %5 × gün / 30. '+h(date(i.startOn))+' dahil, '+h(date(i.asOf))+' hariç. /30 seçimi bu önizlemenin varsayımıdır; kanunda açıkça belirlenmiş günlük bölen olarak sunulmaz. Genel faiz ve bileşik hesap eklenmez.</p></div></div>'+segments(c)+'<dl class="arr-evidence"><div><dt>Borç / işletme projesi</dt><dd>'+h(i.evidence.ledgerReference||'Henüz eklenmedi')+'</dd></div><div><dt>Başlangıç / bildirim dayanağı</dt><dd>'+h(i.evidence.startReference||'Henüz eklenmedi')+'</dd></div><div><dt>Yönetim yetkisi / karar</dt><dd>'+h(i.evidence.authorityReference||'Henüz eklenmedi')+'</dd></div></dl>'+(i.payments.length?'<section class="arr-payment-summary"><h3>Mahsup kayıtları</h3>'+i.payments.map(function(p){return '<p>'+h(date(p.date))+' · '+money(p.amountCents)+' · '+h(p.reference)+'</p>';}).join('')+'<small>Yalnız anaparaya ayrıldığı belirtilen tutarlar kullanılmıştır. Mahsup sırası ayrıca incelenir.</small></section>':'')+(r.review?'<section class="arr-review-note"><h3>'+h(r.review.by)+' · Hesap incelemesi</h3><p>'+h(r.review.note)+'</p><small>'+h(date(r.review.at.slice(0,10)))+' · Hukuki geçerlilik veya tebligat onayı değildir.</small></section>':'')+'<details class="arr-history"><summary>Sürüm geçmişi · '+r.history.length+' önceki kayıt</summary>'+(r.history.length?r.history.slice().reverse().map(function(v){return '<p><b>Sürüm '+v.version+'</b> · '+h(v.input.title)+' · '+money(v.calculation.candidateTotalCents)+' · '+(v.status==='reviewed'?'İncelendi':'Taslak')+'<small>'+h(v.updatedBy)+' · '+h(date(v.updatedAt.slice(0,10)))+'</small></p>';}).join(''):'<p>Hesap değiştiğinde önceki girdiler, sonuç ve inceleme kaydı burada korunur.</p>')+'</details><p class="arr-footnote">Bu çalışma muhasebeye tahakkuk işlemez. İhtar, resmî tebligat ve hukuki takip ayrıca yetkili kişi ve belgelerle yürütülür.</p></article>';
    }
    function page(){
      if(!allowed())return '';
      if(planProblem())return host.helpers.title('YÖNETİR PRO','Aidat ve gecikme','Paket kapsamının doğrulanması gerekiyor.')+'<div class="arr-error" role="alert">'+h(planProblem())+'</div><p><button class="btn" type="button" data-go="premium">Paket ve Kontroller</button></p>';
      var head=host.helpers.title('YÖNETİR PRO','Aidat ve gecikme','Borç dayanağından hesap dökümüne, ihtar hazırlığından danışmanlık dosyasına.',editable()?btn('+ Yeni hesap','arrNew',null,true):'');
      if(!store||error)return head+'<div class="arr-error" role="alert">'+h(error)+'</div>'+btn('Kayıtları yeniden kontrol et','arrReload');
      var list=records(),r=record(selected)||list[0],policy=domain.getPolicy(),reviewed=list.filter(function(x){return x.status==='reviewed';}).length;
      return '<div class="arr-workspace">'+head+readOnlyNote()+'<section class="arr-overview"><div class="arr-policy"><span class="arr-eyebrow">KMK m.20 · GECİKME TAZMİNATI</span><strong>Aylık %5</strong><p>Genel faizden ayrı, dayanaklarıyla izlenen hesap.</p><a href="'+h(policy.sources[0].url)+'" target="_blank" rel="noopener noreferrer">Mevzuat kaynağı '+icon('arrow',14)+'</a><small>Kaynak kontrolü · '+h(date(policy.checkedOn))+'</small></div><div class="arr-metric"><span>Hesap dosyası</span><strong>'+list.length+'</strong><small>'+reviewed+' hesap incelendi</small></div><div class="arr-metric"><span>Sonraki adım</span><strong class="arr-next">Dayanak → İnceleme</strong><small>Belgesi olan, açıklanabilir süreç</small></div></section>'+(list.length?'<div class="arr-layout"><aside class="arr-list" aria-label="Hesap dosyaları"><h2>Hesap dosyaları</h2>'+list.slice().reverse().map(function(x){return '<button class="arr-list-item'+(r.id===x.id?' active':'')+'" type="button" data-action="arrSelect" data-id="'+h(x.id)+'" aria-pressed="'+(r.id===x.id)+'"><span>'+h(x.input.unit)+'<small>'+ (x.status==='reviewed'?'İncelendi':'Taslak')+'</small></span><b>'+h(x.input.title)+'</b><strong>'+money(x.calculation.candidateTotalCents)+'</strong><small>İnceleme toplamı · v'+x.version+'</small></button>';}).join('')+'</aside>'+detail(r)+'</div>':'<section class="arr-empty"><div class="arr-empty-icon">'+icon('uiPercent',30)+'</div><span class="arr-eyebrow">HER TUTARIN BİR DAYANAĞI OLSUN</span><h2>İlk gecikme hesabınızı hazırlayın</h2><p>Vade, başlangıç belgesi ve varsa kısmi ödemeleri bir araya getirin. Hesabın tüm adımlarını görün, incelemeye sunun ve çıktısını alın.</p><div class="arr-steps"><span><b>01</b> Anapara ve belgeler</span><span><b>02</b> Hesap incelemesi</span><span><b>03</b> İhtar hazırlığı</span></div>'+(editable()?btn('Hesap oluşturmaya başla','arrNew',null,true):'')+'</section>')+'</div>';
    }
    function fromInput(i){
      var v={title:i.title,unit:i.unit,principal:decimal(i.principalCents),dueOn:i.dueOn,startOn:i.startOn,asOf:i.asOf,methodAcknowledged:i.methodAcknowledged?'true':'',allocationAcknowledged:i.allocationAcknowledged?'true':'',ledgerReference:i.evidence.ledgerReference,startReference:i.evidence.startReference,authorityReference:i.evidence.authorityReference};
      i.payments.forEach(function(p,k){v['paymentDate'+k]=p.date;v['paymentAmount'+k]=decimal(p.amountCents);v['paymentReference'+k]=p.reference;});return v;
    }
    function openEdit(r,prefill){
      if(!editable())return;
      var v=r?fromInput(r.input):Object.assign({title:'',unit:'',principal:'',dueOn:'',startOn:'',asOf:host.today(),ledgerReference:'',startReference:'',authorityReference:'',methodAcknowledged:'',allocationAcknowledged:''},prefill||{});
      form={kind:'edit',id:r?r.id:null,version:r?r.version:0,revision:store.revision,values:v,paymentCount:r?r.input.payments.length:0,error:'',preview:null};
      host.openModal('arr:edit',{id:r?r.id:null});
    }
    function capture(formId,values){if(form&&((form.kind==='edit'&&formId==='form-arr-edit')||(form.kind==='review'&&formId==='form-arr-review'))){if(form.preview&&JSON.stringify(form.values)!==JSON.stringify(values)){form.preview=null;var preview=document.querySelector('[data-arr-preview]');if(preview)preview.remove();}form.values=Object.assign({},values);}}
    function captureOpenForm(){var el=document.querySelector('form[id^="form-arr-"]');if(el)capture(el.id,Object.fromEntries(new FormData(el)));}
    function input(v){
      var payments=[];
      for(var k=0;k<form.paymentCount;k++){
        var d=v['paymentDate'+k]||'',a=v['paymentAmount'+k]||'',ref=v['paymentReference'+k]||'';
        if(d||a||ref){if(!d||!a||!ref)throw new Error('Her mahsup satırında tarih, anaparaya ayrılan tutar ve referans birlikte gerekli.');payments.push({date:d,amountCents:parseMoney(a),reference:ref});}
      }
      return {title:v.title,unit:v.unit,principalCents:parseMoney(v.principal),dueOn:v.dueOn,startOn:v.startOn,asOf:v.asOf,method:'simple_daily_30',methodAcknowledged:v.methodAcknowledged==='true',evidence:{ledgerReference:v.ledgerReference,startReference:v.startReference,authorityReference:v.authorityReference},payments:payments,allocation:'principal_only_preview',allocationAcknowledged:v.allocationAcknowledged==='true'};
    }
    function paymentFields(v){var html='';for(var k=0;k<form.paymentCount;k++)html+='<div class="arr-payment-row"><b>Mahsup '+(k+1)+'</b>'+field('Tarih','paymentDate'+k,v['paymentDate'+k],'type="date"')+field('Anaparaya ayrılan (TL)','paymentAmount'+k,v['paymentAmount'+k],'inputmode="decimal" maxlength="24" placeholder="1000,00"')+field('Belge / dönem referansı','paymentReference'+k,v['paymentReference'+k],'maxlength="200"')+btn('Satırı kaldır','arrRemovePayment',String(k))+'</div>';return html;}
    function modal(kind,id){
      if(!allowed()||!store)return '';
      if(planProblem())return wrap('Paket kaydı doğrulanamadı','<p class="arr-error">'+h(planProblem())+'</p>','','');
      if(kind==='print'){var r=record(id);if(!r)return '';return wrap('Çıktı ve ihtar hazırlığı','<p class="arr-footnote">Yazdırma kayıt oluşturmaz veya bildirim göndermez. İmzalı nihai metin ve gönderim şekli dosya özelinde incelenmelidir.</p><iframe id="arrears-print-preview" title="Ödeme ve ihtar hazırlık taslağı" class="arr-print-frame" sandbox="allow-same-origin allow-modals" srcdoc="'+h(printHTML(r))+'"></iframe>',btn('Yazdır','arrPrintNow',id,true),'arr-print-modal');}
      if(!form||form.kind!==kind)return '';
      var v=form.values,body='',footer='',heading='';
      if(kind==='edit'&&editable()){
        heading=form.id?'Gecikme hesabını düzenle':'Yeni gecikme hesabı';
        body='<form id="form-arr-edit" class="arr-form" novalidate><div class="arr-form-section"><h4>01 · Borç ve dönem</h4>'+field('Hesap başlığı','title',v.title,'required maxlength="200" placeholder="Örn. Kasım aidatı gecikme hesabı"')+'<div class="arr-form-grid">'+field('Bağımsız bölüm','unit',v.unit,'required maxlength="80" placeholder="Örn. B-21"')+field('Başlangıç anaparası (TL)','principal',v.principal,'required inputmode="decimal" maxlength="24" placeholder="4750,00"')+field('Borcun vadesi','dueOn',v.dueOn,'type="date" required')+field('Dayanağı belirlenen başlangıç','startOn',v.startOn,'type="date" required')+field('Hesap kesim tarihi','asOf',v.asOf,'type="date" required')+'</div><p class="arr-field-help">Vade, hesap başlangıcını kendiliğinden belirlemez. Başlangıç tarihini ilgili karar, bildirim veya öğrenme kaydı incelendikten sonra girin.</p></div><div class="arr-form-section"><h4>02 · Hesap dayanakları</h4>'+field('Borç / işletme projesi kaydı','ledgerReference',v.ledgerReference,'maxlength="500" placeholder="Belge adı, tarih ve kayıt no"')+field('Başlangıç ve öğrenme / bildirim dayanağı','startReference',v.startReference,'maxlength="500" placeholder="Bildirim veya toplantı kaydının referansı"')+field('Yönetim yetkisi / karar dayanağı','authorityReference',v.authorityReference,'maxlength="500" placeholder="İlgili karar, yönetici yetkisi ve kayıt no"')+'<p class="arr-field-help">Eksik dayanaklarla taslak saklanabilir; hesap incelemesi tamamlanamaz. Referans girmek belgenin doğrulandığı anlamına gelmez.</p></div><div class="arr-form-section"><div class="arr-section-title"><h4>03 · Kısmi ödemeler</h4>'+btn('+ Mahsup satırı','arrAddPayment')+'</div><p class="arr-field-help">Ödemenin tamamı yerine yalnız bu anaparaya ayrılan kısmı yazın. Boş bırakılan satırlar hesaba girmez.</p>'+paymentFields(v)+(form.paymentCount?check('allocationAcknowledged',v.allocationAcknowledged,'Girilen tutarlar anaparaya ayrılan kısmı gösteriyor; mahsup sırası ve belge dayanağı ayrıca incelenecek.'):'')+'</div><div class="arr-form-section"><h4>04 · Hesap yöntemi</h4><p class="arr-field-help">Aylık %5, günlük önizleme için 30 güne bölünür. Başlangıç dahil, kesim hariçtir. Sonuç toplam üzerinden kuruşa yuvarlanır.</p>'+check('methodAcknowledged',v.methodAcknowledged,'/30 yönteminin ve tarih aralığının inceleme gerektiren hesap varsayımı olduğunu anladım.')+'</div>'+(form.preview?'<section class="arr-form-preview" data-arr-preview><h4>Kaydedilmemiş hesap önizlemesi</h4>'+breakdown(form.preview)+blockerList(form.preview)+'</section>':'')+'<div class="arr-error" data-arr-error role="alert" tabindex="-1"'+(form.error?'':' hidden')+'>'+h(form.error)+'</div></form>';
        footer=btn('Hesabı önizle','arrPreview')+'<button class="btn primary" type="submit" form="form-arr-edit">Taslağı kaydet</button>';
      }else if(kind==='review'&&reviewer()){
        var rec=record(form.id);if(!rec)return '';
        heading='Hesap incelemesini kaydet';body='<form id="form-arr-review" class="arr-form" novalidate><p>'+h(rec.input.title)+' · v'+rec.version+'</p>'+breakdown(rec.calculation)+'<label class="field">İnceleme notu<textarea name="note" rows="4" maxlength="4000" required placeholder="Dayanak, başlangıç ve mahsup hakkında değerlendirme">'+h(v.note||'')+'</textarea></label>'+check('confirmAssumptions',v.confirmAssumptions,'Hesap dayanaklarını, tarih ve mahsup varsayımlarını inceledim. Bu kayıt hukuki geçerlilik veya resmî tebligat onayı değildir.')+'<div class="arr-error" data-arr-error role="alert" tabindex="-1"'+(form.error?'':' hidden')+'>'+h(form.error)+'</div></form>';footer='<button class="btn primary" type="submit" form="form-arr-review">İncelemeyi kaydet</button>';
      }else return '';
      return wrap(heading,body,footer,'');
    }
    function wrap(heading,body,footer,extra){return '<div class="modal-scrim" data-action="modalBackdrop"><section class="modal arr-modal '+extra+'" role="dialog" aria-modal="true" aria-labelledby="arr-modal-title"><div class="modal-head"><h3 id="arr-modal-title">'+h(heading)+'</h3><button type="button" class="close-icon" data-action="closeModal" aria-label="Kapat">'+icon('close',18)+'</button></div><div class="modal-body">'+body+'</div><div class="modal-actions">'+btn('Kapat','closeModal')+footer+'</div></section></div>';}
    function fail(e){var message=['QuotaExceededError','SecurityError'].includes(e.name)?'Tarayıcı kaydı saklayamadı. İşlem kaydedilmedi; formdaki bilgiler korunuyor.':e.message;if(form)form.error=message;var node=document.querySelector('[data-arr-error]');if(node){node.textContent=message;node.hidden=false;node.focus();}else host.toast(message);}
    function fresh(){if(stale||storage.getItem(KEY)!==raw){stale=true;throw new Error('Hesap kayıtları başka bir sekmede değişti. Formdaki bilgileri koruyup kapatın; güncel kaydı yeniden açın.');}}
    function submit(formId,v){
      if(!allowed()||!form||!store||formId!=='form-arr-'+form.kind)return;
      if(planProblem()){fail(new Error(planProblem()));return;}
      if((formId!=='form-arr-edit'||!editable())&&(formId!=='form-arr-review'||!reviewer()))return;
      capture(formId,v);
      try{
        fresh();var id=form.id||'arrears-'+(root.crypto&&root.crypto.randomUUID?root.crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
        var cmd={type:formId==='form-arr-edit'?'calculation.save':'calculation.review',recordId:id,expectedRevision:form.revision,expectedVersion:form.version,at:host.now?host.now():new Date().toISOString()};
        if(cmd.type==='calculation.save')cmd.input=input(v);else{cmd.note=v.note;cmd.confirmAssumptions=v.confirmAssumptions==='true';}
        var next=domain.apply(store,ctx(),cmd),serialized=JSON.stringify(next);storage.setItem(KEY,serialized);store=next;raw=serialized;selected=id;form=null;host.state().modal=null;host.go('arrears');host.toast(cmd.type==='calculation.save'?'Hesap taslağı kaydedildi. Aidata borç eklenmedi.':'Hesap incelemesi kaydedildi.');
      }catch(e){fail(e);}
    }
    function action(name,id){
      if(!allowed())return;
      if(planProblem()){host.toast(planProblem());return;}
      if(name==='arrReload'){if(host.state().modal){host.toast('Önce açık formu kapatın.');return;}read();host.render();return;}
      if(stale&&!host.state().modal)read();
      if(!store||error){host.toast('Önce hesap kayıt deposunu kontrol edin.');return;}
      try{
        if(name==='arrSelect'){if(record(id)){selected=id;host.go('arrears');}return;}
        if(name==='arrNew'){if(!editable())return;host.go('arrears');openEdit(null);return;}
        if(name==='arrFromDues'){
          if(ctx().role!=='admin'||!editable())return;var u=host.debtSource?host.debtSource(id):null;if(!u){host.toast('Bu daire için açık aidat kaydı bulunamadı.');return;}
          host.go('arrears');openEdit(null,{title:u.unit+' · Aidat gecikme hesabı',unit:u.unit,principal:decimal(u.principalCents),dueOn:u.dueOn||''});return;
        }
        if(name==='arrAddPayment'&&form&&form.kind==='edit'&&editable()){captureOpenForm();if(form.paymentCount>=1000)throw new Error('En fazla 1000 mahsup satırı eklenebilir.');form.paymentCount++;form.preview=null;host.render();return;}
        if(name==='arrRemovePayment'&&form&&form.kind==='edit'&&editable()){
          captureOpenForm();var index=Number(id);if(!Number.isInteger(index)||index<0||index>=form.paymentCount)return;
          for(var k=index;k<form.paymentCount-1;k++)['Date','Amount','Reference'].forEach(function(key){form.values['payment'+key+k]=form.values['payment'+key+(k+1)]||'';});
          ['Date','Amount','Reference'].forEach(function(key){delete form.values['payment'+key+(form.paymentCount-1)];});form.paymentCount--;form.preview=null;host.render();return;
        }
        if(name==='arrPreview'&&form&&form.kind==='edit'&&editable()){captureOpenForm();form.preview=domain.calculate(input(form.values));form.error='';host.render();return;}
        var r=record(id);if(!r)return;
        if(name==='arrEdit'){openEdit(r);return;}
        if(name==='arrReview'&&reviewer()){
          if(r.status!=='draft'||!r.calculation.reviewReady)throw new Error('Önce hesap dayanaklarını tamamlayın.');form={kind:'review',id:r.id,version:r.version,revision:store.revision,values:{},error:''};host.openModal('arr:review',{id:r.id});return;
        }
        if(name==='arrPrint'){fresh();host.openModal('arr:print',{id:r.id});return;}
        if(name==='arrPrintNow'){fresh();var frame=document.getElementById('arrears-print-preview');if(frame&&frame.contentWindow){frame.contentWindow.focus();frame.contentWindow.print();}return;}
        if(name==='arrHandoff'&&editable()){
          fresh();if(!r.calculation.remainingPrincipalCents)throw new Error('Kalan anapara bulunmuyor. Ayrı hukuki değerlendirme gerekir.');
          if(host.handoff)host.handoff({topic:'debt',title:r.input.title,unit:r.input.unit,amountCents:r.calculation.remainingPrincipalCents,sourceKind:'arrears',sourceId:r.id,sourceVersion:r.version,sourceSummary:'Gecikme hesabı '+r.id+' / v'+r.version+'\nKalan anapara: '+money(r.calculation.remainingPrincipalCents)+'\nGecikme tazminatı önizlemesi: '+money(r.calculation.compensationCents)+'\nİnceleme toplamı: '+money(r.calculation.candidateTotalCents)+'\nYöntem: aylık %5 × gün / 30; '+r.input.startOn+' dahil, '+r.input.asOf+' hariç.\nHesap durumu: '+(r.status==='reviewed'?'Hesap incelendi':'Taslak')+'. Hukuki geçerlilik belirlenmedi.\nDanışmanlık dosyasına yalnız kalan anapara aktarılır; gecikme önizlemesi ayrı değerlendirilir.'});
        }
      }catch(e){fail(e);}
    }
    function printHTML(r){
      var c=r.calculation,i=r.input;
      return '<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Yönetir · Ödeme ve ihtar hazırlığı</title><style>@page{size:A4;margin:18mm}*{box-sizing:border-box}body{color:#172a46;font:12px/1.6 Arial,sans-serif;margin:32px}h1{font-size:23px}h2{font-size:16px}h3{font-size:13px}.head{display:flex;justify-content:space-between;border-bottom:2px solid #18366b;padding-bottom:16px}.tag{border:1px solid #9aa6b7;padding:5px 10px;font-size:10px}p{overflow-wrap:anywhere}.arr-breakdown{max-width:460px;margin:20px 0}.arr-breakdown div{display:flex;justify-content:space-between;gap:20px;padding:6px 0;border-bottom:1px solid #ddd}.arr-total{font-size:14px}.arr-table{width:100%;border-collapse:collapse}.arr-table caption{text-align:left;font-weight:bold}.arr-table th,.arr-table td{text-align:left;padding:8px;border-bottom:1px solid #ddd}.arr-table small{display:block}.signature{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:36px}.signature div{border-top:1px solid #888;padding-top:10px;min-height:70px}.note{background:#f3f5f8;padding:12px}li{margin-bottom:5px}@media print{body{margin:0}.signature{break-inside:avoid}tr{break-inside:avoid}}</style></head><body><div class="head"><b>PIST YÖNETİR</b><span class="tag">TASLAK · GÖNDERİLMEDİ</span></div><h1>Ödeme ve ihtar hazırlık dosyası</h1><p>'+h(ctx().buildingName||'Apartman yönetimi')+' · '+h(i.unit)+'<br>'+h(i.title)+'<br>Hesap: '+h(r.id)+' · Sürüm '+r.version+'</p><p class="note">Bu çıktı hesap ve iletişim hazırlığıdır. Resmî tebligat, muhasebe tahakkuku veya kesinleşmiş alacak belgesi değildir.</p><h2>Hesap dökümü</h2>'+breakdown(c)+'<p>Vade: '+h(date(i.dueOn))+'<br>Hesap aralığı: '+h(date(i.startOn))+' dahil – '+h(date(i.asOf))+' hariç<br>Kaynak: KMK m.20, aylık %5 gecikme tazminatı. Kaynak kontrolü: '+h(date(c.policy.checkedOn))+'.<br>Yöntem: aylık oran / 30 × gün; toplam üzerinden kuruşa yuvarlama. /30 yasal zorunluluk olarak kabul edilmemiştir. Genel faiz ve bileşikleştirme uygulanmamıştır.</p>'+segments(c)+'<h2>Dosya dayanakları</h2><p>Borç kaydı: '+h(i.evidence.ledgerReference||'Eksik')+'<br>Başlangıç dayanağı: '+h(i.evidence.startReference||'Eksik')+'<br>Yetki / karar: '+h(i.evidence.authorityReference||'Eksik')+'</p>'+(i.payments.length?'<p>Anaparaya ayrılan ödemeler:<br>'+i.payments.map(function(p){return h(p.date)+' · '+money(p.amountCents)+' · '+h(p.reference);}).join('<br>')+'</p>':'')+(c.blockers.length?'<p class="note">Tamamlanacak incelemeler: '+c.blockers.map(function(b){return h(b.message);}).join(' ')+'</p>':'')+'<h2>Ödeme iletişimi / ihtar için metin taslağı</h2><p>Sayın ilgili,</p><p>'+h(i.unit)+' bağımsız bölümüne ilişkin '+h(i.title)+' kayıtlarının kontrolü amacıyla yukarıdaki hesap dökümü hazırlanmıştır. Kayıtlarımızla farklılık gösteren ödeme, mahsup veya bildirim belgeniz varsa yönetimle paylaşmanızı; dayanakları teyit edilen açık tutarlar hakkında yönetimle iletişime geçmenizi rica ederiz.</p><p>Bu metindeki muhatap, borç dayanakları, talep edilecek tutar, varsa süre ve gönderim yöntemi dosya özelinde incelenerek tamamlanacaktır. Taslağın çıktısının alınması gönderim veya tebliğ oluşturmaz.</p><h2>İnceleme kaydı</h2><p>'+(r.review?h(r.review.by)+' · '+h(r.review.note):'Danışman / avukat hesap incelemesi henüz kaydedilmedi.')+'</p><div class="signature"><div>Düzenleyen / Yetki bilgisi<br>Ad soyad · Tarih · İmza</div><div>İnceleyen<br>Ad soyad · Tarih · İmza</div></div></body></html>';
    }
    function refreshIfStale(){if(stale)read();}
    function resetSession(){selected=null;form=null;read();}
    read();
    root.addEventListener('storage',function(e){if(e.key!==KEY&&e.key!==null)return;if(host.state().modal&&host.state().modal.type.startsWith('arr:')){stale=true;return;}read();if(host.state().page==='arrears')host.render();});
    return {page:page,modal:modal,action:action,submit:submit,capture:capture,captureOpenForm:captureOpenForm,refreshIfStale:refreshIfStale,resetSession:resetSession};
  }
  root.YonetirArrearsUI={create:create};
})(window);
