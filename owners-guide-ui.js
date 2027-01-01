/* Kat malikleri and building-rule preparation guide. Presentation only. */
(function (root) {
  'use strict';

  var ROLES = ['admin', 'advisor', 'lawyer', 'auditor', 'resident', 'field'];
  var PREPARATION = [
    ['Yönetim planı', 'Kayıtlı planı, ilgili maddeleri ve belge tarihini bir araya getirin.', 'file'],
    ['Malik ve temsil bilgileri', 'Bağımsız bölüm, malik ve varsa temsil bilgilerini kontrol edin.', 'users'],
    ['Çağrı ve gündem', 'Toplantı türünü, gündemi, yeri ve tarihlerini hazırlayın.', 'calendar'],
    ['İmzalı karar ve defter izi', 'Gerçek toplantı sonucunu, imzalı nüshayı ve defter referansını ayrı izleyin.', 'shield']
  ];
  var STEPS = [
    ['Hazırla', 'Bina bilgileri ve gündemden bir taslak oluşturun.'],
    ['Kontrol et', 'Dayanakları, temsil bilgilerini ve taslağı inceleyin.'],
    ['Yazdır ve imzala', 'Gerçek toplantı sonucuna uygun nüshayı imzaya hazırlayın.'],
    ['Defter izini kaydet', 'İmzalı nüsha ve fiziksel defter referansını birlikte saklayın.']
  ];
  var INTENTS = [
    {title: 'Toplantı yapacağız', publicTitle: 'Toplantı hazırlığı', description: 'Çağrı, gündem, katılım çizelgesi ve karar taslağı.', symbol: 'uiMeeting', action: 'ownerMeeting'},
    {title: 'Yönetici seçeceğiz', publicTitle: 'Yönetici seçimi', description: 'Aday, görev dönemi, seçim gündemi ve imza alanları.', symbol: 'uiElection', action: 'ownerElection'},
    {title: 'Bina kurallarını düzenleyeceğiz', publicTitle: 'Bina kuralları', description: 'Ortak alan kullanımı için gerekçeli kural önerileri.', symbol: 'shield', action: 'ownerRules'}
  ];
  var FALLBACK_RULES = [
    {id:'plan', title:'Binanın yönetim planı', body:'Hazırlık sırasında binaya ait kayıtlı yönetim planını ve ilgili hükümleri inceleyin.', article:'Dayanak hazırlığı'},
    {id:'representation', title:'Malik ve temsil bilgileri', body:'Malik, sakin ve toplantıda temsil edilen kişi bilgilerini ayrı kaydedin. Bilinmeyen bilgileri taslakta boş bırakın.', article:'Bilgi kontrolü'},
    {id:'draft', title:'Taslak ve gerçek karar', body:'Hazırlanan metni gerçek toplantı sonucu, imza ve defter referansı tamamlanmış bir karar olarak göstermeyin.', article:'Evrak akışı'}
  ];

  function officialURL(value) {
    try {
      var url = new URL(String(value || ''));
      return url.protocol === 'https:' && !url.username && !url.password && /(^|\.)gov\.tr$/i.test(url.hostname) ? url.href : '';
    } catch (_) { return ''; }
  }

  function create(helpers) {
    var h = helpers.esc, icon = helpers.icon;

    function linkButton(label, destination, symbol) {
      return '<button type="button" class="owners-shortcut" data-go="' + destination + '"><span>' + icon(symbol, 18) + '</span><strong>' + h(label) + '</strong>' + icon('arrow', 15) + '</button>';
    }

    function checkedDate(value) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return '';
      return helpers.dateTR ? helpers.dateTR(value) : value;
    }

    function intentCards(canPrepare) {
      return '<div class="owners-intents">' + INTENTS.map(function (item, index) {
        var start = canPrepare ? '<button type="button" data-action="' + item.action + '"' : '<article';
        return start + ' class="owners-intent' + (index === 0 ? ' owners-intent-primary' : '') + '"><span class="owners-intent-symbol">' + icon(item.symbol, 22) + '</span><span class="owners-intent-copy"><strong>' + h(canPrepare ? item.title : item.publicTitle) + '</strong><span>' + h(item.description) + '</span></span>' + (canPrepare ? '<span class="owners-intent-action">Hazırlığa başla ' + icon('arrow', 15) + '</span>' : '<span class="owners-intent-public">Yönetim süreci</span>') + (canPrepare ? '</button>' : '</article>');
      }).join('') + '</div>';
    }

    function preparation() {
      return '<section class="owners-panel owners-preparation"><div class="owners-section-head"><div><h2>Başlamadan önce</h2><p>Binanızın dayanaklarını bir araya getirin.</p></div>' + icon('checklist', 21) + '</div><ol class="owners-preparation-list">' + PREPARATION.map(function (item, index) {
        return '<li><span class="owners-preparation-number">' + (index + 1) + '</span><div><h3>' + h(item[0]) + '</h3><p>' + h(item[1]) + '</p></div></li>';
      }).join('') + '</ol></section>';
    }

    function workflow() {
      return '<section class="owners-panel owners-workflow"><div class="owners-section-head"><div><h2>Karar ve evrak akışı</h2><p>Her aşamanın kaydı ayrı tutulur.</p></div>' + icon('uiFlow', 21) + '</div><ol class="owners-steps">' + STEPS.map(function (step, index) {
        return '<li><span>' + (index + 1) + '</span><h3>' + h(step[0]) + '</h3><p>' + h(step[1]) + '</p></li>';
      }).join('') + '</ol><div class="owners-workflow-note">' + icon('uiInfo', 16) + '<p>Karar taslağı, toplantıda alınan karar ve imzalı nüsha ayrı aşamalardır. Çıktı almak, toplantının veya imzanın gerçekleştiğini doğrulamaz.</p></div></section>';
    }

    function rulesSection(options) {
      var supplied = Array.isArray(options.rules) && options.rules.length;
      var rules = supplied ? options.rules.filter(function (rule) {return rule && typeof rule.title === 'string' && typeof rule.body === 'string';}) : FALLBACK_RULES;
      var checked = checkedDate(options.sourcesCheckedOn);
      return '<section class="owners-rules"><div class="owners-rules-heading"><div><span class="owners-kicker">MEVZUAT REHBERİ</span><h2>Hangi konuda neye bakmalıyız?</h2><p>634 sayılı Kat Mülkiyeti Kanunu ve binanızın yönetim planı için konu başlıkları.</p></div>' + (checked ? '<span class="owners-source-date">' + icon('clock', 15) + ' Kaynak kontrolü<br><b>' + h(checked) + '</b></span>' : '') + '</div><div class="owners-rule-grid">' + rules.map(function (rule, index) {
        var url = officialURL(rule.sourceUrl);
        return '<details class="owners-rule" data-owner-rule="' + h(rule.id || String(index + 1)) + '"><summary><span class="owners-rule-title">' + h(rule.title) + '</span><span class="owners-article">' + h(rule.article || 'Konu rehberi') + '</span>' + icon('chevron', 16) + '</summary><div class="owners-rule-body"><p>' + h(rule.body) + '</p>' + (url ? '<a href="' + h(url) + '" target="_blank" rel="noopener noreferrer">Resmî kaynağı aç ' + icon('arrow', 14) + '</a>' : '') + '</div></details>';
      }).join('') + '</div><p class="owners-rules-note">Bina özelindeki uygulama; yönetim planı, malik ve temsil bilgileri, kararın konusu ve gerçek kayıtlarla birlikte değerlendirilir.</p></section>';
    }

    function shortcuts(role) {
      var items = [];
      if (role !== 'field') items.push(linkButton('Oylama ve tutanak', 'decisions', 'poll'));
      if (['admin','auditor'].includes(role)) items.push(linkButton('Kararlar ve defter', 'governance', 'uiBook'));
      if (role === 'admin') items.push(linkButton('Masraf takibi', 'expenses', 'uiOutgoing'));
      if (['admin','resident','field'].includes(role)) items.push(linkButton('Yıllık iş planı', 'annual', 'calendar'));
      if (['admin','advisor','auditor','lawyer'].includes(role)) items.push(linkButton('Evrak Asistanı', 'paperwork', 'pen'));
      if (['admin','resident'].includes(role)) items.push(linkButton('Paylaşılan belgeler', 'documents', 'uiShare'));
      if (!items.length) return '';
      return '<section class="owners-related"><div class="owners-section-head"><div><h2>İlgili çalışma alanları</h2><p>Hazırlığınızı kayıtlarınızla birlikte takip edin.</p></div></div><div class="owners-shortcuts">' + items.join('') + '</div></section>';
    }

    function page(options) {
      options = options || {};
      if (!ROLES.includes(options.role)) return '';
      var canPrepare = ['admin','advisor'].includes(options.role);
      var publicView = ['resident','field'].includes(options.role);
      var buildingName = typeof options.buildingName === 'string' ? options.buildingName.trim() : '';
      var header = helpers.title('BİNA YÖNETİMİ', 'Kat malikleri ve kurallar', canPrepare ? 'Toplantıyı hazırlayın, kararları ve bina kurallarını birlikte takip edin.' : 'Toplantı, karar ve bina kurallarının nasıl hazırlandığını öğrenin.');
      // setupHtml is produced by the host's trusted setup renderer, never from an input field.
      var setup = typeof options.setupHtml === 'string' && options.setupHtml ? '<div class="owners-setup-slot">' + options.setupHtml + '</div>' : '';
      var voting = options.role === 'field' ? '' : '<section class="owners-panel owners-voting-callout"><div><h2>Oylamadan imzalı tutanağa</h2><p>Katılımı, oy dağılımını ve imza kayıtlarını aynı dosyada takip edin.</p></div><button type="button" class="btn primary" data-go="decisions">'+(canPrepare?'Oylama ve tutanakları aç':'Oylamaları gör')+' '+icon('arrow',16)+'</button></section>';
      var context = '<div class="owners-context"><span>' + icon('building', 18) + h(buildingName || 'Bina yönetimi rehberi') + '</span><span>' + icon('uiScales', 16) + ' Yönetim planı ve kanun dayanakları</span></div>';
      return '<div class="owners-guide' + (publicView ? ' owners-public' : '') + '">' + header + setup + context + intentCards(canPrepare) + voting + '<div class="owners-preparation-grid">' + preparation() + workflow() + '</div>' + rulesSection(options) + shortcuts(options.role) + '</div>';
    }

    return Object.freeze({page: page});
  }

  root.YonetirOwnersGuideUI = Object.freeze({create: create});
})(typeof window !== 'undefined' ? window : globalThis);
