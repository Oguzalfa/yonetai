import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const A = require('../arrears-workflows.js');
const PLANS = require('../plans.js');
const ADMIN = { tenantId: 'demo-yonetir', buildingId: 'cinar-park', role: 'admin', actorName: 'Murat Kaya', planCode: 'PLUS', planVersion: PLANS.CURRENT_VERSION };
const ADVISOR = { ...ADMIN, role: 'advisor', actorName: 'Danışman' };
const LAWYER = { ...ADMIN, role: 'lawyer', actorName: 'Avukat' };
const AUDITOR = { ...ADMIN, role: 'auditor', actorName: 'Denetçi' };
const now = '2026-12-24T09:00:00.000Z';
const input = (overrides = {}) => ({
  title: 'B-21 hesap önizlemesi', unit: 'B-21', principalCents: 450000,
  dueOn: '2026-11-30', startOn: '2026-12-01', asOf: '2026-12-24',
  method: 'simple_daily_30', methodAcknowledged: true,
  evidence: { ledgerReference: 'DEMO-BORC-01', startReference: 'DEMO-BILDIRIM-01', authorityReference: 'DEMO-KARAR-01' },
  payments: [], allocation: 'principal_only_preview', allocationAcknowledged: false,
  ...overrides,
});
const save = (store, overrides = {}) => ({ type: 'calculation.save', recordId: 'arrears-demo-01', expectedRevision: store.revision, expectedVersion: store.calculations[0]?.version ?? 0, at: now, input: input(), ...overrides });
const review = (store, overrides = {}) => ({ type: 'calculation.review', recordId: 'arrears-demo-01', expectedRevision: store.revision, expectedVersion: store.calculations[0].version, at: now, note: 'Dayanaklar ve açık hesap varsayımları incelendi; tahakkuk oluşturulmadı.', confirmAssumptions: true, ...overrides });
function frozen(value) { if (value && typeof value === 'object') { Object.values(value).forEach(frozen); Object.freeze(value); } return value; }
const hasCode = (code) => (error) => error.code === code;
const initial = () => { const store = A.createStore(); return A.apply(store, ADMIN, save(store)); };

test('policy pins the verified KMK rate separately from the non-statutory daily convention', () => {
  const p = A.getPolicy();
  assert.equal(p.monthlyRateBps, 500);
  assert.equal(p.effectiveFrom, '2007-11-28');
  assert.equal(p.checkedOn, '2026-12-24');
  assert.equal(p.methodIsStatutory, false);
  assert.equal(p.ordinaryInterestIncluded, false);
  assert.equal(p.dateConvention, 'start_inclusive_cutoff_exclusive');
  assert.ok(p.sources.every((source) => /^https:\/\/(www\.)?(mevzuat|resmigazete)\.gov\.tr\//.test(source.url)));
  assert.throws(() => { p.monthlyRateBps = 1000; }, TypeError);
  assert.throws(() => A.calculate(input({ policyId: 'future-policy' })), hasCode('UNKNOWN_POLICY'));
  assert.throws(() => A.calculate(input({ monthlyRateBps: 1000 })), hasCode('RATE_OVERRIDE'));
  assert.throws(() => A.calculate(input({ method: 'compound' })), hasCode('UNKNOWN_METHOD'));
});

test('30-day simple calculation and explicit interval boundaries produce hand-checked cents', () => {
  const result = A.calculate(input({ asOf: '2026-12-31' }));
  assert.equal(result.totalDays, 30);
  assert.equal(result.compensationCents, 22500);
  assert.equal(result.remainingPrincipalCents, 450000);
  assert.equal(result.candidateTotalCents, 472500);
  const withinCheckedPeriod = A.calculate(input());
  assert.equal(withinCheckedPeriod.totalDays, 23);
  assert.equal(withinCheckedPeriod.compensationCents, 17250);
  assert.equal(withinCheckedPeriod.reviewReady, true);
  assert.equal(withinCheckedPeriod.requiresReview, true);
  assert.equal(withinCheckedPeriod.canExecute, false);
  assert.equal(withinCheckedPeriod.ledgerMutation, false);
  assert.equal(withinCheckedPeriod.compound, false);
  assert.equal(withinCheckedPeriod.ordinaryInterestIncluded, false);
  assert.equal(withinCheckedPeriod.legalValidity, 'not_assessed');
});

test('calendar difference handles leap days, year boundaries and long months without local-time DST', () => {
  const vectors = [
    ['2024-02-28', '2024-03-01', 2, 33],
    ['2025-02-28', '2025-03-01', 1, 17],
    ['2025-12-31', '2026-01-01', 1, 17],
    ['2026-10-01', '2026-11-01', 31, 517],
  ];
  for (const [startOn, asOf, days, compensation] of vectors) {
    const result = A.calculate(input({ principalCents: 10000, dueOn: startOn, startOn, asOf }));
    assert.equal(result.totalDays, days);
    assert.equal(result.compensationCents, compensation);
  }
});

test('zero-length interval and zero principal never invent a charge', () => {
  const sameDay = A.calculate(input({ asOf: '2026-12-01' }));
  assert.equal(sameDay.compensationCents, 0);
  assert.equal(sameDay.totalDays, 0);
  assert.deepEqual(sameDay.segments, []);
  const zero = A.calculate(input({ principalCents: 0 }));
  assert.equal(zero.compensationCents, 0);
  assert.equal(zero.candidateTotalCents, 0);
  assert.equal(zero.reviewReady, false);
  assert.ok(zero.blockers.some((b) => b.code === 'NO_PRINCIPAL'));
});

test('partial-payment assumption creates piecewise simple principal segments and requires acknowledgment', () => {
  const data = input({ payments: [{ date: '2026-12-10', amountCents: 100000, reference: 'ODEME-01 / KASIM' }] });
  const result = A.calculate(data);
  assert.deepEqual(result.segments.map((s) => [s.from, s.to, s.days, s.principalCents]), [
    ['2026-12-01', '2026-12-10', 9, 450000], ['2026-12-10', '2026-12-24', 14, 350000],
  ]);
  assert.equal(result.allocatedPaymentCents, 100000);
  assert.equal(result.remainingPrincipalCents, 350000);
  assert.equal(result.compensationCents, 14917);
  assert.equal(result.candidateTotalCents, 364917);
  assert.equal(result.reviewReady, false);
  assert.ok(result.blockers.some((b) => b.code === 'ALLOCATION_ACK_REQUIRED'));
  assert.equal(A.calculate({ ...data, allocationAcknowledged: true }).reviewReady, true);
});

test('start-day allocation removes principal immediately; cutoff-day allocation affects balance after accrual', () => {
  const firstDay = A.calculate(input({ payments: [{ date: '2026-12-01', amountCents: 450000, reference: 'P1' }], allocationAcknowledged: true }));
  assert.equal(firstDay.compensationCents, 0);
  assert.equal(firstDay.remainingPrincipalCents, 0);
  const cutoff = A.calculate(input({ payments: [{ date: '2026-12-24', amountCents: 450000, reference: 'P1' }], allocationAcknowledged: true }));
  assert.equal(cutoff.compensationCents, 17250);
  assert.equal(cutoff.remainingPrincipalCents, 0);
  assert.equal(cutoff.candidateTotalCents, 17250);
});

test('rounding is aggregate half-up and displayed segment cents reconcile to the aggregate', () => {
  const result = A.calculate(input({ principalCents: 200, asOf: '2026-12-03', payments: [{ date: '2026-12-02', amountCents: 1, reference: 'P1' }], allocationAcknowledged: true }));
  assert.equal(result.compensationCents, 1, '0.3333 + 0.3317 cents rounds once to one cent');
  assert.deepEqual(result.segments.map((s) => s.compensationCents), [0, 1]);
  assert.equal(result.segments.reduce((n, s) => n + s.compensationCents, 0), result.compensationCents);
  const half = A.calculate(input({ principalCents: 3, dueOn: '2026-08-01', startOn: '2026-08-01', asOf: '2026-11-09' }));
  assert.equal(half.totalDays, 100);
  assert.equal(half.compensationCents, 1, 'exactly half a cent rounds up');
});

test('payment sorting is deterministic without mutating original inputs', () => {
  const data = frozen(input({ payments: [
    { date: '2026-12-15', amountCents: 50000, reference: 'P2' },
    { date: '2026-12-10', amountCents: 100000, reference: 'P1' },
  ], allocationAcknowledged: true }));
  const result = A.calculate(data);
  assert.equal(data.payments[0].reference, 'P2');
  assert.deepEqual(result.input.payments.map((p) => p.reference), ['P1', 'P2']);
  assert.equal(result.compensationCents, 14167);
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.segments[0]));
  assert.equal(A.calculate(data).exactNumerator, result.exactNumerator);
});

test('no compounding across many days or an allocation boundary', () => {
  const result = A.calculate(input({ dueOn: '2026-01-01', startOn: '2026-01-01', asOf: '2026-12-24' }));
  assert.equal(result.totalDays, 357);
  assert.equal(result.compensationCents, 267750);
  assert.equal(result.segments[0].principalCents, 450000);
  assert.equal(result.candidateTotalCents, 717750);
});

test('missing evidence, method acknowledgment and source-date uncertainty block review independently', () => {
  const result = A.calculate(input({ evidence: {}, methodAcknowledged: false }));
  assert.deepEqual(result.blockers.map((b) => b.code), ['LEDGER_EVIDENCE_MISSING', 'START_EVIDENCE_MISSING', 'AUTHORITY_EVIDENCE_MISSING', 'METHOD_ACK_REQUIRED']);
  assert.equal(result.reviewReady, false);
  assert.ok(A.calculate(input({ asOf: '2026-12-25' })).blockers.some((b) => b.code === 'SOURCE_REVALIDATION_REQUIRED'));
  assert.ok(A.calculate(input({ dueOn: '2007-11-27', startOn: '2007-11-27', asOf: '2007-11-28' })).blockers.some((b) => b.code === 'HISTORICAL_REVIEW_REQUIRED'));
  assert.equal(A.calculate(input({ dueOn: '2007-11-28', startOn: '2007-11-28', asOf: '2007-11-29' })).reviewReady, true);
  assert.equal(A.calculate(input({ methodAcknowledged: 'true' })).reviewReady, false);
});

test('canonical dates and event order reject ambiguous, normalized or backdated values', () => {
  for (const value of ['2026-02-29', '2026-02-30', '2026-2-01', '2026-12-24 ', '2026-12-24T00:00:00Z', '0999-12-31', '', null, 20261224]) assert.throws(() => A.validateDate(value), hasCode('INVALID_DATE'));
  assert.equal(A.validateDate('2024-02-29'), '2024-02-29');
  assert.throws(() => A.calculate(input({ startOn: '2026-11-29' })), hasCode('START_BEFORE_DUE'));
  assert.throws(() => A.calculate(input({ asOf: '2026-11-30' })), hasCode('CUTOFF_BEFORE_START'));
  for (const date of ['2026-11-30', '2026-12-25']) assert.throws(() => A.calculate(input({ payments: [{ date, amountCents: 1, reference: 'P1' }] })), hasCode('PAYMENT_OUTSIDE_WINDOW'));
});

test('negative, fractional, unsafe or excessive monetary inputs fail closed', () => {
  for (const principalCents of [-1, 0.1, '450000', NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => A.calculate(input({ principalCents })), hasCode('INVALID_INTEGER'));
  for (const amountCents of [0, -1, 0.5, '1']) assert.throws(() => A.calculate(input({ payments: [{ date: '2026-12-10', amountCents, reference: 'P1' }] })), hasCode('INVALID_INTEGER'));
  assert.throws(() => A.calculate(input({ payments: [{ date: '2026-12-10', amountCents: 450001, reference: 'P1' }] })), hasCode('OVERPAYMENT'));
  assert.throws(() => A.calculate(input({ principalCents: Number.MAX_SAFE_INTEGER })), hasCode('MONEY_OVERFLOW'));
  assert.equal(A.calculate(input({ principalCents: Number.MAX_SAFE_INTEGER, asOf: '2026-12-01' })).candidateTotalCents, Number.MAX_SAFE_INTEGER);
  assert.throws(() => A.calculate(input({ allocation: 'automatic_all_payments' })), hasCode('UNKNOWN_ALLOCATION'));
});

test('duplicate payment references normalize spaces, Turkish case and compatibility characters', () => {
  const pairs = [[' ÖDEME ', 'ödeme'], ['Ｐ１', 'P1']];
  for (const [a, b] of pairs) assert.throws(() => A.calculate(input({ payments: [{ date: '2026-12-10', amountCents: 1, reference: a }, { date: '2026-12-11', amountCents: 1, reference: b }] })), hasCode('DUPLICATE_PAYMENT_REFERENCE'));
});

test('store starts empty and saves a detached scoped draft with no invented legal progress', () => {
  const source = frozen(A.createStore()), command = frozen(save(source));
  const next = A.apply(source, ADMIN, command);
  assert.equal(A.validateStore(next), true);
  assert.deepEqual(source, { version: 1, revision: 0, calculations: [], events: [] });
  assert.equal(next.revision, 1);
  assert.equal(next.calculations[0].status, 'draft');
  assert.equal(next.calculations[0].review, null);
  assert.equal(next.calculations[0].calculation.canExecute, false);
  assert.equal(next.events[0].actorName, ADMIN.actorName);
  const selected = A.select(next, ADMIN);
  selected.calculations[0].input.title = 'caller change';
  assert.equal(next.calculations[0].input.title, command.input.title);
});

test('review is separate human-recorded preparation; subsequent edit resets it while retaining history', () => {
  const before = frozen(initial());
  const reviewed = A.apply(before, ADVISOR, review(before));
  assert.equal(reviewed.calculations[0].status, 'reviewed');
  assert.equal(reviewed.calculations[0].review.by, ADVISOR.actorName);
  assert.equal(reviewed.calculations[0].review.version, 2);
  assert.equal(reviewed.calculations[0].calculation.canExecute, false);
  assert.equal(reviewed.calculations[0].calculation.requiresReview, true);
  assert.equal(before.calculations[0].status, 'draft');
  const edited = A.apply(frozen(reviewed), ADMIN, save(reviewed, { input: input({ asOf: '2026-12-23' }) }));
  const record = edited.calculations[0];
  assert.equal(record.version, 3);
  assert.equal(record.status, 'draft');
  assert.equal(record.review, null);
  assert.deepEqual(record.history.map((h) => h.status), ['draft', 'reviewed']);
  assert.equal(record.history[1].review.version, 2);
  assert.equal(record.history[1].calculation.totalDays, 23);
  assert.equal(record.calculation.totalDays, 22);
  assert.equal(A.validateStore(edited), true);
});

test('only permitted roles and a real catalog entitlement can mutate; base plan retains reads', () => {
  const store = initial();
  assert.equal(A.select(store, AUDITOR).calculations.length, 1);
  assert.equal(A.select(store, { ...ADMIN, planCode: 'TEMEL' }).calculations.length, 1);
  assert.throws(() => A.apply(store, { ...ADMIN, planCode: 'TEMEL', features: PLANS.getPlan('PLUS').features }, save(store)), hasCode('FEATURE_REQUIRED'));
  for (const role of ['resident', 'field', null, 'ADMIN']) assert.throws(() => A.select(store, { ...ADMIN, role }), hasCode('ROLE_FORBIDDEN'));
  for (const ctx of [LAWYER, AUDITOR]) assert.throws(() => A.apply(store, ctx, save(store)), hasCode('ROLE_FORBIDDEN'));
  for (const ctx of [ADMIN, AUDITOR]) assert.throws(() => A.apply(store, ctx, review(store)), hasCode('ROLE_FORBIDDEN'));
  assert.equal(A.apply(store, LAWYER, review(store)).calculations[0].status, 'reviewed');
  assert.equal(A.apply(store, { ...ADMIN, planCode: 'KURUMSAL' }, save(store)).calculations[0].version, 2);
  assert.throws(() => A.apply(store, { ...ADMIN, planVersion: 'unknown' }, save(store)), /sürümü/);
});

test('scope, stale record and stale store revisions are enforced without changing the source', () => {
  const store = frozen(initial()), before = structuredClone(store);
  assert.deepEqual(A.select(store, { ...ADMIN, buildingId: 'arslan' }).calculations, []);
  assert.deepEqual(A.select(store, { ...ADMIN, tenantId: 'different' }).events, []);
  assert.throws(() => A.apply(store, { ...ADMIN, buildingId: 'arslan' }, save(store)), hasCode('RECORD_NOT_FOUND'));
  assert.throws(() => A.apply(store, ADMIN, save(store, { expectedVersion: 0 })), hasCode('STALE_VERSION'));
  assert.throws(() => A.apply(store, ADMIN, save(store, { expectedRevision: 0 })), hasCode('STALE_STORE'));
  assert.throws(() => A.apply(store, ADMIN, save(store, { at: '2026-12-24T08:00:00.000Z' })), hasCode('CLOCK_ROLLBACK'));
  assert.deepEqual(store, before);
});

test('incomplete evidence, future source window and unacknowledged methods cannot receive review', () => {
  for (const patch of [{ evidence: {} }, { methodAcknowledged: false }, { asOf: '2026-12-25' }, { payments: [{ date: '2026-12-10', amountCents: 1000, reference: 'P1' }] }]) {
    const empty = A.createStore();
    const store = A.apply(empty, ADMIN, save(empty, { input: input(patch) }));
    assert.throws(() => A.apply(store, ADVISOR, review(store)), hasCode('REVIEW_BLOCKED'));
  }
  const store = initial();
  assert.throws(() => A.apply(store, ADVISOR, review(store, { confirmAssumptions: false })), hasCode('REVIEW_ACK_REQUIRED'));
  assert.throws(() => A.apply(store, ADVISOR, review(store, { note: '' })), hasCode('INVALID_TEXT'));
  const reviewed = A.apply(store, ADVISOR, review(store));
  assert.throws(() => A.apply(reviewed, ADVISOR, review(reviewed)), hasCode('ALREADY_REVIEWED'));
});

test('stored totals, policy metadata, review flags and event continuity are validated', () => {
  const reviewed = A.apply(initial(), ADVISOR, review(initial()));
  const corruptions = [
    (s) => { s.calculations[0].calculation.compensationCents++; },
    (s) => { s.calculations[0].calculation.policy.monthlyRateBps = 1000; },
    (s) => { s.calculations[0].calculation.canExecute = true; },
    (s) => { s.calculations[0].review.version = 1; },
    (s) => { s.calculations[0].history = []; },
    (s) => { s.events[1].tenantId = 'other'; },
    (s) => { s.events[1].actorRole = 'admin'; },
    (s) => { s.events[1].entityVersion = 3; },
    (s) => { s.revision = 1; },
  ];
  for (const change of corruptions) { const store = structuredClone(reviewed); change(store); assert.throws(() => A.validateStore(store)); }
  const reordered = JSON.parse(JSON.stringify(reviewed));
  reordered.calculations[0].input.evidence = { authorityReference: 'DEMO-KARAR-01', ledgerReference: 'DEMO-BORC-01', startReference: 'DEMO-BILDIRIM-01' };
  assert.equal(A.validateStore(reordered), true, 'property insertion order is not an integrity condition');
});

test('explicit timestamps, distinct records and the browser UMD interface remain deterministic', () => {
  const store = initial();
  for (const at of ['2026-12-24', '2026-02-30T09:00:00.000Z', '2026-12-24T12:00:00+03:00']) assert.throws(() => A.apply(store, ADMIN, save(store, { at })), hasCode('INVALID_TIMESTAMP'));
  const second = A.apply(store, ADMIN, save(store, { recordId: 'arrears-demo-02', expectedVersion: 0, input: input({ unit: 'C-21' }) }));
  assert.equal(second.calculations.length, 2);
  assert.equal(second.events[1].entityVersion, 1);
  assert.equal(second.events[1].storeRevision, 2);
  const ctx = vm.createContext({});
  vm.runInContext(readFileSync(new URL('../plans.js', import.meta.url), 'utf8'), ctx);
  vm.runInContext(readFileSync(new URL('../arrears-workflows.js', import.meta.url), 'utf8'), ctx);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.YonetirArrears.calculate(input()))), A.calculate(input()));
  assert.equal(ctx.YonetirArrears.validateStore(second), true);
});
