/* Yönetir: pure, source-versioned legal previews. No notice, approval or legal filing is performed. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YonetirLegalRules = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '2026-12-10.1';
  var CHECKED_ON = '2026-12-10';
  var AMENDMENT_ON = '2026-05-22';
  var RULES = [
    { id: 'KMK37_2026', title: 'İşletme projesinde kurul onayı', status: 'in_force', effectiveFrom: AMENDMENT_ON, sourceIds: ['M01', 'M02', 'M03'] },
    { id: 'KMK28_ORDINARY', title: 'Normal anagayrimenkulde yönetim planı değişikliği', status: 'in_force', effectiveFrom: null, sourceIds: ['M01'] },
    { id: 'KMK70_2026', title: 'Toplu yapıda yönetim planı değişikliği', status: 'in_force', effectiveFrom: AMENDMENT_ON, sourceIds: ['M01', 'M02', 'M03'] },
    { id: 'KMK_24129_PROPOSAL', title: 'İki dönem yöneticilik sınırı önerisi', status: 'proposed', effectiveFrom: null, introducedOn: '2026-12-04', sourceIds: ['M18'] },
    { id: 'UETS_7A', title: 'UETS adresine ulaşmayı izleyen beşinci günün sonu', status: 'in_force', effectiveFrom: null, sourceIds: ['M08', 'M09'] },
    { id: 'IIK62_OBJECTION', title: 'Genel hacizde ödeme emrine itiraz', status: 'in_force', effectiveFrom: null, sourceIds: ['M07'] },
    { id: 'IIK67_CANCELLATION', title: 'İtirazın iptali başvuru süresi', status: 'in_force', effectiveFrom: null, sourceIds: ['M07'] },
    { id: 'IIK68_REMOVAL', title: 'İtirazın kaldırılması başvuru süresi', status: 'in_force', effectiveFrom: null, sourceIds: ['M07'] },
  ];
  var ROUTES = {
    general_execution_objection: { ruleId: 'IIK62_OBJECTION', triggerKind: 'payment_order_service', unit: 'calendar_days', amount: 7 },
    objection_cancellation: { ruleId: 'IIK67_CANCELLATION', triggerKind: 'objection_service_to_creditor', unit: 'calendar_months', amount: 12 },
    objection_removal: { ruleId: 'IIK68_REMOVAL', triggerKind: 'objection_service_to_creditor', unit: 'calendar_months', amount: 6 },
  };

  function fail(code, message) {
    var error = new Error(message);
    error.code = code;
    throw error;
  }
  function object(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
  function input(value) { if (!object(value)) fail('INVALID_INPUT', 'Kural kontrolü için bir veri nesnesi gerekli.'); return value; }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function integer(value, minimum, label) {
    if (!Number.isSafeInteger(value) || value < minimum) fail('INVALID_INTEGER', label + ' güvenli bir tamsayı olmalı.');
    return value;
  }
  function reference(value, label) {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value !== 'string' || !value.trim() || value.length > 500 || /[\u0000-\u001F\u007F]/.test(value)) fail('INVALID_REFERENCE', label + ' geçersiz.');
    return value.trim();
  }
  function daysInMonth(year, month) {
    if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
    return [4, 6, 9, 11].indexOf(month) >= 0 ? 30 : 31;
  }
  function validateDate(value) {
    if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) fail('INVALID_DATE', 'Tarih tam olarak YYYY-AA-GG biçiminde olmalı.');
    var parts = value.split('-').map(Number);
    if (parts[1] < 1 || parts[1] > 12 || parts[2] < 1 || parts[2] > daysInMonth(parts[0], parts[1])) fail('INVALID_DATE', 'Geçerli bir takvim tarihi gerekli.');
    return value;
  }
  function optionalDate(value) { return value === undefined || value === null || value === '' ? null : validateDate(value); }
  function partsOf(value) { return validateDate(value).split('-').map(Number); }
  function formatDate(year, month, day) {
    if (year < 1000 || year > 9999) fail('DATE_RANGE_EXCEEDED', 'Tarih desteklenen 1000–9999 yıl aralığının dışında.');
    return String(year) + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  }
  function addCalendarDays(value, count) {
    var parts = partsOf(value);
    if (!Number.isSafeInteger(count) || Math.abs(count) > 3652425) fail('INVALID_DATE_OFFSET', 'Gün farkı geçerli bir tamsayı olmalı.');
    var date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]) + count * 86400000);
    return formatDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
  }
  function addCalendarMonths(value, count) {
    var parts = partsOf(value);
    if (!Number.isSafeInteger(count) || Math.abs(count) > 120000) fail('INVALID_DATE_OFFSET', 'Ay farkı geçerli bir tamsayı olmalı.');
    var absoluteMonth = parts[0] * 12 + parts[1] - 1 + count;
    var year = Math.floor(absoluteMonth / 12);
    var month = absoluteMonth - year * 12 + 1;
    return formatDate(year, month, Math.min(parts[2], daysInMonth(year, month)));
  }
  function findRule(id) {
    var found = RULES.find(function (rule) { return rule.id === id; });
    if (!found) fail('UNKNOWN_RULE', 'Bilinmeyen mevzuat kuralı.');
    return found;
  }
  function getRuleCatalog() {
    return RULES.map(function (rule) { return Object.assign(clone(rule), { checkedOn: CHECKED_ON, version: VERSION }); });
  }
  function getRuleStatus(id, asOf) {
    validateDate(asOf);
    var rule = findRule(id);
    var status = 'active';
    if (rule.status === 'proposed') status = 'proposed';
    else if (rule.effectiveFrom && asOf < rule.effectiveFrom) status = 'not_effective';
    else if (asOf > CHECKED_ON) status = 'revalidation_required';
    else if (!rule.effectiveFrom && asOf < CHECKED_ON) status = 'historical_review_required';
    return Object.assign(clone(rule), { status: status, active: status === 'active', asOf: asOf, checkedOn: CHECKED_ON, version: VERSION, requiresReview: status !== 'active' });
  }
  function result(ruleId, status, message, extra) {
    var rule = findRule(ruleId);
    return Object.assign({
      status: status, code: status.toUpperCase(), message: message, dueOn: null,
      requiresReview: true, canExecute: false, ruleId: ruleId, sourceIds: rule.sourceIds.slice(),
      ruleVersion: VERSION, checkedOn: CHECKED_ON,
    }, extra || {});
  }

  function reviewOperatingProject(value) {
    var data = input(value);
    var projectOn = validateDate(data.projectOn);
    var asOf = validateDate(data.asOf);
    if (asOf < projectOn) fail('INVALID_EVENT_ORDER', 'Kontrol tarihi proje tarihinden önce olamaz.');
    var states = ['draft', 'provisional', 'submitted_to_assembly', 'approved', 'revision_required'];
    if (states.indexOf(data.state) < 0) fail('INVALID_PROJECT_STATE', 'Geçerli bir işletme projesi durumu gerekli.');
    var anchorOn = optionalDate(data.anchorOn);
    var anchorReference = reference(data.anchorReference, 'Süre başlangıcının dayanağı');
    var approvalReference = reference(data.approvalReference, 'Kurul kararı');
    var approvalOn = optionalDate(data.approvalOn);
    if (anchorOn && (anchorOn < projectOn || anchorOn > asOf)) fail('INVALID_EVENT_ORDER', 'Süre başlangıcı proje ile kontrol tarihleri arasında olmalı.');
    if (approvalOn && (approvalOn < projectOn || approvalOn > asOf)) fail('INVALID_EVENT_ORDER', 'Kurul kararı tarihi proje ile kontrol tarihleri arasında olmalı.');
    var base = { automaticApproval: false, assemblyApprovalRecorded: false, anchorOn: anchorOn, anchorReference: anchorReference, asOf: asOf, snapshotNeedsRecheck: asOf > CHECKED_ON };
    if (projectOn < AMENDMENT_ON) return result('KMK37_2026', 'historical_review_required', '22 Mayıs 2026 öncesi projede dönemin kuralı ve geçiş durumu hukukça incelenmeli; otomatik kesinleşme yapılmaz.', base);
    if (data.state === 'approved') {
      if (!approvalReference) return result('KMK37_2026', 'approval_evidence_missing', 'Onaylı proje için kurul kararı dayanağı gerekli. Ekran onayı tek başına kurul kararı değildir.', base);
      return result('KMK37_2026', 'assembly_approval_recorded', 'Kurul kararı referansı kaydedildi. Çağrı, nisap, karar ve bildirim belgelerinin geçerliliği ayrıca doğrulanmalı.', Object.assign(base, { assemblyApprovalRecorded: true, approvalReference: approvalReference, approvalOn: approvalOn }));
    }
    if (!anchorOn || !anchorReference) return result('KMK37_2026', 'anchor_evidence_missing', 'Üç aylık kurul süreci için başlangıç tarihi ve dayanak belge gerekli. Sistem başlangıç olayını varsaymaz.', base);
    var dueOn = addCalendarMonths(anchorOn, 3);
    var status = asOf > dueOn ? 'assembly_review_overdue' : asOf === dueOn ? 'assembly_review_due_today' : 'awaiting_assembly_approval';
    var message = asOf > dueOn ? 'Kurul kararı için hesaplanan inceleme tarihi geçti. Eksik karar incelemeye alınmalı; proje kendiliğinden onaylanmaz.' : 'Kurul kararı izlenmeli. Yedi günlük sessizlik veya sürenin dolması projeyi kendiliğinden onaylamaz.';
    return result('KMK37_2026', status, message, Object.assign(base, { dueOn: dueOn, calculationUnit: 'calendar_months', calculationAmount: 3, deadlineAnchorRequiresConfirmation: true }));
  }

  function assessProvisionalBudget(value) {
    var data = input(value);
    var projectOn = validateDate(data.projectOn);
    if (['provisional', 'assembly_approved'].indexOf(data.kind) < 0) fail('INVALID_PROJECT_KIND', 'Proje geçici veya kurul onaylı olarak belirtilmeli.');
    var proposed = integer(data.proposedBudgetCents, 1, 'Önerilen bütçe (kuruş)');
    var approvalReference = reference(data.approvalReference, 'Kurul kararı');
    var base = { capApplies: null, capCents: null, withinCap: null, proposedBudgetCents: proposed, approvalReference: approvalReference, canPostCharges: false, projectOn: projectOn, snapshotNeedsRecheck: projectOn > CHECKED_ON };
    if (projectOn < AMENDMENT_ON) return result('KMK37_2026', 'historical_review_required', 'Bu tarih için 22 Mayıs 2026 kuralı geriye dönük uygulanmaz; tarihî proje incelenmeli.', base);
    if (data.kind === 'assembly_approved') {
      if (!approvalReference) return result('KMK37_2026', 'approval_evidence_missing', 'Kurul onayı seçildi; geçerli kararın referansı olmadan onay varsayılamaz.', base);
      return result('KMK37_2026', 'assembly_approval_recorded', 'Kurul kararı referansı mevcut. Geçici proje YDO tavanı kurul onaylı asıl bütçeye genel tavan olarak uygulanmaz; kararın geçerliliği ayrıca incelenir.', Object.assign(base, { capApplies: false }));
    }
    base.capApplies = true;
    if (data.previousBudgetCents === undefined || data.previousBudgetCents === null) return result('KMK37_2026', 'previous_project_missing', 'Yürürlükteki önceki proje bedeli eksik. İlk proje veya eksik dayanak için hukuk/kurul incelemesi gerekir; tavan uydurulmaz.', base);
    var previous = integer(data.previousBudgetCents, 1, 'Önceki proje bütçesi (kuruş)');
    var rateReference = reference(data.ydoSourceReference, 'YDO kaynağı');
    if (data.ydoBasisPoints === undefined || data.ydoBasisPoints === null || data.ydoYear === undefined || data.ydoYear === null || !rateReference) return result('KMK37_2026', 'ydo_evidence_missing', 'YDO oranı, ilişkin olduğu yıl ve resmî kaynak referansı gerekli. Oran otomatik varsayılmaz.', base);
    var rate = integer(data.ydoBasisPoints, 0, 'YDO oranı (baz puan)');
    if (rate > 1000000) fail('INVALID_RATE', 'YDO oranı desteklenen hesap aralığının dışında.');
    var year = integer(data.ydoYear, 1000, 'YDO yılı');
    if (year > 9999) fail('INVALID_RATE_YEAR', 'YDO yılı geçersiz.');
    var expectedYear = Number(projectOn.slice(0, 4)) - 1;
    if (year !== expectedYear) return result('KMK37_2026', 'ydo_year_mismatch', 'Bu takvim yılı için önceki yıla ilişkin YDO kaynağı gerekir. Yıl ve yürürlük dayanağını kontrol edin.', Object.assign(base, { expectedYdoYear: expectedYear, ydoYear: year }));
    // Integer arithmetic floors the maximum to a whole kuruş; a fractional kuruş never grants excess headroom.
    var capBig = BigInt(previous) * BigInt(10000 + rate) / BigInt(10000);
    if (capBig > BigInt(Number.MAX_SAFE_INTEGER)) fail('AMOUNT_RANGE_EXCEEDED', 'Hesaplanan bütçe güvenli kuruş sınırını aşıyor.');
    var cap = Number(capBig);
    var within = proposed <= cap;
    return result('KMK37_2026', within ? 'within_provisional_limit' : 'assembly_approval_required', within ? 'Girilen tutar, sağlanan önceki proje ve YDO ile hesaplanan geçici sınır içinde. Kaynak, başlangıç bedeli ve yetki ayrıca doğrulanmalı.' : 'Girilen tutar hesaplanan geçici sınırı aşıyor. Geçerli kurul kararı olmadan bu aşım geçici proje yetkisiyle tahakkuka dönüşemez.', Object.assign(base, {
      capCents: cap, withinCap: within, previousBudgetCents: previous, ydoBasisPoints: rate, ydoYear: year, ydoSourceReference: rateReference, capRounding: 'floor_to_whole_kurus',
    }));
  }

  function assessManagementPlanThreshold(value) {
    var data = input(value);
    var asOf = validateDate(data.asOf);
    if (['ordinary', 'collective'].indexOf(data.regime) < 0) fail('INVALID_PROPERTY_REGIME', 'Normal anagayrimenkul veya toplu yapı rejimi belirtilmeli.');
    var total = integer(data.totalEligibleVotes, 1, 'Toplam yasal oy tabanı');
    var affirmative = integer(data.affirmativeVotes, 0, 'Olumlu oy');
    if (affirmative > total) fail('INVALID_VOTE_COUNT', 'Olumlu oy toplam oy tabanını aşamaz.');
    var ruleId = data.regime === 'ordinary' ? 'KMK28_ORDINARY' : 'KMK70_2026';
    var base = { regime: data.regime, totalEligibleVotes: total, affirmativeVotes: affirmative, decisionValidity: 'not_assessed', canApproveDecision: false, requiredAffirmativeVotes: null, meetsArithmeticThreshold: null, snapshotNeedsRecheck: asOf > CHECKED_ON };
    if (data.regime === 'collective' && asOf < AMENDMENT_ON) return result(ruleId, 'historical_review_required', '22 Mayıs 2026 öncesi toplu yapı plan değişikliğine yeni 2/3 oranı uygulanmaz; dönem hükmü incelenmeli.', base);
    var numerator = data.regime === 'ordinary' ? 4 : 2;
    var denominator = data.regime === 'ordinary' ? 5 : 3;
    var required = Number((BigInt(total) * BigInt(numerator) + BigInt(denominator - 1)) / BigInt(denominator));
    var meets = affirmative >= required;
    return result(ruleId, meets ? 'arithmetic_threshold_met' : 'arithmetic_threshold_not_met', 'Bu yalnız sayısal eşik kontrolüdür. Rejim, toplam yasal oy tabanı, temsil yetkisi, çağrı ve karar belgeleri incelenmeden kararın geçerliliği belirlenmez.', Object.assign(base, {
      numerator: numerator, denominator: denominator, requiredAffirmativeVotes: required, meetsArithmeticThreshold: meets,
      voteBasis: data.regime === 'ordinary' ? 'all_eligible_owners' : 'full_represented_independent_units',
    }));
  }

  function calculateUetsServiceDate(value) {
    var data = input(value);
    var arrivalOn = validateDate(data.arrivalOn);
    var evidenceReference = reference(data.evidenceReference, 'UETS ulaşma delili');
    var readOn = optionalDate(data.readOn);
    if (readOn && readOn < arrivalOn) fail('INVALID_EVENT_ORDER', 'Okunma tarihi UETS ulaşma tarihinden önce olamaz.');
    var base = { arrivalOn: arrivalOn, timezone: 'Europe/Istanbul', endOfDay: true, requiresLawyerConfirmation: true, evidenceReference: evidenceReference, calendarAdjustmentsApplied: false, confirmedDueOn: null };
    if (!evidenceReference) return result('UETS_7A', 'service_evidence_missing', 'UETS ulaşma delili olmadan hukuki tebliğ tarihi oluşturulmaz. SMS/KEP teslim kaydı bu delilin yerine geçmez.', base);
    return result('UETS_7A', 'candidate_service_date', 'UETS adresine ulaşmayı izleyen beşinci takvim gününün sonu hesaplandı. Okunma günü sonucu değiştirmez; delil ve hukuki tarih avukatça doğrulanmalı.', Object.assign(base, {
      dueOn: addCalendarDays(arrivalOn, 5), calculationUnit: 'calendar_days', calculationAmount: 5,
    }));
  }

  function calculateDeadline(value) {
    var data = input(value);
    if (typeof data.route !== 'string' || !Object.prototype.hasOwnProperty.call(ROUTES, data.route)) fail('UNKNOWN_LEGAL_ROUTE', 'Desteklenen hukuki başvuru yolu belirtilmeli.');
    var route = ROUTES[data.route];
    if (data.triggerKind !== route.triggerKind) fail('WRONG_DEADLINE_TRIGGER', 'Bu başvuru yolu için yanlış süre başlangıcı olayı.');
    var triggerOn = validateDate(data.triggerOn);
    var evidenceReference = reference(data.evidenceReference, 'Hukuki süre başlangıcı delili');
    var base = { route: data.route, triggerKind: data.triggerKind, triggerOn: triggerOn, evidenceReference: evidenceReference, calculationUnit: route.unit, calculationAmount: route.amount, timezone: 'Europe/Istanbul', rawDueOn: null, confirmedDueOn: null, requiresLawyerConfirmation: true, calendarAdjustmentsApplied: false };
    if (!evidenceReference) return result(route.ruleId, 'deadline_evidence_missing', 'Hukuki başlangıç olayının delili eksik. Normal hatırlatma veya uygulama içi itiraz resmî olay sayılmaz.', base);
    var rawDueOn = route.unit === 'calendar_days' ? addCalendarDays(triggerOn, route.amount) : addCalendarMonths(triggerOn, route.amount);
    return result(route.ruleId, 'candidate_deadline', 'Ham takvim tarihi hesaplandı. Tebliğin geçerliliği, süre türü, resmî tatil, durma/uzama ve başvuru yolu koşulları avukatça doğrulanmadan kesin son tarih olarak kullanılamaz.', Object.assign(base, { dueOn: rawDueOn, rawDueOn: rawDueOn }));
  }

  return Object.freeze({
    VERSION: VERSION, CHECKED_ON: CHECKED_ON, AMENDMENT_ON: AMENDMENT_ON,
    validateDate: validateDate, addCalendarDays: addCalendarDays, addCalendarMonths: addCalendarMonths,
    getRuleCatalog: getRuleCatalog, getRuleStatus: getRuleStatus,
    reviewOperatingProject: reviewOperatingProject, assessProvisionalBudget: assessProvisionalBudget,
    assessManagementPlanThreshold: assessManagementPlanThreshold,
    calculateUetsServiceDate: calculateUetsServiceDate, calculateDeadline: calculateDeadline,
  });
});
