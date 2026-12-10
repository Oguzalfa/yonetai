/* Premium scope and legal-rule previews. No subscription, filing or payment is executed. */
(function (root) {
  'use strict';
  function create(host) {
    var plans = root.YonetirPlans, legal = root.YonetirLegalRules;
    var h = host.helpers.esc, icon = host.helpers.icon, date = host.helpers.dateTR;
    var key = 'yonetir-demo-plan-v1', selectionError = '', selection = readSelection();
    var roles = ['admin','advisor','lawyer','auditor'];
    var values = {
      quote: {unitCount:'40',taxMode:'unresolved',taxRate:''},
      project: {projectOn:'2026-12-10',anchorOn:'2026-12-10',anchorReference:'',asOf:'2026-12-10',state:'provisional',approvalReference:''},
      budget: {projectOn:'2026-12-10',kind:'provisional',previousBudget:'',proposedBudget:'',ydoRate:'',ydoYear:'2025',ydoSourceReference:'',approvalReference:''},
      uets: {arrivedOn:'2026-12-10',readOn:'',evidenceReference:''}
    };
    var results = {}, errors = {}, dirty = {}, quoteFinalized = false;
    function readSelection() {
      try {
        var raw = sessionStorage.getItem(key);
        var item = raw === null ? {planCode:'PLUS',planVersion:plans.CURRENT_VERSION} : JSON.parse(raw);
        if (!item || typeof item !== 'object' || typeof item.planCode !== 'string' || typeof item.planVersion !== 'string') throw new Error('Paket seçimi geçersiz.');
        plans.getPlan(item.planCode,item.planVersion);
        return {planCode:item.planCode,planVersion:item.planVersion};
      } catch (error) {
        selectionError = 'Demo paket seçimi okunamadı. Önceki kayıt korundu. Yönetici geçerli bir paket seçebilir.';
        return {planCode:'UNAVAILABLE',planVersion:'UNAVAILABLE'};
      }
    }
    function current() {return {planCode:selection.planCode,planVersion:selection.planVersion};}
    function allowed() {return roles.includes(host.state().role);}
    function has(feature) {return plans.hasFeature(selection.planCode,feature,selection.planVersion);}
    function money(cents) {
      if (cents === null || cents === undefined) return 'Henüz belirlenmedi';
      return (cents / 100).toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2}) + ' TL';
    }
    function percent(value,optional,maximum) {
      var raw = String(value === undefined ? '' : value).trim().replace(',','.');
      if (optional && !raw) return undefined;
      if (!/^\d{1,5}(?:\.\d{1,2})?$/.test(raw)) throw new Error('Oranı yüzde olarak, en fazla iki ondalık basamakla yazın.');
      var parts = raw.split('.'), bps = Number(parts[0]) * 100 + Number((parts[1] || '').padEnd(2,'0'));
      if (bps > (maximum || 10000)) throw new Error('Oran desteklenen hesap sınırını aşıyor.');
      return bps;
    }
    function positiveCount(value) {
      if (!/^[1-9]\d*$/.test(String(value))) throw new Error('Bölüm sayısı pozitif tam sayı olmalıdır.');
      var count = Number(value);
      if (!Number.isSafeInteger(count)) throw new Error('Bölüm sayısı güvenli hesap sınırını aşıyor.');
      return count;
    }
    function quoteInput() {
      var v = values.quote;
      return {planCode:selection.planCode,planVersion:selection.planVersion,unitCount:positiveCount(v.unitCount),taxMode:v.taxMode,taxRateBps:percent(v.taxRate,true)};
    }
    function changePlan(code) {
      if (host.state().role !== 'admin') return;
      try {
        plans.getPlan(code,plans.CURRENT_VERSION);
        var next = {planCode:code,planVersion:plans.CURRENT_VERSION};
        sessionStorage.setItem(key,JSON.stringify(next));
        selection = next; selectionError = ''; results.quote = null; errors.quote = ''; dirty.quote = false; quoteFinalized = false;
        host.render();host.toast('Demo paket kapsamı güncellendi. Dosya geçmişi korundu.');
      } catch (error) {
        selectionError = 'Paket seçimi saklanamadı. Önceki kapsam korunuyor. ' + error.message;
        host.render();
      }
    }
    function field(label,name,value,attrs) {
      return '<label class="field">' + h(label) + '<input name="' + name + '" value="' + h(value || '') + '" ' + (attrs || '') + '></label>';
    }
    function select(label,name,value,options) {
      return '<label class="field">' + h(label) + '<select name="' + name + '">' + options.map(function (o) {return '<option value="' + h(o[0]) + '"' + (o[0] === value ? ' selected' : '') + '>' + h(o[1]) + '</option>';}).join('') + '</select></label>';
    }
    function form(kind,content,label) {
      return '<form id="form-premium-' + kind + '" class="premium-form" novalidate>' + content + '<div data-premium-error="' + kind + '" role="alert" tabindex="-1"' + (errors[kind] ? '' : ' hidden') + ' class="premium-error">' + h(errors[kind] || '') + '</div><button class="btn primary" type="submit">' + h(label) + icon('arrow',15) + '</button></form>';
    }
    function staleBox(kind) {
      return '<div ' + (kind === 'quote' ? 'data-premium-quote data-finalizable="false"' : 'data-premium-result="' + kind + '"') + ' data-stale="true" class="premium-rule-result"><p>Bilgiler değişti. Güncel sonuç için yeniden hesaplayın.</p>' + (kind === 'quote' && host.state().role === 'admin' ? '<button type="button" class="btn" data-action="premiumFinalize" disabled>Örnek teklifi doğrula</button>' : '') + '</div>';
    }
    function capture(formNode) {
      if (!allowed() || !formNode) return;
      var kind=formNode.id.replace('form-premium-','');
      if (!Object.hasOwn(values,kind)) return;
      var data=new FormData(formNode), changed=false;
      Object.keys(values[kind]).forEach(function(name){if(data.has(name) && values[kind][name] !== data.get(name)){values[kind][name]=data.get(name);changed=true;}});
      if (!changed) return;
      dirty[kind]=true;results[kind]=null;errors[kind]='';
      if (kind === 'quote') quoteFinalized=false;
      var errorRegion=formNode.querySelector('[data-premium-error]');
      if (errorRegion) {errorRegion.hidden=true;errorRegion.textContent='';}
      var resultRegion=formNode.parentElement.querySelector(kind === 'quote' ? '[data-premium-quote]' : '[data-premium-result="' + kind + '"]');
      if (resultRegion) resultRegion.outerHTML=staleBox(kind);
    }
    function quotePanel() {
      var v = values.quote, q = results.quote;
      if (!q && !errors.quote && !dirty.quote) {try {q = plans.createQuote(quoteInput());} catch (error) {errors.quote = error.message;}}
      var content = '<div class="premium-form-grid">' + field('Sözleşmedeki bölüm sayısı','unitCount',v.unitCount,'inputmode="numeric" required maxlength="9"') + select('Birim fiyatın KDV niteliği','taxMode',v.taxMode,[['unresolved','Henüz belirlenmedi'],['included','KDV dahil'],['excluded','KDV hariç']]) + field('Uygulanacak KDV oranı (%)','taxRate',v.taxRate,'inputmode="decimal" placeholder="Sözleşmeye göre girin" maxlength="6"') + '</div>';
      var output = q ? '<div data-premium-quote data-base-cents="' + h(q.baseAmountCents) + '" data-finalizable="' + q.canFinalize + '" class="premium-quote"><dl><div><dt>Aylık fiyat tabanı</dt><dd>' + money(q.baseAmountCents) + '</dd></div><div><dt>Vergi öncesi tutar</dt><dd>' + money(q.netAmountCents) + '</dd></div><div><dt>KDV</dt><dd>' + money(q.vatAmountCents) + '</dd></div><div class="premium-total"><dt>Hesaplanan toplam</dt><dd>' + money(q.totalAmountCents) + '</dd></div></dl>' + (q.blockers.length ? '<ul class="premium-blockers">' + q.blockers.map(function (b) {return '<li>' + h(b.message) + '</li>';}).join('') + '</ul>' : '') + '<p data-quote-status>' + (quoteFinalized ? 'İncelemeye hazır örnek teklif. Abonelik veya fatura oluşturulmadı.' : 'Taslak hesap. Paket kapsamı ve vergi bilgisi birlikte değerlendirilir.') + '</p>' + (host.state().role === 'admin' ? '<button type="button" class="btn" data-action="premiumFinalize"' + (q.canFinalize ? '' : ' disabled') + '>Örnek teklifi doğrula</button>' : '') + '</div>' : '';
      return '<section class="premium-panel"><div class="premium-section-head"><span class="premium-symbol">' + icon('wallet',22) + '</span><div><h2>Paket hesabı</h2><p>Bölüm sayısı × birim bedel. Vergi seçimi açıkça görünür.</p></div></div>' + form('quote',content,'Hesabı güncelle') + (dirty.quote ? staleBox('quote') : output) + '<p class="premium-caption">Bina hizmet fiyatıdır. Maliklere gider dağıtımı, yönetim planı ve gider türüne göre ayrıca belirlenir. Varsayılan minimum bina bedeli eklenmez.</p></section>';
    }
    var services = [
      ['documents.guided_preparation','Evrak ve defter asistanı','Çağrı, gündem, karar taslağı, imza ve defter takibi.','file'],
      ['advisory.assigned_advisor','Atanmış danışman','Sorumlu, sonraki iş ve termin.','users'],
      ['service.weekly_review','Haftalık takip','Ödeme, gider, eksik belge ve açık görev kontrolü.','calendar'],
      ['notices.coordination','Bildirim koordinasyonu','Taslak, onay ve teslim kanıtı ayrı takip edilir.','message'],
      ['legal.case_handoff','Avukata dosya aktarımı','Belge, iş kapsamı ve masraf onayıyla.','file'],
      ['legal.track_monitoring','Hukuki süreç takibi','Avukat değerlendirmesi, dış referans ve kapanış.','shield'],
      ['audit.monthly_control','Aylık mali kontrol','Seçilmiş denetçinin görevinden ayrı hizmet.','chart'],
      ['service.monthly_report','Aylık yönetim raporu','Mali durum, açık işler ve hizmet teslimi.','file'],
      ['audit.evidence_access','Denetçi ve kayıt erişimi','Temel pakette de gerekli kayıt erişimi korunur.','shield']
    ];
    function servicePanel() {
      return '<section class="premium-panel"><div class="premium-section-head"><span class="premium-symbol">' + icon('users',22) + '</span><div><h2>Hizmet kapsamı</h2><p>Seçili paket sürümüne göre erişim.</p></div></div><div class="premium-service-list">' + services.map(function (s) {var active=has(s[0]);return '<article class="premium-service"><span>' + icon(s[3],19) + '</span><div><h3>' + h(s[1]) + '</h3><p>' + h(s[2]) + '</p></div><strong class="premium-inclusion ' + (active ? 'included' : '') + '">' + (active ? 'Dahil' : 'Premium') + '</strong></article>';}).join('') + '</div><div class="premium-cost-note"><strong>Dış giderler ayrı görünür</strong><p>Avukatlık hizmeti, harç, noter/PTT, mesaj kullanımı ve ödeme komisyonu ilgili kapsam ve masraf onayında gösterilir.</p></div><p class="premium-caption">Pilot hizmet hedefi: haftalık kontrol, aylık rapor ve mesai içinde ilk yanıt için 1 iş günü. Ekip ataması, saha bölgesi ve sözleşme kesinleşince aktif hizmete dönüşür.</p></section>';
    }
    function resultBox(kind) {
      if (dirty[kind]) return staleBox(kind);
      var result=results[kind];
      return result ? '<div class="premium-rule-result" data-premium-result="' + kind + '" role="status" tabindex="-1">' + result + '</div>' : '';
    }
    function projectPanel() {
      var v=values.project;
      var fields='<div class="premium-form-grid">' + field('Proje tarihi','projectOn',v.projectOn,'type="date" required') + field('Üç aylık sürenin dayanak tarihi','anchorOn',v.anchorOn,'type="date" required') + field('Kontrol tarihi','asOf',v.asOf,'type="date" required') + '</div>' + field('Süre başlangıcının belge referansı','anchorReference',v.anchorReference,'maxlength="200" placeholder="Karar / proje belgesi"') + select('Proje durumu','state',v.state,[['draft','Taslak'],['provisional','Geçici proje'],['submitted_to_assembly','Kurula sunuldu'],['approved','Kurul onaylı']]) + field('Kurul onay belgesi referansı','approvalReference',v.approvalReference,'maxlength="200" placeholder="Onaylı proje için gerekli"');
      return '<section class="premium-panel"><h3>İşletme projesi ve kurul takibi</h3><p class="premium-muted">22 Mayıs 2026 kuralı: yedi günlük sessizlikle otomatik kesinleşme yok. Süre başlangıcının dayanağı ayrıca teyit edilir.</p>' + form('project',fields,'Proje durumunu kontrol et') + resultBox('project') + '</section>';
    }
    function budgetPanel() {
      var v=values.budget;
      var fields=select('Değerlendirilen bütçe','kind',v.kind,[['provisional','Geçici proje bedeli'],['assembly_approved','Kurul onaylı asıl proje']]) + '<div class="premium-form-grid">' + field('Proje tarihi','projectOn',v.projectOn,'type="date" required') + field('Mevcut proje bedeli (TL)','previousBudget',v.previousBudget,'inputmode="decimal" placeholder="Mevcut proje varsa" maxlength="24"') + field('Önerilen bedel (TL)','proposedBudget',v.proposedBudget,'inputmode="decimal" required maxlength="24"') + field('YDO (%)','ydoRate',v.ydoRate,'inputmode="decimal" placeholder="Resmî kaynağa göre" maxlength="8"') + field('YDO’nun ilişkin olduğu yıl','ydoYear',v.ydoYear,'inputmode="numeric" maxlength="4"') + '</div>' + field('YDO kaynak referansı','ydoSourceReference',v.ydoSourceReference,'maxlength="500" placeholder="Resmî kaynak / tebliğ"') + field('Kurul kararı referansı','approvalReference',v.approvalReference,'maxlength="200"');
      return '<section class="premium-panel"><h3>Geçici bütçe kontrolü</h3><p class="premium-muted">Mevcut proje ve YDO dayanağı birlikte değerlendirilir. Kurul onaylı asıl bütçe aynı genel tavana bağlanmaz.</p>' + form('budget',fields,'Bütçe dayanağını kontrol et') + resultBox('budget') + '</section>';
    }
    function uetsPanel() {
      var v=values.uets;
      return '<section class="premium-panel"><h3>UETS tarih önizlemesi</h3><p class="premium-muted">Adrese ulaşmayı izleyen beşinci takvim gününün sonu. Okunma tarihi ayrı bir olaydır.</p>' + form('uets','<div class="premium-form-grid">' + field('UETS adrese ulaşma tarihi','arrivedOn',v.arrivedOn,'type="date" required') + field('Okunma tarihi (isteğe bağlı)','readOn',v.readOn,'type="date"') + '</div>' + field('UETS ulaşma delili referansı','evidenceReference',v.evidenceReference,'maxlength="200" placeholder="UETS delil / dosya referansı"'),'Tebliğ tarihini önizle') + resultBox('uets') + '<p class="premium-caption">Bu hesap dış işlem veya resmî tebliğ kaydı oluşturmaz. UETS delili ve somut dosyanın süreleri avukat tarafından teyit edilir.</p></section>';
    }
    function page() {
      if (!allowed()) return '';
      var plan=null;try {plan=plans.getPlan(selection.planCode,selection.planVersion);} catch (_) {}
      var name=plan ? plan.name : 'Paket seçimi gerekli';
      var canChange=host.state().role === 'admin';
      var selector='<label class="premium-plan-picker">Demo paket kapsamı<select id="premium-plan"' + (canChange ? '' : ' disabled') + '>' + (!plan ? '<option value="UNAVAILABLE">Paket seçin</option>' : '') + plans.listPlans().map(function(p){return '<option value="' + h(p.code) + '"' + (p.code === selection.planCode ? ' selected' : '') + '>' + h(p.name) + (p.unitAmountCents !== null ? ' · ' + money(p.unitAmountCents) : ' · özel kapsam') + '</option>';}).join('') + '</select><small>' + (canChange ? 'Bu seçim yalnız örnek akışın kapsamını değiştirir.' : 'Paket seçimini demo yönetici hesabı değiştirir.') + '</small></label>';
      return '<div class="premium-workspace">' + host.helpers.title('YÖNETİR HİZMETLERİ','Paket ve yönetim kontrolleri','Kapsamı görün, fiyat taslağını hesaplayın ve işlem dayanaklarını kontrol edin.') + '<section class="premium-hero"><div><span class="premium-eyebrow">' + h(name) + '</span><h2>Yönetim işinin<br>her adımı görünür.</h2><p>Danışmanlık, ödeme takibi, hukuk koordinasyonu ve denetim için paket kapsamınızı inceleyin.</p><div class="premium-links"><button class="btn" type="button" data-go="paperwork">Evrak ve defter asistanı</button>' + (['admin','advisor','lawyer'].includes(host.state().role) ? '<button class="btn" type="button" data-go="advisory">Dosya merkezini aç ' + icon('arrow',15) + '</button>' : '') + (['admin','auditor'].includes(host.state().role) ? '<button class="btn" type="button" data-go="audit">Denetim kayıtları ' + icon('shield',15) + '</button>' : '') + '</div></div><div>' + selector + '<p class="premium-version">Kapsam sürümü: ' + h(selection.planVersion) + '</p>' + (canChange && plan && selection.planVersion !== plans.CURRENT_VERSION ? '<button type="button" class="btn" data-action="premiumUpgrade">Güncel Pro kapsamını kullan</button>' : '') + '</div></section>' + (selectionError ? '<div class="premium-error" role="alert">' + h(selectionError) + '</div>' : '') + '<div class="premium-grid">' + quotePanel() + servicePanel() + '</div><div class="premium-section-heading"><span class="premium-eyebrow">KAYNAKLI İŞLEM KONTROLLERİ</span><h2>Karar vermeden önce dayanağı kontrol edin.</h2><p>Önizlemeler mali kayıt, kurul kararı, tebligat veya hukuki takip oluşturmaz.</p></div><div class="premium-grid">' + projectPanel() + budgetPanel() + '</div>' + uetsPanel() + '<details class="premium-sources"><summary>Mevzuat kaynakları ve kapsam</summary><ul><li><a target="_blank" rel="noopener noreferrer" href="https://cdn.tbmm.gov.tr/KKBSPublicFile/D28/Y4/KanunMetni/4a0770ce-a99c-4076-869a-2a82df999e29.htm">7579 sayılı Kanun · KMK değişiklikleri</a></li><li><a target="_blank" rel="noopener noreferrer" href="https://e-tebligat.uyap.gov.tr/">Elektronik Tebligat Yönetmeliği</a></li><li><a target="_blank" rel="noopener noreferrer" href="https://www.tbmm.gov.tr/Yasama/KanunTeklifi/aa74ecf3-d4b7-4e50-8e76-01a241649a51">2/4129 sayılı teklif · yürürlükte kural olarak uygulanmaz</a></li></ul><p>Kaynak kontrol tarihi: 10 Aralık 2026. Tarihî dosyalar ve somut hukuki süreler ayrıca incelenir. Kaynak referansı girilmesi belgenin gerçekliğini doğrulamaz.</p></details></div>';
    }
    function submit(formId,input) {
      if (!allowed()) return;
      var kind=formId.replace('form-premium-','');
      if (!Object.hasOwn(values,kind)) return;
      values[kind]=Object.assign({},values[kind],input);errors[kind]='';results[kind]=null;dirty[kind]=false;
      if (kind === 'quote') quoteFinalized=false;
      try {
        if (kind === 'quote') results.quote=plans.createQuote(quoteInput());
        else if (kind === 'project') results.project=projectResult(legal.reviewOperatingProject(values.project));
        else if (kind === 'budget') {
          var b=values.budget;
          results.budget=budgetResult(legal.assessProvisionalBudget({projectOn:b.projectOn,kind:b.kind,previousBudgetCents:b.previousBudget.trim() ? root.YonetirGovernance.parseMoney(b.previousBudget) : null,proposedBudgetCents:root.YonetirGovernance.parseMoney(b.proposedBudget),ydoBasisPoints:percent(b.ydoRate,true,1000000),ydoYear:b.ydoYear ? positiveCount(b.ydoYear) : undefined,ydoSourceReference:b.ydoSourceReference,approvalReference:b.approvalReference}));
        } else if (kind === 'uets') results.uets=uetsResult(values.uets);
      } catch (error) {errors[kind]=error.message;}
      host.render();
      var region=document.querySelector(errors[kind] ? '[data-premium-error="' + kind + '"]' : '[data-premium-result="' + kind + '"]');
      if (region) region.focus();
    }
    function action(name) {
      if (name === 'premiumUpgrade' && host.state().role === 'admin') {changePlan(selection.planCode);return;}
      if (name !== 'premiumFinalize' || host.state().role !== 'admin') return;
      try {
        // Re-read visible fields so a changed form cannot finalize an older quote.
        var formNode=document.getElementById('form-premium-quote');
        if (formNode) values.quote=Object.assign({},values.quote,Object.fromEntries(new FormData(formNode)));
        results.quote=plans.finalizeQuote(quoteInput());quoteFinalized=true;errors.quote='';dirty.quote=false;
        host.render();host.toast('Örnek teklif incelemeye hazır. Abonelik veya fatura oluşturulmadı.');
      } catch (error) {quoteFinalized=false;results.quote=null;dirty.quote=false;errors.quote=error.message;host.render();var region=document.querySelector('[data-premium-error="quote"]');if(region)region.focus();}
    }
    function provenance(result) {return '<p class="premium-caption">Kural sürümü: ' + h(result.ruleVersion) + ' · Kaynak kontrolü: ' + h(date(result.checkedOn)) + (result.snapshotNeedsRecheck ? ' · Bu tarih için kaynak güncelliği yeniden kontrol edilmeli.' : '') + '</p>';}
    function projectResult(result) {
      return '<strong>' + h(result.message) + '</strong>' + (result.dueOn ? '<p>Kurul takibi için hesaplanan tarih: <b data-project-due="' + h(result.dueOn) + '">' + h(date(result.dueOn)) + '</b></p>' : '') + '<p>Otomatik kesinleşme yok. Dayanak ve karar geçerliliği ayrıca incelenir.</p>' + provenance(result);
    }
    function budgetResult(result) {
      return '<strong>' + h(result.message) + '</strong>' + (result.capCents !== null ? '<p>Girilen kaynakla hesaplanan geçici sınır: <b>' + h(money(result.capCents)) + '</b></p>' : '') + '<p>Bu önizleme tahakkuk veya kurul onayı oluşturmaz.</p>' + provenance(result);
    }
    function uetsResult(v) {
      var result=legal.calculateUetsServiceDate({arrivalOn:v.arrivedOn,readOn:v.readOn,evidenceReference:v.evidenceReference});
      return (result.dueOn ? '<strong data-uets-due="' + h(result.dueOn) + '">' + h(date(result.dueOn)) + ' gün sonu</strong><p>Ulaşma: ' + h(date(v.arrivedOn)) + (v.readOn ? ' · Okunma: ' + h(date(v.readOn)) : '') + '</p>' : '') + '<p>' + h(result.message) + '</p><p>Takvim günü hesabı · Europe/Istanbul · Avukat teyidi gerekir.</p>' + provenance(result);
    }
    return {page:page,current:current,hasFeature:has,changePlan:changePlan,submit:submit,action:action,capture:capture};
  }
  root.YonetirPremium={create:create};
})(window);
