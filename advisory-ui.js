/* PIST Yönetir: consulting and legal coordination workflow preview. */
(function (root) {
  'use strict';

  function create(helpers) {
    var h = helpers.esc, icon = helpers.icon, date = helpers.dateTR;
    var domain = root.YonetirAdvisory, plans = root.YonetirPlans;
    function included(ctx,feature) {return plans.hasFeature(ctx.planCode,feature || 'advisory.case_management',ctx.planVersion);}
    var stages = {intake:'Dosya açıldı',reconciliation:'Kayıt kontrolü',reminder:'Ödeme iletişimi taslağı',legal_review:'Avukat incelemesi',notice:'İhtar / tebligat kaydı',enforcement:'İcra / dava takibi',outcome:'Sonuçlandırma',closed:'Dosya kapatıldı'};
    var externalKinds = {noter_ihtar:'Noter ihtarı',resmi_tebligat:'Resmî tebligat',icra:'İcra dosyası',dava:'Dava dosyası'};
    var roleNames = {admin:'Yönetici',advisor:'Danışman',lawyer:'Avukat'};

    function money(cents) {
      var amount = Math.abs(cents || 0);
      return (cents < 0 ? '−' : '') + Math.floor(amount / 100).toLocaleString('tr-TR') + ',' + String(amount % 100).padStart(2,'0') + ' ₺';
    }
    function decimal(cents) {
      var amount = Math.abs(cents || 0);
      return (cents < 0 ? '-' : '') + Math.floor(amount / 100) + ',' + String(amount % 100).padStart(2,'0');
    }
    function time(value) {
      if (!value) return '—';
      return new Date(value).toLocaleString('tr-TR',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Istanbul'});
    }
    function today() {
      var parts = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
      var values = Object.fromEntries(parts.map(function (part) {return [part.type,part.value];}));
      return values.year + '-' + values.month + '-' + values.day;
    }
    function button(label,action,id,primary,symbol) {
      return '<button type="button" class="btn ' + (primary ? 'primary' : '') + '" data-action="' + action + '"' + (id ? ' data-id="' + h(id) + '"' : '') + '>' + (symbol ? icon(symbol,15) : '') + h(label) + '</button>';
    }
    function badge(text,tone) {return '<span class="svc-badge ' + (tone || '') + '">' + h(text) + '</span>';}
    function stageBadge(item) {return badge(stages[item.stage] || item.stage,item.stage === 'closed' ? 'success' : ['legal_review','notice','enforcement'].includes(item.stage) ? 'legal' : '');}
    function hasLegalHistory(item) {return !!item.legalRequestedAt || !!(item.externalRecords || []).length;}
    function legalReady(item) {return item.legalScopeApproved && item.legalReview && ['notice','enforcement'].includes(item.legalReview.route);}
    function actions(item,ctx) {
      if (!included(ctx) || item.stage === 'closed') return [];
      var list = [], role = ctx.role, stage = item.stage, debt = item.topic === 'debt';
      if (role === 'advisor' && ['intake','reconciliation','reminder'].includes(stage)) list.push(['Kontrolü ' + (item.reviewedAt ? 'güncelle' : 'tamamla'),'svcReview','uiAudit']);
      if (role === 'advisor' && debt && item.balanceCents > 0 && item.reviewedAt && ['reconciliation','reminder'].includes(stage)) list.push([item.reminderDraft ? 'Taslağı düzenle' : 'Ödeme iletişimi taslağı','svcReminder','message']);
      if (['advisor','lawyer'].includes(role) && item.reviewedAt && !['closed','outcome'].includes(stage)) list.push([item.costProposal ? 'Masraf önerisini güncelle' : 'Masraf önerisi oluştur','svcCost','uiBudget']);
      if (role === 'admin' && item.reviewedAt && item.costProposal && !item.legalScopeApproved && ['reconciliation','reminder','legal_review','notice','enforcement'].includes(stage) && (!debt || item.balanceCents > 0)) list.unshift(['Kapsam ve bütçeyi onayla','svcApprove','check']);
      if (role === 'lawyer' && item.legalScopeApproved && ['legal_review','notice','enforcement'].includes(stage)) list.unshift([item.legalReview ? 'Hukuki incelemeyi güncelle' : 'Hukuki inceleme yap','svcLegal','uiScales']);
      if (role === 'lawyer' && legalReady(item) && ['legal_review','notice','enforcement'].includes(stage)) list.push(['Dış işlem referansı ekle','svcExternal','uiLink']);
      if (role === 'admin' && debt && item.balanceCents > 0) list.push(['Tahsilat kaydı ekle','svcPayment','wallet']);
      if (['advisor','lawyer'].includes(role)) list.push(['Takip notu ekle','svcNote','pen']);
      if ((!debt || item.balanceCents === 0) && role === (hasLegalHistory(item) ? 'lawyer' : 'advisor')) list.unshift(['Dosyayı sonuçlandır','svcClose','uiArchive']);
      return list;
    }
    function nextStep(item) {
      if (item.stage === 'closed') return {owner:'Dosya arşivi',text:'Sonuç ve önceki işlem kayıtları incelemeye açık.'};
      if (item.stage === 'outcome') return {owner:hasLegalHistory(item) ? 'Avukat' : 'Danışman',text:'Sonuç notunu hazırlayın ve dosyayı sonuçlandırın.'};
      if (item.legalReview && item.legalReview.route === 'return') return {owner:'Danışman',text:'Avukatın inceleme notuna göre eksikleri giderin ve kapsamı yeniden hazırlayın.'};
      if (item.costProposal && !item.legalScopeApproved) return {owner:'Yönetici',text:'Masraf önerisini ve hukuki inceleme kapsamını değerlendirin.'};
      if (item.legalScopeApproved && !item.legalReview) return {owner:'Avukat',text:'Yetki, hesap dayanağı ve dosya belgelerini inceleyin; izlenecek yolu belirleyin.'};
      if (legalReady(item)) return {owner:'Avukat',text:'Yetkili kişi tarafından yürütülen dış işlemin referansını ve tarihini dosyaya ekleyin.'};
      if (item.reminderDraft) return {owner:'Yönetici / danışman',text:'Ödeme durumunu kontrol edin; gerekirse masraf önerisini yönetici değerlendirmesine hazırlayın.'};
      if (item.reviewedAt && item.topic === 'debt') return {owner:'Danışman',text:'Kontrol edilen hesap kaydı için ödeme iletişimi taslağını hazırlayın.'};
      return {owner:'Danışman',text:item.topic === 'debt' ? 'Yönetim yetkisini, hesap ekstresini ve ödeme kayıtlarını kontrol edin.' : 'Danışmanlık konusunu, yönetim yetkisini ve gerekli belgeleri inceleyin.'};
    }
    function scopeCard(ctx) {
      var plan=plans.getPlan(ctx.planCode,ctx.planVersion), available=included(ctx);
      var catalog=plans.listPlans(ctx.planVersion);
      var rows=[['Mali kayıt ve denetçi erişimi','audit.evidence_access'],['Atanmış danışman','advisory.assigned_advisor'],['Ödeme takibi ve bildirim koordinasyonu','collections.operational_followup'],['Avukata aktarım ve hukuk takibi','legal.case_handoff'],['Aylık mali kontrol','audit.monthly_control']];
      return '<section class="svc-scope"><div class="svc-scope-copy"><span class="svc-kicker">' + h(plan.displayName.toLocaleUpperCase('tr-TR')) + '</span><h2>Yönetim Danışmanlığı<br>ve Süreç Takibi</h2><p>Yönetici, danışman ve avukatın sorumlulukları aynı dosyada. Her aşamanın dayanağı, onayı ve sıradaki işi görünür.</p><div class="svc-scope-tags"><span>Danışman takibi</span><span>Yönetici onayı</span><span>Avukat incelemesi</span></div></div><div class="svc-scope-price"><span>' + (plan.unitAmountCents === null ? 'Hizmet kapsamına göre' : 'Bağımsız bölüm / ay') + '</span><strong>' + (plan.unitAmountCents === null ? 'Özel teklif' : money(plan.unitAmountCents)) + '</strong><p>Avukatlık ve dış işlem giderleri yönetici onaylı ayrı masraf bütçesiyle takip edilir. Vergi niteliği sözleşmede belirlenir.</p><button type="button" class="btn" data-go="premium">Paket hesabı ve kontroller ' + icon('arrow',15) + '</button></div></section>' +
        '<details class="svc-packages"><summary><span>' + icon('uiLayers',18) + ' Paket kapsamını karşılaştır</span><span>Temel · Premium · Kurumsal ' + icon('chevron',16) + '</span></summary><div class="svc-package-table"><table><caption>Paket başına yönetim hizmeti kapsamı</caption><thead><tr><th scope="col">Hizmet</th>' + catalog.map(function(p){return '<th scope="col">' + h(p.name) + '<small>' + (p.unitAmountCents === null ? 'Özel kapsam' : money(p.unitAmountCents) + ' / bölüm / ay') + '</small></th>';}).join('') + '</tr></thead><tbody>' + rows.map(function(row){return '<tr><th scope="row">' + h(row[0]) + '</th>' + catalog.map(function(p){return '<td>' + (plans.hasFeature(p.code,row[1],p.version) ? 'Dahil' : 'Premium kapsamında') + '</td>';}).join('') + '</tr>';}).join('') + '<tr><th scope="row">Avukatlık, noter, tebligat ve harçlar</th><td>Ayrı kapsam</td><td>Onaylı ayrı masraf</td><td>Onaylı ayrı masraf</td></tr></tbody></table></div><p>Kapsam sürümü ' + h(plan.version) + '. Premium 250 TL danışmanlık, ödeme takibi, hukuk koordinasyonu ve aylık mali kontrolü içerir. Ekip ve saha kapasitesi sözleşmede tanımlanır.</p></details>' +
        (!available ? '<div class="svc-plan-notice">' + icon('uiLock',18) + '<span>Seçili paket: <strong>' + h(plan.name) + '</strong>. Önceki dosyalar incelemeye açıktır. Yeni danışmanlık işlemleri için Premium kapsamı gerekir.</span></div>' : '');
    }
    function metrics(summary) {
      return '<div class="svc-metrics">' + [
        ['Açık dosya',summary.openCount,'Danışmanlık ve ödeme takibi','uiFolder'],
        ['Kalan dosya borcu',money(summary.totalBalanceCents),'Örnek ödeme kayıtlarına göre','uiCalculator'],
        ['Yönetici değerlendirmesi',summary.pendingApproval,'Kapsam / masraf onayı bekliyor','clock'],
        ['Hukuki süreç',summary.legalCount,'Avukatla takip edilen dosyalar','uiScales']
      ].map(function (m) {return '<div class="svc-metric"><span>' + h(m[0]) + icon(m[3],17) + '</span><strong>' + h(m[1]) + '</strong><small>' + h(m[2]) + '</small></div>';}).join('') + '</div>';
    }
    function progress(item) {
      var current = item.stage === 'intake' ? 0 : ['reconciliation','reminder'].includes(item.stage) ? (item.topic === 'debt' ? 1 : 0) : ['legal_review','notice','enforcement'].includes(item.stage) ? 2 : 3;
      var visited = [true,item.topic === 'debt' && (!!item.reviewedAt || !!(item.payments || []).length),hasLegalHistory(item),['outcome','closed'].includes(item.stage)];
      return '<ol class="svc-progress" aria-label="Dosya aşamaları">' + ['Yönetim hazırlığı','Mali takip','Hukuki süreç','Sonuç'].map(function (label,index) {
        var state = item.stage === 'closed' || index < current ? (visited[index] ? 'complete' : 'skipped') : index === current ? 'current' : 'pending';
        return '<li class="' + state + '"' + (state === 'current' ? ' aria-current="step"' : '') + '><span aria-hidden="true">' + (state === 'complete' ? icon('check',14) : state === 'skipped' ? '—' : String(index + 1).padStart(2,'0')) + '</span><strong>' + label + '</strong><small>' + (state === 'complete' ? 'Geçilen aşama' : state === 'current' ? 'Mevcut aşama' : state === 'skipped' ? 'Bu dosyada yok' : 'Gerektiğinde') + '</small></li>';
      }).join('') + '</ol>';
    }
    function casePicker(cases,selected) {
      return '<label class="svc-mobile-picker">İncelenen dosya<select id="advisory-case">' + cases.map(function (item) {return '<option value="' + h(item.id) + '"' + (item.id === selected.id ? ' selected' : '') + '>' + h(item.unit) + ' · ' + h(item.title) + '</option>';}).join('') + '</select></label><aside class="svc-case-list" aria-label="Danışmanlık dosyaları"><div class="svc-list-heading"><h2>Dosyalar</h2><span>' + cases.length + '</span></div>' + cases.map(function (item) {
        return '<button type="button" class="svc-case-choice' + (item.id === selected.id ? ' selected' : '') + '" data-svc-case="' + h(item.id) + '" data-action="svcSelect" data-id="' + h(item.id) + '" aria-pressed="' + (item.id === selected.id) + '"><span class="svc-case-unit">' + h(item.unit) + ' <small>' + (item.topic === 'debt' ? 'ÖDEME TAKİBİ' : 'DANIŞMANLIK') + '</small></span><strong>' + h(item.title) + '</strong>' + stageBadge(item) + '<span class="svc-case-bottom">' + (item.topic === 'debt' ? '<b>' + money(item.balanceCents) + '</b>' : '<b>Yönetim konusu</b>') + icon('chevron',16) + '</span></button>';
      }).join('') + '</aside>';
    }
    function section(title,description,body,extraClass) {
      return '<section class="svc-panel ' + (extraClass || '') + '"><div class="svc-section-heading"><h3>' + h(title) + '</h3>' + (description ? '<p>' + h(description) + '</p>' : '') + '</div>' + body + '</section>';
    }
    function sourceSummary(source) {
      return '<div class="svc-form-source" role="note" aria-label="Aktarım anındaki kaynak özeti"><span>Kaynak kaydı · Sürüm ' + h(String(source.sourceVersion)) + '</span><strong>' + h(source.sourceId) + '</strong><p data-svc-source-summary>' + source.sourceSummary.split(/\r\n?|\n/).map(function (line) {return h(line);}).join('<br>') + '</p></div>';
    }
    function budget(item) {
      var cost = item.costProposal;
      if (!cost) return section('Kapsam ve masraf onayı','Hukuki inceleme öncesinde kapsam ve bütçe ayrı değerlendirilir.','<p class="svc-empty-copy">Henüz masraf önerisi hazırlanmadı. Avukatlık, noter, tebligat ve yargılama giderleri hizmet bedeline kendiliğinden eklenmez.</p>');
      var approved = item.legalScopeApproved;
      return section('Kapsam ve masraf onayı','Önerilen tutar bir masraf tavanıdır; tahsil edilmiş veya harcanmış gider değildir.',
        '<div class="svc-budget"><div><span>' + (approved ? 'Onaylı masraf tavanı' : 'Önerilen masraf tavanı') + '</span><strong>' + money(approved ? item.approvedBudgetCents : cost.amountCents) + '</strong></div>' + badge(approved ? 'Yönetici onayı kayıtlı' : 'Yönetici değerlendirmesinde',approved ? 'success' : 'warning') + '</div><p class="svc-copy">' + h(cost.description) + '</p><div class="svc-meta-line"><span>Öneri v' + h(cost.version) + ' · ' + h(cost.proposedBy) + '</span><span>' + time(cost.proposedAt) + '</span></div>' + (approved ? '<div class="svc-approval-line">' + icon('check',16) + '<span>Hukuki inceleme kapsamı onaylandı. Avukat: <strong>' + h(item.lawyerName || 'Atama bekliyor') + '</strong></span></div>' : '')
      );
    }
    function reminder(item) {
      if (!item.reminderDraft) return '';
      return section('Ödeme iletişimi taslağı','Danışmanın hazırladığı metin; gönderim veya resmî tebligat kaydı oluşturmaz.',
        '<div class="svc-draft-label">' + badge('Taslak hazır','warning') + '</div><blockquote class="svc-draft">' + h(item.reminderDraft.draftText) + '</blockquote>');
    }
    function legalRecords(item) {
      var review = item.legalReview, external = item.externalRecords || [];
      var content = review ? '<div class="svc-review-result"><span>' + icon('uiScales',19) + '</span><div><strong>' + (review.route === 'notice' ? 'İhtar / tebligat yönü' : review.route === 'enforcement' ? 'İcra / dava yönü' : 'Danışmana geri iletildi') + '</strong><p>' + h(review.note) + '</p></div></div>' : '<p class="svc-empty-copy">' + (item.legalScopeApproved ? 'Yönetici onayı alındı. Atanmış avukatın incelemesi bekleniyor.' : 'Gerekli görüldüğünde yönetici onayından sonra avukat incelemesi açılır.') + '</p>';
      if (external.length) content += '<ol class="svc-external-list">' + external.map(function (record) {return '<li><div>' + badge(externalKinds[record.kind] || record.kind,'legal') + '<time>' + date(record.date) + '</time></div><strong>' + h(record.reference) + '</strong><p>' + h(record.note) + '</p><small>' + h(record.recordedBy) + ' · ' + time(record.recordedAt) + '</small></li>';}).join('') + '</ol>';
      content += '<p class="svc-small-note">Dış işlem, yetkili kişi tarafından ilgili kanalda yürütülür. Uygulama referansı ve takip notunu saklar; tebligat göndermez, icra veya dava başlatmaz.</p>';
      return section('Hukuki inceleme ve dış kayıtlar','Avukat değerlendirmesi ve dışarıda yürütülen işlemlerin izi.',content);
    }
    function paymentRecords(item) {
      if (item.topic !== 'debt') return '';
      var payments = item.payments || [];
      return section('Tahsilat kayıtları','Dışarıda doğrulanan ödeme referansları.',payments.length ? '<div class="svc-payments">' + payments.map(function (payment) {return '<div><span><strong>' + h(payment.reference) + '</strong><small>' + date(payment.date) + ' · ' + h(payment.recordedBy) + '</small></span><b>' + money(payment.amountCents) + '</b></div>';}).join('') + '</div>' : '<p class="svc-empty-copy">Bu dosyaya henüz ödeme kaydı eklenmedi.</p>');
    }
    function notesAndHistory(item,events) {
      var notes = item.notes || [], relevant = events.filter(function (event) {return (event.caseId || event.entityId) === item.id;}).slice().reverse();
      var content = notes.length ? '<div class="svc-notes">' + notes.slice().reverse().map(function (note) {return '<article><p>' + h(note.message) + '</p><small>' + h(note.actorName) + ' · ' + time(note.createdAt) + '</small></article>';}).join('') + '</div>' : '<p class="svc-empty-copy">Danışman veya avukatın takip notları burada görünecek.</p>';
      content += '<details class="svc-history"><summary>İşlem geçmişi <span>' + relevant.length + ' kayıt</span>' + icon('chevron',15) + '</summary><ol>' + relevant.map(function (event) {return '<li><span>' + icon('history',14) + '</span><div><strong>' + h(event.summary) + '</strong><small>' + h(event.actorName) + ' · ' + time(event.createdAt) + '</small></div></li>';}).join('') + '</ol></details>';
      return section('Takip notları','Dosyanın gelişimi ve sorumluların açıklamaları.',content);
    }
    function caseDetail(item,events,ctx) {
      var next = nextStep(item), controls = actions(item,ctx), closed = item.stage === 'closed';
      var html = '<article class="svc-case-detail" id="svc-case-detail" data-stage="' + h(item.stage) + '" tabindex="-1"><header class="svc-detail-header"><div><span class="svc-kicker">' + h(item.unit) + ' · ' + (item.topic === 'debt' ? 'ÖDEME VE BORÇ TAKİBİ' : 'YÖNETİM DANIŞMANLIĞI') + '</span><h2>' + h(item.title) + '</h2></div>' + stageBadge(item) + '</header>' + progress(item);
      if (closed) html += '<section class="svc-closed"><span>' + icon('uiArchive',23) + '</span><div><h3>Dosya sonuçlandırıldı</h3><p>' + h(item.closureNote) + '</p></div></section>';
      else html += '<section class="svc-next"><span class="svc-next-icon">' + icon('arrow',20) + '</span><div><span>SIRADAKİ ADIM · ' + h(next.owner.toLocaleUpperCase('tr-TR')) + '</span><p>' + h(item.nextAction || next.text) + '</p>' + (item.nextDueOn ? '<small>Manuel takip tarihi: ' + date(item.nextDueOn) + '</small>' : '') + '</div></section>';
      if (controls.length) html += '<div class="svc-case-actions" aria-label="Dosya işlemleri">' + controls.map(function (control,index) {return button(control[0],control[1],item.id,index === 0,control[2]);}).join('') + '</div>';
      if (item.topic === 'debt') html += '<div class="svc-balance"><div><span>Başlangıç borcu</span><strong>' + money(item.principalCents) + '</strong></div><div><span>Kaydedilen tahsilat</span><strong>' + money(item.paidCents) + '</strong></div><div><span>Kalan dosya borcu</span><strong data-svc-balance data-cents="' + item.balanceCents + '">' + money(item.balanceCents) + '</strong></div></div>';
      html += section('Dosya sorumluları ve dayanaklar','Her işlem, kendi yetkili kişisinin kaydıyla ilerler.','<dl class="svc-facts"><div><dt>Danışman</dt><dd>' + h(item.advisorName || 'Atama bekliyor') + '</dd></div><div><dt>Avukat</dt><dd>' + h(item.lawyerName || 'Hukuki kapsam açılmadı') + '</dd></div><div><dt>Yönetim yetkisi</dt><dd>' + h(item.authorityReference || 'Kontrol bekleniyor') + '</dd></div>' + (item.topic === 'debt' ? '<div><dt>Hesap dayanağı</dt><dd>' + h(item.ledgerReference || 'Hesap ekstresi bekleniyor') + '</dd></div>' : '') + '<div><dt>Kayıt kontrolü</dt><dd>' + (item.reviewedAt ? h(item.reviewedBy || item.advisorName) + ' · ' + time(item.reviewedAt) : 'Henüz tamamlanmadı') + '</dd></div></dl>');
      if (item.sourceSnapshot) html += section('Aktarılan kaynak','Dosya açılırken eklenen özet; kaynak kaydın sonraki değişiklikleri bu özeti değiştirmez.',sourceSummary(item.sourceSnapshot));
      html += reminder(item) + budget(item) + legalRecords(item) + paymentRecords(item) + notesAndHistory(item,events);
      return html + '</article>';
    }
    function page(store,ctx,options) {
      options = options || {};
      var data = domain.select(store,ctx), summary = domain.summary(store,ctx);
      var selected = data.cases.find(function (item) {return item.id === options.selectedId;}) || data.cases[0];
      var canCreate = included(ctx) && ['admin','advisor'].includes(ctx.role);
      var heading = helpers.title('YÖNETİM HİZMETLERİ','Danışmanlık merkezi',roleNames[ctx.role] + ' çalışma alanı · Yönetim, ödeme takibi ve hukuki koordinasyon',canCreate ? button('Yeni dosya','svcNewCase',null,true,'plus') : '');
      var html = '<div class="svc-workspace">' + heading + scopeCard(ctx) + metrics(summary);
      if (!selected) html += '<section class="svc-empty"><span>' + icon('uiFolder',30) + '</span><h2>İlk dosyaya hazır</h2><p>Bir yönetim danışmanlığı konusu veya ödeme takip dosyası oluşturun. Sorumlular ve dayanaklar aynı akışta toplansın.</p>' + (canCreate ? button('Yeni dosya oluştur','svcNewCase',null,true,'plus') : '') + '</section>';
      else html += '<div class="svc-case-layout">' + casePicker(data.cases,selected) + caseDetail(selected,data.events,ctx) + '</div>';
      return html + '<footer class="svc-demo-footer">' + badge('DEMO') + '<span>Örnek kayıtlar ve rol akışları. Gerçek ödeme, mesaj gönderimi veya hukuki başvuru yapılmaz.</span></footer></div>';
    }
    function input(label,name,value,attrs) {return '<label class="field">' + h(label) + '<input name="' + name + '" value="' + h(value == null ? '' : value) + '" ' + (attrs || '') + '></label>';}
    function textarea(label,name,value,attrs) {return '<label class="field">' + h(label) + '<textarea name="' + name + '" ' + (attrs || '') + '>' + h(value || '') + '</textarea></label>';}
    function select(label,name,options,value) {return '<label class="field">' + h(label) + '<select name="' + name + '">' + options.map(function (option) {return '<option value="' + option[0] + '"' + (value === option[0] ? ' selected' : '') + '>' + h(option[1]) + '</option>';}).join('') + '</select></label>';}
    function modal(kind,store,ctx,id,prepared) {
      var data = domain.select(store,ctx), item = data.cases.find(function (record) {return record.id === id;});
      if (kind !== 'newcase' && !item) return '';
      if (kind === 'newcase' && (!included(ctx) || !['admin','advisor'].includes(ctx.role))) return '';
      var heading = '', submit = 'Kaydet', body = '', formId = 'form-svc-' + kind;
      var source = item ? '<div class="svc-form-source"><span>' + h(item.unit) + '</span><strong>' + h(item.title) + '</strong>' + (item.topic === 'debt' ? '<small>Kalan dosya borcu: ' + money(item.balanceCents) + '</small>' : '') + '</div><input type="hidden" name="caseId" value="' + h(item.id) + '">' : '';
      var amountAttrs = 'inputmode="decimal" maxlength="24" placeholder="0,00"';
      if (kind === 'newcase') {
        var draft = prepared === undefined ? null : domain.prepareDraft(prepared);
        heading = 'Danışmanlık dosyası oluştur'; submit = 'Dosyayı oluştur';
        source = draft ? sourceSummary(draft) : '';
        body = select('Dosya konusu','topic',[['debt','Ödeme ve borç takibi'],['management','Yönetim danışmanlığı']],draft ? draft.topic : 'debt') + input('Dosya başlığı','title',draft ? draft.title : '','required maxlength="200" placeholder="Örn. Aralık aidat ödeme kontrolü"') + input('Daire / ortak alan','unit',draft ? draft.unit : '','required maxlength="60" placeholder="Örn. B-21 veya Ortak alan"') + input(draft && draft.topic === 'debt' ? 'Kalan anapara (TL)' : 'Başlangıç borcu (TL, ödeme takibi için)','amount',draft && draft.topic === 'debt' && draft.amountCents !== undefined ? decimal(draft.amountCents) : '',amountAttrs) + (draft && draft.topic === 'debt' ? '<p class="svc-form-note">Aktarılan tutar yalnız kalan anaparadır. Gecikme tazminatı ve diğer kalemler kaynak özetinde ayrıca incelenir.</p>' : '') + '<p class="svc-form-note">Dosya bilgilerini kontrol edip düzenleyebilirsiniz. Yönetim danışmanlığı dosyasında borç tutarını boş bırakın. Dosya, oluştur düğmesine bastığınızda kaydedilir.</p>';
      } else if (kind === 'review') {
        heading = 'Dayanak ve kayıt kontrolü'; submit = 'Kontrolü kaydet';
        body = input('Yönetim yetkisi / karar referansı','authorityReference',item.authorityReference,(item.topic === 'debt' ? 'required ' : '') + 'maxlength="300" placeholder="Örn. Karar defteri 2026 / 12"') + (item.topic === 'debt' ? input('Hesap ekstresi / borç dayanağı','ledgerReference',item.ledgerReference,'required maxlength="300" placeholder="Örn. B-21 Aralık hesap ekstresi"') : '') + input('Atanmış danışman','advisorName',item.advisorName || 'Deniz Acar','maxlength="120"') + textarea('Kontrol notu','note','','maxlength="700" rows="4" placeholder="İncelenen kayıtlar, eksikler ve gereken açıklama"');
      } else if (kind === 'reminder') {
        heading = 'Ödeme iletişimi taslağı'; submit = 'Taslağı kaydet';
        var draft = item.reminderDraft ? item.reminderDraft.draftText : 'Sayın ilgili, ' + item.unit + ' için kontrol edilen hesap kayıtlarında ' + money(item.balanceCents) + ' bakiye görülmektedir. Yapılmış ödemeniz veya hesap kaydına ilişkin açıklamanız varsa yönetimle paylaşmanızı rica ederiz.';
        body = textarea('İletişim metni','draftText',draft,'required maxlength="6000" rows="7"') + '<p class="svc-form-note">Metin yalnız taslak olarak saklanır. Mesaj göndermez ve resmî tebligat yerine geçmez.</p>';
      } else if (kind === 'cost') {
        heading = 'Masraf önerisi hazırla'; submit = 'Öneriyi yönetici değerlendirmesine al';
        body = input('Toplam masraf tavanı (TL)','amount',item.costProposal ? decimal(item.costProposal.amountCents) : '',amountAttrs + ' required') + textarea('Masraf ve inceleme kapsamı','description',item.costProposal && item.costProposal.description,'required maxlength="3000" rows="5" placeholder="Avukatlık, noter veya diğer dış işlem giderlerinin kapsamını açıklayın."') + '<p class="svc-form-note">Bu bir masraf önerisidir. Yeni öneri, önceki kapsam ve bütçe onayını geçersiz kılar; yönetici yeniden değerlendirir. Bedelsiz inceleme için 0 girilebilir.</p>';
      } else if (kind === 'approve' && item.costProposal) {
        heading = 'Kapsam ve bütçe onayı'; submit = 'Onayı kaydet ve avukat incelemesine al';
        body = '<div class="svc-approval-scope"><strong>Önerilen kapsam</strong><p>' + h(item.costProposal.description) + '</p></div>' + input('Onaylanacak masraf tavanı (TL)','approvedBudget',decimal(item.costProposal.amountCents),'readonly required') + input('Yönetim yetkisi / karar referansı','authorityReference',item.authorityReference,'required maxlength="300"') + input('Atanmış avukat','lawyerName',item.lawyerName || 'Av. Ece Demir','required maxlength="120"') + '<label class="svc-checkbox"><input type="checkbox" name="approveLegalScope" value="true" required><span>Bu dosyanın belirtilen kapsam ve masraf tavanıyla avukat incelemesine alınmasını onaylıyorum.</span></label><p class="svc-form-note">Bu onay ödeme yapmaz veya hukuki başvuru başlatmaz. İnceleme ve sonraki işlemler atanmış avukat tarafından yürütülür.</p>';
      } else if (kind === 'legal') {
        heading = 'Avukat incelemesi'; submit = 'İnceleme kararını kaydet';
        body = select('İzlenecek yol','route',[['notice','İhtar / tebligat için inceleme'],['enforcement','İcra / dava için inceleme'],['return','Eksik veya açıklama için danışmana geri ilet']],item.legalReview && item.legalReview.route || 'notice') + textarea('İnceleme ve gerekçe','note','','required maxlength="6000" rows="5" placeholder="Yetkiyi, hesap dayanağını ve izlenecek yolu değerlendirin."') + input('Manuel takip tarihi (isteğe bağlı)','nextDueOn',item.nextDueOn,'type="date"') + '<p class="svc-form-note">Takip tarihi avukat tarafından girilir; uygulama hukuki süre hesaplamaz. Dış işlemin kaydı ayrıca eklenir.</p>';
      } else if (kind === 'external') {
        heading = 'Dış işlem referansı ekle'; submit = 'Dış işlem kaydını ekle';
        var kinds = item.legalReview && item.legalReview.route === 'enforcement' ? [['icra','İcra dosyası'],['dava','Dava dosyası']] : [['noter_ihtar','Noter ihtarı'],['resmi_tebligat','Resmî tebligat']];
        body = select('İşlem türü','kind',kinds,kinds[0][0]) + input('Dış işlem / dosya referansı','reference','','required maxlength="180" placeholder="İlgili kurumun verdiği kayıt referansı"') + input('İşlem tarihi','date',today(),'type="date" required max="' + today() + '"') + textarea('İşlem ve teslim / sonuç açıklaması','note','','required maxlength="4000" rows="4"') + '<p class="svc-form-note">Yalnız dışarıda yürütülmüş işlemin referansı kaydedilir. Bu ekran mesaj göndermez, resmî tebligat oluşturmaz veya hukuki başvuru yapmaz.</p>';
      } else if (kind === 'payment') {
        heading = 'Tahsilat kaydı ekle'; submit = 'Doğrulanan ödemeyi kaydet';
        body = input('Doğrulanan ödeme tutarı (TL)','amount','',amountAttrs + ' required') + input('Banka / makbuz referansı','reference','','required maxlength="180" placeholder="Ödemeyi doğrulayan kayıt numarası"') + input('Ödeme tarihi','date',today(),'type="date" required max="' + today() + '"') + '<p class="svc-form-note">Dışarıda doğruladığınız ödemeyi kaydedin. Bu ekran para çekmez veya ödeme transferi yapmaz. Bakiye sıfırlansa da dosya ayrıca sonuçlandırılır.</p>';
      } else if (kind === 'close') {
        heading = 'Dosyayı sonuçlandır'; submit = 'Sonucu kaydet ve dosyayı kapat';
        body = textarea('Sonuç ve kapanış gerekçesi','closureNote','','required maxlength="6000" rows="6" placeholder="Tamamlanan iş, ulaşılan sonuç ve kalan açıklamalar"') + '<p class="svc-form-note">Bu işlem uygulamadaki takip dosyasını kapatır. Dış kurum veya yargılama dosyasına kapanış talimatı göndermez.</p>';
      } else if (kind === 'note') {
        heading = 'Takip notu ekle'; submit = 'Takip notunu kaydet';
        body = textarea('Takip notu','message','','required maxlength="6000" rows="5"') + input('Sıradaki iş (isteğe bağlı)','nextAction',item.nextAction,'maxlength="1000" placeholder="Örn. Hesap ekstresinin tamamlanmasını takip et"') + '<p class="svc-form-note">Boş bırakılırsa mevcut sıradaki iş korunur.</p>' + (ctx.role === 'lawyer' ? input('Manuel takip tarihi (isteğe bağlı)','nextDueOn',item.nextDueOn,'type="date"') + '<p class="svc-form-note">Tarih manuel takip içindir; hukuki süre hesabı yapılmaz.</p>' : '');
      } else return '';
      return '<div class="modal-scrim" data-action="modalBackdrop"><section class="modal svc-modal" role="dialog" aria-modal="true" aria-labelledby="svc-modal-title"><div class="modal-head"><h3 id="svc-modal-title">' + h(heading) + '</h3><button type="button" class="close-icon" data-action="closeModal" aria-label="Kapat">' + icon('close',18) + '</button></div><div class="modal-body"><form id="' + formId + '">' + source + body + '<div class="svc-form-error" data-svc-error role="alert" hidden></div></form></div><div class="modal-actions">' + button('Vazgeç','closeModal') + '<button type="submit" form="' + formId + '" class="btn primary">' + h(submit) + icon('check',15) + '</button></div></section></div>';
    }
    return {page:page,modal:modal,money:money};
  }
  root.YonetirAdvisoryUI = {create:create};
})(window);
