/* Versioned service entitlements and price previews; no subscription, invoice or payment is created. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YonetirPlans = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CURRENT_VERSION = '2026-12-10.2';
  var MAX_CENTS = BigInt(Number.MAX_SAFE_INTEGER);

  function freeze(value) {
    if (value && typeof value === 'object') {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }
  function fail(message) { throw new Error(message); }
  function object(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }

  var baseFeatures = ['finance.records', 'governance.records', 'audit.evidence_access', 'data.export'];
  var premiumFeatures = baseFeatures.concat([
    'advisory.case_management', 'advisory.assigned_advisor', 'collections.operational_followup',
    'notices.coordination', 'legal.case_handoff', 'legal.track_monitoring', 'audit.monthly_control',
    'service.weekly_review', 'service.monthly_report',
  ]);
  function plan(code, name, unitAmountCents, features, version) {
    return {
      code: code, version: version, name: name, displayName: 'Yönetir ' + name,
      currency: 'TRY', billingInterval: 'month', billingUnit: 'independent_unit',
      unitAmountCents: unitAmountCents, pricingMode: unitAmountCents === null ? 'custom' : 'per_unit',
      minimumChargeCents: null, taxMode: 'unresolved', features: features.slice(),
    };
  }

  // No historical subscription is invented. Unknown versions never fall back to current rights.
  var catalogs = freeze({
    '2026-12-10': {
      TEMEL: plan('TEMEL', 'Temel', 10000, baseFeatures, '2026-12-10'),
      PLUS: plan('PLUS', 'Premium', 25000, premiumFeatures, '2026-12-10'),
      KURUMSAL: plan('KURUMSAL', 'Kurumsal', null, premiumFeatures, '2026-12-10'),
    },
    '2026-12-10.2': {
      TEMEL: plan('TEMEL', 'Temel', 10000, baseFeatures, CURRENT_VERSION),
      PLUS: plan('PLUS', 'Premium', 25000, premiumFeatures.concat(['documents.guided_preparation']), CURRENT_VERSION),
      KURUMSAL: plan('KURUMSAL', 'Kurumsal', null, premiumFeatures.concat(['documents.guided_preparation']), CURRENT_VERSION),
    },
  });

  function getPlan(planCode, version) {
    var selectedVersion = version === undefined ? CURRENT_VERSION : version;
    if (typeof selectedVersion !== 'string' || !Object.hasOwn(catalogs, selectedVersion)) fail('Paket sürümü tanınmıyor; mevcut sürüme otomatik geçilmedi.');
    if (typeof planCode !== 'string' || !Object.hasOwn(catalogs[selectedVersion], planCode)) fail('Geçerli bir paket kodu gerekli.');
    return catalogs[selectedVersion][planCode];
  }
  function listPlans(version) {
    return freeze(['TEMEL', 'PLUS', 'KURUMSAL'].map(function (code) { return getPlan(code, version); }));
  }
  function hasFeature(planCode, feature, version) {
    if (typeof feature !== 'string') return false;
    try { return getPlan(planCode, version).features.indexOf(feature) >= 0; }
    catch (error) { return false; }
  }

  function cents(value) {
    if (value < 0n || value > MAX_CENTS) fail('Teklif tutarı güvenli kuruş sınırını aşıyor.');
    return Number(value);
  }
  function roundedRatio(amount, numerator, denominator) {
    var total = BigInt(amount) * BigInt(numerator);
    var divisor = BigInt(denominator);
    return cents(total / divisor + (total % divisor * 2n >= divisor ? 1n : 0n));
  }
  function createQuote(input) {
    if (!object(input)) fail('Teklif önizlemesi için paket ve bölüm sayısı gerekli.');
    var selected = getPlan(input.planCode, input.planVersion);
    if (!Number.isSafeInteger(input.unitCount) || input.unitCount <= 0) fail('Bağımsız bölüm sayısı pozitif ve güvenli bir tam sayı olmalı.');
    var taxMode = input.taxMode === undefined ? 'unresolved' : input.taxMode;
    if (['unresolved', 'included', 'excluded'].indexOf(taxMode) < 0) fail('Vergi sunumu unresolved, included veya excluded olmalı.');
    var taxRateBps = input.taxRateBps === undefined || input.taxRateBps === null ? null : input.taxRateBps;
    if (taxRateBps !== null && (!Number.isSafeInteger(taxRateBps) || taxRateBps < 0 || taxRateBps > 10000)) fail('Vergi oranı 0–10000 baz puan arasında tam sayı olmalı.');
    var blockers = [];
    var baseAmountCents = selected.unitAmountCents === null ? null : cents(BigInt(selected.unitAmountCents) * BigInt(input.unitCount));
    if (baseAmountCents === null) blockers.push({ code: 'CUSTOM_PRICE_REQUIRED', message: 'Kurumsal kapsam için ayrıca belirlenmiş fiyat gerekli; varsayılan ücret eklenmedi.' });
    if (taxMode === 'unresolved') blockers.push({ code: 'TAX_MODE_UNRESOLVED', message: 'İlan edilen birim fiyatın KDV dahil/hariç niteliği belirlenmeli.' });
    if (taxMode !== 'unresolved' && taxRateBps === null) blockers.push({ code: 'TAX_RATE_REQUIRED', message: 'Uygulanacak vergi oranı açıkça belirlenmeli; varsayılan oran kullanılmadı.' });

    var netAmountCents = null, vatAmountCents = null, totalAmountCents = null;
    if (baseAmountCents !== null && taxMode !== 'unresolved' && taxRateBps !== null) {
      if (taxMode === 'included') {
        totalAmountCents = baseAmountCents;
        netAmountCents = roundedRatio(baseAmountCents, 10000, 10000 + taxRateBps);
        vatAmountCents = totalAmountCents - netAmountCents;
      } else {
        netAmountCents = baseAmountCents;
        vatAmountCents = roundedRatio(baseAmountCents, taxRateBps, 10000);
        totalAmountCents = cents(BigInt(netAmountCents) + BigInt(vatAmountCents));
      }
    }
    return freeze({
      planCode: selected.code, planVersion: selected.version, planSnapshot: selected,
      currency: selected.currency, billingInterval: selected.billingInterval, billingUnit: selected.billingUnit,
      unitCount: input.unitCount, unitAmountCents: selected.unitAmountCents, baseAmountCents: baseAmountCents,
      taxMode: taxMode, taxRateBps: taxRateBps, netAmountCents: netAmountCents,
      vatAmountCents: vatAmountCents, totalAmountCents: totalAmountCents,
      canFinalize: blockers.length === 0, blockers: blockers, status: 'draft', binding: false, invoiceCreated: false,
    });
  }
  function finalizeQuote(input) {
    // Recalculate from versioned terms rather than trusting caller-supplied totals or feature lists.
    var quote = createQuote(input);
    if (!quote.canFinalize) fail(quote.blockers.map(function (blocker) { return blocker.message; }).join(' '));
    return freeze(Object.assign({}, quote, { status: 'review_ready' }));
  }

  return freeze({
    CURRENT_VERSION: CURRENT_VERSION, getPlan: getPlan, listPlans: listPlans, hasFeature: hasFeature,
    createQuote: createQuote, finalizeQuote: finalizeQuote,
  });
});
