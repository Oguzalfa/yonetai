/* Printable preparation records. No signature, delivery or legal validity is inferred. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YonetirDocumentTemplates = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TEMPLATE_VERSION = '2026-12-10.1';
  var CODES = ['meeting_pack', 'manager_election', 'house_rules'];
  var STATUSES = ['draft', 'reviewed', 'signed_copy_recorded', 'book_reference_recorded'];
  var TITLES = {
    meeting_pack: 'Toplantı hazırlık ve karar dosyası',
    manager_election: 'Yönetici seçimi hazırlık dosyası',
    house_rules: 'Ortak alan kullanım önerileri',
  };
  var ROWS_PER_SHEET = 6;

  function fail(code, message) { var error = new Error(message); error.code = code; throw error; }
  function object(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
  function escape(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }
  function cssString(value) {
    // Metadata is emitted inside a style element, never as raw CSS or HTML.
    return '"' + String(value).replace(/[\\"<>&\u0000-\u001F\u007F]/g, function (character) {
      return '\\' + character.charCodeAt(0).toString(16) + ' ';
    }) + '"';
  }
  function string(value, label, maximum) {
    if (value === undefined || value === null) return '';
    if (typeof value !== 'string' || value.length > maximum || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)) fail('INVALID_FIELD', label + ' geçerli bir metin olmalı.');
    return value.replace(/\r\n?/g, '\n').trim();
  }
  function integer(value, label) {
    if (!Number.isSafeInteger(value) || value < 1) fail('INVALID_VERSION', label + ' pozitif bir tamsayı olmalı.');
    return value;
  }
  function date(value, label) {
    var raw = string(value, label, 10);
    if (!raw) return '';
    if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(raw)) fail('INVALID_DATE', label + ' YYYY-AA-GG biçiminde olmalı.');
    var parts = raw.split('-').map(Number);
    var days = parts[1] === 2 ? (parts[0] % 4 === 0 && (parts[0] % 100 !== 0 || parts[0] % 400 === 0) ? 29 : 28) : ([4, 6, 9, 11].indexOf(parts[1]) >= 0 ? 30 : 31);
    if (parts[1] < 1 || parts[1] > 12 || parts[2] < 1 || parts[2] > days) fail('INVALID_DATE', label + ' geçerli bir takvim tarihi olmalı.');
    return raw;
  }
  function time(value, label) {
    var raw = string(value, label, 5);
    if (raw && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(raw)) fail('INVALID_TIME', label + ' SS:DD biçiminde olmalı.');
    return raw;
  }
  function dateLabel(value) { return value ? value.slice(8, 10) + '.' + value.slice(5, 7) + '.' + value.slice(0, 4) : ''; }
  function list(value, label, limit, maxText) {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.length > limit) fail('INVALID_FIELD', label + ' geçerli bir liste olmalı.');
    return value.map(function (item) { return string(item, label, maxText); });
  }
  function fields(value) {
    if (!object(value)) fail('INVALID_FIELDS', 'Belge alanları nesne olmalı.');
    var result = {};
    [
      ['buildingName', 240], ['buildingAddress', 1000], ['venue', 500], ['secondVenue', 500],
      ['proposerName', 200], ['extraordinaryReason', 3000], ['managementPlanReference', 500],
      ['candidateName', 200], ['minutesReference', 500], ['decisionNumber', 120], ['decisionText', 16000],
    ].forEach(function (entry) { result[entry[0]] = string(value[entry[0]], entry[0], entry[1]); });
    ['firstMeetingOn', 'secondMeetingOn', 'noticeOn', 'termStartOn', 'termEndOn', 'actualMeetingOn'].forEach(function (key) { result[key] = date(value[key], key); });
    ['firstMeetingTime', 'secondMeetingTime'].forEach(function (key) { result[key] = time(value[key], key); });
    if (value.meetingKind !== undefined && value.meetingKind !== null && ['ordinary', 'extraordinary'].indexOf(value.meetingKind) < 0) fail('INVALID_FIELD', 'Toplantı türü geçersiz.');
    if (value.actualMeetingRound !== undefined && value.actualMeetingRound !== null && ['first', 'second'].indexOf(value.actualMeetingRound) < 0) fail('INVALID_FIELD', 'Gerçek toplantı turu geçersiz.');
    result.meetingKind = value.meetingKind || '';
    result.actualMeetingRound = value.actualMeetingRound || '';
    ['planReviewed', 'actualDecisionConfirmed'].forEach(function (key) {
      if (value[key] !== undefined && typeof value[key] !== 'boolean') fail('INVALID_FIELD', key + ' doğru/yanlış değeri olmalı.');
      result[key] = value[key] === true;
    });
    result.agenda = list(value.agenda, 'Gündem', 40, 1500);
    if (value.signers !== undefined && (!Array.isArray(value.signers) || value.signers.length > 200)) fail('INVALID_FIELD', 'İmza alanları listesi geçersiz.');
    result.signers = (value.signers || []).map(function (signer) {
      if (!object(signer)) fail('INVALID_FIELD', 'İmza alanı nesne olmalı.');
      return { name: string(signer.name, 'İmza alanı adı', 200), capacity: string(signer.capacity, 'İmza sıfatı', 160) };
    });
    result.votes = null;
    if (value.votes !== undefined && value.votes !== null) {
      if (!object(value.votes)) fail('INVALID_FIELD', 'Oy kaydı nesne olmalı.');
      result.votes = {};
      ['eligibleVotes', 'presentVotes', 'yesVotes', 'noVotes', 'abstainVotes'].forEach(function (key) {
        if (!Number.isSafeInteger(value.votes[key]) || value.votes[key] < 0) fail('INVALID_FIELD', 'Oy sayıları negatif olmayan tamsayılar olmalı.');
        result.votes[key] = value.votes[key];
      });
      if (!result.actualMeetingOn || !result.actualMeetingRound || !result.minutesReference) fail('ACTUAL_EVENT_REQUIRED', 'Oy kaydı için gerçek toplantı, tur ve tutanak referansı gerekli.');
      var votes = result.votes;
      if (votes.presentVotes > votes.eligibleVotes || votes.yesVotes + votes.noVotes + votes.abstainVotes > votes.presentVotes) fail('INVALID_VOTES', 'Oy sayıları kayıtlı taban ve katılımla uyuşmuyor.');
    }
    return result;
  }
  function normalize(record) {
    if (!object(record)) fail('INVALID_RECORD', 'Belge kaydı nesne olmalı.');
    if (CODES.indexOf(record.templateCode) < 0) fail('UNKNOWN_TEMPLATE', 'Belge şablonu tanınmıyor.');
    if (record.templateVersion !== TEMPLATE_VERSION) fail('UNSUPPORTED_TEMPLATE_VERSION', 'Bu şablon sürümü için uygun belge oluşturucu gerekli.');
    if (STATUSES.indexOf(record.status) < 0) fail('INVALID_STATUS', 'Belge aşaması geçersiz.');
    var id = string(record.id, 'Belge kimliği', 180);
    if (!id) fail('INVALID_RECORD', 'Belge kimliği gerekli.');
    var result = {
      id: id, templateCode: record.templateCode, templateVersion: record.templateVersion,
      version: integer(record.version, 'Kayıt sürümü'), revision: integer(record.revision, 'Belge revizyonu'),
      status: record.status, title: string(record.title, 'Başlık', 300) || TITLES[record.templateCode],
      fields: fields(record.fields), draft: true,
    };
    var f = result.fields, confirmation = record.decisionConfirmation, review = record.review;
    // Record stages and a claimed signed copy never create an actual decision.
    if (f.actualDecisionConfirmed && f.actualMeetingOn && f.actualMeetingRound && f.minutesReference &&
        f.decisionNumber && f.decisionText && object(confirmation) && object(review) &&
        confirmation.revision === result.revision && review.revision === result.revision &&
        confirmation.acknowledgeActualDecision === true && confirmation.confirmedRole === 'admin' &&
        typeof confirmation.confirmedBy === 'string' && confirmation.confirmedBy.trim() &&
        typeof confirmation.confirmedAt === 'string' && confirmation.confirmedAt.trim()) result.draft = false;
    return result;
  }

  function blank(label) { return '<span class="document-blank" aria-label="' + escape(label || 'Doldurulacak alan') + '">&nbsp;</span>'; }
  function value(text, label) { return text ? '<span class="document-value">' + escape(text) + '</span>' : blank(label); }
  function paragraph(text) { return '<p class="document-prewrap">' + escape(text) + '</p>'; }
  function metadata(entries) {
    return '<dl class="document-metadata">' + entries.map(function (entry) {
      return '<div><dt>' + escape(entry[0]) + '</dt><dd>' + value(entry[1], entry[0]) + '</dd></div>';
    }).join('') + '</dl>';
  }
  function writing(label, rows) {
    return '<div class="document-writing"><h3>' + escape(label) + '</h3>' +
      Array.from({ length: rows || 3 }, function () { return '<div class="document-writing-line">&nbsp;</div>'; }).join('') + '</div>';
  }
  function paddedSigners(signers) {
    var copy = signers.map(function (signer) { return { name: signer.name, capacity: signer.capacity }; });
    while (copy.length < ROWS_PER_SHEET || copy.length % ROWS_PER_SHEET) copy.push({ name: '', capacity: '' });
    return copy;
  }
  function signatureTable(signers, purpose) {
    return '<table class="document-table document-signatures"><caption>' + escape(purpose) + '</caption><thead><tr><th scope="col" class="document-number">No</th><th scope="col">Adı soyadı</th><th scope="col">Malik / temsilci sıfatı ve bölüm</th><th scope="col" class="document-signature-column">İmza</th></tr></thead><tbody>' +
      paddedSigners(signers).map(function (signer, index) {
        return '<tr><td>' + (index + 1) + '</td><td>' + value(signer.name, 'Adı soyadı') + '</td><td>' + value(signer.capacity, 'Sıfat ve bölüm') + '</td><td><div class="document-signature-space" aria-label="Islak imza için boş alan"></div></td></tr>';
      }).join('') + '</tbody></table>';
  }
  function votesTable(record) {
    var votes = record.fields.votes;
    var entries = [
      ['Kaydedilen yasal oy tabanı', votes ? String(votes.eligibleVotes) : ''],
      ['Katılanlara ait kaydedilen oy', votes ? String(votes.presentVotes) : ''],
      ['Kabul oyu', votes ? String(votes.yesVotes) : ''],
      ['Ret oyu', votes ? String(votes.noVotes) : ''],
      ['Çekimser oy', votes ? String(votes.abstainVotes) : ''],
    ];
    return '<h3>Oy kaydı</h3>' + metadata(entries) +
      '<p class="document-note">Doldurulmuş sayılar kullanıcı kaydıdır. Bölüm sayısı, malik sayısı, temsil ve yasal oy tabanı kendiliğinden eşit kabul edilmez; bu çizelge nisap veya karar geçerliliği sonucu üretmez.</p>';
  }
  function section(id, title, html, kind, signable) { return { id: id, title: title, html: html, kind: kind || 'attachment', signable: signable === true }; }
  function instructions(record) {
    var specific = {
      meeting_pack: [],
      manager_election: [
        'Aday, görev dönemi ve yetki kapsamı öneridir; toplantı yapılmadan seçim sonucu yazılmaz. Boş yetki alanlarını sınırsız yetki olarak yorumlamayın.',
        'KMK m34 kapsamında yönetici seçiminde tüm kat maliklerinin sayı ve arsa payı çoğunluğu birlikte değerlendirilir. İkinci toplantıya geçilmesi bu özel çoğunluğu düşürmez.',
        'Oy ve arsa payı bilgilerini gerçek katılım, temsil ve tutanakla doldurun. Önceden yazılmış isimler veya imza alanı sayısı katılım ya da oy sonucu oluşturmaz.',
      ],
      house_rules: [
        'Bu metin ortak alan kullanımına ilişkin kurula sunulacak önerilerdir. Tescilli yönetim planını, arsa payını veya malik haklarını tek taraflı değiştiren bir metin olarak kullanılmaz.',
        'Kullanım önerilerini mevcut yönetim planı, ilgili mevzuat ve ortak alanların özellikleriyle karşılaştırın. Kendiliğinden para cezası, hizmet kesme veya mülkiyet hakkını daraltma yetkisi oluşturmaz.',
        'Kurulda görüşülen son metin ve gerçek oylar ayrıca kaydedilir. Öneri belgesi ile son karar metninin hangi revizyonunun kullanıldığı belirtilir.',
      ],
    }[record.templateCode];
    var f = record.fields;
    return section('instructions', 'Kullanım ve tamamlama yönergesi',
      '<p class="document-lead">Bu sayfa hazırlık içindir. İmzalanacak metinler ve karar defterine geçirilecek metin izleyen bölümlerde ayrıdır.</p>' +
      '<ol class="document-checklist">' + [
        'Çağrı metninde ilk ve ikinci toplantının tarih, saat ve yerini tamamlayın. İkinci toplantı ilkinden 7–15 gün sonra planlanır; boş alanlar doldurulmadan çağrıyı kullanmayın.',
        'Önemli sebep / olağanüstü toplantıda KMK m29 kapsamındaki en az 15 gün ve imza karşılığı çağrı ya da taahhütlü mektup şartını kontrol edin. Olağan toplantıda yönetim planının zaman ve çağrı hükümlerini ayrıca inceleyin.',
        'Teslim izleme çizelgesi başlangıçta boştur. Yalnız gerçekleşen teslimi tarih, yöntem ve deliliyle kaydedin; bu çizelge tek başına tebligat veya teslim kanıtı değildir.',
        'Hazır bulunanlar çizelgesindeki adlar yalnız önceden hazırlanmış imza alanlarıdır. Katılım, temsil ve oy hakkı toplantı anında doğrulanır.',
      ].concat(specific, [
        'Karar metni KMK m32 kapsamında toplantıda bulunan maliklerin / uygun yetkili temsilcilerin imzaları ve varsa karşı oy gerekçeleriyle tamamlanır. Yalnız divan imzası veya hazır bulunanlar çizelgesinin imzalanması karar metninin imzalarını tamamlamış sayılmaz.',
        'Karar defteri kopyasını noter tasdikli deftere usulünce işleyin. Çıktı veya ek kullanma biçimini kullanılan defter bakımından noterle teyit edin; yazdırma ya da yapıştırma kendiliğinden defter işlemi oluşturmaz.',
        'İmza sureti ve defter referansı uygulamaya yalnız kayıt olarak eklenir. Uygulamadaki aşama adı imzanın gerçekliğini veya kararın hukuki geçerliliğini doğrulamaz.',
      ]).map(function (text) { return '<li>' + escape(text) + '</li>'; }).join('') + metadata([
        ['Bina / site', f.buildingName], ['Yönetim planı kaynağı', f.managementPlanReference],
        ['Yönetim planı kontrol beyanı', f.planReviewed ? 'Kullanıcı kontrol beyanı kaydetti; kaynak veya uygunluk otomatik doğrulanmadı.' : 'Kontrol beyanı henüz kaydedilmedi.'],
      ]) +
      '<div class="document-notice"><strong>' + (record.draft ? 'TASLAK DOSYA' : 'KULLANICI BEYANINA DAYALI KARAR KAYDI') + '</strong><p>' +
      (record.draft ? 'Toplantı sonucu, teslim, imza ve kurul onayı varsayılmadı. Boş alanları gerçek olaydan sonra tamamlayın.' : 'Gerçek toplantı ve karar bilgisi yetkili kullanıcı tarafından beyan edildi. İmza ve defter işlemleri ayrıca tamamlanır; hukuki geçerlilik doğrulanmış sayılmaz.') +
      '</p></div><p class="document-source-note">Kaynak çerçevesi: 634 sayılı Kat Mülkiyeti Kanunu m29–35; yönetim planı değişikliği için m28 / toplu yapıda m70 ayrı değerlendirilir. Şablon kontrol tarihi: 10.12.2026.</p>', 'instructions', false);
  }
  function invitation(record) {
    var f = record.fields;
    var agenda = f.agenda.length ? '<ol class="document-agenda">' + f.agenda.map(function (item) { return '<li>' + (item ? escape(item) : blank('Gündem maddesi')) + '</li>'; }).join('') + '</ol>' : writing('Gündem maddeleri', 5);
    var kind = f.meetingKind === 'ordinary' ? 'Olağan toplantı' : f.meetingKind === 'extraordinary' ? 'Olağanüstü toplantı' : '';
    return section('invitation', 'Kat malikleri kurulu toplantı çağrısı',
      metadata([['Bina / site', f.buildingName], ['Adres', f.buildingAddress], ['Toplantı türü', kind], ['Çağrı düzenleme tarihi', dateLabel(f.noticeOn)], ['Çağrıyı yapan', f.proposerName]]) +
      '<p>Kat malikleri kurulunun aşağıda belirtilen yer, tarih ve gündemle toplanması planlanmaktadır.</p>' +
      '<table class="document-table"><thead><tr><th scope="col">Toplantı</th><th scope="col">Tarih</th><th scope="col">Saat</th><th scope="col">Yer</th></tr></thead><tbody><tr><th scope="row">İlk toplantı</th><td>' + value(dateLabel(f.firstMeetingOn), 'İlk toplantı tarihi') + '</td><td>' + value(f.firstMeetingTime, 'İlk toplantı saati') + '</td><td>' + value(f.venue, 'İlk toplantı yeri') + '</td></tr><tr><th scope="row">İlk toplantıda yeter sayı sağlanamazsa ikinci toplantı</th><td>' + value(dateLabel(f.secondMeetingOn), 'İkinci toplantı tarihi') + '</td><td>' + value(f.secondMeetingTime, 'İkinci toplantı saati') + '</td><td>' + value(f.secondVenue, 'İkinci toplantı yeri') + '</td></tr></tbody></table>' +
      (f.meetingKind === 'extraordinary' ? '<h3>Olağanüstü toplantı sebebi</h3>' + (f.extraordinaryReason ? paragraph(f.extraordinaryReason) : writing('Sebep açıklaması', 2)) : '') +
      '<h3>Gündem</h3>' + agenda +
      '<p class="document-note">İkinci toplantının belirtilmesi özel karar nisaplarını ortadan kaldırmaz. Temsil belgeleri ve oy hakları toplantıda kontrol edilir.</p>' +
      '<div class="document-single-signature"><span>Çağrıyı düzenleyenin adı, sıfatı ve imzası</span><div class="document-signature-space"></div></div>', 'attachment', true);
  }
  function rosterSections(record, kind) {
    var signers = paddedSigners(record.fields.signers), result = [];
    for (var start = 0; start < signers.length; start += ROWS_PER_SHEET) {
      var number = start / ROWS_PER_SHEET + 1, first = number === 1;
      var delivery = kind === 'delivery_tracker', id = kind + (first ? '' : '_' + number);
      var title = delivery ? 'Çağrı teslim izleme çizelgesi' : 'Hazır bulunanlar ve temsil çizelgesi';
      var rows = signers.slice(start, start + ROWS_PER_SHEET).map(function (signer, index) {
        if (delivery) return '<tr><td>' + (start + index + 1) + '</td><td>' + value(signer.name, 'Muhatap adı') + '</td><td>' + blank('Bölüm / muhatap sıfatı') + '</td><td>' + blank('Gerçek teslim tarihi ve yöntemi') + '</td><td>' + blank('Gönderi / delil referansı') + '</td><td><div class="document-signature-space"></div></td></tr>';
        return '<tr><td>' + (start + index + 1) + '</td><td>' + value(signer.name, 'Adı soyadı') + '</td><td>' + value(signer.capacity, 'Malik / temsilci sıfatı') + '</td><td>' + blank('Bölüm ve temsil belgesi') + '</td><td>' + blank('Arsa payı / oy hakkı') + '</td><td><div class="document-signature-space"></div></td></tr>';
      }).join('');
      var columns = delivery ? ['No', 'Muhatap adı', 'Bölüm / sıfat', 'Gerçek teslim tarihi / yöntemi', 'Delil referansı', 'Teslim alan imzası (uygunsa)'] : ['No', 'Adı soyadı', 'Malik / temsilci', 'Bölüm / temsil belgesi', 'Arsa payı / oy hakkı', 'Katılım imzası'];
      result.push(section(id, title + (number > 1 ? ' — devam ' + number : ''),
        metadata(delivery
          ? [['Bina / site', record.fields.buildingName], ['Birinci toplantı tarihi (planlanan)', dateLabel(record.fields.firstMeetingOn)], ['Çağrı hazırlık tarihi', dateLabel(record.fields.noticeOn)]]
          : [['Bina / site', record.fields.buildingName], ['Toplantı tarihi (gerçekleşen)', dateLabel(record.fields.actualMeetingOn)], ['Karar / tutanak referansı', record.fields.minutesReference]]) +
        '<p class="document-note">' + (delivery ? 'Teslim bilgileri yalnız gerçekleşen işlemden sonra doldurulur. Önceden yazılmış adlar gönderim, teslim veya tebliğ anlamına gelmez.' : 'İsimler yalnız hazırlanan alanlardır. Fiilî katılım, temsil ve oy hakkı ayrıca kaydedilir. Bu imza karar metninin imzası yerine geçmez.') + '</p>' +
        '<table class="document-table document-signatures document-roster"><thead><tr>' + columns.map(function (text) { return '<th scope="col">' + escape(text) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table>' +
        (delivery ? '<p class="document-note">Not: Bu çizelge bir resmî tebligat mazbatası değildir; gerçek gönderi ve teslim belgeleri ayrıca saklanır.</p>' : writing('Toplantı sırasında kontrol edilen temsil / oy hakkı notları', 2)), 'attachment', true));
    }
    return result;
  }
  function decisionCopy(record) {
    var f = record.fields;
    var heading = record.draft ? 'Karar defterine geçirilecek metin — TASLAK' : 'Karar defterine geçirilecek metin — manuel karar kaydı';
    var text = f.decisionText ? paragraph(f.decisionText) : writing('Toplantıda görüşülüp yazılacak karar metni', 7);
    var html = metadata([
      ['Bina / site', f.buildingName], ['Gerçek toplantı tarihi', dateLabel(f.actualMeetingOn)],
      ['Gerçek toplantı turu', f.actualMeetingRound === 'first' ? 'İlk toplantı (kullanıcı kaydı)' : f.actualMeetingRound === 'second' ? 'İkinci toplantı (kullanıcı kaydı)' : ''],
      ['Karar numarası', f.decisionNumber], ['Tutanak referansı', f.minutesReference],
    ]) + '<div class="document-notice">' + (record.draft ? 'Bu metin karar taslağıdır. Toplantı sonucu, kabul, oybirliği veya imza tamamlanmış sayılmaz.' : 'Bu metin kullanıcının gerçek toplantı ve karar beyanından oluşturuldu. İmza ve defter işlemleri ayrıca tamamlanır.') + '</div>' +
      '<h3>' + (record.draft ? 'Görüşülecek karar metni' : 'Kullanıcı tarafından kaydedilen karar metni') + '</h3>' + text +
      votesTable(record) + writing('Karşı oy gerekçeleri (varsa; ilgili kişinin adı ve gerekçesi)', 4) +
      signatureTable(f.signers, 'Karar metni imzaları — toplantıda bulunan maliklerin / uygun yetkili temsilcilerin tamamı') +
      '<p class="document-note">Karşı oy kullananların gerekçeleri yazılır ve imzaları alınır. Gereken ek imza / gerekçe sayfalarının karar ile bağı ve gerçek referansları ayrıca tamamlanır.</p>';
    return section('decision_book_copy', heading, html, 'decision_book_copy', true);
  }
  function electionPreparation(record) {
    var f = record.fields;
    return section('election_preparation', 'Yönetici seçimi için görüşülecek öneri',
      metadata([['Bina / site', f.buildingName], ['Aday / görüşülecek kişi', f.candidateName], ['Önerilen dönem başlangıcı', dateLabel(f.termStartOn)], ['Önerilen dönem bitişi', dateLabel(f.termEndOn)], ['Yönetim planı kaynağı', f.managementPlanReference]]) +
      '<p>Yönetici adayının, görev döneminin ve açık yetki kapsamının kat malikleri kurulunda görüşülmesi için hazırlanmıştır. Seçim sonucu veya görevin kabulü önceden doldurulmaz.</p>' +
      writing('Kararla verilecek yetkiler ve kapsam / tutar / süre sınırları', 5) +
      writing('Banka ve ödeme işlemleri için ayrıca belirtilecek yetki ve sınırlar (varsa)', 3) +
      '<h3>Görevi kabul beyanı — seçim gerçekleştikten sonra doldurulur</h3>' +
      '<p>Adı soyadı / sıfatı: ' + blank('Görevi kabul eden kişi') + '</p><p>Kabul beyanı ve varsa koşulları: ' + blank('Gerçek kabul beyanı') + '</p>' +
      '<div class="document-single-signature"><span>Tarih ve kabul eden kişinin imzası</span><div class="document-signature-space"></div></div>', 'attachment', true);
  }
  function electionVotes(record) {
    return section('election_vote_record', 'Yönetici seçimi oy ve arsa payı kayıt formu',
      metadata([['Bina / site', record.fields.buildingName], ['Gerçek toplantı tarihi', dateLabel(record.fields.actualMeetingOn)], ['Tutanak referansı', record.fields.minutesReference]]) +
      votesTable(record) +
      '<h3>Malik sayısı ve arsa payı — kaynaktan ayrıca doldurulur</h3>' +
      '<table class="document-table document-landshare"><thead><tr><th scope="col">Değerlendirilecek taban</th><th scope="col">Sayı / pay (payda veya toplamıyla)</th><th scope="col">Dayanak / açıklama</th></tr></thead><tbody>' +
      ['Tüm kat malikleri sayısı', 'Seçim lehine olan malik sayısı', 'Toplam arsa payı', 'Toplantıda temsil edilen arsa payı', 'Seçim lehine arsa payı', 'Karşı / çekimser arsa payı'].map(function (label) {
        return '<tr><th scope="row">' + escape(label) + '</th><td>' + blank(label) + '</td><td>' + blank('Dayanak') + '</td></tr>';
      }).join('') + '</tbody></table><p class="document-note">KMK m34 kapsamındaki sayı ve arsa payı çoğunluğu birlikte kontrol edilir. İkinci toplantı bu özel nisabı düşürmez. Bu form otomatik seçim sonucu veya hukuki uygunluk kararı üretmez.</p>' +
      writing('Sayım / temsil kontrolü ve varsa itiraz notu', 3) +
      '<div class="document-single-signature"><span>Sayımı kaydedenlerin adı, sıfatı ve imzası</span><div class="document-signature-space"></div></div>', 'attachment', true);
  }
  function houseRules(record) {
    var f = record.fields;
    var examples = [
      'Ortak alanların geçiş, yangın güvenliği ve kullanım amaçları gözetilerek açık ve düzenli tutulması.',
      'Ortak alan kullanımından sonra temizlik ve düzenin sağlanması; atıkların belirlenen toplama usulüne uygun bırakılması.',
      'Gürültü ve tadilat işlerinde ilgili mevzuatın, yönetim planının ve komşuluk haklarının gözetilmesi; gerekli bilgilendirmenin yapılması.',
      'Ortak tesislerin bakım ihtiyacının ve arızaların yönetime bildirilmesi; ortak eşyaya zarar verilmemesi.',
      'Kişisel bilgilerin ve kişiye ait borç / iletişim kayıtlarının yetkisiz kişilerle paylaşılmaması.',
    ];
    return section('proposed_house_rules', 'Kurula sunulacak ortak alan kullanım önerileri',
      metadata([['Bina / site', f.buildingName], ['Öneriyi hazırlayan', f.proposerName], ['Yönetim planı kaynağı', f.managementPlanReference]]) +
      '<div class="document-notice">GÖRÜŞMEYE SUNULAN ÖNERİ. Tescilli yönetim planı değişikliği veya tek taraflı bağlayıcı yeni yaptırım metni değildir.</div>' +
      (f.decisionText ? paragraph(f.decisionText) : '<p>Aşağıdaki örnek başlıklar bina koşullarına göre düzenlenip kurulda görüşülmek üzere hazırlanmıştır:</p><ol class="document-agenda">' + examples.map(function (item) { return '<li>' + escape(item) + '</li>'; }).join('') + '</ol>') +
      writing('Kurulda önerilen değişiklikler / çıkarılacak maddeler', 4) +
      '<p class="document-note">Öneri üzerinde anlaşılması ve gerçek kararın alınması ayrı olaylardır. Son metin, oylar, karşı oylar ve katılanların karar imzaları karar defteri kopyasında ayrıca tamamlanır.</p>', 'attachment', false);
  }
  function collect(record) {
    var sections = [instructions(record), invitation(record)];
    sections = sections.concat(rosterSections(record, 'delivery_tracker'), rosterSections(record, 'attendance_sheet'));
    if (record.templateCode === 'manager_election') {
      sections.push(electionPreparation(record), electionVotes(record));
    } else if (record.templateCode === 'house_rules') sections.push(houseRules(record));
    sections.push(decisionCopy(record));
    return sections;
  }
  function header(record) {
    return '<div><strong>' + escape(record.fields.buildingName || 'Bina / site adı doldurulacak') + '</strong><span>Yönetir · belge hazırlığı</span></div><div><span>Kayıt: ' + escape(record.id) + '</span><span>Sürüm ' + record.version + ' · Revizyon ' + record.revision + ' · Şablon ' + escape(record.templateVersion) + '</span></div>';
  }
  function pageMetadata(record) {
    function wrap(text, columns) {
      return text.split('\n').map(function (line) {
        var rows = [], rest = Array.from(line);
        while (rest.length > columns) {
          var cut = rest.slice(0, columns + 1).lastIndexOf(' ');
          if (cut < 1) cut = columns;
          rows.push(rest.splice(0, cut).join(''));
          if (rest[0] === ' ') rest.shift();
        }
        rows.push(rest.join(''));
        return rows.join('\n');
      }).join('\n');
    }
    // Explicit wrapping also covers browsers that ignore overflow-wrap in margin boxes.
    var left = wrap(record.fields.buildingName || 'Bina / site adı doldurulacak', 30) + '\nYönetir · belge hazırlığı';
    var right = wrap('Kayıt: ' + record.id, 33) + '\nSürüm ' + record.version + ' · Revizyon ' + record.revision + ' · Şablon ' + record.templateVersion;
    var lines = Math.max(left.split('\n').length, right.split('\n').length);
    var margin = Math.max(31, Math.ceil(lines * 8 * 1.3 * 25.4 / 72 + 5));
    return '<style class="document-page-metadata">@page{margin-top:' + margin + 'mm;@top-left{content:' + cssString(left) + '}@top-right{content:' + cssString(right) + '}}</style>';
  }
  function render(record, options) {
    var data = normalize(record), opts = options === undefined ? {} : options;
    if (!object(opts)) fail('INVALID_OPTIONS', 'Yazdırma seçenekleri nesne olmalı.');
    if (opts.includeInstructions !== undefined && typeof opts.includeInstructions !== 'boolean') fail('INVALID_OPTIONS', 'Yönerge seçimi doğru/yanlış olmalı.');
    var all = collect(data), selected = opts.section === undefined ? 'all' : opts.section;
    if (typeof selected !== 'string' || (selected !== 'all' && !all.some(function (item) { return item.id === selected; }))) fail('UNKNOWN_SECTION', 'Yazdırılacak belge bölümü tanınmıyor.');
    var chosen = all.filter(function (item) { return (selected === 'all' || item.id === selected) && (opts.includeInstructions !== false || item.kind !== 'instructions'); });
    if (!chosen.length) fail('EMPTY_SELECTION', 'Yazdırılacak bir belge bölümü seçin.');
    var banner = data.draft ? 'KARAR VE EVRAK TASLAĞI' : 'KULLANICI BEYANINA DAYALI KARAR KAYDI';
    var html = '<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>' + escape(data.title) + '</title><link rel="stylesheet" href="/document-print.css">' + pageMetadata(data) + '</head><body class="yonetir-print-document' + (data.draft ? ' document-is-draft' : '') + '">' +
      (data.draft ? '<div class="document-watermark" aria-hidden="true">TASLAK</div>' : '') +
      '<main class="document-pages">' + chosen.map(function (item) {
        return '<section class="document-sheet" data-document-section="' + escape(item.id) + '" data-document-kind="' + escape(item.kind) + '"><div class="document-screen-header">' + header(data) + '</div><p class="document-status">' + banner + (item.kind === 'instructions' ? ' · KULLANIM YÖNERGESİ' : item.kind === 'decision_book_copy' ? ' · KARAR DEFTERİ METNİ' : ' · AYRI EK') + '</p><h1>' + escape(item.title) + '</h1>' + item.html + '</section>';
      }).join('') + '</main></body></html>';
    return {
      title: data.title, html: html, draft: data.draft, templateVersion: TEMPLATE_VERSION,
      sectionCount: chosen.length, sections: all.map(function (item) { return { id: item.id, title: item.title, kind: item.kind, signable: item.signable }; }),
    };
  }

  return Object.freeze({
    TEMPLATE_VERSION: TEMPLATE_VERSION, render: render, renderDocument: render,
    listTemplates: function () { return CODES.map(function (code) { return { code: code, title: TITLES[code], templateVersion: TEMPLATE_VERSION }; }); },
  });
});
