/* Source-versioned, non-posting arrears previews. No clock, storage, network or legal action. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./plans.js'));
  else root.YonetirArrears = factory(root.YonetirPlans);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (plans) {
  'use strict';

  var VERSION = 1;
  var FEATURE = 'collections.operational_followup';
  var MAX = BigInt(Number.MAX_SAFE_INTEGER);
  var DENOMINATOR = 300000n;
  var PERMISSIONS = { 'calculation.save': ['admin', 'advisor'], 'calculation.review': ['advisor', 'lawyer'] };
  var READ_ROLES = ['admin', 'advisor', 'lawyer', 'auditor'];
  var POLICY = freeze({
    id: 'KMK20_MONTHLY_5_2026_12_24', version: '2026-12-24.1', title: 'KMK m.20 gecikme tazminatı',
    monthlyRateBps: 500, checkedOn: '2026-12-24', effectiveFrom: '2007-11-28',
    method: 'simple_daily_30', dateConvention: 'start_inclusive_cutoff_exclusive',
    methodIsStatutory: false, ordinaryInterestIncluded: false,
    sources: [
      { id: 'KMK20', title: '634 sayılı Kat Mülkiyeti Kanunu', article: 'm.20', url: 'https://www.mevzuat.gov.tr/MevzuatMetin/1.5.634.htm' },
      { id: 'KMK5711', title: '5711 sayılı Kanun', article: 'm.9, m.25', url: 'https://www.resmigazete.gov.tr/eskiler/2007/11/20071128-1.htm' },
      { id: 'TBK100_102', title: '6098 sayılı Türk Borçlar Kanunu', article: 'm.100–102', url: 'https://www.mevzuat.gov.tr/MevzuatMetin/1.5.6098.pdf' },
    ],
  });

  function freeze(value) { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function object(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
  function fail(code, message) { var error = new Error(message); error.code = code; throw error; }
  function text(value, label, max, optional) {
    if (optional && (value === undefined || value === null || value === '')) return '';
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)) fail('INVALID_TEXT', label + ' geçersiz veya eksik.');
    return value.trim();
  }
  function integer(value, label, min) { if (!Number.isSafeInteger(value) || value < min) fail('INVALID_INTEGER', label + ' güvenli bir tam sayı olmalı.'); return value; }
  function cents(value) { if (value < 0n || value > MAX) fail('MONEY_OVERFLOW', 'Hesap güvenli kuruş sınırını aşıyor.'); return Number(value); }
  function round(value) { return cents(value / DENOMINATOR + (value % DENOMINATOR * 2n >= DENOMINATOR ? 1n : 0n)); }
  function same(a, b) {
    if (a === b) return true;
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    var ak = Object.keys(a).sort(), bk = Object.keys(b).sort();
    return ak.length === bk.length && ak.every(function (key, index) { return key === bk[index] && same(a[key], b[key]); });
  }
  function validateDate(value) {
    if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) fail('INVALID_DATE', 'Tarih YYYY-AA-GG biçiminde gerçek bir takvim günü olmalı.');
    var parts = value.split('-').map(Number), date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    if (date.getUTCFullYear() !== parts[0] || date.getUTCMonth() !== parts[1] - 1 || date.getUTCDate() !== parts[2]) fail('INVALID_DATE', 'Geçerli bir takvim günü gerekli.');
    return value;
  }
  function day(value) { return Date.parse(value + 'T00:00:00.000Z') / 86400000; }
  function timestamp(value) {
    if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) fail('INVALID_TIMESTAMP', 'Kayıt zamanı açık UTC zaman damgası olmalı.');
    return value;
  }
  function referenceKey(value) { return value.normalize('NFKC').toLocaleLowerCase('tr-TR'); }
  function normalizeInput(value) {
    if (!object(value)) fail('INVALID_INPUT', 'Hesap girdileri gerekli.');
    if (value.policyId !== undefined && value.policyId !== POLICY.id) fail('UNKNOWN_POLICY', 'Hesap kuralı veya sürümü tanınmıyor.');
    if (value.monthlyRateBps !== undefined && value.monthlyRateBps !== POLICY.monthlyRateBps) fail('RATE_OVERRIDE', 'Bu kaynak sürümünün aylık oranı değiştirilemez.');
    if (value.method !== POLICY.method) fail('UNKNOWN_METHOD', 'Desteklenen açık hesap yöntemi seçilmeli.');
    var data = {
      title: text(value.title, 'Hesap başlığı', 200), unit: text(value.unit, 'Daire', 80),
      principalCents: integer(value.principalCents, 'Anapara kuruş tutarı', 0),
      dueOn: validateDate(value.dueOn), startOn: validateDate(value.startOn), asOf: validateDate(value.asOf),
      policyId: POLICY.id, method: POLICY.method, methodAcknowledged: value.methodAcknowledged === true,
      evidence: {}, payments: [], allocation: value.allocation === undefined ? 'principal_only_preview' : value.allocation,
      allocationAcknowledged: value.allocationAcknowledged === true,
    };
    if (data.startOn < data.dueOn) fail('START_BEFORE_DUE', 'Gecikme hesabı başlangıcı nominal vadeden önce olamaz. Vade ve hukuki başlangıç ayrı incelenmeli.');
    if (data.asOf < data.startOn) fail('CUTOFF_BEFORE_START', 'Hesap kesim tarihi başlangıçtan önce olamaz.');
    if (data.allocation !== 'principal_only_preview') fail('UNKNOWN_ALLOCATION', 'Bu önizleme yalnız anaparaya ayrıldığı belirtilen tutarları kullanır.');
    if (value.evidence !== undefined && !object(value.evidence)) fail('INVALID_EVIDENCE', 'Dayanak referansları geçersiz.');
    ['ledgerReference', 'startReference', 'authorityReference'].forEach(function (key) { data.evidence[key] = text((value.evidence || {})[key], 'Dayanak referansı', 500, true); });
    var payments = value.payments === undefined ? [] : value.payments;
    if (!Array.isArray(payments) || payments.length > 1000) fail('INVALID_PAYMENTS', 'En fazla 1000 açık ödeme ayrıştırması girilebilir.');
    var references = new Set(), total = 0n;
    data.payments = payments.map(function (payment) {
      if (!object(payment)) fail('INVALID_PAYMENT', 'Anapara mahsup satırı geçersiz.');
      var normalized = { date: validateDate(payment.date), amountCents: integer(payment.amountCents, 'Anaparaya ayrılan kuruş tutarı', 1), reference: text(payment.reference, 'Ödeme / dönem referansı', 200) };
      if (normalized.date < data.startOn || normalized.date > data.asOf) fail('PAYMENT_OUTSIDE_WINDOW', 'Mahsup tarihi hesap aralığının içinde olmalı; kesim günündeki ödeme bakiyeyi etkiler.');
      var key = referenceKey(normalized.reference);
      if (references.has(key)) fail('DUPLICATE_PAYMENT_REFERENCE', 'Aynı ödeme / dönem referansı iki kez kullanılamaz.');
      references.add(key); total += BigInt(normalized.amountCents);
      if (total > BigInt(data.principalCents)) fail('OVERPAYMENT', 'Anaparaya ayrılan toplam tutar başlangıç anaparasını aşamaz.');
      return normalized;
    }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.reference < b.reference ? -1 : a.reference > b.reference ? 1 : 0; });
    return data;
  }

  function getPolicy() { return POLICY; }
  function calculate(value) {
    var input = normalizeInput(value), blockers = [];
    function block(code, message) { blockers.push({ code: code, message: message }); }
    if (!input.principalCents) block('NO_PRINCIPAL', 'Gecikme hesabı için pozitif bir anapara bulunmuyor.');
    if (!input.evidence.ledgerReference) block('LEDGER_EVIDENCE_MISSING', 'Borç / işletme projesi kayıt dayanağı eksik.');
    if (!input.evidence.startReference) block('START_EVIDENCE_MISSING', 'Hukuki başlangıç ve öğrenme / bildirim dayanağı eksik.');
    if (!input.evidence.authorityReference) block('AUTHORITY_EVIDENCE_MISSING', 'İşlemin yönetim / karar yetkisi dayanağı eksik.');
    if (!input.methodAcknowledged) block('METHOD_ACK_REQUIRED', 'Günlük /30 ve başlangıç dahil–kesim hariç yönteminin inceleme gerektiren hesap varsayımı olduğunu belirtin.');
    if (input.payments.length && !input.allocationAcknowledged) block('ALLOCATION_ACK_REQUIRED', 'Ödemelerin anaparaya ayrılan tutarları ve mahsup varsayımı açıkça doğrulanmalı; ödeme otomatik olarak anaparaya düşmez.');
    if (input.startOn < POLICY.effectiveFrom || input.dueOn < POLICY.effectiveFrom) block('HISTORICAL_REVIEW_REQUIRED', '28 Kasım 2007 öncesi veya karma dönemli dosya tek oranlı bu kuralla incelenemez.');
    if (input.asOf > POLICY.checkedOn) block('SOURCE_REVALIDATION_REQUIRED', 'Hesap kesimi kaynak kontrol tarihinden sonra. Güncel mevzuat ve oran tekrar doğrulanmalı.');

    var cursor = input.startOn, principal = input.principalCents, allocated = 0, numerator = 0n, previousRounded = 0, segments = [];
    function segment(to) {
      var days = day(to) - day(cursor);
      if (!days) return;
      var exact = BigInt(principal) * BigInt(POLICY.monthlyRateBps) * BigInt(days);
      numerator += exact;
      var rounded = round(numerator);
      segments.push({ from: cursor, to: to, days: days, principalCents: principal, compensationCents: rounded - previousRounded, exactNumerator: exact.toString(), exactDenominator: DENOMINATOR.toString() });
      previousRounded = rounded; cursor = to;
    }
    input.payments.forEach(function (payment) { segment(payment.date); principal -= payment.amountCents; allocated = cents(BigInt(allocated) + BigInt(payment.amountCents)); });
    segment(input.asOf);
    var compensation = round(numerator);
    return freeze({
      input: input, policy: POLICY, status: blockers.length ? 'basis_missing' : 'review_required',
      segments: segments, totalDays: day(input.asOf) - day(input.startOn), principalCents: input.principalCents,
      allocatedPaymentCents: allocated, remainingPrincipalCents: principal, compensationCents: compensation,
      candidateTotalCents: cents(BigInt(principal) + BigInt(compensation)), exactNumerator: numerator.toString(), exactDenominator: DENOMINATOR.toString(),
      rounding: 'aggregate_half_up', timezone: 'Europe/Istanbul', blockers: blockers, reviewReady: blockers.length === 0,
      requiresReview: true, canExecute: false, ledgerMutation: false, ordinaryInterestIncluded: false,
      compound: false, legalValidity: 'not_assessed',
      assumptions: ['Aylık oran günlük hesap için 30 güne bölünür; bu yöntem kanunun açık gün hesabı hükmü olarak sunulmaz.', 'Başlangıç günü dahil, kesim günü hariçtir; mahsup kendi gününden itibaren anaparayı azaltır.', 'Mahsup satırları muhasebe kaydı değildir. Anaparaya ayrılan kısmın dayanağı ayrıca incelenir.', 'Gecikme tazminatı anaparaya eklenerek yeniden işletilmez; genel temerrüt faizi bu hesapta yoktur.'],
    });
  }

  function context(value) {
    if (!object(value) || READ_ROLES.indexOf(value.role) < 0) fail('ROLE_FORBIDDEN', 'Bu hesap alanına yalnız yönetici, danışman, avukat veya denetçi erişebilir.');
    if (!plans || typeof plans.getPlan !== 'function') fail('PLANS_UNAVAILABLE', 'Paket yetki kataloğu yüklenemedi.');
    var plan = plans.getPlan(value.planCode, value.planVersion);
    return { tenantId: text(value.tenantId, 'Kurum kimliği', 120), buildingId: text(value.buildingId, 'Bina kimliği', 120), role: value.role, actorName: text(value.actorName, 'İşlemi yapan kişi', 120), planCode: plan.code, planVersion: plan.version };
  }
  function scoped(record, ctx) { return record.tenantId === ctx.tenantId && record.buildingId === ctx.buildingId; }
  function snapshot(record) {
    return clone({ version: record.version, status: record.status, input: record.input, calculation: record.calculation, review: record.review, updatedAt: record.updatedAt, updatedBy: record.updatedBy });
  }
  function validateSnapshot(item) {
    if (!object(item)) fail('INVALID_SNAPSHOT', 'Hesap sürümü geçersiz.');
    integer(item.version, 'Hesap sürümü', 1); timestamp(item.updatedAt); text(item.updatedBy, 'Güncelleyen kişi', 120);
    var expected = calculate(item.input);
    if (!same(item.input, expected.input) || !same(item.calculation, expected)) fail('CALCULATION_MISMATCH', 'Hesap çıktısı, dayanak sürümü veya girdiler değişmiş. Kayıt otomatik düzeltilmedi.');
    if (item.status === 'draft') { if (item.review !== null) fail('INVALID_REVIEW', 'Taslakta geçerli inceleme kaydı bulunamaz.'); }
    else if (item.status === 'reviewed') {
      var r = item.review;
      if (!object(r) || r.version !== item.version || r.confirmAssumptions !== true || ['advisor', 'lawyer'].indexOf(r.role) < 0 || !expected.reviewReady) fail('INVALID_REVIEW', 'İnceleme kaydı veya dayanakları tutarsız.');
      timestamp(r.at); text(r.by, 'İnceleyen kişi', 120); text(r.note, 'İnceleme notu', 4000);
      if (r.at !== item.updatedAt || r.by !== item.updatedBy) fail('REVIEW_EVENT_MISMATCH', 'İnceleme kişi / zaman kaydı güncel sürümle uyuşmuyor.');
    } else fail('INVALID_STATUS', 'Hesap aşaması geçersiz.');
  }
  function validateStore(store) {
    if (!object(store) || store.version !== VERSION || !Number.isSafeInteger(store.revision) || store.revision < 0 || !Array.isArray(store.calculations) || !Array.isArray(store.events) || store.calculations.length > 1000 || store.events.length > 10000 || store.revision !== store.events.length) fail('INVALID_STORE', 'Gecikme hesabı kayıt yapısı veya revizyonu geçersiz.');
    var records = new Map(), versions = new Map();
    store.calculations.forEach(function (record) {
      if (!object(record)) fail('INVALID_RECORD', 'Hesap kaydı geçersiz.');
      ['id', 'tenantId', 'buildingId'].forEach(function (key) { if (text(record[key], 'Kimlik / kapsam', 180) !== record[key]) fail('INVALID_ID', 'Kayıt kimliği ve kapsamı kanonik olmalı.'); });
      if (records.has(record.id)) fail('DUPLICATE_ID', 'Hesap kimlikleri benzersiz olmalı.');
      timestamp(record.createdAt); text(record.createdBy, 'Kaydı oluşturan kişi', 120); validateSnapshot(record);
      if (!Array.isArray(record.history) || record.history.length !== record.version - 1 || record.updatedAt < record.createdAt) fail('INVALID_HISTORY', 'Sürüm geçmişi eksik veya sırası geçersiz.');
      var previous = record.createdAt;
      record.history.forEach(function (entry, index) { validateSnapshot(entry); if (entry.version !== index + 1 || entry.updatedAt < previous || entry.updatedAt > record.updatedAt) fail('INVALID_HISTORY', 'Geçmiş sürümleri sırayla korunmalı.'); previous = entry.updatedAt; });
      records.set(record.id, record); versions.set(record.id, 0);
    });
    var lastAt = '';
    store.events.forEach(function (event, index) {
      if (!object(event) || !Object.hasOwn(PERMISSIONS, event.type) || PERMISSIONS[event.type].indexOf(event.actorRole) < 0) fail('INVALID_EVENT', 'Hesap işlem geçmişi geçersiz.');
      var record = records.get(event.recordId);
      if (!record || !scoped(event, record) || event.entityVersion !== versions.get(record.id) + 1 || event.storeRevision !== index + 1 || event.id !== record.id + ':' + event.entityVersion) fail('INVALID_EVENT_LINK', 'Hesap işlem geçmişinin kapsamı veya sürüm sırası tutarsız.');
      timestamp(event.at); text(event.actorName, 'İşlemi yapan kişi', 120);
      if (event.at < lastAt) fail('CLOCK_ROLLBACK', 'İşlem zamanları geriye gidemez.');
      var item = event.entityVersion === record.version ? record : record.history[event.entityVersion - 1];
      if (!item || item.updatedAt !== event.at || item.updatedBy !== event.actorName || (event.type === 'calculation.save' && item.status !== 'draft') || (event.type === 'calculation.review' && (item.status !== 'reviewed' || item.review.role !== event.actorRole))) fail('EVENT_SNAPSHOT_MISMATCH', 'İşlem olayı hesap sürümüyle uyuşmuyor.');
      if (event.entityVersion === 1 && (event.type !== 'calculation.save' || record.createdAt !== event.at || record.createdBy !== event.actorName)) fail('INVALID_CREATION_EVENT', 'İlk hesap oluşturma kaydı eksik.');
      if (event.type === 'calculation.review' && record.history[event.entityVersion - 2].status !== 'draft') fail('INVALID_REVIEW_TRANSITION', 'İnceleme taslak üzerinden yapılmalı.');
      versions.set(record.id, event.entityVersion); lastAt = event.at;
    });
    records.forEach(function (record) { if (versions.get(record.id) !== record.version) fail('MISSING_EVENTS', 'Hesap sürümünün işlem kaydı eksik.'); });
    return true;
  }
  function createStore() { return { version: VERSION, revision: 0, calculations: [], events: [] }; }
  function select(store, rawContext) {
    validateStore(store); var ctx = context(rawContext);
    return { version: VERSION, revision: store.revision, calculations: clone(store.calculations.filter(function (item) { return scoped(item, ctx); })), events: clone(store.events.filter(function (item) { return scoped(item, ctx); })) };
  }

  /* Commands carry recordId, expectedRevision, expectedVersion and explicit UTC at.
     save additionally carries input; review carries note and confirmAssumptions:true. */
  function apply(store, rawContext, command) {
    validateStore(store); var ctx = context(rawContext);
    if (!object(command) || !Object.hasOwn(PERMISSIONS, command.type)) fail('UNKNOWN_COMMAND', 'Desteklenen bir hesap işlemi gerekli.');
    if (PERMISSIONS[command.type].indexOf(ctx.role) < 0) fail('ROLE_FORBIDDEN', 'Bu demo rolü hesap işlemini yapamaz.');
    if (!plans.hasFeature(ctx.planCode, FEATURE, ctx.planVersion)) fail('FEATURE_REQUIRED', 'Yeni hesap işlemi için ödeme takibi hizmet hakkı gerekli; önceki kayıtlar okunabilir.');
    integer(command.expectedRevision, 'Beklenen depo revizyonu', 0);
    if (command.expectedRevision !== store.revision) fail('STALE_STORE', 'Kayıtlar başka bir işlemde değişti. Güncel depoyu açın.');
    var recordId = text(command.recordId, 'Hesap kimliği', 180), at = timestamp(command.at);
    integer(command.expectedVersion, 'Beklenen hesap sürümü', 0);
    if (store.events.length && at < store.events[store.events.length - 1].at) fail('CLOCK_ROLLBACK', 'Kayıt zamanı son işlemden önce olamaz.');
    var existing = store.calculations.find(function (item) { return item.id === recordId; });
    if (existing && !scoped(existing, ctx)) fail('RECORD_NOT_FOUND', 'Hesap bu kurum ve bina kapsamında bulunamadı.');
    if (command.expectedVersion !== (existing ? existing.version : 0)) fail('STALE_VERSION', 'Hesap sürümü değişti. Yeniden açıp inceleyin.');
    if (!existing && command.type !== 'calculation.save') fail('RECORD_NOT_FOUND', 'İncelenecek hesap bulunamadı.');
    var next = clone(store), record;
    if (!existing) {
      if (next.calculations.length >= 1000) fail('STORE_LIMIT', 'Hesap kayıt sınırına ulaşıldı.');
      record = { id: recordId, tenantId: ctx.tenantId, buildingId: ctx.buildingId, version: 1, createdAt: at, createdBy: ctx.actorName, updatedAt: at, updatedBy: ctx.actorName, status: 'draft', input: null, calculation: null, review: null, history: [] };
      next.calculations.push(record);
    } else {
      record = next.calculations.find(function (item) { return item.id === recordId; });
      record.history.push(snapshot(record)); record.version = integer(record.version + 1, 'Yeni hesap sürümü', 1); record.updatedAt = at; record.updatedBy = ctx.actorName;
    }
    if (command.type === 'calculation.save') {
      record.calculation = clone(calculate(command.input)); record.input = clone(record.calculation.input);
      record.status = 'draft'; record.review = null;
    } else {
      if (existing.status !== 'draft') fail('ALREADY_REVIEWED', 'Bu sürüm zaten incelendi. Değişiklik için hesap taslağını güncelleyin.');
      if (command.confirmAssumptions !== true) fail('REVIEW_ACK_REQUIRED', 'Bu işlemin yalnız hesap varsayımlarını inceleme kaydı olduğunu açıkça teyit edin.');
      if (!record.calculation.reviewReady) fail('REVIEW_BLOCKED', record.calculation.blockers.map(function (blocker) { return blocker.message; }).join(' '));
      record.review = { version: record.version, at: at, by: ctx.actorName, role: ctx.role, note: text(command.note, 'İnceleme notu', 4000), confirmAssumptions: true }; record.status = 'reviewed';
    }
    next.revision = integer(next.revision + 1, 'Yeni depo revizyonu', 1);
    next.events.push({ id: recordId + ':' + record.version, recordId: recordId, tenantId: ctx.tenantId, buildingId: ctx.buildingId, entityVersion: record.version, storeRevision: next.revision, type: command.type, at: at, actorName: ctx.actorName, actorRole: ctx.role });
    validateStore(next); return next;
  }

  return freeze({ VERSION: VERSION, FEATURE: FEATURE, getPolicy: getPolicy, validateDate: validateDate, calculate: calculate, createStore: createStore, validateStore: validateStore, select: select, apply: apply });
});
