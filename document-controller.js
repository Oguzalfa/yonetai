/* Guided document preparation. Templates and manual evidence records; no LLM, signature or filing service. */
(function (root) {
  'use strict';
  function create(host) {
    var domain=root.YonetirDocumentWorkflows, templates=root.YonetirDocumentTemplates;
    var h=host.helpers.esc, icon=host.helpers.icon, date=host.helpers.dateTR;
    var key='yonetir-document-workflows-v1', loadedRaw=null, storageError='', stale=false;
    var store=read(), selectedId=null, pane='home', editor=null, buffers={}, formBuffers={}, error='', previewRecord=null, previewSection='all';
    var roles=['admin','advisor','lawyer','auditor'];
    var stringFields=['buildingName','buildingAddress','firstMeetingTime','secondMeetingTime','venue','secondVenue','proposerName','decisionText','extraordinaryReason','managementPlanReference','candidateName','minutesReference','decisionNumber'];
    var dateFields=['firstMeetingOn','secondMeetingOn','noticeOn','termStartOn','termEndOn','actualMeetingOn'];
    var voteFields=['eligibleVotes','presentVotes','yesVotes','noVotes','abstainVotes'];
    var statusNames={draft:'Hazırlık taslağı',reviewed:'Taslak kontrol edildi',decision_confirmed:'Toplantı sonucu beyan edildi',signed_copy_recorded:'İmzalı nüsha referansı var',book_reference_recorded:'Defter referansı var'};
    var intents=[
      ['meeting_pack','Toplantı yapacağız','Çağrı, gündem, teslim çizelgesi, hazirun ve karar taslağı.','uiMeeting'],
      ['manager_election','Yönetici seçeceğiz','Seçim gündemi, aday ve dönem, gerçek sonuçlar, imza alanları.','uiElection'],
      ['house_rules','Bina kurallarını düzenleyeceğiz','Kullanım kuralları önerisi, görüşme ve karar hazırlığı.','shield']
    ];
    function context() {var plan=host.plan();return {tenantId:'demo-yonetir',buildingId:'cinar-park',role:host.state().role,actorName:host.actor(),planCode:plan.planCode,planVersion:plan.planVersion};}
    function allowed() {return roles.includes(host.state().role);}
    function canWrite() {var ctx=context();return ['admin','advisor'].includes(ctx.role)&&root.YonetirPlans.hasFeature(ctx.planCode,'documents.guided_preparation',ctx.planVersion);}
    function canApprove() {return canWrite()&&host.state().role==='admin';}
    function read() {
      try {var raw=localStorage.getItem(key), data=raw===null?domain.createSeed():JSON.parse(raw);domain.validateStore(data);loadedRaw=raw;storageError='';stale=false;return data;}
      catch(problem){storageError='Evrak kayıtları açılamadı. Önceki kayıtlar korundu. '+problem.message;return null;}
    }
    function records() {return domain.select(store,context()).documents;}
    function selected() {return records().find(function(record){return record.id===selectedId;})||null;}
    function statusLabel(record) {return record.decisionConfirmation&&!record.signedCopy&&!record.bookReference?'Toplantı sonucu beyan edildi':statusNames[record.status]||record.status;}
    function formKey(formId,record) {return record.id+':'+record.version+':'+formId;}
    function formValues(formId,record) {return formBuffers[formKey(formId,record)]||{};}
    function actionButton(label,name,id,primary,disabled) {return '<button type="button" class="btn'+(primary?' primary':'')+'" data-action="'+name+'"'+(id!==undefined?' data-id="'+h(id)+'"':'')+(disabled?' disabled':'')+'>'+h(label)+'</button>';}
    function field(label,name,value,attrs) {return '<label class="field">'+h(label)+'<input name="'+name+'" value="'+h(value==null?'':value)+'" '+(attrs||'maxlength="300"')+'></label>';}
    function area(label,name,value,attrs) {return '<label class="field">'+h(label)+'<textarea name="'+name+'" '+(attrs||'rows="4" maxlength="4000"')+'>'+h(value||'')+'</textarea></label>';}
    function choice(label,name,value,options) {return '<label class="field">'+h(label)+'<select name="'+name+'">'+options.map(function(option){return '<option value="'+h(option[0])+'"'+(value===option[0]?' selected':'')+'>'+h(option[1])+'</option>';}).join('')+'</select></label>';}
    function check(label,name,checked) {return '<label class="doc-checkbox"><input type="checkbox" name="'+name+'" value="true"'+(checked?' checked':'')+'><span>'+h(label)+'</span></label>';}
    function errors() {return '<div class="doc-error" data-doc-error role="alert" tabindex="-1"'+(error?'':' hidden')+'>'+h(error)+'</div>';}
    function lockedNotice() {
      if(canWrite())return '';
      var plan=context(), entitled=root.YonetirPlans.hasFeature(plan.planCode,'documents.guided_preparation',plan.planVersion);
      return '<div class="doc-notice">'+icon('uiLock',18)+'<div><strong>'+(!entitled?'Evrak hazırlığı güncel Pro / Premium kapsamındadır.':'Bu hesap evrakları inceleyebilir.')+'</strong><p>'+(!entitled?'Önceki evrakları ve çıktılarını incelemeye devam edebilirsiniz. Yönetici demo paket kapsamını güncelleyebilir.':'Hazırlığı yönetici veya danışman, karar ve fiziksel kayıt beyanlarını yönetici yapar.')+'</p>'+(!entitled?'<button class="btn" type="button" data-go="premium">Paket kapsamını incele</button>':'')+'</div></div>';
    }
    function introduction() {
      return '<section class="doc-hero"><span class="doc-kicker">PRO · EVRAK VE DEFTER</span><h2>Ne yapmanız gerektiğini bilin.<br>İmzalanacak evrakı birlikte hazırlayın.</h2><p>Binanın yönetim planını ve yapılacak işi kaydedin. Asistan eksik bilgileri gösterir; çağrı, gündem ve karar hazırlığını çıktı alınabilir bir pakete dönüştürür.</p><ol class="doc-steps"><li><b>1</b> Bilgileri tamamla</li><li><b>2</b> Taslağı kontrol et</li><li><b>3</b> Yazdır ve imzala</li><li><b>4</b> Defter izini kaydet</li></ol></section>';
    }
    function list() {
      var rows=records().slice().reverse();
      return '<section class="doc-panel"><div class="doc-section-head"><div><h2>Evrak dosyaları</h2><p>Hazırlık, gerçek toplantı sonucu ve fiziksel kayıt izleri.</p></div><span class="doc-count">'+rows.length+'</span></div>'+(rows.length?'<div class="doc-records">'+rows.map(function(record){return '<button type="button" class="doc-record" data-action="docSelect" data-id="'+h(record.id)+'"><span class="doc-icon">'+icon('file',20)+'</span><span><strong>'+h(record.title)+'</strong><small>'+h(record.fields.buildingName||'Bina bilgisi bekleniyor')+' · İçerik '+record.revision+'</small></span><span class="doc-status">'+h(statusLabel(record))+'</span>'+icon('chevron',16)+'</button>';}).join('')+'</div>':'<div class="doc-empty">'+icon('uiFolder',30)+'<h3>İlk evrak dosyanızı hazırlayın</h3><p>Yukarıdan yapılacak işi seçin. Bilmediğiniz alanları boş bırakıp hazırlığa devam edebilirsiniz.</p></div>')+'</section>';
    }
    function home() {
      return introduction()+lockedNotice()+'<div class="doc-intents">'+intents.map(function(intent){return '<button type="button" data-action="docNew" data-id="'+intent[0]+'"'+(!canWrite()?' disabled':'')+'><span class="doc-icon">'+icon(intent[3],22)+'</span><h3>'+h(intent[1])+'</h3><p>'+h(intent[2])+'</p><span class="doc-start">Hazırlığa başla '+icon('arrow',16)+'</span></button>';}).join('')+'</div>'+(editor?'<p class="doc-resume">Kaydedilmemiş formunuz bu oturumda duruyor. '+actionButton('Hazırlığa dön','docResume')+'</p>':'')+list();
    }
    function valuesFor(record,templateCode,source) {
      var f=record?record.fields:{}, out={title:record?record.title:'',templateCode:record?record.templateCode:templateCode,documentId:record?record.id:null,expectedVersion:record?record.version:null,sourceMeetingId:record?record.sourceMeetingId:'',planReviewed:f.planReviewed===true};
      stringFields.concat(dateFields).forEach(function(name){out[name]=f[name]||'';});
      out.meetingKind=f.meetingKind||'';out.actualMeetingRound=f.actualMeetingRound||'';
      out.agenda=(f.agenda||[]).join('\n');out.signers=(f.signers||[]).map(function(s){return s.name+' | '+s.capacity;}).join('\n');
      voteFields.forEach(function(name){out[name]=f.votes?String(f.votes[name]):'';});
      if(source){out.title=source.title;out.sourceMeetingId=source.id;out.firstMeetingOn=source.date||'';out.agenda=source.agenda||'';}
      return out;
    }
    function startEditor(record,templateCode,source) {
      var bufferKey=record?record.id+':'+record.version:'new:'+templateCode+(source?':'+source.id:'');
      editor=buffers[bufferKey]||(buffers[bufferKey]=valuesFor(record,templateCode,source));
      editor.bufferKey=bufferKey;pane='editor';error='';host.go('paperwork');
    }
    function editorPage() {
      if(!editor)return home();
      var v=editor, intent=intents.find(function(item){return item[0]===v.templateCode;});
      var actualOpen=!!(v.actualMeetingOn||v.minutesReference||v.actualMeetingRound);
      return lockedNotice()+'<section class="doc-panel"><div class="doc-section-head"><div><span class="doc-kicker">'+(v.documentId?'İÇERİK GÜNCELLEME':'YENİ HAZIRLIK')+'</span><h2>'+h(intent[1])+'</h2><p>Bilgilerinizden bir evrak paketi oluşur. Eksik alanlar taslak üzerinde açık kalır.</p></div>'+actionButton('Dosyalara dön','docHome')+'</div>'+(v.sourceMeetingId?'<p class="doc-inline-info">Mevcut toplantı taslağından başlatıldı. Toplantı kaydı ve defter referansı kendiliğinden değişmez.</p>':'')+'<form id="form-doc-editor" class="doc-form" novalidate><fieldset'+(!canWrite()?' disabled':'')+'><div class="doc-form-section"><h3><span>1</span> Binayı ve dayanağı tanıyalım</h3>'+field('Dosya başlığı (boşsa şablon adı kullanılır)','title',v.title,'maxlength="160"')+'<div class="doc-form-grid">'+field('Apartman / bina adı','buildingName',v.buildingName)+field('Çağıran / hazırlayan kişi','proposerName',v.proposerName)+'</div>'+area('Bina adresi','buildingAddress',v.buildingAddress,'rows="2" maxlength="1000"')+field('Yönetim planı tarihi, ilgili maddesi veya belge referansı','managementPlanReference',v.managementPlanReference,'maxlength="500" placeholder="Elinizde yoksa boş bırakın"')+check('Yönetim planını ve bu işlemle ilgili hükümlerini inceledim.','planReviewed',v.planReviewed)+'<p class="doc-help">Yönetim planı binaya özgüdür. Blok, toplu yapı veya temsilciler kurulunda karar verecek organ ve özel nisap ayrıca belirlenir.</p></div><div class="doc-form-section"><h3><span>2</span> Toplantı hazırlığı</h3>'+choice('Toplantı türü','meetingKind',v.meetingKind,[['','Henüz belirlenmedi'],['ordinary','Olağan toplantı'],['extraordinary','Olağanüstü toplantı']])+'<div class="doc-form-grid">'+field('Birinci toplantı tarihi','firstMeetingOn',v.firstMeetingOn,'type="date"')+field('Birinci toplantı saati','firstMeetingTime',v.firstMeetingTime,'type="time"')+'</div>'+field('Birinci toplantı yeri','venue',v.venue)+'<div class="doc-form-grid">'+field('İkinci toplantı tarihi','secondMeetingOn',v.secondMeetingOn,'type="date"')+field('İkinci toplantı saati','secondMeetingTime',v.secondMeetingTime,'type="time"')+'</div>'+field('İkinci toplantı yeri','secondVenue',v.secondVenue)+'<p class="doc-help">İlk çağrıda ikinci toplantı da belirtilir; iki toplantı arası 7–15 gündür. İkinci toplantı özel karar nisaplarını kaldırmaz.</p>'+field('Çağrı hazırlık / planlanan bildirim tarihi','noticeOn',v.noticeOn,'type="date"')+area('Olağanüstü toplantı ise önemli sebep','extraordinaryReason',v.extraordinaryReason,'rows="2" maxlength="2000"')+'<p class="doc-help">Olağanüstü çağrıda KMK m.29’daki en az 15 gün ve çağrı usulü ayrıca izlenir. Bu tarih girişi teslim veya tebliğ kanıtı değildir.</p>'+area('Gündem (her satıra bir madde)','agenda',v.agenda,'rows="5" maxlength="8000" placeholder="Örn. Yönetici seçiminin görüşülmesi"')+'</div>'+(v.templateCode==='manager_election'?'<div class="doc-form-section"><h3><span>3</span> Seçim önerisi</h3>'+field('Aday / önerilen yönetici','candidateName',v.candidateName)+'<div class="doc-form-grid">'+field('Önerilen görev başlangıcı','termStartOn',v.termStartOn,'type="date"')+field('Önerilen görev sonu','termEndOn',v.termEndOn,'type="date"')+'</div><p class="doc-help">Tek yönetici için hazırlık. Üç kişilik kurul ve toplu yapı organı ayrıca değerlendirilir. Seçimde sayı ve arsa payı çoğunluğu birlikte kontrol edilir.</p></div>':'')+'<div class="doc-form-section"><h3>'+(v.templateCode==='house_rules'?'Görüşülecek kullanım kuralları':'Karar metni hazırlığı')+'</h3>'+area(v.templateCode==='house_rules'?'Kural önerileri ve gerekçeleri':'Karar taslağı / gerçek toplantıdan sonra alınan karar metni','decisionText',v.decisionText,'rows="6" maxlength="12000" placeholder="Kararı toplantıdan önce alınmış gibi yazmayın. Gerçek sonuçlar ayrıca teyit edilir."')+(v.templateCode==='house_rules'?'<p class="doc-help">Bu belge kullanım kuralları önerisidir. Tapuda kayıtlı yönetim planını kendiliğinden değiştirmez; sessiz saat gibi tercihler kanuni zorunlulukmuş gibi eklenmez.</p>':'')+area('Bilinen katılımcı / imzacı bilgileri (isteğe bağlı, her satır: Ad soyad | sıfat / temsil)','signers',v.signers,'rows="3" maxlength="8000" placeholder="Ad Soyad | Kat maliki / temsilci — bölüm bilgisi"')+'<p class="doc-help">İsim yazmak katılım, vekâlet veya imza doğrulaması değildir. Boş imza satırları çıktıda bulunur.</p></div><details class="doc-form-section"'+(actualOpen?' open':'')+'><summary>Toplantı gerçekleştikten sonra: gerçek sonuçları gir</summary><p class="doc-help">Bu alanları toplantıdan sonra doldurun. Kaydetmek, sonucu teyit etmek ve imzalı nüsha kaydetmek ayrı işlemlerdir.</p><div class="doc-form-grid">'+field('Gerçekleşen toplantı tarihi','actualMeetingOn',v.actualMeetingOn,'type="date"')+choice('Hangi toplantı gerçekleşti?','actualMeetingRound',v.actualMeetingRound,[['','Henüz gerçekleşmedi / belirtilmedi'],['first','Birinci toplantı'],['second','İkinci toplantı']])+'</div><div class="doc-form-grid">'+field('Gerçek toplantı tutanağı referansı','minutesReference',v.minutesReference)+field('Karar numarası','decisionNumber',v.decisionNumber)+'</div><div class="doc-form-grid">'+voteFields.map(function(name,i){return field(['Toplam oy hakkı (kontrol edilmiş)','Katılanların oy sayısı','Kabul oyu','Ret oyu','Çekimser oy'][i],name,v[name],'inputmode="numeric" maxlength="6"');}).join('')+'</div><p class="doc-help">Kişi, malik, bölüm ve oy sayısı aynı değildir. Temsil sınırları ve arsa payları ayrıca kontrol edilir; bu form nisap geçerliliği hesaplamaz.</p></details>'+errors()+'<div class="doc-form-footer"><p>'+(v.documentId?'İçerik değişince önceki kontrol, sonuç beyanı, imza ve defter izleri eski sürümde kalır. Yeni içerik yeniden kontrol edilir.':'Eksik alanlarla taslak kaydedebilirsiniz. Asistan sıradaki hazırlık adımını gösterecek.')+'</p><button type="submit" class="btn primary">'+(v.documentId?'Yeni içerik sürümünü kaydet':'Evrak taslağını hazırla')+' '+icon('arrow',16)+'</button></div></fieldset></form></section>';
    }
    function guidance(record) {
      var ready=domain.readiness(record);
      return '<section class="doc-panel doc-guidance"><h3>'+icon('checklist',20)+' Sıradaki hazırlık</h3>'+(ready.missingFields.length?'<p>Kontrolden önce tamamlanacak bilgiler:</p><ul>'+ready.missingFields.map(function(item){return '<li>'+h(item.label)+'</li>';}).join('')+'</ul>':'<p>Şablonun temel alanları tamam. Yönetici taslağı ve dayanaklarını kontrol edebilir.</p>')+(ready.warnings.length?'<details open><summary>Bu dosyada dikkat edilecekler</summary><ul>'+ready.warnings.map(function(item){return '<li>'+h(item.message)+'</li>';}).join('')+'</ul></details>':'')+'<p class="doc-help">Kaynak: 634 sayılı KMK m.28–36. Kontrol tarihi: 10 Aralık 2026. Hukuki geçerlilik ve belge gerçekliği otomatik değerlendirilmez.</p></section>';
    }
    function reviewForms(record) {
      if(!canApprove())return '';
      var ready=domain.readiness(record), content='';
      var review=formValues('form-doc-review',record), confirmation=formValues('form-doc-confirm',record), signed=formValues('form-doc-signed',record), book=formValues('form-doc-book',record);
      if(!record.review)content+='<form id="form-doc-review" class="doc-panel doc-form" novalidate><h3>Yönetici taslak kontrolü</h3>'+check('Bu içerik sürümündeki bilgileri ve belgenin taslak niteliğini kontrol ettim.','acknowledgeDraft',review.acknowledgeDraft==='true')+errors()+'<button type="submit" class="btn"'+(!ready.canReview?' disabled':'')+'>Taslak kontrolünü kaydet</button></form>';
      if(record.review&&!record.decisionConfirmation)content+='<form id="form-doc-confirm" class="doc-panel doc-form" novalidate><h3>Gerçek toplantı sonucunu teyit et</h3>'+(!ready.canConfirmDecision?'<p>Önce içeriği düzenleyip şu gerçek bilgileri girin:</p><ul>'+ready.decisionMissingFields.map(function(item){return '<li>'+h(item.label)+'</li>';}).join('')+'</ul>':'')+check('Toplantı gerçekleşti. Karar metni ve girilen sonuçları gerçek tutanakla karşılaştırdım.','acknowledgeActualDecision',confirmation.acknowledgeActualDecision==='true')+'<p class="doc-help">Bu beyan imza, nisap, geçerlilik veya defter işlemi doğrulaması değildir.</p>'+errors()+'<button type="submit" class="btn"'+(!ready.canConfirmDecision?' disabled':'')+'>Toplantı sonucu beyanını kaydet</button></form>';
      if(record.decisionConfirmation&&!record.signedCopy)content+='<form id="form-doc-signed" class="doc-panel doc-form" novalidate><h3>İmzalı karar nüshasını kayda bağla</h3>'+field('İmzalı nüshanın dosya / arşiv referansı','reference',signed.reference||'','maxlength="500" placeholder="Örn. Fiziksel arşiv 2026 / 12 / 03"')+field('İmza tarihi','signedOn',signed.signedOn||'','type="date"')+check('Gerçek imzalı nüsha referansını kaydediyorum; sistem imzaları doğrulamıyor.','acknowledgeEvidenceOnly',signed.acknowledgeEvidenceOnly==='true')+'<p class="doc-help">Bu demoda dosya yüklenmez. İmzalı nüshanın nerede saklandığını belirten referans tutulur.</p>'+errors()+'<button type="submit" class="btn">İmzalı nüsha referansını kaydet</button></form>';
      if(record.signedCopy&&!record.bookReference)content+='<form id="form-doc-book" class="doc-panel doc-form" novalidate><h3>Karar defterine işleme izini kaydet</h3>'+field('Noter tasdikli defter numarası / tanımı','bookNumber',book.bookNumber||'','maxlength="100"')+'<div class="doc-form-grid">'+field('Sayfa numarası','pageNumber',book.pageNumber||'','maxlength="50"')+field('Defterdeki karar numarası','bookDecisionNumber',book.bookDecisionNumber===undefined?record.fields.decisionNumber:book.bookDecisionNumber,'maxlength="100"')+'</div>'+field('Deftere işleme tarihi','entryOn',book.entryOn||'','type="date"')+check('Fiziksel defterdeki kaydın referansını bildiriyorum; bu giriş noter veya imza doğrulaması değildir.','acknowledgeEvidenceOnly',book.acknowledgeEvidenceOnly==='true')+errors()+'<button type="submit" class="btn">Defter referansını kaydet</button></form>';
      return content;
    }
    function evidence(record) {
      return '<section class="doc-panel"><h3>İmza ve defter izi</h3><dl class="doc-evidence">'+[
        ['Taslak kontrolü',record.review?'Bu içerik için yönetici kontrolü kaydedildi.':'Yönetici kontrolü bekleniyor.'],
        ['Gerçek toplantı sonucu',record.decisionConfirmation?'Kullanıcı beyanı kaydedildi.':'Henüz teyit edilmedi; karar çıktısı taslaktır.'],
        ['İmzalı nüsha',record.signedCopy?record.signedCopy.reference:'Gerçek imzalı nüsha referansı bekleniyor.'],
        ['Karar defteri',record.bookReference?record.bookReference.reference:'Fiziksel defter, sayfa ve karar bilgisi bekleniyor.']
      ].map(function(item){return '<div><dt>'+h(item[0])+'</dt><dd>'+h(item[1])+'</dd></div>';}).join('')+'</dl><p class="doc-help">Çıktı almak imza veya defter işlemini tamamlamaz. Numaralı ve noter tasdikli defter, imzalar ve kapanış işlemi ayrıca takip edilir. Kullanılan defter için çıktı / ek usulünü noterle teyit edin.</p></section>';
    }
    function historyPanel(record) {
      var items=record.history||[];
      return '<details class="doc-panel doc-history"><summary>Önceki sürümler ve işlem izleri ('+items.length+')</summary><p class="doc-help">Önceki kayıtlar korunur. Bu tarayıcı geçmişi, sunucu üzerinde doğrulanan denetim kaydı değildir.</p><ol>'+items.map(function(item,index){var snapshot=item.snapshot||item.record||item;return '<li><span><strong>Kayıt '+h(snapshot.version||index+1)+' · İçerik '+h(snapshot.revision||'—')+'</strong><small>'+h(item.action||item.type||snapshot.status||'Önceki kayıt')+'</small></span>'+actionButton('Nüshayı incele','docHistory',String(index))+'</li>';}).join('')+'</ol></details>';
    }
    function detail() {
      var record=selected();if(!record){pane='home';return home();}
      return lockedNotice()+'<section class="doc-panel doc-detail-head"><div><span class="doc-kicker">'+h(statusLabel(record))+'</span><h2>'+h(record.title)+'</h2><p>'+h(record.fields.buildingName||'Bina adı bekleniyor')+' · İçerik sürümü '+record.revision+' · Kayıt '+record.version+'</p></div><div class="doc-actions">'+actionButton('Çıktıyı incele','docPreview',record.id,true)+(canWrite()?actionButton('İçeriği düzenle','docEdit',record.id)+actionButton('Kurul gündemine al','voteFromDocument',record.id):'')+actionButton('Dosyalar','docHome')+'</div></section><div class="doc-detail-grid"><div>'+guidance(record)+reviewForms(record)+'</div><div>'+evidence(record)+historyPanel(record)+'</div></div>';
    }
    function preview() {
      if(!previewRecord)return detail();
      var output=templates.render(previewRecord,{section:previewSection,includeInstructions:true});
      var sectionOptions=[['all','Tüm evrak paketi']].concat(output.sections.map(function(section){return [section.id,section.title];}));
      // A full render provides the complete section picker even while one attachment is selected.
      if(previewSection!=='all')sectionOptions=[['all','Tüm evrak paketi']].concat(templates.render(previewRecord,{section:'all',includeInstructions:true}).sections.map(function(section){return [section.id,section.title];}));
      return '<section class="doc-panel"><div class="doc-section-head"><div><span class="doc-kicker">A4 ÇIKTI ÖNİZLEMESİ</span><h2>'+h(previewRecord.title)+'</h2><p>İçerik '+previewRecord.revision+' · '+(output.draft?'Karar taslağı':'Kullanıcı beyanına dayalı toplantı kaydı')+'</p></div><div class="doc-actions">'+actionButton('Yazdır / PDF olarak kaydet','docPrint',undefined,true,stale)+actionButton('Dosyaya dön','docBack')+'</div></div>'+choice('Yazdırılacak bölüm','docSection',previewSection,sectionOptions)+'<p class="doc-help">Hazirun imzası ile karar metni imzası ayrı tutulur. Yazdırma penceresini kapatmak dosyanın durumunu değiştirmez.</p>'+errors()+'<iframe class="doc-preview-frame" id="doc-preview-frame" title="Evrak A4 çıktı önizlemesi" sandbox="allow-same-origin allow-modals" srcdoc="'+h(output.html)+'"></iframe></section>';
    }
    function page() {
      if(!allowed())return '';
      var header=host.helpers.title('YÖNETİR PRO','Evrak ve defter asistanı','Binaya uygun hazırlık, imzalanabilir evrak ve karar defteri takibi.');
      if(!store||storageError)return header+'<div class="doc-error" role="alert">'+h(storageError)+'</div>'+actionButton('Kayıtları yeniden oku','docReload');
      try{return '<div class="doc-workspace">'+header+(stale?'<div class="doc-error" role="alert">Kayıtlar başka bir sekmede değişti. Formunuz korundu; yeni işlemden önce kayıtları yeniden okuyun. '+actionButton('Güncel kayıtları oku','docReload')+'</div>':'')+(pane==='editor'?editorPage():pane==='detail'?detail():pane==='preview'?preview():home())+'<p class="doc-demo-note">Bu önizleme kontrollü şablonlarla çalışır. Canlı AI ve yönetim planı dosya analizi henüz bağlı değildir. Evraklar bu tarayıcıda saklanır.</p></div>';}
      catch(problem){return header+'<div class="doc-error" role="alert">'+h(problem.message)+'</div>';}
    }
    function capture(formNode) {
      if(!allowed()||!formNode)return;
      if(formNode.id!=='form-doc-editor'){
        var record=selected();if(record)formBuffers[formKey(formNode.id,record)]=Object.fromEntries(new FormData(formNode));
        return;
      }
      if(!editor)return;
      var data=Object.fromEntries(new FormData(formNode));
      Object.keys(editor).forEach(function(name){if(Object.hasOwn(data,name))editor[name]=data[name];});
      editor.planReviewed=data.planReviewed==='true';
      error='';var region=formNode.querySelector('[data-doc-error]');if(region){region.hidden=true;region.textContent='';}
    }
    function lines(value) {return String(value||'').split(/\r?\n/).map(function(line){return line.trim();}).filter(Boolean);}
    function editorFields() {
      var fields={};stringFields.forEach(function(name){fields[name]=editor[name]||'';});dateFields.forEach(function(name){fields[name]=editor[name]||null;});
      fields.meetingKind=editor.meetingKind||null;fields.actualMeetingRound=editor.actualMeetingRound||null;fields.planReviewed=editor.planReviewed===true;fields.agenda=lines(editor.agenda);
      fields.signers=lines(editor.signers).map(function(line){var parts=line.split('|');if(parts.length!==2||!parts[0].trim()||!parts[1].trim())throw new Error('İmzacıları her satıra Ad Soyad | sıfat / temsil şeklinde yazın.');return {name:parts[0].trim(),capacity:parts[1].trim()};});
      fields.votes=null;
      if(voteFields.some(function(name){return String(editor[name]||'').trim()!=='';})){fields.votes={};voteFields.forEach(function(name){var raw=String(editor[name]||'').trim();if(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw)))throw new Error('Oy bilgileri giriliyorsa beş alanı da sıfır veya pozitif tam sayı olarak doldurun.');fields.votes[name]=Number(raw);});}
      return fields;
    }
    function commit(command) {
      var raw=localStorage.getItem(key);
      if(stale||raw!==loadedRaw){stale=true;throw new Error('Kayıtlar değişti. Formunuz korunuyor; güncel kayıtları okuyup dosyayı yeniden açın.');}
      if(raw!==null)domain.validateStore(JSON.parse(raw));
      var next=domain.apply(store,context(),command), serialized=JSON.stringify(next);
      localStorage.setItem(key,serialized);
      loadedRaw=serialized;
      if(command.type==='document.create'){var oldIds=store.documents.map(function(record){return record.id;});selectedId=next.documents.find(function(record){return !oldIds.includes(record.id);}).id;}
      store=next;error='';pane='detail';previewRecord=null;host.go('paperwork');host.toast('Evrak kaydı bu tarayıcıda saklandı.');
    }
    function report(problem,formId) {
      error=['QuotaExceededError','SecurityError'].includes(problem.name)?'Tarayıcı kaydı saklayamadı. İşlem kaydedilmedi; formdaki bilgiler korunuyor.':problem.message;
      var formNode=formId?document.getElementById(formId):null, region=formNode?formNode.querySelector('[data-doc-error]'):document.querySelector('[data-doc-error]');
      if(region){
        region.hidden=false;region.textContent=error;
        if(stale){var reload=document.createElement('button');reload.type='button';reload.className='btn';reload.dataset.action='docReload';reload.textContent='Güncel kayıtları oku';region.append(document.createElement('br'),reload);}
        region.focus();
      }else host.toast(error);
    }
    function submit(formId,input) {
      if(!allowed()||!canWrite()||!store||storageError)return;
      try{
        var command;
        if(formId==='form-doc-editor'){
          capture(document.getElementById(formId));
          command={type:editor.documentId?'document.edit':'document.create',fields:editorFields(),sourceMeetingId:editor.sourceMeetingId||''};
          if(editor.title.trim())command.title=editor.title;
          if(editor.documentId){command.documentId=editor.documentId;command.expectedVersion=editor.expectedVersion;}
          else command.templateCode=editor.templateCode;
          var savedBufferKey=editor.bufferKey;commit(command);delete buffers[savedBufferKey];editor=null;return;
        }
        var types={'form-doc-review':'document.review','form-doc-confirm':'document.confirm_decision','form-doc-signed':'document.signed_copy','form-doc-book':'document.book_reference'};
        if(!Object.hasOwn(types,formId)||!canApprove())return;
        var record=selected();if(!record)return;
        command={type:types[formId],documentId:record.id,expectedVersion:record.version};
        if(formId==='form-doc-review')command.acknowledgeDraft=input.acknowledgeDraft==='true';
        if(formId==='form-doc-confirm')command.acknowledgeActualDecision=input.acknowledgeActualDecision==='true';
        if(formId==='form-doc-signed'){command.reference=input.reference;command.signedOn=input.signedOn;command.acknowledgeEvidenceOnly=input.acknowledgeEvidenceOnly==='true';}
        if(formId==='form-doc-book'){
          if(!input.bookNumber.trim()||!input.pageNumber.trim()||!input.bookDecisionNumber.trim())throw new Error('Defter, sayfa ve karar numarasını ayrı ayrı doldurun.');
          command.reference='Defter: '+input.bookNumber.trim()+' · Sayfa: '+input.pageNumber.trim()+' · Karar: '+input.bookDecisionNumber.trim();command.entryOn=input.entryOn;command.acknowledgeEvidenceOnly=input.acknowledgeEvidenceOnly==='true';
        }
        commit(command);
      }catch(problem){report(problem,formId);}
    }
    function action(name,id) {
      if(!allowed())return;
      try{
        if(name==='docReload'){store=read();error='';if(pane==='editor'&&editor&&editor.documentId){selectedId=editor.documentId;pane='detail';}else if(pane!=='editor')pane='home';previewRecord=null;host.render();return;}
        if(!store||storageError)return;
        if(['docNew','docFromMeeting','docEdit'].includes(name)&&!canWrite()){pane='home';host.go('paperwork');host.toast('Yeni evrak hazırlığı için güncel Pro / Premium kapsamı ve hazırlama rolü gerekli.');return;}
        if(name==='docHome'){pane='home';error='';host.go('paperwork');return;}
        if(name==='docResume'&&editor){pane='editor';host.go('paperwork');return;}
        if(name==='docNew'&&canWrite()&&intents.some(function(intent){return intent[0]===id;})){startEditor(null,id);return;}
        if(name==='docFromMeeting'&&canWrite()){var meeting=host.meeting(id);if(meeting)startEditor(null,'meeting_pack',meeting);return;}
        if(name==='docSelect'){if(!records().some(function(record){return record.id===id;}))return;selectedId=id;pane='detail';error='';host.go('paperwork');return;}
        if(name==='docEdit'&&canWrite()){selectedId=id;var record=selected();if(record)startEditor(record);return;}
        if(name==='docBack'){pane='detail';error='';host.go('paperwork');return;}
        if(name==='docPreview'){selectedId=id;previewRecord=selected();previewSection='all';pane='preview';error='';host.go('paperwork');return;}
        if(name==='docHistory'){var current=selected(), item=current&&(current.history||[])[Number(id)];if(!item)return;previewRecord=Object.assign({},current,item.snapshot||item.record||item,{history:[]});previewSection='all';pane='preview';error='';host.go('paperwork');return;}
        if(name==='docPrint'){
          if(stale)throw new Error('Çıktı öncesinde güncel kayıtları okuyun.');
          var frame=document.getElementById('doc-preview-frame');
          if(!frame||!frame.contentDocument||frame.contentDocument.readyState!=='complete'||!frame.contentDocument.styleSheets.length)throw new Error('Çıktı görünümü yükleniyor. Birkaç saniye sonra tekrar deneyin.');
          frame.contentWindow.focus();frame.contentWindow.print();host.toast('Yazdırma penceresi açıldı. İmza ve defter durumu değişmedi.');return;
        }
      }catch(problem){report(problem);}
    }
    function change(name,value) {
      if(!allowed())return;
      if(name==='docSection'&&pane==='preview'){previewSection=value;host.render();}
    }
    function proposalSource(id){if(!allowed()||!canWrite()||!store||storageError||stale)return null;var record=records().find(function(item){return item.id===id;});if(!record)return null;return {title:record.title,description:record.fields.decisionText||(record.fields.agenda||[]).join('\n'),source:{type:'document',id:record.id,title:record.title,version:record.version}};}
    function resetSession(){editor=null;buffers={};formBuffers={};selectedId=null;previewRecord=null;pane='home';error='';if(stale)store=read();}
    root.addEventListener('storage',function(event){
      if(event.key!==key&&event.key!==null)return;
      if(pane==='editor'||pane==='preview'||document.querySelector('form[id^="form-doc-"]')){stale=true;if(host.state().page==='paperwork')host.toast('Evrak kayıtları başka sekmede değişti. Formunuz korundu.');return;}
      store=read();if(host.state().page==='paperwork')host.render();
    });
    return {page:page,action:action,submit:submit,capture:capture,change:change,proposalSource:proposalSource,resetSession:resetSession};
  }
  root.YonetirDocumentController={create:create};
})(window);
