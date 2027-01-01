/* PIST Yönetir: daily expense view over the existing governance records. */
(function (root) {
  'use strict';

  function create(helpers) {
    var h = helpers.esc, icon = helpers.icon, date = helpers.dateTR;
    var domain = helpers.domain || root.YonetirGovernance;
    var filters = [
      ['all', 'Tüm masraflar'],
      ['review', 'Kontrol bekleyenler'],
      ['missing', 'Belge özeti eksik'],
      ['mismatch', 'Tutar farkı var'],
      ['matched', 'Belge tutarı eşleşiyor']
    ];

    function money(cents) {
      var value = Math.abs(cents || 0);
      return (cents < 0 ? '−' : '') + Math.floor(value / 100).toLocaleString('tr-TR') + ',' + String(value % 100).padStart(2, '0') + ' ₺';
    }

    function periodLabel(period) {
      return new Date(period + '-15T12:00:00Z').toLocaleDateString('tr-TR', {month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul'});
    }

    function action(label, name, id, primary, symbol, extraClass) {
      return '<button type="button" class="btn ' + (primary ? 'primary ' : '') + (extraClass || '') + '" data-action="' + name + '"' + (id ? ' data-id="' + h(id) + '"' : '') + '>' + (symbol ? icon(symbol, 16) : '') + h(label) + '</button>';
    }

    function evidenceState(expense) {
      if (!expense.evidence) return {label: 'Belge özeti eksik', tone: 'pending', code: 'missing'};
      if (expense.amountCents !== expense.evidence.amountCents) return {label: 'Tutar farkı var', tone: 'attention', code: 'mismatch'};
      return {label: 'Tutar eşleşiyor', tone: 'matched', code: 'matched'};
    }

    function status(state) {
      return '<span class="df-status ' + state.tone + '"><i aria-hidden="true"></i>' + h(state.label) + '</span>';
    }

    function metric(label, value, note, symbol, primary, extra) {
      return '<section class="df-metric' + (primary ? ' df-metric-primary' : '') + '"><div class="df-metric-label"><span class="df-symbol">' + icon(symbol, 18) + '</span>' + h(label) + '</div><strong' + (extra || '') + '>' + h(value) + '</strong><p>' + h(note) + '</p></section>';
    }

    function empty(filter, ctx) {
      return '<div class="df-empty"><span class="df-empty-icon">' + icon('uiEmpty', 26) + '</span><h3>' + (filter === 'all' ? 'Bu dönem için masraf kaydı yok' : 'Bu filtreye uyan masraf yok') + '</h3><p>' + (filter === 'all' ? 'Bir masraf eklediğinizde tutarı, tedarikçisi ve belge durumu burada görünür.' : 'Diğer masrafları görmek için üstteki filtreyi değiştirin.') + '</p>' + (ctx.role === 'admin' && filter === 'all' ? action('İlk masrafı ekle', 'govExpense', null, true, 'plus') : '') + '</div>';
    }

    function supplierKey(value) {
      return value.toLocaleLowerCase('tr-TR').replace(/ı/g,'i').replace(/[^\p{L}\p{N}]+/gu,'');
    }

    function similar(expenses, candidate) {
      const key = supplierKey(candidate.supplier);
      return expenses.find(e => e.date === candidate.date && e.amountCents === candidate.amountCents &&
        (key ? supplierKey(e.supplier) === key : e.supplier === candidate.supplier));
    }

    function insights(store, ctx, data, summary, filter) {
      const last = new Date(ctx.period + '-01T12:00:00Z');
      last.setUTCMonth(last.getUTCMonth() - 1);
      const period = last.toISOString().slice(0,7);
      const previous = domain.select(store, Object.assign({},ctx,{period})).expenses;
      const prior = previous.reduce((sum,e)=>sum+e.amountCents,0);
      const total = summary.totalExpenseCents;
      const delta = total-prior;
      const percent = n => n.toLocaleString('tr-TR',{maximumFractionDigits:1});
      const label = periodLabel(period);
      const change = !previous.length ? label+' için masraf kaydı yok' :
        !total ? 'Seçili ayda kayıt yok' : !delta ? 'Geçen ayla aynı toplam' :
        money(Math.abs(delta))+' '+(delta>0?'artış':'azalış')+' · %'+percent(Math.abs(delta)*100/prior);
      const groups = new Map();
      for(const [rows,field] of [[data.expenses,'current'],[previous,'prior']]){
        for(const e of rows){
          const key = supplierKey(e.supplier)||e.supplier;
          if(!groups.has(key))groups.set(key,{name:e.supplier,current:0,prior:0});
          groups.get(key)[field]+=e.amountCents;
        }
      }
      const ranked = [...groups.values()].sort((a,b)=>b.current-a.current||b.prior-a.prior);
      const rows = ranked.map(g=>'<div class="df-rank"><div><strong>'+h(g.name)+'</strong><span>'+
        (g.current?money(g.current)+' · %'+percent(g.current*100/total):'Bu ay kayıt yok')+
        '</span></div><progress max="'+(total||1)+'" value="'+g.current+'" aria-label="'+h(g.name)+' gider payı"></progress>'+
        '<small>'+h(label)+' · '+(g.prior?money(g.prior):'Kayıt yok')+'</small></div>').join('');
      const count = summary.missingEvidence + summary.mismatchCount;
      return '<div class="df-insights"><div class="df-check"><div><strong>'+ (count ? count+' masraf kontrol bekliyor' : 'Bekleyen belge kontrolü yok')+
        '</strong><small>'+summary.missingEvidence+' eksik özet · '+summary.mismatchCount+' tutar farkı</small></div>'+
        (count||filter==='review'?action(filter==='review'?'Tümünü göster':'İncele','govReview',null,false,'chevron'):'')+
        '</div><details><summary><strong>Aylık karşılaştırma</strong><small>'+h(change)+'</small></summary>'+
        '<div class="df-breakdown"><strong>Tedarikçilerin gider payı</strong><small>'+h(periodLabel(ctx.period))+' · '+money(total)+
        (prior?' / '+h(label)+' · '+money(prior):'')+'</small>'+(rows||'<p>İki ay için de kayıt bulunamadı.</p>')+
        '<small>Yalnızca kayıtlı masraflar karşılaştırılır. Aylık toplamlar alım miktarına göre değişebilir.</small></div></details></div>';
    }

    function records(data, ctx, filter) {
      var rows = data.expenses.filter(function (expense) {return filter === 'all' || (filter === 'review' && evidenceState(expense).code !== 'matched') || evidenceState(expense).code === filter;}).sort(function (a, b) {return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);});
      var heading = '<div class="df-section-head"><div><h2>Masraf kayıtları</h2><p>' + rows.length + ' kayıt · ' + h(periodLabel(ctx.period)) + '</p></div><label class="df-filter"><span>Belge durumu</span><select id="governance-expense-filter">' + filters.map(function (option) {return '<option value="' + option[0] + '"' + (filter === option[0] ? ' selected' : '') + '>' + option[1] + '</option>';}).join('') + '</select></label></div>';
      if (!rows.length) return heading + empty(filter, ctx);
      return heading + '<div class="df-table-wrap"><table class="df-table"><caption class="sr-only">' + h(periodLabel(ctx.period)) + ' masraf kayıtları</caption><thead><tr><th scope="col">Masraf / tedarikçi</th><th scope="col">Tarih</th><th scope="col" class="df-amount">Tutar</th><th scope="col">Belge durumu</th><th scope="col"><span class="sr-only">İşlem</span></th></tr></thead><tbody>' + rows.map(function (expense) {
        var review = evidenceState(expense);
        return '<tr data-gov-expense="' + h(expense.id) + '"><td class="df-item"><span class="df-record-icon">' + icon('receipt', 19) + '</span><div><button type="button" class="df-record-link" data-action="govDetail" data-id="' + h(expense.id) + '">' + h(expense.title) + '</button><small>' + h(expense.supplier) + '</small></div></td><td class="df-date" data-label="Tarih">' + h(date(expense.date)) + '</td><td class="df-amount" data-label="Tutar">' + h(money(expense.amountCents)) + '</td><td class="df-evidence">' + status(review) + '<small>' + (expense.evidence ? h(expense.evidence.reference) : 'Belge referansı bekleniyor') + '</small></td><td class="df-actions">' + (ctx.role === 'admin' ? action(expense.evidence ? 'Belge özeti' : 'Özet ekle', 'govEvidence', expense.id, false, expense.evidence ? 'chevron' : 'plus') + action('Kurul gündemine al', 'voteFromExpense', expense.id, false, 'uiMeeting') : action('İncele', 'govDetail', expense.id, false, 'chevron')) + '</td></tr>';
      }).join('') + '</tbody></table></div><div class="df-table-foot"><span>' + icon('uiList', 15) + ' ' + rows.length + ' masraf gösteriliyor</span>' + action('CSV indir', 'govExport', null, false, 'download', 'df-export') + '</div>';
    }

    function errorPage(message, forbidden) {
      return '<div class="daily-finance">' + helpers.title('MALİ TAKİP', 'Masraf takibi', forbidden ? 'Bu kayıtlar yönetim ve denetim çalışma alanındadır.' : 'Mevcut kayıtlar değiştirilmedi.') + '<section class="df-error" role="alert">' + icon('alert', 22) + '<div><h2>' + (forbidden ? 'Bu hesap için erişim yok' : 'Masraf kayıtları açılamadı') + '</h2><p>' + h(message) + '</p>' + (forbidden ? '' : action('Yeniden kontrol et', 'govReload', null, false, 'activity')) + '</div></section></div>';
    }

    function page(store, ctx, options) {
      options = options || {};
      if (!ctx || !['admin', 'auditor'].includes(ctx.role)) return errorPage('Masraf ayrıntıları için yetkili yönetim hesabını kullanın.', true);
      if (!store || options.error) return errorPage(options.error || 'Kayıt deposu kullanılamıyor. Önceki tarayıcı verisi korundu.');
      try {
        var data = domain.select(store, ctx), summary = domain.summary(store, ctx);
        var filter = filters.some(function (option) {return option[0] === options.filter;}) ? options.filter : 'all';
        var actions = ctx.role === 'admin' ? action('Fiş / fatura oku','govScan',null,false,'scan') + action('Masraf ekle', 'govExpense', null, true, 'plus') : action('Dönem CSV indir', 'govExport', null, false, 'download');
        var html = '<div class="daily-finance">' + helpers.title('MALİ TAKİP', 'Masraf takibi', 'Binanın masraflarını, tedarikçilerini ve belge durumunu takip edin.', actions);
        html += '<div class="df-context"><div class="df-building"><span class="df-context-icon">' + icon('building', 20) + '</span><div><strong>Çınar Park Sitesi</strong><small>Örnek masraf kayıtları</small></div></div><label class="df-period" for="governance-period"><span>Dönem</span><input id="governance-period" type="month" value="' + h(ctx.period) + '" min="2000-01" max="2100-12"></label></div>';
        html += '<div class="df-metrics">' + metric('Kayıtlı masraf', money(summary.totalExpenseCents), periodLabel(ctx.period) + ' toplamı', 'uiOutgoing', true, ' class="gov-total-expenses" data-cents="' + summary.totalExpenseCents + '"') + metric('Masraf adedi', String(summary.expenseCount), 'Seçili dönemdeki kayıtlar', 'uiList') + metric('Belge özeti eksik', String(summary.missingEvidence), 'Referans ve özet bekleyen', 'uiMissing') + metric('Tutar farkı', money(summary.differenceCents), summary.mismatchCount + ' kaydın belge tutarı farklı', 'uiDifference') + '</div>';
        html += insights(store, ctx, data, summary, filter);
        html += '<section class="df-panel">' + records(data, ctx, filter) + '</section>';
        html += '<div class="df-record-note">' + icon('uiInfo', 17) + '<p>Toplam, bu döneme kaydedilen masrafları gösterir. Ödeme yapıldığını veya kasa bakiyesini göstermez. Belge tutarının eşleşmesi, belgenin doğrulandığı anlamına gelmez.</p></div></div>';
        return html;
      } catch (error) {
        return errorPage(error.message || 'Masraf kayıtları görüntülenemedi.');
      }
    }

    return {page: page, money: money, evidenceState: evidenceState, similar: similar};
  }

  root.YonetirDailyFinanceUI = Object.freeze({create: create});
})(typeof window !== 'undefined' ? window : globalThis);
