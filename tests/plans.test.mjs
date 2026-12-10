import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const P = require('../plans.js');

test('Premium 250 resolves a versioned immutable catalog without changing Temel evidence rights', () => {
  const premium = P.getPlan('PLUS');
  assert.equal(premium.name, 'Premium');
  assert.equal(premium.version, P.CURRENT_VERSION);
  assert.equal(premium.unitAmountCents, 25000);
  assert.equal(premium.currency, 'TRY');
  assert.equal(premium.billingInterval, 'month');
  assert.equal(P.getPlan('TEMEL').unitAmountCents, 10000);
  assert.equal(P.getPlan('KURUMSAL').unitAmountCents, null);
  assert.ok(Object.isFrozen(premium));
  assert.ok(Object.isFrozen(premium.features));
  assert.throws(() => { premium.unitAmountCents = 1; }, TypeError);
  assert.throws(() => { P.getPlan('TEMEL').features.push('advisory.case_management'); }, TypeError);
  assert.equal(P.hasFeature('TEMEL', 'advisory.case_management'), false);
  for (const code of ['TEMEL', 'PLUS', 'KURUMSAL']) {
    for (const feature of ['finance.records', 'audit.evidence_access', 'data.export']) assert.equal(P.hasFeature(code, feature), true);
  }
  for (const code of ['PLUS', 'KURUMSAL']) {
    for (const feature of ['advisory.case_management', 'advisory.assigned_advisor', 'collections.operational_followup', 'notices.coordination', 'legal.case_handoff', 'legal.track_monitoring', 'audit.monthly_control', 'service.weekly_review', 'service.monthly_report']) assert.equal(P.hasFeature(code, feature), true);
  }
  assert.deepEqual(P.listPlans().map((item) => item.code), ['TEMEL', 'PLUS', 'KURUMSAL']);
});

test('unknown plan, version and feature never gain rights through fallbacks or prototype names', () => {
  for (const code of ['PREMIUM', 'plus', '__proto__', 'constructor', null, {}, true]) {
    assert.equal(P.hasFeature(code, 'advisory.case_management'), false);
    assert.throws(() => P.getPlan(code), /paket kodu/);
  }
  for (const version of ['next', '__proto__', '', null, {}]) {
    assert.equal(P.hasFeature('PLUS', 'advisory.case_management', version), false);
    assert.throws(() => P.getPlan('PLUS', version), /sürümü/);
  }
  assert.equal(P.hasFeature('PLUS', 'anything.unknown'), false);
  assert.equal(P.hasFeature('PLUS', null), false);
});

test('guided documents are added in a new catalog without changing old quotes or basic archive rights', () => {
  assert.equal(P.CURRENT_VERSION, '2026-12-10.2');
  for (const code of ['PLUS', 'KURUMSAL']) {
    assert.equal(P.hasFeature(code, 'documents.guided_preparation'), true);
    assert.equal(P.hasFeature(code, 'documents.guided_preparation', '2026-12-10'), false);
    assert.equal(P.getPlan(code, '2026-12-10').version, '2026-12-10');
  }
  assert.equal(P.hasFeature('TEMEL', 'documents.guided_preparation'), false);
  assert.equal(P.hasFeature('TEMEL', 'governance.records'), true);
  const prior = P.createQuote({ planCode: 'PLUS', planVersion: '2026-12-10', unitCount: 40 });
  const current = P.createQuote({ planCode: 'PLUS', unitCount: 40 });
  assert.equal(prior.baseAmountCents, current.baseAmountCents);
  assert.equal(prior.planSnapshot.features.includes('documents.guided_preparation'), false);
  assert.equal(current.planSnapshot.features.includes('documents.guided_preparation'), true);
});

test('quote previews use exactly 250 TL per unit each month and add no implicit minimum', () => {
  for (const unitCount of [1, 12, 20, 40, 80]) {
    const quote = P.createQuote({ planCode: 'PLUS', unitCount });
    assert.equal(quote.baseAmountCents, unitCount * 25000);
    assert.equal(quote.unitCount, unitCount);
    assert.equal(quote.planVersion, P.CURRENT_VERSION);
    assert.equal(quote.taxMode, 'unresolved');
    assert.equal(quote.canFinalize, false);
    assert.equal(quote.totalAmountCents, null);
    assert.equal(quote.binding, false);
    assert.equal(quote.invoiceCreated, false);
    assert.deepEqual(quote.blockers.map((item) => item.code), ['TAX_MODE_UNRESOLVED']);
  }
});

test('unresolved VAT or a missing explicit VAT rate blocks quote finalization', () => {
  assert.throws(() => P.finalizeQuote({ planCode: 'PLUS', unitCount: 40 }), /KDV dahil\/hariç/);
  assert.throws(() => P.finalizeQuote({ planCode: 'PLUS', unitCount: 40, taxRateBps: 2000 }), /KDV dahil\/hariç/);
  for (const taxMode of ['included', 'excluded']) {
    const quote = P.createQuote({ planCode: 'PLUS', unitCount: 40, taxMode });
    assert.equal(quote.canFinalize, false);
    assert.deepEqual(quote.blockers.map((item) => item.code), ['TAX_RATE_REQUIRED']);
    assert.throws(() => P.finalizeQuote(quote), /vergi oranı/);
  }
});

test('VAT included preview preserves gross price and rounds net to exact kuruş', () => {
  const quote = P.createQuote({ planCode: 'PLUS', unitCount: 1, taxMode: 'included', taxRateBps: 2000 });
  assert.equal(quote.baseAmountCents, 25000);
  assert.equal(quote.netAmountCents, 20833);
  assert.equal(quote.vatAmountCents, 4167);
  assert.equal(quote.totalAmountCents, 25000);
  assert.equal(quote.netAmountCents + quote.vatAmountCents, quote.totalAmountCents);
  assert.equal(quote.canFinalize, true);
  const reviewed = P.finalizeQuote(quote);
  assert.equal(reviewed.status, 'review_ready');
  assert.equal(reviewed.invoiceCreated, false);
  assert.equal(reviewed.binding, false);
});

test('VAT excluded preview adds explicit tax with integer half-up rounding', () => {
  const quote = P.createQuote({ planCode: 'PLUS', unitCount: 40, taxMode: 'excluded', taxRateBps: 2000 });
  assert.equal(quote.baseAmountCents, 1000000);
  assert.equal(quote.netAmountCents, 1000000);
  assert.equal(quote.vatAmountCents, 200000);
  assert.equal(quote.totalAmountCents, 1200000);
  const halfCent = P.createQuote({ planCode: 'PLUS', unitCount: 1, taxMode: 'excluded', taxRateBps: 1 });
  assert.equal(halfCent.vatAmountCents, 3, '2.5 kuruş rounds up, not down or to a float');
  assert.equal(halfCent.totalAmountCents, 25003);
  const explicitZero = P.createQuote({ planCode: 'PLUS', unitCount: 1, taxMode: 'excluded', taxRateBps: 0 });
  assert.equal(explicitZero.canFinalize, true, 'an explicitly selected zero is not a guessed missing rate');
  assert.equal(explicitZero.vatAmountCents, 0);
});

test('custom pricing never invents a Corporate fee and cannot finalize through a supplied amount', () => {
  const quote = P.createQuote({ planCode: 'KURUMSAL', unitCount: 40, taxMode: 'excluded', taxRateBps: 2000, unitAmountCents: 25000 });
  assert.equal(quote.unitAmountCents, null);
  assert.equal(quote.baseAmountCents, null);
  assert.equal(quote.totalAmountCents, null);
  assert.equal(quote.canFinalize, false);
  assert.deepEqual(quote.blockers.map((item) => item.code), ['CUSTOM_PRICE_REQUIRED']);
  assert.throws(() => P.finalizeQuote(quote), /ayrıca belirlenmiş fiyat/);
});

test('quoted catalog version and prices are immutable and finalization recomputes untrusted totals', () => {
  const input = { planCode: 'PLUS', unitCount: 40, taxMode: 'excluded', taxRateBps: 2000 };
  const quote = P.createQuote(input);
  input.planCode = 'TEMEL';
  input.unitCount = 1;
  assert.equal(quote.planCode, 'PLUS');
  assert.equal(quote.unitCount, 40);
  assert.ok(Object.isFrozen(quote));
  assert.ok(Object.isFrozen(quote.planSnapshot));
  assert.ok(Object.isFrozen(quote.blockers));
  assert.throws(() => { quote.planVersion = 'future-version'; }, TypeError);
  assert.throws(() => { quote.planSnapshot.features.length = 0; }, TypeError);
  const restored = JSON.parse(JSON.stringify(quote));
  restored.unitAmountCents = 1;
  restored.totalAmountCents = 1;
  restored.planSnapshot.unitAmountCents = 1;
  assert.equal(P.finalizeQuote(restored).totalAmountCents, 1200000);
  assert.throws(() => P.finalizeQuote({ ...restored, planVersion: 'future-version' }), /sürümü/);
});

test('invalid counts, VAT inputs and overflow fail before a price preview is produced', () => {
  for (const unitCount of [0, -1, 1.5, '40', true, null, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => P.createQuote({ planCode: 'PLUS', unitCount }), /bölüm sayısı/);
  }
  assert.throws(() => P.createQuote({ planCode: 'PLUS', unitCount: Number.MAX_SAFE_INTEGER }), /kuruş sınırını/);
  assert.throws(() => P.createQuote({ planCode: 'PLUS', unitCount: Math.floor(Number.MAX_SAFE_INTEGER / 25000), taxMode: 'excluded', taxRateBps: 10000 }), /kuruş sınırını/);
  for (const taxRateBps of [-1, 1.5, 10001, '2000', Infinity]) {
    assert.throws(() => P.createQuote({ planCode: 'PLUS', unitCount: 1, taxMode: 'included', taxRateBps }), /Vergi oranı/);
  }
  assert.throws(() => P.createQuote({ planCode: 'PLUS', unitCount: 1, taxMode: 'maybe' }), /Vergi sunumu/);
  assert.throws(() => P.createQuote(null), /paket ve bölüm/);
});

test('browser UMD and CommonJS expose identical quote arithmetic and capability results', () => {
  const context = vm.createContext({});
  vm.runInContext(readFileSync(new URL('../plans.js', import.meta.url), 'utf8'), context);
  const browser = context.YonetirPlans;
  const input = { planCode: 'PLUS', unitCount: 40, taxMode: 'included', taxRateBps: 2000 };
  assert.deepEqual(JSON.parse(JSON.stringify(browser.createQuote(input))), P.createQuote(input));
  assert.equal(browser.hasFeature('PLUS', 'legal.case_handoff'), true);
  assert.equal(browser.hasFeature('TEMEL', 'legal.case_handoff'), false);
  assert.equal(Object.isFrozen(browser.getPlan('PLUS')), true);
});
