/* PIST Yönetir: views for the local governance preview. No remote services. */
(function (root) {
  'use strict';

  function create(helpers) {
    var h = helpers.esc, icon = helpers.icon, date = helpers.dateTR;
    var domain = root.YonetirGovernance;
    function money(cents) {
      var value = Math.abs(cents || 0);
      return (cents < 0 ? '−' : '') + Math.floor(value / 100).toLocaleString('tr-TR') + ',' + String(value % 100).padStart(2, '0') + ' ₺';
    }
    function periodLabel(period) {
      return new Date(period + '-15T12:00:00Z').toLocaleDateString('tr-TR', {month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul'});
    }
    function decimal(cents) {
      var value = Math.abs(cents || 0);
      return (cents < 0 ? '-' : '') + Math.floor(value / 100) + ',' + String(value % 100).padStart(2,'0');
    }
    function timeLabel(value) {
      return new Date(value).toLocaleString('tr-TR', {day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Istanbul'});
    }
    function action(label, name, id, primary, symbol) {
      return '<button type="button" class="btn ' + (primary ? 'primary' : '') + '" data-action="' + name + '"' + (id ? ' data-id="' + h(id) + '"' : '') + '>' + (symbol ? icon(symbol, 15) : '') + h(label) + '</button>';
    }
    function status(text, tone) { return '<span class="gov-status ' + (tone || '') + '">' + h(text) + '</span>'; }
    function evidenceState(expense) {
      if (!expense.evidence) return {label: 'Belge eksik', tone:'warning', code:'missing'};
      if (expense.amountCents !== expense.evidence.amountCents) return {label:'Tutar farkı',tone:'danger',code:'mismatch'};
      return {label:'Tutar eşleşiyor',tone:'success',code:'matched'};
    }
    function findingState(finding) {
      return finding.status === 'resolved' ? status('Kapatıldı', 'success') : finding.status === 'answered' ? status('Denetçi incelemesinde', 'info') : status('Cevap bekliyor', 'warning');
    }
    function metric(label, value, note, symbol, tone, extra) {
      return '<section class="gov-metric ' + (tone || '') + '"><div class="gov-metric-label">' + h(label) + icon(symbol,18) + '</div><strong ' + (extra || '') + '>' + value + '</strong><p>' + h(note) + '</p></section>';
    }
    function toolbar(ctx) {
      return '<div class="gov-context"><div>' + icon('building',19) + '<span><strong>Çınar Park Sitesi</strong><small>' + (ctx.role === 'auditor' ? 'Denetçi çalışma alanı' : 'Yönetim çalışma alanı') + ' · Örnek kayıtlar</small></span></div><label for="governance-period"><span>İncelenen dönem</span><input id="governance-period" type="month" value="' + h(ctx.period) + '" min="2000-01" max="2100-12"></label></div>';
    }
    function metrics(summary) {
      return '<div class="gov-metrics">' +
        metric('Kayıtlı gider', money(summary.totalExpenseCents), summary.expenseCount + ' örnek gider kaydı', 'uiOutgoing', '', 'class="gov-total-expenses" data-cents="' + summary.totalExpenseCents + '"') +
        metric('Belgesi eksik', summary.missingEvidence, 'Belge özeti eklenmesi gerekiyor', 'uiMissing', summary.missingEvidence ? 'attention' : '') +
        metric('Belge tutar farkı', money(summary.differenceCents), summary.mismatchCount + ' kayıtta fark · belgeli giderler', 'uiDifference', summary.mismatchCount ? 'attention' : '') +
        metric('Açık bulgu', summary.openFindings, summary.answeredFindings + ' cevap denetçi incelemesinde', 'uiAudit', '') + '</div>';
    }
    function empty(title, description, control) {
      return '<div class="gov-empty">' + icon('uiEmpty',30) + '<h3>' + h(title) + '</h3><p>' + h(description) + '</p>' + (control || '') + '</div>';
    }
    function expenses(data, ctx, filter) {
      var visible = data.expenses.filter(function (e) { return !filter || filter === 'all' || evidenceState(e).code === filter; });
      var head = '<div class="gov-section-head"><div><h2>Gider kayıtları</h2><p>Kaydı, belge özetini ve bağlı toplantıyı birlikte inceleyin.</p></div><label class="gov-filter"><span class="sr-only">Gider filtresi</span><select id="governance-expense-filter"><option value="all"' + (!filter || filter === 'all' ? ' selected' : '') + '>Tüm giderler</option><option value="missing"' + (filter === 'missing' ? ' selected' : '') + '>Belge eksik</option><option value="mismatch"' + (filter === 'mismatch' ? ' selected' : '') + '>Tutar farkı</option><option value="matched"' + (filter === 'matched' ? ' selected' : '') + '>Tutar eşleşiyor</option></select></label></div>';
      if (!visible.length) return head + empty('Bu görünümde gider yok', filter && filter !== 'all' ? 'Diğer kayıtları görmek için filtreyi değiştirin.' : 'Seçili dönem için henüz gider kaydı oluşturulmadı.', ctx.role === 'admin' ? action('Gider kaydı oluştur','govExpense',null,true,'plus') : '');
      return head + '<div class="gov-table-wrap"><table class="gov-table"><caption class="sr-only">' + h(periodLabel(ctx.period)) + ' gider ve belge kontrolü</caption><thead><tr><th scope="col">Gider / dayanak</th><th scope="col">Kayıt tutarı</th><th scope="col">Belge kontrolü</th><th scope="col">İşlem</th></tr></thead><tbody>' + visible.map(function (e) {
        var review = evidenceState(e), meeting = data.meetings.find(function (m) {return m.id === e.meetingId;});
        return '<tr data-gov-expense="' + h(e.id) + '"><td><button class="gov-record-link" data-action="govDetail" data-id="' + h(e.id) + '">' + h(e.title) + icon('chevron',14) + '</button><small>' + h(e.supplier) + ' · ' + date(e.date) + '</small><span class="gov-source">' + icon('uiMeeting',12) + h(meeting ? meeting.title : 'Toplantı bağlantısı eklenmedi') + '</span></td><td class="gov-amount" data-label="Kayıt tutarı">' + money(e.amountCents) + '</td><td data-label="Belge kontrolü">' + status(review.label, review.tone) + '<small>' + (e.evidence ? h(e.evidence.reference) + ' · ' + money(e.evidence.amountCents) : 'Özet ve belge referansı bekleniyor') + '</small></td><td><div class="gov-row-actions">' + (ctx.role === 'admin' ? action(e.evidence ? 'Belgeyi güncelle' : 'Belge ekle', 'govEvidence',e.id,false,'uiClip') : action('Bulgu aç','govFinding',e.id,false,'plus')) + '</div></td></tr>';
      }).join('') + '</tbody></table></div><div class="gov-table-note">' + icon('uiInfo',15) + '<span>Tutar eşleşmesi belge gerçekliğini veya mali kaydın onaylandığını göstermez. Bu çalışma alanında örnek belge özetleri kullanılır.</span></div>';
    }
    function meetings(data, ctx) {
      var head = '<div class="gov-section-head"><div><h2>Toplantı ve defter hazırlığı</h2><p>Gündem taslağı, bağlı giderler ve fiziksel defter referansı.</p></div></div>';
      if (!data.meetings.length) return head + empty('Bu dönemde toplantı taslağı yok','Yeni kayıt oluşturduğunuzda bağlı giderler bu alanda listelenir.',ctx.role === 'admin' ? action('Toplantı taslağı','govMeeting',null,true,'plus') : '');
      return head + '<div class="gov-meetings">' + data.meetings.map(function (m) {
        var linked = data.expenses.filter(function (e) {return e.meetingId === m.id;});
        var ref = m.bookReference;
        return '<article class="gov-meeting" data-gov-meeting="' + h(m.id) + '"><div class="gov-meeting-top"><span class="gov-record-icon">' + icon('uiMeeting',22) + '</span><div><small>' + date(m.date) + ' · Taslak</small><h3>' + h(m.title) + '</h3></div>' + status(ref ? 'Referans eklendi' : 'Defter referansı eksik', ref ? 'info' : 'warning') + '</div><p class="gov-preline">' + h(m.agenda) + '</p><div class="gov-book-ref">' + icon('uiBook',18) + '<div><strong>' + (ref ? 'Defter ' + h(ref.bookNumber) + ' / Sayfa ' + h(ref.pageNumber) + ' / Karar ' + h(ref.decisionNumber) : 'Fiziksel defter bilgisi bekleniyor') + '</strong><small>' + (ref ? 'Sürüm ' + ref.version + ' · ' + h(ref.recordedBy) + ' · ' + h(ref.note || 'Referans kaydı; imza veya noter doğrulaması yapılmadı.') : 'Yetkili yönetici defter, sayfa ve karar numarasını kaydeder.') + '</small></div></div><div class="gov-meeting-bottom"><span>' + linked.length + ' bağlı gider · ' + money(linked.reduce(function (sum,e) {return sum + e.amountCents;},0)) + '</span>' + (ctx.role === 'admin' ? '<div class="gov-row-actions">' + action('Evrak hazırla','docFromMeeting',m.id,false,'pen') + action(ref ? 'Referansı güncelle' : 'Defter referansı ekle','govReference',m.id,false,'uiBook') + '</div>' : '') + '</div></article>';
      }).join('') + '</div><p class="gov-caption">Taslak ve referans kaydı, imzalı karar veya resmî defter işlemi anlamına gelmez.</p>';
    }
    function history(data) {
      var head = '<div class="gov-section-head"><div><h2>İşlem geçmişi</h2><p>Bu dönemdeki kayıt, belge ve bulgu değişiklikleri.</p></div></div>';
      if (!data.events.length) return head + empty('Henüz yeni işlem yok','Yeni bir kayıt veya inceleme oluşturduğunuzda tarih ve işlem yapan kişi burada görünür.');
      return head + '<ol class="gov-timeline">' + data.events.slice().reverse().map(function (e) {
        return '<li><span>' + icon(e.entityType === 'finding' ? 'uiAudit' : 'history',16) + '</span><div><strong>' + h(e.summary) + '</strong><small>' + h(e.actorName) + ' · ' + timeLabel(e.createdAt) + ' · sürüm ' + e.entityVersion + '</small></div></li>';
      }).join('') + '</ol><p class="gov-caption">Geçmiş bu tarayıcıdaki demo kaydıdır; değiştirilemez sunucu denetim günlüğü değildir.</p>';
    }
    function findings(data, ctx) {
      var head = '<div class="gov-section-head"><div><h2>Bulgular ve cevaplar</h2><p>Yönetici yanıtlar; incelemeyi denetçi sonuçlandırır.</p></div><span class="gov-count">' + data.findings.length + ' kayıt</span></div>';
      if (!data.findings.length) return head + empty('İlk incelemeye hazır','Gider kayıtlarından bir dayanak seçip bulgu oluşturabilirsiniz.',action('Giderleri incele','govFilter','all',true,'arrow'));
      return head + '<div class="gov-findings">' + data.findings.slice().reverse().map(function (f) {
        var expense = data.expenses.find(function (e) {return e.id === f.expenseId;});
        return '<article class="gov-finding" data-gov-finding="' + h(f.id) + '"><div class="gov-finding-top"><div><small>' + (f.priority === 'high' ? 'YÜKSEK ÖNCELİK' : 'İNCELEME BULGUSU') + '</small><h3>' + h(f.title) + '</h3></div>' + findingState(f) + '</div><p class="gov-preline">' + h(f.description) + '</p>' + (expense ? '<button type="button" class="gov-evidence-link" data-action="govDetail" data-id="' + h(expense.id) + '">' + icon('receipt',15) + h(expense.title) + ' · ' + money(expense.amountCents) + icon('chevron',14) + '</button>' : '') + '<div class="gov-thread"><div><span>Bulgu</span><p>' + h(f.createdBy) + ' · ' + timeLabel(f.createdAt) + '</p></div>' + (f.responses || []).map(function (r) {return '<div><span>Yönetici cevabı</span><p>' + h(r.message) + '</p><small>' + h(r.actorName) + ' · ' + timeLabel(r.createdAt) + '</small></div>';}).join('') + (f.resolution ? '<div><span>Denetçi sonucu</span><p>' + h(f.resolution.message) + '</p><small>' + h(f.resolution.actorName) + ' · ' + timeLabel(f.resolution.createdAt) + '</small></div>' : '') + '</div><div class="gov-finding-actions">' + (ctx.role === 'admin' && f.status !== 'resolved' ? action('Cevap yaz','govRespond',f.id,true,'message') : '') + (ctx.role === 'auditor' && f.status === 'answered' ? action('İncelemeyi tamamla','govResolve',f.id,true,'check') : '') + (ctx.role === 'auditor' && f.status === 'open' ? '<small>Yönetici cevabı bekleniyor.</small>' : '') + '</div></article>';
      }).join('') + '</div>';
    }
    function audit(data, summary, ctx) {
      return '<div class="gov-audit-layout"><section class="gov-panel">' + findings(data,ctx) + '</section><aside class="gov-audit-side"><section class="gov-panel"><div class="gov-section-head"><div><h2>Kontrol sırası</h2><p>' + h(periodLabel(ctx.period)) + '</p></div>' + icon('uiAudit',21) + '</div><div class="gov-checklist">' + [
        ['Belge eksikleri',summary.missingEvidence,'missing','Giderlerin dayanak özetini tamamlayın.'],
        ['Tutar farklılıkları',summary.mismatchCount,'mismatch','Kayıt ile belge tutarını karşılaştırın.']
      ].map(function (x) { return '<button type="button" data-action="govFilter" data-id="' + x[2] + '"><span><strong>' + x[0] + '</strong><small>' + x[3] + '</small></span><b>' + x[1] + '</b>' + icon('chevron',14) + '</button>'; }).join('') + '<button type="button" data-action="govTab" data-id="meetings"><span><strong>Defter referansları</strong><small>Eksik defter ve sayfa bilgisini inceleyin.</small></span><b>' + summary.missingBookReferences + '</b>' + icon('chevron',14) + '</button></div></section><section class="gov-scope-note"><span>' + icon('uiFlow',20) + '</span><h3>Aynı kaydın izinde</h3><p>Giderden belgeye, toplantıya ve bulgu cevabına geçebilirsiniz. Yönetici cevabı bulguyu otomatik kapatmaz.</p><small>Örnek dönem raporu · Denetçi görüşü veya resmî mali rapor değildir.</small></section></aside></div>';
    }
    function page(store,ctx,options) {
      options = options || {};
      var isAudit = options.mode === 'audit', data = domain.select(store,ctx), summary = domain.summary(store,ctx);
      var actions = isAudit ? action('Dönem CSV indir','govExport',null,false,'download') + action('Yazdır','govPrint',null,true,'print') : (ctx.role === 'admin' ? action('Toplantı taslağı','govMeeting',null,false,'uiMeeting') + action('Gider kaydı','govExpense',null,true,'plus') : action('Dönem CSV indir','govExport',null,false,'download'));
      var html = '<div class="gov-workspace">' + helpers.title(isAudit ? 'KAYIT VE KANIT KONTROLÜ' : 'YÖNETİM KAYITLARI',isAudit ? 'Denetim merkezi' : 'Kararlar ve defter',isAudit ? 'Dönemin eksiklerini görün, cevapları izleyin, incelemeyi sonuçlandırın.' : 'Toplantı, gider ve belge kayıtlarını tek akışta takip edin.',actions) + toolbar(ctx) + metrics(summary);
      if (!data.expenses.length && !data.meetings.length) html += '<div class="gov-period-empty">' + icon('calendar',17) + '<span>' + h(periodLabel(ctx.period)) + ' döneminde kayıt yok. Örnek senaryo Aralık 2026 dönemindedir.</span></div>';
      if (isAudit) html += audit(data,summary,ctx);
      else {
        var tab = options.tab || 'expenses';
        html += '<section class="gov-panel"><div class="gov-tabs" role="group" aria-label="Yönetim kayıtları görünümü">' + [['expenses','Giderler',data.expenses.length],['meetings','Toplantı ve defter',data.meetings.length],['history','İşlem geçmişi',data.events.length]].map(function (t) {return '<button type="button" data-action="govTab" data-id="' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">' + t[1] + '<span>' + t[2] + '</span></button>';}).join('') + '</div>' + (tab === 'meetings' ? meetings(data,ctx) : tab === 'history' ? history(data) : expenses(data,ctx,options.filter)) + '</section>';
      }
      return html + '<div class="gov-demo-note">' + status('DEMO','info') + '<span>Örnek toplantı, gider ve belge özetleri. Gerçek ödeme, imza veya resmî defter işlemi yapılmaz.</span></div></div>';
    }
    function input(label,name,value,attrs) {
      return '<label class="field">' + h(label) + '<input name="' + name + '" value="' + h(value || '') + '" ' + (attrs || '') + '></label>';
    }
    function textarea(label,name,value,attrs) {
      return '<label class="field">' + h(label) + '<textarea name="' + name + '" ' + (attrs || '') + '>' + h(value || '') + '</textarea></label>';
    }
    function hidden(name,value) {return '<input type="hidden" name="' + name + '" value="' + h(value) + '">';}
    function detail(expense,data) {
      var review = evidenceState(expense), meeting = data.meetings.find(function (m) {return m.id === expense.meetingId;});
      var evidence = expense.evidence;
      return '<div class="gov-detail"><div class="gov-detail-amount"><span>Kayıt tutarı</span><strong>' + money(expense.amountCents) + '</strong>' + status(review.label,review.tone) + '</div><dl><div><dt>Tedarikçi</dt><dd>' + h(expense.supplier) + '</dd></div><div><dt>Tarih</dt><dd>' + date(expense.date) + '</dd></div><div><dt>Bağlı toplantı</dt><dd>' + h(meeting ? meeting.title : 'Eklenmedi') + '</dd></div><div><dt>Defter referansı</dt><dd>' + (meeting && meeting.bookReference ? h(meeting.bookReference.bookNumber) + ' / s. ' + h(meeting.bookReference.pageNumber) + ' / karar ' + h(meeting.bookReference.decisionNumber) : 'Bekleniyor') + '</dd></div></dl>' + (expense.note ? '<p class="gov-preline">' + h(expense.note) + '</p>' : '') + (evidence ? '<section class="gov-document"><span class="eyebrow">ÖRNEK BELGE ÖZETİ · SÜRÜM ' + evidence.version + '</span><h3>' + h(evidence.title) + '</h3><div class="gov-document-meta"><span>' + h(evidence.reference) + '</span><strong>' + money(evidence.amountCents) + '</strong></div><p class="gov-preline">' + h(evidence.body) + '</p><small>' + h(evidence.recordedBy) + ' · ' + timeLabel(evidence.recordedAt) + '</small></section>' : '<div class="gov-inline-notice">Belge özeti henüz eklenmedi.</div>') + '<p class="gov-caption">Kayıt v' + expense.version + ' · ' + h(expense.createdBy) + '. Bu içerik örnek kayıttır; belge doğrulaması yapılmamıştır.</p></div>';
    }
    function modal(kind,store,ctx,id) {
      var data = domain.select(store,ctx), expense = data.expenses.find(function (e) {return e.id === id;}), meeting = data.meetings.find(function (m) {return m.id === id;}), finding = data.findings.find(function (f) {return f.id === id;});
      var heading = '', body = '', submit = 'Kaydı oluştur', formId = 'form-gov-' + kind;
      var today = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
      var defaultDate = today.slice(0,7) === ctx.period ? today : ctx.period + '-01';
      var dateAttrs = 'type="date" required min="' + ctx.period + '-01" max="' + ctx.period + '-' + new Date(Number(ctx.period.slice(0,4)),Number(ctx.period.slice(5,7)),0).getDate() + '"';
      if (kind === 'meeting') {
        heading = 'Toplantı taslağı oluştur'; submit = 'Taslağı kaydet';
        body = input('Toplantı başlığı','title','','required maxlength="160" placeholder="Örn. Aralık bakım değerlendirmesi"') + input('Toplantı tarihi','date',defaultDate,dateAttrs) + textarea('Gündem ve karar taslağı','agenda','','required maxlength="4000" rows="5" placeholder="Görüşülecek konular ve hazırlanan karar taslağı"');
      } else if (kind === 'expense') {
        heading = 'Gider kaydı oluştur';
        body = input('Gider başlığı','title','','required maxlength="160" placeholder="Örn. Asansör periyodik bakım"') + '<div class="form-grid">' + input('Gider tarihi','date',defaultDate,dateAttrs) + input('Tutar (TL)','amount','','required inputmode="decimal" maxlength="24" placeholder="8.500,00"') + '</div>' + input('Tedarikçi / alıcı','supplier','','required maxlength="160" placeholder="Örnek tedarikçi adı"') + '<label class="field">Bağlı toplantı (isteğe bağlı)<select name="meetingId"><option value="">Toplantı seçilmedi</option>' + data.meetings.map(function (m) {return '<option value="' + h(m.id) + '">' + h(m.title) + '</option>';}).join('') + '</select></label>' + textarea('Kayıt notu','note','','maxlength="2000" rows="3"');
      } else if (kind === 'reference' && meeting) {
        heading = 'Fiziksel defter referansı'; submit = 'Referansı kaydet';
        var ref = meeting.bookReference || {};
        body = '<div class="gov-form-source">' + h(meeting.title) + '</div>' + hidden('meetingId',meeting.id) + input('Defter numarası','bookNumber',ref.bookNumber,'required maxlength="80"') + '<div class="form-grid">' + input('Sayfa numarası','pageNumber',ref.pageNumber,'required maxlength="40"') + input('Karar numarası','decisionNumber',ref.decisionNumber,'required maxlength="80"') + '</div>' + textarea('Referans notu','note',ref.note,'maxlength="2000" rows="3"') + '<p class="gov-caption">Referans girişi imza veya noter işlemini doğrulamaz. Önceki sürüm işlem geçmişinde korunur.</p>';
      } else if (kind === 'evidence' && expense) {
        heading = expense.evidence ? 'Belge özetini güncelle' : 'Belge özeti ekle'; submit = 'Belge özetini kaydet';
        var evidence = expense.evidence || {};
        body = '<div class="gov-form-source">' + h(expense.title) + '<strong>Kayıt: ' + money(expense.amountCents) + '</strong></div>' + hidden('expenseId',expense.id) + input('Belge / fatura referansı','reference',evidence.reference,'required maxlength="100" placeholder="DEMO-2026-001"') + input('Belge başlığı','title',evidence.title,'required maxlength="160"') + input('Belgede yazan tutar (TL)','amount',evidence.amountCents ? decimal(evidence.amountCents) : '', 'required inputmode="decimal" maxlength="24" placeholder="8.500,00"') + textarea('Belge özeti','body',evidence.body,'required maxlength="4000" rows="4"') + '<p class="gov-caption">Belge özeti gerçeklik kontrolü sağlamaz.</p>';
      } else if (kind === 'finding' && expense) {
        heading = 'İnceleme bulgusu oluştur'; submit = 'Bulguyu kaydet';
        body = '<div class="gov-form-source">' + h(expense.title) + '<strong>' + money(expense.amountCents) + '</strong></div>' + hidden('expenseId',expense.id) + input('Bulgu başlığı','title','','required maxlength="160" placeholder="Örn. Giderin dayanak belgesi eksik"') + textarea('Açıklama ve istenen bilgi','description','','required maxlength="4000" rows="4"') + '<label class="field">Öncelik<select name="priority"><option value="normal">Normal</option><option value="high">Yüksek</option></select></label>';
      } else if ((kind === 'respond' || kind === 'resolve') && finding) {
        heading = kind === 'respond' ? 'Bulguya cevap yaz' : 'İncelemeyi tamamla'; submit = kind === 'respond' ? 'Cevabı kaydet' : 'Bulguyu kapat';
        body = '<div class="gov-form-source">' + h(finding.title) + '</div>' + hidden('findingId',finding.id) + textarea(kind === 'respond' ? 'Yönetici cevabı' : 'İnceleme sonucu ve gerekçesi','message','','required maxlength="4000" rows="5"') + '<p class="gov-caption">' + (kind === 'respond' ? 'Cevabınız denetçi incelemesine sunulur; bulgu açık kalır.' : 'Sonuç ve önceki cevaplar geçmişte korunur. Bu kapanış bir demo inceleme kaydıdır.') + '</p>';
      } else if (kind === 'detail' && expense) {
        heading = expense.title; submit = ''; body = detail(expense,data);
        if(expense.scanId && ctx.role==='admin')body+='<button class="btn" type="button" data-scan-download="'+h(expense.scanId)+'">Ekli belgeyi indir</button>';
      } else return '';
      if(['expense','evidence'].includes(kind)&&ctx.role==='admin')body=window.YonetirScan.panel(kind)+body;
      return '<div class="modal-scrim" data-action="modalBackdrop"><section class="modal gov-modal" role="dialog" aria-modal="true" aria-labelledby="gov-modal-title"><div class="modal-head"><h3 id="gov-modal-title">' + h(heading) + '</h3><button type="button" class="close-icon" data-action="closeModal" aria-label="Kapat">' + icon('close',18) + '</button></div><div class="modal-body">' + (submit ? '<form id="' + formId + '">' + body + '<div data-gov-error role="alert" class="gov-form-error" hidden></div></form>' : body) + '</div><div class="modal-actions">' + action(submit ? 'Vazgeç' : 'Kapat','closeModal',null,false) + (submit ? '<button type="submit" form="' + formId + '" class="btn primary">' + h(submit) + icon('check',15) + '</button>' : '') + '</div></section></div>';
    }
    function report(store,ctx) {
      var data = domain.select(store,ctx), summary = domain.summary(store,ctx);
      var columns = ['Dönem','Gider kimliği','Başlık','Tarih','Tedarikçi','Kayıt tutarı (TL)','Belge referansı','Belge tutarı (TL)','Fark (TL)','Kontrol','Toplantı','Defter / sayfa / karar','Açık bulgu'];
      var rows = data.expenses.map(function (e) {
        var m = data.meetings.find(function (meeting) {return meeting.id === e.meetingId;}), ref = m && m.bookReference;
        return [ctx.period,e.id,e.title,e.date,e.supplier,decimal(e.amountCents),e.evidence ? e.evidence.reference : '',e.evidence ? decimal(e.evidence.amountCents) : '',e.evidence ? decimal(e.amountCents - e.evidence.amountCents) : '',evidenceState(e).label,m ? m.title : '',ref ? [ref.bookNumber,ref.pageNumber,ref.decisionNumber].join(' / ') : '',data.findings.filter(function (f) {return f.expenseId === e.id && f.status !== 'resolved';}).length];
      });
      rows.push([ctx.period,'TOPLAM','Örnek dönem raporu','','',decimal(summary.totalExpenseCents),'',decimal(summary.totalEvidenceCents),decimal(summary.differenceCents),'Fark sütunu: mutlak fark toplamı; belgesiz giderler hariç','','',summary.openFindings]);
      rows.push(['DEMO','Bu rapor resmî mali rapor veya denetçi görüşü değildir.']);
      rows = rows.map(function (row) {return row.map(function (value) {var str = String(value);return /^[\s]*[=+\-@]/.test(str) ? "'" + str : value;});});
      return {filename:'yonetir-denetim-' + ctx.period + '-demo.csv',columns:columns,rows:rows};
    }
    function teaser(store,ctx) {
      var s = domain.summary(store,ctx);
      return '<section class="gov-teaser"><span class="gov-teaser-icon">' + icon('uiBook',22) + '</span><div><strong>Kararlar ve denetim</strong><p>' + h(periodLabel(ctx.period)) + ' · ' + s.missingEvidence + ' belge eksiği · ' + s.mismatchCount + ' tutar farkı · ' + s.openFindings + ' açık bulgu</p></div><button type="button" class="btn" data-go="governance">Kayıtları incele ' + icon('arrow',15) + '</button></section>';
    }
    return {page:page,modal:modal,report:report,teaser:teaser,money:money,periodLabel:periodLabel};
  }
  root.YonetirGovernanceUI = {create:create};
})(window);
