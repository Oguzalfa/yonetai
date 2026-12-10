/* Guided document drafts and manually recorded evidence; never a legal validity or signature check. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./plans.js'), typeof globalThis.crypto === 'object' ? globalThis.crypto : require('node:crypto'));
  } else {
    root.YonetirDocumentWorkflows = factory(root.YonetirPlans, root.crypto);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (plans, cryptoApi) {
  'use strict';

  var VERSION = 1;
  var TEMPLATE_VERSION = '2026-12-10.1';
  var FEATURE = 'documents.guided_preparation';
  var ROLES = ['admin', 'advisor', 'lawyer', 'auditor'];
  var PERMISSIONS = {
    'document.create': ['admin', 'advisor'],
    'document.edit': ['admin', 'advisor'],
    'document.review': ['admin'],
    'document.confirm_decision': ['admin'],
    'document.signed_copy': ['admin'],
    'document.book_reference': ['admin'],
  };
  var STATUSES = ['draft', 'reviewed', 'signed_copy_recorded', 'book_reference_recorded'];
  var TEMPLATES = [
    { code: 'meeting_pack', title: 'Toplantı hazırlık paketi', version: TEMPLATE_VERSION },
    { code: 'manager_election', title: 'Yönetici seçimi hazırlığı', version: TEMPLATE_VERSION },
    { code: 'house_rules', title: 'Apartman kuralları hazırlığı', version: TEMPLATE_VERSION },
  ];
  var TEXT_FIELDS = {
    buildingName: 160, buildingAddress: 500, venue: 300, secondVenue: 300,
    proposerName: 120, decisionText: 12000, extraordinaryReason: 2000,
    managementPlanReference: 500, candidateName: 120, minutesReference: 500, decisionNumber: 120,
  };
  var DATE_FIELDS = ['firstMeetingOn', 'secondMeetingOn', 'noticeOn', 'termStartOn', 'termEndOn', 'actualMeetingOn'];
  var TIME_FIELDS = ['firstMeetingTime', 'secondMeetingTime'];
  var EDITABLE_FIELDS = Object.keys(TEXT_FIELDS).concat(DATE_FIELDS, TIME_FIELDS, ['agenda', 'signers', 'meetingKind', 'planReviewed', 'actualMeetingRound', 'votes']);

  function fail(code, message) { var error = new Error(message); error.code = code; throw error; }
  function object(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function freeze(value) {
    if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
    return value;
  }
  function keys(value, allowed, label) {
    if (!object(value)) fail('INVALID_OBJECT', label + ' nesne olmalı.');
    Object.keys(value).forEach(function (key) {
      if (allowed.indexOf(key) < 0) fail('UNKNOWN_FIELD', label + ' desteklenmeyen alan içeriyor: ' + key + '.');
    });
  }
  function text(value, label, maximum, optional) {
    if (optional && (value === undefined || value === null || value === '')) return '';
    if (typeof value !== 'string') fail('INVALID_TEXT', label + ' metin olmalı.');
    var clean = value.trim();
    if (!clean && !optional) fail('REQUIRED_TEXT', label + ' gerekli.');
    if (clean.length > maximum || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(clean)) fail('INVALID_TEXT', label + ' geçersiz veya çok uzun.');
    return clean;
  }
  function storedText(value, label, maximum, optional) {
    if (typeof value !== 'string' || text(value, label, maximum, optional) !== value) fail('INVALID_STORED_TEXT', label + ' kayıt biçimi geçersiz.');
  }
  function integer(value, label, minimum) {
    if (!Number.isSafeInteger(value) || value < minimum) fail('INVALID_INTEGER', label + ' güvenli bir tam sayı olmalı.');
    return value;
  }
  function increment(value, label) {
    if (!Number.isSafeInteger(value + 1)) fail('REVISION_RANGE_EXCEEDED', label + ' güvenli sürüm sınırını aşıyor.');
    return value + 1;
  }
  function date(value, label, optional) {
    if (optional && (value === undefined || value === null || value === '')) return null;
    if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) fail('INVALID_DATE', label + ' YYYY-AA-GG biçiminde olmalı.');
    var parts = value.split('-').map(Number);
    var parsed = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    if (parsed.getUTCFullYear() !== parts[0] || parsed.getUTCMonth() !== parts[1] - 1 || parsed.getUTCDate() !== parts[2]) fail('INVALID_DATE', label + ' geçerli bir takvim tarihi olmalı.');
    return value;
  }
  function time(value, label) {
    if (value === undefined || value === null || value === '') return '';
    if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) fail('INVALID_TIME', label + ' SS:DD biçiminde olmalı.');
    return value;
  }
  function dayGap(first, second) {
    var start = first.split('-').map(Number), end = second.split('-').map(Number);
    return (Date.UTC(end[0], end[1] - 1, end[2]) - Date.UTC(start[0], start[1] - 1, start[2])) / 86400000;
  }
  function timestamp(value) {
    if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) fail('INVALID_TIMESTAMP', 'Kayıt zamanı geçersiz.');
    return value;
  }
  function enumeration(value, choices, label, optional) {
    if (optional && (value === undefined || value === null || value === '')) return null;
    if (choices.indexOf(value) < 0) fail('INVALID_ENUM', label + ' geçersiz.');
    return value;
  }
  function same(first, second) {
    if (first === second) return true;
    if (Array.isArray(first) || Array.isArray(second)) return Array.isArray(first) && Array.isArray(second) && first.length === second.length && first.every(function (item, index) { return same(item, second[index]); });
    if (!object(first) || !object(second)) return false;
    var firstKeys = Object.keys(first).sort(), secondKeys = Object.keys(second).sort();
    return same(firstKeys, secondKeys) && firstKeys.every(function (key) { return same(first[key], second[key]); });
  }
  function getTemplate(code) {
    var found = TEMPLATES.find(function (template) { return template.code === code; });
    if (!found) fail('UNKNOWN_TEMPLATE', 'Desteklenen bir belge şablonu seçin.');
    return found;
  }
  function listTemplates() { return TEMPLATES; }
  function normalizeFields(input, stored) {
    keys(input, stored ? EDITABLE_FIELDS.concat(['actualDecisionConfirmed']) : EDITABLE_FIELDS, 'Belge alanları');
    var output = {};
    Object.keys(TEXT_FIELDS).forEach(function (key) { output[key] = text(input[key], key, TEXT_FIELDS[key], true); });
    DATE_FIELDS.forEach(function (key) { output[key] = date(input[key], key, true); });
    TIME_FIELDS.forEach(function (key) { output[key] = time(input[key], key); });
    output.meetingKind = enumeration(input.meetingKind, ['ordinary', 'extraordinary'], 'Toplantı türü', true);
    output.actualMeetingRound = enumeration(input.actualMeetingRound, ['first', 'second'], 'Gerçekleşen toplantı sırası', true);
    if (input.planReviewed !== undefined && typeof input.planReviewed !== 'boolean') fail('INVALID_BOOLEAN', 'Yönetim planı incelemesi açık bir doğru/yanlış değeri olmalı.');
    output.planReviewed = input.planReviewed === true;
    if (output.planReviewed && !output.managementPlanReference) fail('PLAN_REFERENCE_REQUIRED', 'Yönetim planı incelendi beyanı için plan referansı gerekli.');
    if (input.agenda !== undefined && (!Array.isArray(input.agenda) || input.agenda.length > 40)) fail('INVALID_AGENDA', 'Gündem en fazla 40 metin maddesinden oluşmalı.');
    output.agenda = (input.agenda || []).map(function (item) { return text(item, 'Gündem maddesi', 1000); });
    if (input.signers !== undefined && (!Array.isArray(input.signers) || input.signers.length > 200)) fail('INVALID_SIGNERS', 'İmza alanları en fazla 200 kişilik bir liste olmalı.');
    output.signers = (input.signers || []).map(function (item) {
      keys(item, ['name', 'capacity'], 'İmza alanı');
      var signer = { name: text(item.name, 'İmza alanındaki ad', 120, true), capacity: text(item.capacity, 'İmza alanındaki sıfat', 160, true) };
      if (!signer.name && !signer.capacity) fail('EMPTY_SIGNER', 'İmza alanı için ad veya sıfat girin.');
      return signer;
    });
    output.votes = null;
    if (input.votes !== undefined && input.votes !== null) {
      var voteKeys = ['eligibleVotes', 'presentVotes', 'yesVotes', 'noVotes', 'abstainVotes'];
      keys(input.votes, voteKeys, 'Manuel oy kaydı');
      var votes = {};
      voteKeys.forEach(function (key) { votes[key] = integer(input.votes[key], key, key === 'eligibleVotes' ? 1 : 0); });
      var cast = BigInt(votes.yesVotes) + BigInt(votes.noVotes) + BigInt(votes.abstainVotes);
      if (votes.presentVotes > votes.eligibleVotes || cast > BigInt(votes.presentVotes)) fail('INCONSISTENT_VOTES', 'Girilen oy sayıları mevcut oy tabanını veya katılımı aşamaz.');
      if (!output.actualMeetingOn || !output.actualMeetingRound || !output.minutesReference) fail('VOTE_EVIDENCE_REQUIRED', 'Oy sayıları için gerçek toplantı tarihi, toplantı sırası ve tutanak referansı gerekli.');
      output.votes = votes;
    }
    if (output.firstMeetingOn && output.secondMeetingOn && output.secondMeetingOn <= output.firstMeetingOn) fail('INVALID_EVENT_ORDER', 'İkinci toplantı tarihi birinci toplantıdan sonra olmalı.');
    if (output.termStartOn && output.termEndOn && output.termEndOn < output.termStartOn) fail('INVALID_EVENT_ORDER', 'Görev dönemi sonu başlangıcından önce olamaz.');
    output.actualDecisionConfirmed = false;
    if (stored) {
      if (typeof input.actualDecisionConfirmed !== 'boolean') fail('INVALID_BOOLEAN', 'Gerçek karar teyit durumu eksik veya geçersiz.');
      output.actualDecisionConfirmed = input.actualDecisionConfirmed;
    }
    return output;
  }
  function context(input) {
    if (!object(input) || ROLES.indexOf(input.role) < 0) fail('ROLE_FORBIDDEN', 'Belgelere yalnız yönetici, danışman, avukat veya denetçi erişebilir.');
    if (!plans || typeof plans.getPlan !== 'function' || typeof plans.hasFeature !== 'function') fail('PLAN_CATALOG_UNAVAILABLE', 'Paket yetki kataloğu yüklenemedi.');
    var selected = plans.getPlan(input.planCode, input.planVersion);
    return {
      tenantId: text(input.tenantId, 'Kurum kimliği', 120), buildingId: text(input.buildingId, 'Bina kimliği', 120),
      role: input.role, actorName: text(input.actorName, 'İşlemi yapan kişi', 120), planCode: selected.code, planVersion: selected.version,
    };
  }
  function scoped(record, ctx) { return record.tenantId === ctx.tenantId && record.buildingId === ctx.buildingId; }
  function status(record) { return record.bookReference ? 'book_reference_recorded' : record.signedCopy ? 'signed_copy_recorded' : record.review ? 'reviewed' : 'draft'; }

  function readiness(record) {
    if (!object(record)) fail('INVALID_DOCUMENT', 'Belge kaydı gerekli.');
    getTemplate(record.templateCode);
    var fields = normalizeFields(record.fields, Object.hasOwn(record.fields || {}, 'actualDecisionConfirmed'));
    var missing = [], decisionMissing = [], warnings = [];
    function required(field, label) { if (fields[field] === '' || fields[field] === null || (Array.isArray(fields[field]) && !fields[field].length)) missing.push({ field: field, label: label }); }
    [['buildingName', 'Bina adı'], ['buildingAddress', 'Bina adresi'], ['proposerName', 'Hazırlayan / çağrıyı öneren'], ['firstMeetingOn', 'Birinci toplantı tarihi'], ['firstMeetingTime', 'Birinci toplantı saati'], ['venue', 'Toplantı yeri'], ['agenda', 'Gündem']].forEach(function (item) { required(item[0], item[1]); });
    [['secondMeetingOn', 'İkinci toplantı tarihi'], ['secondMeetingTime', 'İkinci toplantı saati'], ['secondVenue', 'İkinci toplantı yeri']].forEach(function (item) { required(item[0], item[1]); });
    if (record.templateCode === 'manager_election') required('candidateName', 'Önerilen yönetici adayı');
    if (record.templateCode === 'house_rules') required('decisionText', 'Önerilen kural metni');
    if (fields.meetingKind === 'extraordinary') required('extraordinaryReason', 'Olağanüstü toplantının önemli sebebi');
    [['actualMeetingOn', 'Gerçek toplantı tarihi'], ['actualMeetingRound', 'Gerçekleşen toplantı sırası'], ['minutesReference', 'Gerçek toplantı tutanağı referansı'], ['decisionNumber', 'Karar numarası'], ['decisionText', 'Gerçek karar metni']].forEach(function (item) { if (!fields[item[0]]) decisionMissing.push({ field: item[0], label: item[1] }); });
    if (!fields.managementPlanReference || !fields.planReviewed) warnings.push({ code: 'MANAGEMENT_PLAN_REVIEW_MISSING', message: 'Kayıtlı yönetim planı ve karar verecek organ henüz doğrulanmadı. Bina, blok ve toplu yapı kapsamı ayrıca incelenmeli.' });
    if (!fields.meetingKind) warnings.push({ code: 'MEETING_KIND_UNKNOWN', message: 'Toplantının olağan veya olağanüstü niteliği belirlenmedi; çağrı koşulları ayrıca incelenmeli.' });
    if (fields.meetingKind === 'extraordinary') warnings.push({ code: 'EXTRAORDINARY_NOTICE_REVIEW', message: 'Olağanüstü çağrının önemli sebebi, süresi ve her hak sahibine bildirimi ayrıca doğrulanmalı. Tarih girilmesi teslim kanıtı değildir.' });
    if (fields.firstMeetingOn && fields.secondMeetingOn) {
      var interval = dayGap(fields.firstMeetingOn, fields.secondMeetingOn);
      if (interval < 7 || interval > 15) warnings.push({ code: 'SECOND_MEETING_INTERVAL_REVIEW', message: 'İki toplantı arasında ' + interval + ' gün var. 7–15 günlük ikinci toplantı hazırlık aralığı yeniden incelenmeli; bu uyarı kararın hukuki geçerliliğini belirlemez.' });
    }
    if (fields.meetingKind === 'extraordinary' && fields.noticeOn && fields.firstMeetingOn && dayGap(fields.noticeOn, fields.firstMeetingOn) < 15) warnings.push({ code: 'EXTRAORDINARY_NOTICE_INTERVAL_REVIEW', message: 'Girilen olağanüstü çağrı ile birinci toplantı tarihleri arasında 15 günden az süre var. Çağrının ve her hak sahibine bildirimin dayanakları ayrıca incelenmeli; bildirim gerçekleşmiş sayılmaz.' });
    if (!fields.actualDecisionConfirmed) warnings.push({ code: 'NO_ACTUAL_DECISION_CONFIRMATION', message: 'Gerçek toplantı kararı ayrıca yönetici tarafından teyit edilmedi. Hazırlık veya imza kopyası kaydı kararın gerçekleştiğini göstermez.' });
    if (record.templateCode === 'manager_election' && !fields.votes) warnings.push({ code: 'MANAGER_VOTE_EVIDENCE_MISSING', message: 'Yönetici seçimi için gerçek oy sayıları ve arsa payı dayanağı eksik. Kişi/oy ve arsa payı çoğunluğu, yetkili organ ile birlikte ayrıca incelenmeli.' });
    if (fields.votes) warnings.push({ code: 'MANUAL_VOTES_NO_QUORUM', message: 'Oy sayıları yalnız manuel bir olay beyanıdır. Katılım, temsil ve arsa payı doğrulanmadı; nisap veya karar geçerliliği hesaplanmadı.' });
    var scheduled = fields.actualMeetingRound === 'second' ? fields.secondMeetingOn : fields.firstMeetingOn;
    if (fields.actualMeetingOn && scheduled && fields.actualMeetingOn !== scheduled) warnings.push({ code: 'ACTUAL_DATE_DIFFERS_FROM_PLAN', message: 'Gerçek toplantı tarihi hazırlık tarihinden farklı. Yeni çağrı ve erteleme dayanakları ayrıca incelenmeli.' });
    return {
      canReview: missing.length === 0, missingFields: missing, warnings: warnings,
      canConfirmDecision: !!record.review && !record.decisionConfirmation && decisionMissing.length === 0,
      decisionMissingFields: decisionMissing, legalValidity: 'not_assessed',
    };
  }

  function validateStore(store) {
    keys(store, ['version', 'revision', 'documents', 'events'], 'Belge deposu');
    if (store.version !== VERSION || !Array.isArray(store.documents) || !Array.isArray(store.events)) fail('INVALID_STORE', 'Belge deposu sürümü veya koleksiyonları geçersiz.');
    integer(store.revision, 'Depo revizyonu', 0);
    if (store.events.length !== store.revision) fail('INVALID_EVENT_HISTORY', 'Depo revizyonu işlem geçmişiyle uyuşmuyor.');
    var allIds = new Set(), documents = new Map(), histories = new Map();
    function identity(record) {
      ['id', 'tenantId', 'buildingId'].forEach(function (field) { storedText(record[field], 'Kayıt kimliği ve kapsamı', field === 'id' ? 180 : 120); });
      if (allIds.has(record.id)) fail('DUPLICATE_ID', 'Belge ve olay kimlikleri benzersiz olmalı.');
      allIds.add(record.id);
    }
    function evidence(record, kind, revision, earliest) {
      if (record === null) return;
      var allowed = kind === 'review' ? ['revision', 'reviewedAt', 'reviewedBy', 'reviewedRole', 'acknowledgeDraft', 'note'] : kind === 'decisionConfirmation' ? ['revision', 'confirmedAt', 'confirmedBy', 'confirmedRole', 'acknowledgeActualDecision'] : kind === 'signedCopy' ? ['revision', 'reference', 'signedOn', 'recordedAt', 'recordedBy', 'recordedRole', 'acknowledgeEvidenceOnly'] : ['revision', 'reference', 'entryOn', 'recordedAt', 'recordedBy', 'recordedRole', 'acknowledgeEvidenceOnly'];
      keys(record, allowed, 'Belge kanıt kaydı');
      if (record.revision !== revision) fail('EVIDENCE_REVISION_MISMATCH', 'Kanıt kaydı aynı belge revizyonuna ait olmalı.');
      var at = kind === 'review' ? 'reviewedAt' : kind === 'decisionConfirmation' ? 'confirmedAt' : 'recordedAt';
      var by = kind === 'review' ? 'reviewedBy' : kind === 'decisionConfirmation' ? 'confirmedBy' : 'recordedBy';
      var role = kind === 'review' ? 'reviewedRole' : kind === 'decisionConfirmation' ? 'confirmedRole' : 'recordedRole';
      timestamp(record[at]); storedText(record[by], 'Kanıt kaydını yapan kişi', 120);
      if (record[role] !== 'admin' || record[at] < earliest) fail('INVALID_EVIDENCE_ACTOR', 'Kanıt kaydının yönetici ve zaman bilgisi geçersiz.');
      if (kind === 'review') {
        if (record.acknowledgeDraft !== true) fail('REVIEW_ACK_REQUIRED', 'İnceleme, taslak niteliğini açıkça kabul etmeli.');
        storedText(record.note, 'İnceleme notu', 2000, true);
      } else if (kind === 'decisionConfirmation') {
        if (record.acknowledgeActualDecision !== true) fail('DECISION_ACK_REQUIRED', 'Gerçek toplantı kararı açıkça teyit edilmeli.');
      } else {
        storedText(record.reference, 'Kanıt referansı', 500);
        date(record[kind === 'signedCopy' ? 'signedOn' : 'entryOn'], 'Kanıt tarihi');
        if (record.acknowledgeEvidenceOnly !== true) fail('EVIDENCE_ACK_REQUIRED', 'Kanıt referansının manuel niteliği açıkça kabul edilmeli.');
      }
    }
    function snapshot(record, templateCode, earliest) {
      integer(record.revision, 'İçerik revizyonu', 1);
      storedText(record.title, 'Belge başlığı', 200);
      if (!same(normalizeFields(record.fields, true), record.fields)) fail('INVALID_STORED_FIELDS', 'Saklanan belge alanları normalize edilmiş şemayla uyuşmuyor.');
      if (STATUSES.indexOf(record.status) < 0 || status(record) !== record.status) fail('INVALID_DOCUMENT_STATUS', 'Belge aşaması kanıt kayıtlarıyla uyuşmuyor.');
      if (record.review === undefined || record.decisionConfirmation === undefined || record.signedCopy === undefined || record.bookReference === undefined) fail('MISSING_EVIDENCE_STATE', 'Belgenin kanıt aşamaları eksik.');
      evidence(record.review, 'review', record.revision, earliest);
      evidence(record.decisionConfirmation, 'decisionConfirmation', record.revision, record.review ? record.review.reviewedAt : earliest);
      evidence(record.signedCopy, 'signedCopy', record.revision, record.review ? record.review.reviewedAt : earliest);
      evidence(record.bookReference, 'bookReference', record.revision, record.signedCopy ? record.signedCopy.recordedAt : earliest);
      var ready = readiness({ templateCode: templateCode, fields: record.fields, review: record.review, decisionConfirmation: record.decisionConfirmation });
      if (record.review && !ready.canReview) fail('INCOMPLETE_REVIEW', 'Eksik hazırlık alanlarıyla inceleme kaydı saklanamaz.');
      if ((record.decisionConfirmation || record.signedCopy) && !record.review) fail('REVIEW_REQUIRED', 'Gerçek karar veya imzalı kopya kaydı önce hazırlık incelemesi gerektirir.');
      if (!!record.decisionConfirmation !== record.fields.actualDecisionConfirmed || (record.decisionConfirmation && ready.decisionMissingFields.length)) fail('INVALID_DECISION_CONFIRMATION', 'Gerçek karar teyidi kanıt alanlarıyla uyuşmuyor.');
      if (record.signedCopy && !record.decisionConfirmation) fail('DECISION_CONFIRMATION_REQUIRED', 'Karara ilişkin imzalı kopyadan önce gerçek toplantı kararı beyanı gerekli.');
      if (record.signedCopy && record.signedCopy.signedOn < record.fields.actualMeetingOn) fail('INVALID_EVENT_ORDER', 'Karara ilişkin imzalı kopya tarihi gerçek toplantıdan önce olamaz.');
      if (record.bookReference && !record.signedCopy) fail('SIGNED_COPY_REQUIRED', 'Karar defteri referansı için imzalı kopya referansı gerekli.');
      if (record.bookReference && record.bookReference.entryOn < record.signedCopy.signedOn) fail('INVALID_EVENT_ORDER', 'Deftere kayıt tarihi imzalı kopya tarihinden önce olamaz.');
      timestamp(record.updatedAt); storedText(record.updatedBy, 'Son işlemi yapan kişi', 120);
      enumeration(record.updatedRole, ROLES, 'Son işlem rolü');
      if (record.updatedAt < earliest) fail('INVALID_EVENT_ORDER', 'Belge güncelleme zamanı oluşturma zamanından önce olamaz.');
      [record.review && record.review.reviewedAt, record.decisionConfirmation && record.decisionConfirmation.confirmedAt, record.signedCopy && record.signedCopy.recordedAt, record.bookReference && record.bookReference.recordedAt].filter(Boolean).forEach(function (at) { if (at > record.updatedAt) fail('INVALID_EVENT_ORDER', 'Kanıt zamanı belge güncellemesinden sonra olamaz.'); });
    }
    store.documents.forEach(function (record) {
      keys(record, ['id', 'tenantId', 'buildingId', 'templateCode', 'templateVersion', 'sourceMeetingId', 'version', 'revision', 'title', 'fields', 'status', 'review', 'decisionConfirmation', 'signedCopy', 'bookReference', 'history', 'createdAt', 'createdBy', 'createdRole', 'updatedAt', 'updatedBy', 'updatedRole'], 'Belge kaydı');
      identity(record); getTemplate(record.templateCode);
      if (record.templateVersion !== TEMPLATE_VERSION) fail('UNKNOWN_TEMPLATE_VERSION', 'Belge şablon sürümü desteklenmiyor.');
      storedText(record.sourceMeetingId, 'Kaynak toplantı kimliği', 180, true);
      integer(record.version, 'Belge sürümü', 1);
      timestamp(record.createdAt); storedText(record.createdBy, 'Belgeyi hazırlayan kişi', 120);
      enumeration(record.createdRole, ['admin', 'advisor'], 'Belgeyi hazırlayan rol');
      snapshot(record, record.templateCode, record.createdAt);
      if (!Array.isArray(record.history) || record.history.length !== record.revision - 1) fail('INVALID_REVISION_HISTORY', 'Belge revizyon geçmişi kesintisiz olmalı.');
      var previousVersion = 0, previousArchive = record.createdAt;
      record.history.forEach(function (entry, index) {
        keys(entry, ['version', 'revision', 'title', 'fields', 'sourceMeetingId', 'status', 'review', 'decisionConfirmation', 'signedCopy', 'bookReference', 'updatedAt', 'updatedBy', 'updatedRole', 'archivedAt', 'archivedBy', 'archivedRole'], 'Revizyon geçmişi');
        integer(entry.version, 'Geçmiş belge sürümü', 1);
        if (entry.revision !== index + 1 || entry.version <= previousVersion || entry.version >= record.version) fail('INVALID_REVISION_HISTORY', 'Geçmiş revizyon veya sürüm sırası geçersiz.');
        snapshot(entry, record.templateCode, record.createdAt);
        storedText(entry.sourceMeetingId, 'Kaynak toplantı kimliği', 180, true);
        timestamp(entry.archivedAt); storedText(entry.archivedBy, 'Revizyonu değiştiren kişi', 120);
        enumeration(entry.archivedRole, ['admin', 'advisor'], 'Revizyonu değiştiren rol');
        if (entry.archivedAt < entry.updatedAt || entry.archivedAt < previousArchive || entry.archivedAt > record.updatedAt) fail('INVALID_REVISION_HISTORY', 'Revizyon geçmişinin zaman sırası geçersiz.');
        previousVersion = entry.version; previousArchive = entry.archivedAt;
      });
      documents.set(record.id, record); histories.set(record.id, []);
    });
    var lastAt = '';
    store.events.forEach(function (event) {
      keys(event, ['id', 'tenantId', 'buildingId', 'documentId', 'documentVersion', 'revision', 'type', 'actorName', 'actorRole', 'createdAt'], 'Belge olay kaydı');
      identity(event); timestamp(event.createdAt); storedText(event.actorName, 'İşlemi yapan kişi', 120);
      if (!Object.hasOwn(PERMISSIONS, event.type) || PERMISSIONS[event.type].indexOf(event.actorRole) < 0) fail('INVALID_EVENT_ACTOR', 'Olayın komutu veya rolü geçersiz.');
      if (event.createdAt < lastAt) fail('INVALID_EVENT_ORDER', 'Olay zamanları sırayla saklanmalı.');
      lastAt = event.createdAt;
      var record = documents.get(event.documentId);
      if (!record || !scoped(event, record)) fail('INVALID_EVENT_SCOPE', 'Olay aynı kurum ve binadaki belgeye bağlı olmalı.');
      integer(event.documentVersion, 'Olay belge sürümü', 1); integer(event.revision, 'Olay içerik revizyonu', 1);
      var history = histories.get(record.id), previous = history[history.length - 1];
      if (event.documentVersion !== history.length + 1 || (!previous && (event.type !== 'document.create' || event.revision !== 1)) || (previous && (event.type === 'document.create' || event.revision !== previous.revision + (event.type === 'document.edit' ? 1 : 0)))) fail('INVALID_EVENT_HISTORY', 'Olayların sürüm ve içerik revizyonu sırası tutarsız.');
      history.push(event);
    });
    store.documents.forEach(function (record) {
      var history = histories.get(record.id), first = history[0], last = history[history.length - 1];
      if (!first || history.length !== record.version || last.revision !== record.revision || first.createdAt !== record.createdAt || first.actorName !== record.createdBy || first.actorRole !== record.createdRole || last.createdAt !== record.updatedAt || last.actorName !== record.updatedBy || last.actorRole !== record.updatedRole) fail('INVALID_EVENT_HISTORY', 'Belge kimliği ve sürümü olay geçmişiyle uyuşmuyor.');
      record.history.forEach(function (entry) {
        var previous = history[entry.version - 1], edit = history[entry.version];
        if (!previous || !edit || edit.type !== 'document.edit' || previous.revision !== entry.revision || previous.createdAt !== entry.updatedAt || previous.actorName !== entry.updatedBy || previous.actorRole !== entry.updatedRole || edit.createdAt !== entry.archivedAt || edit.actorName !== entry.archivedBy || edit.actorRole !== entry.archivedRole) fail('INVALID_REVISION_HISTORY', 'Revizyon snapshotı olay geçmişiyle uyuşmuyor.');
      });
      record.history.concat([record]).forEach(function (entry) {
        var events = history.filter(function (event) { return event.revision === entry.revision; });
        var expectedTypes = [entry.revision === 1 ? 'document.create' : 'document.edit'];
        var stages = [
          ['review', 'document.review', 'reviewedAt', 'reviewedBy', 'reviewedRole'],
          ['decisionConfirmation', 'document.confirm_decision', 'confirmedAt', 'confirmedBy', 'confirmedRole'],
          ['signedCopy', 'document.signed_copy', 'recordedAt', 'recordedBy', 'recordedRole'],
          ['bookReference', 'document.book_reference', 'recordedAt', 'recordedBy', 'recordedRole'],
        ];
        stages.forEach(function (stage) {
          var item = entry[stage[0]];
          if (!item) return;
          expectedTypes.push(stage[1]);
          var event = events.find(function (candidate) { return candidate.type === stage[1]; });
          if (!event || event.createdAt !== item[stage[2]] || event.actorName !== item[stage[3]] || event.actorRole !== item[stage[4]]) fail('EVIDENCE_EVENT_MISMATCH', 'Kanıt aşaması, onu kaydeden olayla uyuşmuyor.');
        });
        if (!same(events.map(function (event) { return event.type; }), expectedTypes) || events[events.length - 1].documentVersion !== entry.version) fail('INVALID_STAGE_HISTORY', 'Belge aşamaları aynı revizyonda sırasıyla ve ayrı olaylarla kaydedilmeli.');
      });
    });
    return true;
  }

  function createSeed() { return { version: VERSION, revision: 0, documents: [], events: [] }; }
  function select(store, input) {
    validateStore(store);
    var ctx = context(input);
    return { version: VERSION, revision: store.revision, documents: clone(store.documents.filter(function (record) { return scoped(record, ctx); })), events: clone(store.events.filter(function (event) { return scoped(event, ctx); })) };
  }
  function id(prefix) {
    if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function') fail('CRYPTO_UNAVAILABLE', 'Güvenli belge kimliği oluşturma desteği gerekli.');
    return prefix + '-' + cryptoApi.randomUUID();
  }
  function apply(store, input, command) {
    validateStore(store);
    var ctx = context(input);
    if (!object(command) || !Object.hasOwn(PERMISSIONS, command.type)) fail('UNKNOWN_COMMAND', 'Desteklenen bir belge işlemi gerekli.');
    if (PERMISSIONS[command.type].indexOf(ctx.role) < 0) fail('ROLE_FORBIDDEN', 'Bu demo rolü belge işlemini yapamaz.');
    if (!plans.hasFeature(ctx.planCode, FEATURE, ctx.planVersion)) fail('FEATURE_REQUIRED', 'Yeni belge işlemi için rehberli belge hazırlama hizmet hakkı gerekli. Önceki belgelere erişim korunur.');
    var commandKeys = {
      'document.create': ['type', 'templateCode', 'title', 'fields', 'sourceMeetingId'],
      'document.edit': ['type', 'documentId', 'expectedVersion', 'title', 'fields', 'sourceMeetingId'],
      'document.review': ['type', 'documentId', 'expectedVersion', 'acknowledgeDraft', 'note'],
      'document.confirm_decision': ['type', 'documentId', 'expectedVersion', 'acknowledgeActualDecision'],
      'document.signed_copy': ['type', 'documentId', 'expectedVersion', 'reference', 'signedOn', 'acknowledgeEvidenceOnly'],
      'document.book_reference': ['type', 'documentId', 'expectedVersion', 'reference', 'entryOn', 'acknowledgeEvidenceOnly'],
    };
    keys(command, commandKeys[command.type], 'Belge komutu');
    var next = clone(store), now = new Date().toISOString(), record;
    timestamp(now);
    if (next.events.length && now < next.events[next.events.length - 1].createdAt) fail('CLOCK_ROLLBACK', 'Sistem saati son kayıttan önce. Kayıt zamanı doğrulanana kadar işlem yapılamaz.');
    if (command.type === 'document.create') {
      var template = getTemplate(command.templateCode);
      record = {
        id: id('document'), tenantId: ctx.tenantId, buildingId: ctx.buildingId,
        templateCode: template.code, templateVersion: TEMPLATE_VERSION,
        sourceMeetingId: text(command.sourceMeetingId, 'Kaynak toplantı kimliği', 180, true),
        version: 1, revision: 1, title: command.title === undefined ? template.title : text(command.title, 'Belge başlığı', 200),
        fields: normalizeFields(command.fields === undefined ? {} : command.fields, false),
        status: 'draft', review: null, decisionConfirmation: null, signedCopy: null, bookReference: null, history: [],
        createdAt: now, createdBy: ctx.actorName, createdRole: ctx.role, updatedAt: now, updatedBy: ctx.actorName, updatedRole: ctx.role,
      };
      next.documents.push(record);
    } else {
      var documentId = text(command.documentId, 'Belge kimliği', 180);
      record = next.documents.find(function (candidate) { return candidate.id === documentId && scoped(candidate, ctx); });
      if (!record) fail('DOCUMENT_NOT_FOUND', 'Belge bu kurum ve bina kapsamında bulunamadı.');
      integer(command.expectedVersion, 'Beklenen belge sürümü', 1);
      if (command.expectedVersion !== record.version) fail('STALE_VERSION', 'Belge değişti. Güncel sürümü açıp yeniden inceleyin.');
      if (command.type === 'document.edit') {
        var fields = normalizeFields(command.fields, false);
        var archived = {};
        ['version', 'revision', 'title', 'fields', 'sourceMeetingId', 'status', 'review', 'decisionConfirmation', 'signedCopy', 'bookReference', 'updatedAt', 'updatedBy', 'updatedRole'].forEach(function (key) { archived[key] = clone(record[key]); });
        archived.archivedAt = now; archived.archivedBy = ctx.actorName; archived.archivedRole = ctx.role;
        record.history.push(archived);
        record.revision = increment(record.revision, 'İçerik revizyonu');
        record.title = command.title === undefined ? record.title : text(command.title, 'Belge başlığı', 200);
        record.sourceMeetingId = command.sourceMeetingId === undefined ? record.sourceMeetingId : text(command.sourceMeetingId, 'Kaynak toplantı kimliği', 180, true);
        record.fields = fields;
        record.review = null; record.decisionConfirmation = null; record.signedCopy = null; record.bookReference = null;
      } else if (command.type === 'document.review') {
        if (record.review) fail('ALREADY_REVIEWED', 'Bu revizyon zaten incelendi. Değişiklik için yeni içerik revizyonu hazırlayın.');
        if (command.acknowledgeDraft !== true) fail('REVIEW_ACK_REQUIRED', 'Hazırlık incelemesinin gerçek karar veya imza doğrulaması olmadığını açıkça kabul edin.');
        var ready = readiness(record);
        if (!ready.canReview) fail('REVIEW_FIELDS_MISSING', 'Hazırlık incelemesi için eksik alanlar: ' + ready.missingFields.map(function (field) { return field.label; }).join(', ') + '.');
        record.review = { revision: record.revision, reviewedAt: now, reviewedBy: ctx.actorName, reviewedRole: ctx.role, acknowledgeDraft: true, note: text(command.note, 'İnceleme notu', 2000, true) };
      } else if (command.type === 'document.confirm_decision') {
        if (!record.review) fail('REVIEW_REQUIRED', 'Gerçek karar beyanından önce bu içerik revizyonunu inceleyin.');
        if (record.decisionConfirmation) fail('ALREADY_CONFIRMED', 'Bu revizyonun gerçek karar beyanı zaten kaydedildi.');
        if (command.acknowledgeActualDecision !== true) fail('DECISION_ACK_REQUIRED', 'Girilen bilgilerin gerçekleşen toplantıya ait manuel bir beyan olduğunu açıkça teyit edin.');
        var confirmationReady = readiness(record);
        if (confirmationReady.decisionMissingFields.length) fail('DECISION_FIELDS_MISSING', 'Gerçek karar beyanı için eksik alanlar: ' + confirmationReady.decisionMissingFields.map(function (field) { return field.label; }).join(', ') + '.');
        record.decisionConfirmation = { revision: record.revision, confirmedAt: now, confirmedBy: ctx.actorName, confirmedRole: ctx.role, acknowledgeActualDecision: true };
        record.fields.actualDecisionConfirmed = true;
      } else {
        if (!record.review) fail('REVIEW_REQUIRED', 'Kanıt referansından önce bu içerik revizyonunu inceleyin.');
        if (command.acknowledgeEvidenceOnly !== true) fail('EVIDENCE_ACK_REQUIRED', 'Referansın manuel bir beyan olduğunu ve hukuki geçerliliği doğrulamadığını açıkça kabul edin.');
        var reference = text(command.reference, 'Kanıt referansı', 500);
        if (command.type === 'document.signed_copy') {
          if (!record.decisionConfirmation) fail('DECISION_CONFIRMATION_REQUIRED', 'Karara ilişkin imzalı kopyadan önce gerçek toplantı kararı beyanını teyit edin. Çağrı veya teslim listesi imzası bu aşama değildir.');
          if (record.signedCopy) fail('ALREADY_RECORDED', 'İmzalı kopya referansı zaten kayıtlı. Düzeltme için yeni revizyon hazırlayın.');
          var signedOn = date(command.signedOn, 'İmzalı kopya tarihi');
          if (signedOn < record.fields.actualMeetingOn) fail('INVALID_EVENT_ORDER', 'Karara ilişkin imzalı kopya tarihi gerçek toplantıdan önce olamaz.');
          record.signedCopy = { revision: record.revision, reference: reference, signedOn: signedOn, recordedAt: now, recordedBy: ctx.actorName, recordedRole: ctx.role, acknowledgeEvidenceOnly: true };
        } else {
          if (!record.signedCopy) fail('SIGNED_COPY_REQUIRED', 'Karar defteri kaydından önce imzalı kopya referansı gerekli.');
          if (record.bookReference) fail('ALREADY_RECORDED', 'Karar defteri referansı zaten kayıtlı. Düzeltme için yeni revizyon hazırlayın.');
          var entryOn = date(command.entryOn, 'Deftere kayıt tarihi');
          if (entryOn < record.signedCopy.signedOn) fail('INVALID_EVENT_ORDER', 'Deftere kayıt tarihi imzalı kopya tarihinden önce olamaz.');
          record.bookReference = { revision: record.revision, reference: reference, entryOn: entryOn, recordedAt: now, recordedBy: ctx.actorName, recordedRole: ctx.role, acknowledgeEvidenceOnly: true };
        }
      }
      record.version = increment(record.version, 'Belge sürümü');
      record.updatedAt = now; record.updatedBy = ctx.actorName; record.updatedRole = ctx.role;
      record.status = status(record);
    }
    next.revision = increment(next.revision, 'Depo revizyonu');
    next.events.push({ id: id('document-event'), tenantId: ctx.tenantId, buildingId: ctx.buildingId, documentId: record.id, documentVersion: record.version, revision: record.revision, type: command.type, actorName: ctx.actorName, actorRole: ctx.role, createdAt: now });
    validateStore(next);
    return next;
  }

  freeze(TEMPLATES);
  return freeze({ VERSION: VERSION, TEMPLATE_VERSION: TEMPLATE_VERSION, FEATURE: FEATURE, EDITABLE_FIELDS: EDITABLE_FIELDS.slice(), createSeed: createSeed, validateStore: validateStore, select: select, apply: apply, readiness: readiness, getTemplate: getTemplate, listTemplates: listTemplates });
});
