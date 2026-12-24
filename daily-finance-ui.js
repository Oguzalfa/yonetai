/* PIST Yönetir: daily expense view over the existing governance records. */
(function (root) {
  'use strict';

  function create(helpers) {
    var h = helpers.esc, icon = helpers.icon, date = helpers.dateTR;
    var domain = helpers.domain || root.YonetirGovernance;
    var filters = [
      ['all', 'Tüm masraflar'],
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
      return '<div class="df-empty"><span class="df-empty-icon">' + icon('file', 26) + '</span><h3>' + (filter === 'all' ? 'Bu dönem için masraf kaydı yok' : 'Bu filtreye uyan masraf yok') + '</h3><p>' + (filter === 'all' ? 'Bir masraf eklediğinizde tutarı, tedarikçisi ve belge durumu burada görünür.' : 'Diğer masrafları görmek için üstteki filtreyi değiştirin.') + '</p>' + (ctx.role === 'admin' && filter === 'all' ? action('İlk masrafı ekle', 'govExpense', null, true, 'plus') : '') + '</div>';
    }

    function records(data, ctx, filter) {
      var rows = data.expenses.filter(function (expense) {return filter === 'all' || evidenceState(expense).code === filter;}).sort(function (a, b) {return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);});
      var heading = '<div class="df-section-head"><div><h2>Masraf kayıtları</h2><p>' + rows.length + ' kayıt · ' + h(periodLabel(ctx.period)) + '</p></div><label class="df-filter"><span>Belge durumu</span><select id="governance-expense-filter">' + filters.map(function (option) {return '<option value="' + option[0] + '"' + (filter === option[0] ? ' selected' : '') + '>' + option[1] + '</option>';}).join('') + '</select></label></div>';
      if (!rows.length) return heading + empty(filter, ctx);
      return heading + '<div class="df-table-wrap"><table class="df-table"><caption class="sr-only">' + h(periodLabel(ctx.period)) + ' masraf kayıtları</caption><thead><tr><th scope="col">Masraf / tedarikçi</th><th scope="col">Tarih</th><th scope="col" class="df-amount">Tutar</th><th scope="col">Belge durumu</th><th scope="col"><span class="sr-only">İşlem</span></th></tr></thead><tbody>' + rows.map(function (expense) {
        var review = evidenceState(expense);
        return '<tr data-gov-expense="' + h(expense.id) + '"><td class="df-item"><span class="df-record-icon">' + icon('file', 19) + '</span><div><button type="button" class="df-record-link" data-action="govDetail" data-id="' + h(expense.id) + '">' + h(expense.title) + '</button><small>' + h(expense.supplier) + '</small></div></td><td class="df-date" data-label="Tarih">' + h(date(expense.date)) + '</td><td class="df-amount" data-label="Tutar">' + h(money(expense.amountCents)) + '</td><td class="df-evidence">' + status(review) + '<small>' + (expense.evidence ? h(expense.evidence.reference) : 'Belge referansı bekleniyor') + '</small></td><td class="df-actions">' + (ctx.role === 'admin' ? action(expense.evidence ? 'Belge özeti' : 'Özet ekle', 'govEvidence', expense.id, false, expense.evidence ? 'chevron' : 'plus') + action('Kurul gündemine al', 'voteFromExpense', expense.id, false, 'users') : action('İncele', 'govDetail', expense.id, false, 'chevron')) + '</td></tr>';
      }).join('') + '</tbody></table></div><div class="df-table-foot"><span>' + icon('file', 15) + ' ' + rows.length + ' masraf gösteriliyor</span>' + action('CSV indir', 'govExport', null, false, 'download', 'df-export') + '</div>';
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
        var actions = ctx.role === 'admin' ? action('Fiş / fatura oku','govScan',null,false,'file') + action('Masraf ekle', 'govExpense', null, true, 'plus') : action('Dönem CSV indir', 'govExport', null, false, 'download');
        var html = '<div class="daily-finance">' + helpers.title('MALİ TAKİP', 'Masraf takibi', 'Binanın masraflarını, tedarikçilerini ve belge durumunu takip edin.', actions);
        html += '<div class="df-context"><div class="df-building"><span class="df-context-icon">' + icon('building', 20) + '</span><div><strong>Çınar Park Sitesi</strong><small>Örnek masraf kayıtları</small></div></div><label class="df-period" for="governance-period"><span>Dönem</span><input id="governance-period" type="month" value="' + h(ctx.period) + '" min="2000-01" max="2100-12"></label></div>';
        html += '<div class="df-metrics">' + metric('Kayıtlı masraf', money(summary.totalExpenseCents), periodLabel(ctx.period) + ' toplamı', 'wallet', true, ' class="gov-total-expenses" data-cents="' + summary.totalExpenseCents + '"') + metric('Masraf adedi', String(summary.expenseCount), 'Seçili dönemdeki kayıtlar', 'file') + metric('Belge özeti eksik', String(summary.missingEvidence), 'Referans ve özet bekleyen', 'clock') + metric('Tutar farkı', money(summary.differenceCents), summary.mismatchCount + ' kaydın belge tutarı farklı', 'alert') + '</div>';
        html += '<section class="df-panel">' + records(data, ctx, filter) + '</section>';
        html += '<div class="df-record-note">' + icon('shield', 17) + '<p>Toplam, bu döneme kaydedilen masrafları gösterir. Ödeme yapıldığını veya kasa bakiyesini göstermez. Belge tutarının eşleşmesi, belgenin doğrulandığı anlamına gelmez.</p></div></div>';
        return html;
      } catch (error) {
        return errorPage(error.message || 'Masraf kayıtları görüntülenemedi.');
      }
    }

    return {page: page, money: money, evidenceState: evidenceState};
  }

  root.YonetirDailyFinanceUI = Object.freeze({create: create});
})(typeof window !== 'undefined' ? window : globalThis);
