/* Yönetir Premium: synthetic case coordination; no sending, legal action or authentication. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./governance.js'), typeof globalThis.crypto === 'object' ? globalThis.crypto : require('node:crypto'), require('./plans.js'));
  } else {
    root.YonetirAdvisory = factory(root.YonetirGovernance, root.crypto, root.YonetirPlans);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (money, cryptoApi, plans) {
  'use strict';

  var STAGES = ['intake', 'reconciliation', 'reminder', 'legal_review', 'notice', 'enforcement', 'outcome', 'closed'];
  var ROLES = ['admin', 'advisor', 'lawyer'];
  var PERMISSIONS = {
    'case.create': ['admin', 'advisor'], 'case.review': ['advisor'], 'case.reminder': ['advisor'],
    'case.cost_proposal': ['advisor', 'lawyer'], 'case.legal_request': ['admin'],
    'case.legal_review': ['lawyer'], 'case.external_record': ['lawyer'],
    'case.payment': ['admin'], 'case.close': ['advisor', 'lawyer'], 'case.note': ['advisor', 'lawyer'],
  };
  var COMMAND_FEATURES = {
    'case.create': 'advisory.case_management', 'case.review': 'advisory.assigned_advisor',
    'case.reminder': 'notices.coordination', 'case.cost_proposal': 'legal.case_handoff',
    'case.legal_request': 'legal.case_handoff', 'case.legal_review': 'legal.track_monitoring',
    'case.external_record': 'legal.track_monitoring', 'case.payment': 'collections.operational_followup',
    'case.close': 'advisory.case_management', 'case.note': 'advisory.case_management',
  };
  var EXTERNAL_KINDS = ['noter_ihtar', 'resmi_tebligat', 'icra', 'dava'];

  function fail(message) { throw new Error(message); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function object(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
  function text(value, label, limit, optional) {
    if (optional && (value === undefined || value === null || value === '')) return '';
    if (typeof value !== 'string' || !value.trim()) fail(label + ' gerekli.');
    var result = value.trim();
    if (result.length > limit || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(result)) fail(label + ' geçersiz veya çok uzun.');
    return result;
  }
  function integer(value, label, zero) {
    if (!Number.isSafeInteger(value) || value < (zero ? 0 : 1)) fail(label + ' geçerli bir kuruş tutarı olmalı.');
    return value;
  }
  function add(first, second) {
    var result = first + second;
    if (!Number.isSafeInteger(result)) fail('Toplam güvenli para sınırını aşıyor.');
    return result;
  }
  function parseAmount(value, allowZero) {
    if (allowZero && typeof value === 'string' && /^0+(?:[.,]0{1,2})?$/.test(value.trim())) return 0;
    if (!money || typeof money.parseMoney !== 'function') fail('Para doğrulama modülü yüklenemedi.');
    return money.parseMoney(value);
  }
  function calendarDate(value, label) {
    var result = text(value, label || 'Tarih', 10);
    if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(result)) fail((label || 'Tarih') + ' YYYY-AA-GG biçiminde olmalı.');
    var parts = result.split('-').map(Number);
    var date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    if (date.getUTCFullYear() !== parts[0] || date.getUTCMonth() !== parts[1] - 1 || date.getUTCDate() !== parts[2]) fail('Geçerli bir takvim tarihi girin.');
    return result;
  }
  function optionalDate(value) { return value === '' || value === null || value === undefined ? null : calendarDate(value, 'Manuel takip tarihi'); }
  function timestamp(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) fail('Kayıt zamanı geçersiz.');
  }
  function context(value) {
    if (!object(value) || ROLES.indexOf(value.role) < 0) fail('Bu danışmanlık kayıtlarına yalnız yönetici, danışman veya avukat erişebilir.');
    if (!plans || typeof plans.getPlan !== 'function' || typeof plans.hasFeature !== 'function') fail('Paket yetki kataloğu yüklenemedi.');
    var selectedPlan = plans.getPlan(value.planCode, value.planVersion);
    return {
      tenantId: text(value.tenantId, 'Kurum kimliği', 120), buildingId: text(value.buildingId, 'Bina kimliği', 120),
      role: value.role, actorName: text(value.actorName, 'İşlemi yapan kişi', 120), planCode: selectedPlan.code, planVersion: selectedPlan.version,
    };
  }
  function scoped(record, ctx) { return record.tenantId === ctx.tenantId && record.buildingId === ctx.buildingId; }
  function balance(record) { return record.principalCents - record.paidCents; }
  function legalHistory(record) { return !!record.legalRequestedAt || record.externalRecords.length > 0; }
  function id(prefix) {
    if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function') fail('Bu tarayıcı güvenli kayıt kimliği oluşturamıyor.');
    return prefix + '-' + cryptoApi.randomUUID();
  }
  function key(value) { return value.trim().normalize('NFKC').toLocaleLowerCase('tr-TR'); }
  function referenceKey(record, reference) { return JSON.stringify([record.tenantId, record.buildingId, key(reference)]); }

  // A detached intake snapshot is context for review, never an authority or legal approval.
  function prepareDraft(source) {
    if (!object(source)) fail('Aktarım kaynağı geçersiz.');
    var fields = ['topic', 'title', 'unit', 'amountCents', 'sourceSummary', 'sourceId', 'sourceVersion', 'sourceKind'];
    if (Object.keys(source).some(function (field) { return fields.indexOf(field) < 0; })) fail('Aktarım kaynağı desteklenmeyen alan içeriyor.');
    if (['debt', 'management'].indexOf(source.topic) < 0) fail('Aktarım konusu debt veya management olmalı.');
    [['title', 200], ['unit', 60], ['sourceSummary', 6000], ['sourceId', 180], ['sourceKind', 60], ['sourceVersion', 60]].forEach(function (entry) {
      if (typeof source[entry[0]] === 'string' && source[entry[0]].length > entry[1]) fail('Aktarım kaynağı alanı çok uzun: ' + entry[0] + '.');
    });
    var sourceId = text(source.sourceId, 'Kaynak kimliği', 180);
    if (sourceId !== source.sourceId || !/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/.test(sourceId)) fail('Kaynak kimliği geçersiz.');
    var sourceVersion = source.sourceVersion;
    if (typeof sourceVersion === 'number') {
      if (!Number.isSafeInteger(sourceVersion) || sourceVersion < 1) fail('Kaynak sürümü geçersiz.');
    } else if (typeof sourceVersion !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,59}$/.test(sourceVersion)) fail('Kaynak sürümü geçersiz.');
    var result = {
      topic: source.topic, title: text(source.title, 'Kaynak dosya başlığı', 200),
      unit: text(source.unit, 'Kaynak daire', 60, source.topic === 'management'),
      sourceSummary: text(source.sourceSummary, 'Kaynak özeti', 6000),
      sourceId: sourceId, sourceVersion: sourceVersion,
    };
    if (source.amountCents !== undefined) {
      result.amountCents = integer(source.amountCents, 'Kaynak anapara', true);
      if (source.topic === 'management' && result.amountCents !== 0) fail('Yönetim danışmanlığı kaynağına borç tutarı eklenemez.');
    }
    if (source.sourceKind !== undefined) {
      if (typeof source.sourceKind !== 'string' || !/^[A-Za-z][A-Za-z0-9._-]{0,59}$/.test(source.sourceKind)) fail('Kaynak türü geçersiz.');
      result.sourceKind = source.sourceKind;
    }
    return result;
  }

  function validateStore(store) {
    if (!object(store) || store.version !== 1 || !Number.isSafeInteger(store.revision) || store.revision < 0 || !Array.isArray(store.cases) || !Array.isArray(store.events)) fail('Danışmanlık kayıt yapısı veya sürümü geçersiz.');
    var ids = new Set();
    var receipts = new Set();
    var externalRefs = new Set();
    var cases = new Map();
    var totals = new Map();
    function identity(record) {
      if (!object(record)) fail('Danışmanlık kaydı geçersiz.');
      ['id', 'tenantId', 'buildingId'].forEach(function (field) {
        if (text(record[field], 'Kayıt kimliği ve kapsamı', 180) !== record[field]) fail('Kayıt kimliği veya kapsamı boşluk içeremez.');
      });
      if (ids.has(record.id)) fail('Danışmanlık kayıt kimlikleri benzersiz olmalı.');
      ids.add(record.id);
      timestamp(record.createdAt);
    }
    function nestedIdentity(record) {
      var value = text(record.id, 'İşlem kaydı kimliği', 180);
      if (ids.has(value)) fail('Danışmanlık işlem kaydı kimlikleri benzersiz olmalı.');
      ids.add(value);
    }
    store.cases.forEach(function (record) {
      identity(record);
      if (!Number.isSafeInteger(record.version) || record.version < 1) fail('Dosya sürümü geçersiz.');
      timestamp(record.updatedAt);
      text(record.createdBy, 'Kaydı oluşturan kişi', 120);
      text(record.updatedBy, 'Kaydı güncelleyen kişi', 120);
      text(record.title, 'Dosya başlığı', 200);
      if (record.sourceSnapshot !== undefined) prepareDraft(record.sourceSnapshot);
      if (typeof record.unit !== 'string' || (record.topic === 'debt' && !record.unit.trim())) fail('Borç dosyası için daire gerekli.');
      if (['debt', 'management'].indexOf(record.topic) < 0 || STAGES.indexOf(record.stage) < 0) fail('Dosya konusu veya aşaması geçersiz.');
      integer(record.principalCents, 'Anapara', record.topic === 'management');
      integer(record.paidCents, 'Ödenen', true);
      if (record.paidCents > record.principalCents || (record.topic === 'management' && (record.principalCents || record.paidCents))) fail('Dosyanın anapara ve ödeme tutarları tutarsız.');
      ['advisorName', 'lawyerName', 'authorityReference', 'ledgerReference', 'externalReference', 'nextAction', 'closureNote'].forEach(function (field) {
        if (typeof record[field] !== 'string') fail('Dosyanın metin alanları eksik.');
      });
      ['payments', 'externalRecords', 'budgetApprovals', 'notes', 'history'].forEach(function (field) {
        if (!Array.isArray(record[field])) fail('Dosyanın işlem geçmişi eksik: ' + field + '.');
      });
      if (record.reviewedAt !== null) timestamp(record.reviewedAt);
      if (typeof record.reviewedBy !== 'string') fail('Kontrolü yapan kişi alanı eksik.');
      if (record.legalRequestedAt !== null) timestamp(record.legalRequestedAt);
      optionalDate(record.nextDueOn);
      if (typeof record.legalScopeApproved !== 'boolean') fail('Hukuki kapsam onayı geçersiz.');
      if (record.costProposal !== null) {
        if (!object(record.costProposal)) fail('Masraf teklifi geçersiz.');
        integer(record.costProposal.amountCents, 'Önerilen masraf tavanı', true);
        integer(record.costProposal.version, 'Masraf teklifi sürümü');
        text(record.costProposal.description, 'Masraf kapsamı', 3000);
        text(record.costProposal.proposedBy, 'Masraf önerisini yapan kişi', 120);
        timestamp(record.costProposal.proposedAt);
      }
      record.budgetApprovals.forEach(function (approval) {
        if (!object(approval)) fail('Masraf onayı geçersiz.');
        nestedIdentity(approval);
        integer(approval.amountCents, 'Onaylanan masraf tavanı', true);
        integer(approval.proposalVersion, 'Onaylanan teklif sürümü');
        text(approval.approvedBy, 'Onayı veren kişi', 120);
        text(approval.authorityReference, 'Yetki dayanağı', 300);
        text(approval.lawyerName, 'Görevlendirilen avukat', 120);
        timestamp(approval.approvedAt);
      });
      if (record.legalScopeApproved) {
        integer(record.approvedBudgetCents, 'Onaylanan masraf tavanı', true);
        var latest = record.budgetApprovals.slice(-1)[0];
        if (!record.costProposal || record.approvedBudgetCents !== record.costProposal.amountCents || !latest || latest.proposalVersion !== record.costProposal.version || latest.amountCents !== record.approvedBudgetCents || !record.legalRequestedAt || !record.reviewedAt || !record.authorityReference.trim() || !record.lawyerName.trim() || (record.topic === 'debt' && !record.ledgerReference.trim())) fail('Hukuki kapsam ve masraf onayı tutarsız.');
      } else if (record.approvedBudgetCents !== null) fail('Onaysız masraf tavanı bulunamaz.');
      if (record.reminderDraft !== null) {
        if (!object(record.reminderDraft) || record.reminderDraft.status !== 'Taslak hazır') fail('Ödeme hatırlatması yalnız taslak olarak saklanabilir.');
        text(record.reminderDraft.draftText, 'Hatırlatma taslağı', 6000);
        timestamp(record.reminderDraft.preparedAt);
        text(record.reminderDraft.preparedBy, 'Taslağı hazırlayan kişi', 120);
      }
      if (record.legalReview !== null) {
        if (!object(record.legalReview) || ['notice', 'enforcement', 'return'].indexOf(record.legalReview.route) < 0) fail('Avukat değerlendirme yönü geçersiz.');
        text(record.legalReview.note, 'Avukat değerlendirmesi', 6000);
        text(record.legalReview.reviewedBy, 'Değerlendiren avukat', 120);
        timestamp(record.legalReview.reviewedAt);
      }
      var paid = 0;
      record.payments.forEach(function (payment) {
        if (!object(payment)) fail('Ödeme referansı geçersiz.');
        nestedIdentity(payment);
        integer(payment.amountCents, 'Ödeme');
        text(payment.reference, 'Ödeme referansı', 180);
        calendarDate(payment.date);
        timestamp(payment.recordedAt);
        text(payment.recordedBy, 'Ödemeyi kaydeden kişi', 120);
        var ref = referenceKey(record, payment.reference);
        if (receipts.has(ref)) fail('Aynı binada yinelenen ödeme referansı bulundu.');
        receipts.add(ref);
        paid = add(paid, payment.amountCents);
      });
      if (paid !== record.paidCents) fail('Ödeme kayıtları ile ödenen toplam uyuşmuyor.');
      record.externalRecords.forEach(function (external) {
        if (!object(external) || EXTERNAL_KINDS.indexOf(external.kind) < 0) fail('Dış işlem kaydı türü geçersiz.');
        nestedIdentity(external);
        text(external.reference, 'Dış işlem referansı', 180);
        calendarDate(external.date);
        text(external.note, 'Dış kayıt açıklaması', 4000);
        text(external.recordedBy, 'Dış kaydı ekleyen kişi', 120);
        timestamp(external.recordedAt);
        var ref = referenceKey(record, external.kind + '/' + external.reference);
        if (externalRefs.has(ref)) fail('Aynı tür ve referanstaki dış işlem zaten kayıtlı.');
        externalRefs.add(ref);
      });
      if (record.externalRecords.length && !record.legalRequestedAt) fail('Dış işlem kaydı için önceki hukuki kapsam onayı gerekli.');
      if (record.externalReference !== (record.externalRecords.length ? record.externalRecords.slice(-1)[0].reference : '')) fail('Son dış işlem referansı kayıt geçmişiyle uyuşmuyor.');
      if (record.legalRequestedAt && !record.budgetApprovals.length) fail('Hukuki değerlendirme için yönetici onay geçmişi gerekli.');
      if (record.stage === 'reminder' && (!record.reminderDraft || record.topic !== 'debt')) fail('Hatırlatma aşaması için borç taslağı gerekli.');
      if (record.stage === 'reconciliation' && !record.reviewedAt) fail('Kontrol aşaması için danışman kayıt kontrolü gerekli.');
      if (['legal_review', 'notice', 'enforcement'].indexOf(record.stage) >= 0 && !record.legalRequestedAt) fail('Hukuki aşama için yöneticinin kapsam talebi gerekli.');
      if (['notice', 'enforcement'].indexOf(record.stage) >= 0 && !record.externalRecords.length) fail('Harici süreç aşaması için manuel dış referans kaydı gerekli.');
      record.notes.forEach(function (note) {
        if (!object(note) || ['advisor', 'lawyer'].indexOf(note.actorRole) < 0) fail('Dosya notu geçersiz.');
        nestedIdentity(note);
        text(note.message, 'Dosya notu', 6000);
        text(note.actorName, 'Notu kaydeden kişi', 120);
        timestamp(note.createdAt);
        optionalDate(note.nextDueOn);
      });
      var priorVersion = 0;
      record.history.forEach(function (entry) {
        if (!object(entry) || !Number.isSafeInteger(entry.version) || entry.version <= priorVersion || entry.version > record.version || !Object.hasOwn(PERMISSIONS, entry.type) || PERMISSIONS[entry.type].indexOf(entry.actorRole) < 0) fail('Dosya değişiklik geçmişi geçersiz.');
        priorVersion = entry.version;
        timestamp(entry.createdAt);
        text(entry.actorName, 'Geçmiş işlemi yapan kişi', 120);
      });
      if (record.stage === 'closed' && (!record.closureNote.trim() || (record.topic === 'debt' && balance(record) !== 0))) fail('Kapanış kaydı veya kalan borç tutarsız.');
      if (record.stage === 'outcome' && record.topic === 'debt' && balance(record) !== 0) fail('Sonuç kontrolünde ödenmemiş bakiye bulunamaz.');
      var scopeKey = JSON.stringify([record.tenantId, record.buildingId]);
      var scopeTotals = totals.get(scopeKey) || { principal: 0, paid: 0, proposed: 0, approved: 0 };
      scopeTotals.principal = add(scopeTotals.principal, record.principalCents);
      scopeTotals.paid = add(scopeTotals.paid, record.paidCents);
      scopeTotals.proposed = add(scopeTotals.proposed, record.costProposal ? record.costProposal.amountCents : 0);
      scopeTotals.approved = add(scopeTotals.approved, record.approvedBudgetCents || 0);
      totals.set(scopeKey, scopeTotals);
      cases.set(record.id, record);
    });
    var lastEvents = new Map();
    store.events.forEach(function (event) {
      identity(event);
      var record = cases.get(event.caseId);
      if (!record || !scoped(record, event) || event.entityId !== event.caseId || event.entityType !== 'case') fail('İşlem geçmişinin dosya bağlantısı geçersiz.');
      if (!Object.hasOwn(PERMISSIONS, event.type) || PERMISSIONS[event.type].indexOf(event.actorRole) < 0 || !Number.isSafeInteger(event.entityVersion) || event.entityVersion < 1 || event.entityVersion > record.version) fail('İşlem geçmişinin türü, rolü veya sürümü geçersiz.');
      text(event.actorName, 'İşlemi yapan kişi', 120);
      text(event.summary, 'İşlem özeti', 1000);
      var scopeKey = JSON.stringify([event.tenantId, event.buildingId]);
      if (event.previousEventId !== (lastEvents.get(scopeKey) || null)) fail('Danışmanlık işlem geçmişi bağlantısı tutarsız.');
      lastEvents.set(scopeKey, event.id);
    });
    return true;
  }

  function select(store, rawContext) {
    validateStore(store);
    var ctx = context(rawContext);
    return {
      cases: clone(store.cases.filter(function (record) { return scoped(record, ctx); })).map(function (record) { record.balanceCents = balance(record); return record; }),
      events: clone(store.events.filter(function (event) { return scoped(event, ctx); })),
    };
  }
  function summary(store, rawContext) {
    var records = select(store, rawContext).cases;
    var result = { caseCount: records.length, openCount: 0, closedCount: 0, totalPrincipalCents: 0, totalPaidCents: 0, totalBalanceCents: 0, pendingApproval: 0, legalCount: 0, reminderDrafts: 0, managementCount: 0, debtCount: 0, approvedBudgetCents: 0, proposedBudgetCents: 0 };
    records.forEach(function (record) {
      result[record.stage === 'closed' ? 'closedCount' : 'openCount']++;
      result[record.topic === 'debt' ? 'debtCount' : 'managementCount']++;
      result.totalPrincipalCents = add(result.totalPrincipalCents, record.principalCents);
      result.totalPaidCents = add(result.totalPaidCents, record.paidCents);
      result.totalBalanceCents = add(result.totalBalanceCents, balance(record));
      result.approvedBudgetCents = add(result.approvedBudgetCents, record.approvedBudgetCents || 0);
      result.proposedBudgetCents = add(result.proposedBudgetCents, record.costProposal ? record.costProposal.amountCents : 0);
      if (record.stage !== 'closed') {
        if (record.costProposal && !record.legalScopeApproved && record.stage !== 'outcome') result.pendingApproval++;
        if (legalHistory(record)) result.legalCount++;
        if (record.reminderDraft) result.reminderDrafts++;
      }
    });
    return result;
  }

  function baseCase(caseId, ctx, now, fields) {
    return Object.assign({
      id: caseId, tenantId: ctx.tenantId, buildingId: ctx.buildingId, version: 1,
      createdAt: now, updatedAt: now, createdBy: ctx.actorName, updatedBy: ctx.actorName,
      title: '', unit: '', topic: 'management', principalCents: 0, paidCents: 0, stage: 'intake',
      advisorName: ctx.role === 'advisor' ? ctx.actorName : 'Deniz Acar', lawyerName: '',
      authorityReference: '', ledgerReference: '', reviewedAt: null, reviewedBy: '',
      reminderDraft: null, costProposal: null, approvedBudgetCents: null, legalScopeApproved: false,
      legalRequestedAt: null, legalReview: null, externalReference: '',
      externalRecords: [], payments: [], budgetApprovals: [], notes: [], history: [],
      nextAction: 'Danışman kapsamı ve dayanak kayıtlarını kontrol edecek.', nextDueOn: null, closureNote: '',
    }, fields);
  }
  function snapshot(record) {
    return clone({ stage: record.stage, paidCents: record.paidCents, advisorName: record.advisorName, lawyerName: record.lawyerName, authorityReference: record.authorityReference, ledgerReference: record.ledgerReference, reminderDraft: record.reminderDraft, costProposal: record.costProposal, approvedBudgetCents: record.approvedBudgetCents, legalScopeApproved: record.legalScopeApproved, legalReview: record.legalReview, nextAction: record.nextAction, nextDueOn: record.nextDueOn });
  }
  function audit(store, record, ctx, type, now, message, before, eventId) {
    var last = store.events.filter(function (event) { return scoped(event, ctx); }).slice(-1)[0];
    var event = { id: eventId || id('advisory-event'), tenantId: ctx.tenantId, buildingId: ctx.buildingId, caseId: record.id, entityId: record.id, entityType: 'case', entityVersion: record.version, type: type, actorRole: ctx.role, actorName: ctx.actorName, createdAt: now, summary: message, previousEventId: last ? last.id : null };
    store.events.push(event);
    record.history.push({ version: record.version, type: type, actorRole: ctx.role, actorName: ctx.actorName, createdAt: now, summary: message, fromStage: before ? before.stage : null, toStage: record.stage, prior: before });
  }
  function requireStage(record, allowed) { if (allowed.indexOf(record.stage) < 0) fail('Bu işlem dosyanın mevcut aşamasında yapılamaz.'); }
  function requireReview(record) {
    if (!record.reviewedAt || (record.topic === 'debt' && (!record.authorityReference.trim() || !record.ledgerReference.trim()))) fail('Önce danışman kontrolü, yetki dayanağı ve borç kayıt referansı tamamlanmalı.');
  }
  function requireLegal(record) {
    requireReview(record);
    if (!record.legalScopeApproved || record.approvedBudgetCents === null || !record.authorityReference.trim() || !record.lawyerName.trim()) fail('Önce yönetici hukuki kapsamı, avukatı ve masraf tavanını açıkça onaylamalı.');
    if (record.topic === 'debt' && balance(record) === 0) fail('Borç kapandı; yeni hukuki işlem yerine kapanış kontrolü yapılmalı.');
  }

  function apply(store, rawContext, command) {
    validateStore(store);
    var ctx = context(rawContext);
    if (!object(command) || !Object.hasOwn(PERMISSIONS, command.type)) fail('Danışmanlık işlemi desteklenmiyor.');
    if (PERMISSIONS[command.type].indexOf(ctx.role) < 0) fail('Bu demo rolü seçilen danışmanlık işlemini yapamaz.');
    if (!plans.hasFeature(ctx.planCode, 'advisory.case_management', ctx.planVersion) || !plans.hasFeature(ctx.planCode, COMMAND_FEATURES[command.type], ctx.planVersion)) fail('Paketiniz bu danışmanlık işlemi için gerekli hizmet hakkını içermiyor.');
    if (!Number.isSafeInteger(store.revision + 1)) fail('Danışmanlık kayıt revizyonu sınırı aşıldı.');
    var next = clone(store);
    var now = new Date().toISOString();
    var record;
    var before = null;
    var message = '';
    if (command.type === 'case.create') {
      if (['debt', 'management'].indexOf(command.topic) < 0) fail('Dosya konusu debt veya management olmalı.');
      var amount = command.topic === 'debt' ? parseAmount(command.amount, false) : command.amount === undefined || command.amount === '' ? 0 : parseAmount(command.amount, true);
      if (command.topic === 'management' && amount !== 0) fail('Yönetim danışmanlığı dosyasına borç tutarı eklenemez.');
      record = baseCase(id('advisory-case'), ctx, now, { title: text(command.title, 'Dosya başlığı', 200), unit: text(command.unit, 'Daire', 60, command.topic === 'management'), topic: command.topic, principalCents: amount });
      if (command.sourceSnapshot !== undefined) record.sourceSnapshot = prepareDraft(command.sourceSnapshot);
      next.cases.push(record);
      message = 'Danışmanlık dosyası açıldı; dış işlem yapılmadı.';
    } else {
      var caseId = text(command.caseId, 'Dosya kimliği', 180);
      record = next.cases.find(function (item) { return item.id === caseId && scoped(item, ctx); });
      if (!record) fail('Dosya bu kurum ve binada bulunamadı.');
      if (record.stage === 'closed') fail('Kapatılmış dosyada yeni işlem yapılamaz.');
      before = snapshot(record);
      if (!Number.isSafeInteger(record.version + 1)) fail('Dosya sürüm sınırı aşıldı.');
      record.version++;
      record.updatedAt = now;
      record.updatedBy = ctx.actorName;
      if (command.type === 'case.review') {
        requireStage(record, ['intake', 'reconciliation', 'reminder']);
        record.authorityReference = text(command.authorityReference, 'Yetki dayanağı', 300, record.topic !== 'debt');
        record.ledgerReference = text(command.ledgerReference, 'Borç kayıt referansı', 300, record.topic !== 'debt');
        record.advisorName = text(command.advisorName || ctx.actorName, 'Danışman', 120);
        record.reviewedAt = now;
        record.reviewedBy = ctx.actorName;
        record.stage = 'reconciliation';
        record.nextAction = record.topic === 'debt' ? 'Borç ve ödeme kayıtlarını izleyin; uygun görülürse hatırlatma taslağı hazırlayın.' : 'Danışman kapsam önerisini ve yönetim için sonraki adımı hazırlayacak.';
        message = 'Danışman dayanak ve kayıt kontrolünü kaydetti.' + (command.note ? ' ' + text(command.note, 'Kontrol notu', 700) : '');
      } else if (command.type === 'case.reminder') {
        requireStage(record, ['reconciliation', 'reminder']);
        requireReview(record);
        if (record.topic !== 'debt' || balance(record) === 0) fail('Hatırlatma taslağı için açık borç gerekli.');
        record.reminderDraft = { draftText: text(command.draftText, 'Hatırlatma taslağı', 6000), status: 'Taslak hazır', preparedBy: ctx.actorName, preparedAt: now };
        record.stage = 'reminder';
        record.nextAction = 'Yönetici taslağı inceleyecek; uygulamadan herhangi bir ileti gönderilmedi.';
        message = 'Ödeme hatırlatması taslağı hazırlandı; gönderilmedi.';
      } else if (command.type === 'case.cost_proposal') {
        if (record.stage === 'outcome') fail('Sonuç kontrolündeki dosyaya yeni masraf önerilemez.');
        requireReview(record);
        record.costProposal = { amountCents: parseAmount(command.amount, true), description: text(command.description, 'Toplam masraf kapsamı', 3000), proposedBy: ctx.actorName, proposedAt: now, version: record.costProposal ? record.costProposal.version + 1 : 1 };
        record.legalScopeApproved = false;
        record.approvedBudgetCents = null;
        record.legalReview = null;
        record.nextAction = 'Yönetici kapsamı, görevlendirilecek avukatı ve toplam masraf tavanını onaylayacak.';
        message = 'Toplam masraf tavanı önerildi; yönetici onayı bekleniyor.';
      } else if (command.type === 'case.legal_request') {
        requireStage(record, ['reconciliation', 'reminder', 'legal_review', 'notice', 'enforcement']);
        requireReview(record);
        if (record.topic === 'debt' && balance(record) === 0) fail('Ödenmiş borç için yeni hukuki süreç istenemez.');
        if (!record.costProposal) fail('Önce ayrı bir masraf kapsamı ve tavanı önerilmeli.');
        if (record.legalScopeApproved) fail('Bu masraf teklifi ve hukuki kapsam zaten onaylı.');
        if (command.approveLegalScope !== true) fail('Hukuki kapsam için yöneticinin açık onayı gerekli.');
        var budget = parseAmount(command.approvedBudget, true);
        if (budget !== record.costProposal.amountCents) fail('Onaylanan masraf tavanı mevcut teklif tutarıyla aynı olmalı.');
        record.authorityReference = text(command.authorityReference, 'Yetki dayanağı', 300);
        record.lawyerName = text(command.lawyerName, 'Görevlendirilen avukat', 120);
        record.approvedBudgetCents = budget;
        record.legalScopeApproved = true;
        record.legalRequestedAt = record.legalRequestedAt || now;
        record.legalReview = null;
        record.budgetApprovals.push({ id: id('advisory-approval'), proposalVersion: record.costProposal.version, amountCents: budget, authorityReference: record.authorityReference, lawyerName: record.lawyerName, approvedBy: ctx.actorName, approvedAt: now });
        record.stage = 'legal_review';
        record.nextAction = 'Avukat dayanakları değerlendirecek ve uygun yolu belirleyecek; dış işlem başlatılmadı.';
        message = 'Yönetici hukuki değerlendirme kapsamını ve masraf tavanını onayladı.';
      } else if (command.type === 'case.legal_review') {
        requireStage(record, ['legal_review', 'notice', 'enforcement']);
        requireLegal(record);
        if (['notice', 'enforcement', 'return'].indexOf(command.route) < 0) fail('Avukat değerlendirme yönü geçersiz.');
        record.legalReview = { route: command.route, note: text(command.note, 'Avukat değerlendirmesi', 6000), reviewedBy: ctx.actorName, reviewedAt: now };
        if (Object.hasOwn(command, 'nextDueOn')) record.nextDueOn = optionalDate(command.nextDueOn);
        if (command.route === 'return') {
          record.stage = 'reconciliation';
          record.legalScopeApproved = false;
          record.approvedBudgetCents = null;
          record.nextAction = 'Danışman avukatın notuna göre eksikleri giderecek; yeni kapsam onayı gerekli.';
        } else {
          record.stage = 'legal_review';
          record.nextAction = command.route === 'notice' ? 'Avukat uygun ihtar/tebligat yolunu dışarıda yürütebilir; yalnız manuel referans kaydı bekleniyor.' : 'Avukat uygun takip/dava yolunu dışarıda yürütebilir; yalnız manuel referans kaydı bekleniyor.';
        }
        message = 'Avukat değerlendirmesi kaydedildi; dış işlem yapılmadı.';
      } else if (command.type === 'case.external_record') {
        requireStage(record, ['legal_review', 'notice', 'enforcement']);
        requireLegal(record);
        if (EXTERNAL_KINDS.indexOf(command.kind) < 0) fail('Dış işlem kayıt türü geçersiz.');
        var route = command.kind === 'icra' || command.kind === 'dava' ? 'enforcement' : 'notice';
        if (!record.legalReview || record.legalReview.route !== route) fail('Önce avukat bu dış kayıt türüne uygun yolu değerlendirmeli.');
        var external = { id: id('advisory-external'), kind: command.kind, reference: text(command.reference, 'Dış işlem referansı', 180), date: calendarDate(command.date), note: text(command.note, 'Dış kayıt açıklaması', 4000), recordedBy: ctx.actorName, recordedAt: now };
        var externalKey = referenceKey(record, external.kind + '/' + external.reference);
        var duplicateExternal = next.cases.some(function (item) { return item.externalRecords.some(function (entry) { return referenceKey(item, entry.kind + '/' + entry.reference) === externalKey; }); });
        if (duplicateExternal) fail('Bu tür ve dış işlem referansı zaten kayıtlı; tekrar eklenmedi.');
        record.externalRecords.push(external);
        record.externalReference = external.reference;
        record.stage = route;
        record.nextAction = 'Avukat dış süreç durumunu manuel takip edecek; hukuki süre veya teslim sonucu otomatik hesaplanmaz.';
        message = 'Harici işlem referansı manuel kaydedildi; gönderim veya tebligat yapılmadı.';
      } else if (command.type === 'case.payment') {
        if (record.topic !== 'debt') fail('Ödeme kaydı için borç dosyası gerekli.');
        var payment = { id: id('advisory-payment'), amountCents: parseAmount(command.amount, false), reference: text(command.reference, 'Ödeme referansı', 180), date: calendarDate(command.date), recordedBy: ctx.actorName, recordedAt: now };
        var paymentKey = referenceKey(record, payment.reference);
        var duplicatePayment = next.cases.some(function (item) { return item.payments.some(function (entry) { return referenceKey(item, entry.reference) === paymentKey; }); });
        if (duplicatePayment) fail('Bu ödeme referansı zaten kayıtlı; tutar ikinci kez işlenmedi.');
        if (balance(record) <= 0) fail('Ödeme kaydı için açık borç gerekli.');
        if (payment.amountCents > balance(record)) fail('Ödeme tutarı kalan borcu aşamaz.');
        record.payments.push(payment);
        record.paidCents = add(record.paidCents, payment.amountCents);
        if (balance(record) === 0) {
          record.stage = 'outcome';
          record.nextAction = legalHistory(record) ? 'Borç kaydı sıfırlandı; avukat harici sürecin durumunu kontrol ederek kapanış kararı verecek.' : 'Borç kaydı sıfırlandı; danışman ödeme referanslarını kontrol ederek dosyayı kapatacak.';
        } else record.nextAction = 'Kısmi ödeme kaydedildi; kalan borç ve mevcut süreç izlenecek.';
        message = 'Ödeme referansı manuel kaydedildi; banka veya ödeme servisi işlemi yapılmadı.';
      } else if (command.type === 'case.close') {
        if (record.topic === 'debt' && balance(record) !== 0) fail('Kalan borç sıfırlanmadan dosya kapatılamaz.');
        var requiredRole = legalHistory(record) ? 'lawyer' : 'advisor';
        if (ctx.role !== requiredRole) fail(requiredRole === 'lawyer' ? 'Hukuki değerlendirme veya dış kayıt bulunan dosyayı avukat kapatmalı.' : 'Hukuki aşamaya geçmeyen dosyayı danışman kapatmalı.');
        record.closureNote = text(command.closureNote, 'Kapanış notu', 6000);
        record.stage = 'closed';
        record.nextAction = 'Dosya kapanış kaydı tamamlandı.';
        record.nextDueOn = null;
        message = 'Dosya kapanış notuyla kapatıldı; harici işlemin sonucu otomatik teyit edilmedi.';
      } else if (command.type === 'case.note') {
        var note = text(command.message, 'Dosya notu', 6000);
        if (Object.hasOwn(command, 'nextAction')) record.nextAction = text(command.nextAction, 'Sonraki adım', 1000);
        if (Object.hasOwn(command, 'nextDueOn')) {
          if (ctx.role !== 'lawyer') fail('Manuel hukuki takip tarihini yalnız avukat kaydedebilir.');
          record.nextDueOn = optionalDate(command.nextDueOn);
        }
        record.notes.push({ id: id('advisory-note'), message: note, nextAction: record.nextAction, nextDueOn: record.nextDueOn, actorName: ctx.actorName, actorRole: ctx.role, createdAt: now });
        message = 'Dosya notu ve manuel takip bilgisi kaydedildi.';
      }
    }
    audit(next, record, ctx, command.type, now, message, before);
    next.revision++;
    validateStore(next);
    return next;
  }

  function createSeed() {
    var admin = { tenantId: 'demo-yonetir', buildingId: 'cinar-park', role: 'admin', actorName: 'Murat Kaya', planCode: 'PLUS' };
    var advisor = Object.assign({}, admin, { role: 'advisor', actorName: 'Deniz Acar' });
    var store = { version: 1, revision: 0, cases: [], events: [] };
    var seedNumber = 1;
    function event(record, ctx, type, now, message, before) { audit(store, record, ctx, type, now, message, before, 'advisory-event-demo-' + String(seedNumber++).padStart(3, '0')); }
    [
      { id: 'advisory-demo-b21', title: 'B-21 aidat borcu kayıt kontrolü', unit: 'B-21', topic: 'debt', principalCents: 900000 },
      { id: 'advisory-demo-c21', title: 'C-21 ödeme hatırlatması', unit: 'C-21', topic: 'debt', principalCents: 450000 },
      { id: 'advisory-demo-management', title: 'Olağan toplantı ve yönetim planı danışmanlığı', unit: '', topic: 'management', principalCents: 0 },
    ].forEach(function (fields, index) {
      var created = '2026-12-0' + (index + 3) + 'T09:00:00.000Z';
      var record = baseCase(fields.id, admin, created, fields);
      store.cases.push(record);
      event(record, admin, 'case.create', created, 'Sentetik danışmanlık dosyası açıldı.', null);
      if (fields.topic === 'debt') {
        var before = snapshot(record);
        var reviewed = '2026-12-0' + (index + 3) + 'T10:00:00.000Z';
        record.version++;
        record.stage = 'reconciliation';
        record.authorityReference = 'DEMO-YETKI-2026-12';
        record.ledgerReference = 'DEMO-BORC-' + fields.unit + '-2026-12';
        record.reviewedAt = reviewed;
        record.reviewedBy = advisor.actorName;
        record.updatedAt = reviewed;
        record.updatedBy = advisor.actorName;
        record.nextAction = 'Danışman borç ve ödeme referanslarını gözden geçirecek; gerçek hukuki işlem başlatılmadı.';
        event(record, advisor, 'case.review', reviewed, 'Örnek borç ve yetki referansları kontrol edildi.', before);
      }
      if (index === 1) {
        var previous = snapshot(record);
        var prepared = '2026-12-04T11:00:00.000Z';
        record.version++;
        record.stage = 'reminder';
        record.reminderDraft = { draftText: 'C-21 dairesi için 4.500,00 TL örnek aidat kaydı bulunuyor. Ödeme yapıldıysa dekont referansını yönetimle paylaşınız. Bu metin gönderilmemiş demo taslağıdır.', status: 'Taslak hazır', preparedBy: advisor.actorName, preparedAt: prepared };
        record.updatedAt = prepared;
        record.nextAction = 'Yönetici taslağı inceleyecek; mesaj gönderilmedi.';
        event(record, advisor, 'case.reminder', prepared, 'Örnek ödeme hatırlatması taslağı hazırlandı; gönderilmedi.', previous);
      }
    });
    return store;
  }

  return Object.freeze({ createSeed: createSeed, select: select, summary: summary, apply: apply, validateStore: validateStore, prepareDraft: prepareDraft });
});
