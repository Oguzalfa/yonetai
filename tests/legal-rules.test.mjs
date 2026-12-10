import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const L = require('../legal-rules.js');
const project = (extra = {}) => ({ projectOn: '2026-08-31', anchorOn: '2026-08-31', anchorReference: 'DEMO-PROJE-BILDIRIM-1', asOf: '2026-09-08', state: 'provisional', ...extra });
const budget = (extra = {}) => ({ projectOn: '2026-12-10', kind: 'provisional', previousBudgetCents: 100000, proposedBudgetCents: 125000, ydoBasisPoints: 2500, ydoYear: 2025, ydoSourceReference: 'DEMO-YDO-SOURCE-NOT-A-REAL-RATE', ...extra });
const errorCode = (code) => (error) => error.code === code;

test('date-only parser rejects overflow, coercion, timestamps and whitespace; accepts real leap days', () => {
  for (const value of ['2026-02-29', '2026-04-31', '2026-00-10', '2026-13-01', '2026-12-00', '2026-1-01', ' 2026-12-10', '2026-12-10 ', '2026-12-10\n', '2026-12-10T00:00:00Z', '0999-12-10', 20261210, null, new Date()]) {
    assert.throws(() => L.validateDate(value), errorCode('INVALID_DATE'));
  }
  for (const value of ['2000-02-29', '2024-02-29', '2026-12-10', '1000-01-01', '9999-12-31']) assert.equal(L.validateDate(value), value);
  assert.throws(() => L.validateDate('2100-02-29'), errorCode('INVALID_DATE'));
});

test('calendar arithmetic clamps months and crosses years without 90-day or ambient timezone assumptions', () => {
  assert.equal(L.addCalendarMonths('2026-08-31', 3), '2026-11-30');
  assert.equal(L.addCalendarMonths('2027-01-31', 1), '2027-02-28');
  assert.equal(L.addCalendarMonths('2024-02-29', 12), '2025-02-28');
  assert.equal(L.addCalendarMonths('2026-03-31', -1), '2026-02-28');
  assert.equal(L.addCalendarDays('2026-12-28', 5), '2027-01-02');
  assert.equal(L.addCalendarDays('2024-02-28', 2), '2024-03-01');
  assert.equal(L.addCalendarDays('2026-03-30', -1), '2026-03-29');
  for (const offset of [1.5, '3', NaN, Infinity, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => L.addCalendarDays('2026-12-10', offset));
    assert.throws(() => L.addCalendarMonths('2026-12-10', offset));
  }
  assert.throws(() => L.addCalendarDays('9999-12-31', 1), errorCode('DATE_RANGE_EXCEEDED'));
  assert.throws(() => L.addCalendarMonths('1000-01-01', -1), errorCode('DATE_RANGE_EXCEEDED'));
});

test('rule catalog stays isolated; exact effective date and proposed law never become silent active rules', () => {
  assert.equal(L.getRuleStatus('KMK37_2026', '2026-05-21').status, 'not_effective');
  assert.equal(L.getRuleStatus('KMK37_2026', '2026-05-22').status, 'active');
  assert.equal(L.getRuleStatus('KMK37_2026', '2027-01-01').status, 'revalidation_required');
  assert.equal(L.getRuleStatus('KMK28_ORDINARY', '2025-01-01').status, 'historical_review_required');
  for (const date of ['2026-12-10', '2027-12-10']) {
    const proposed = L.getRuleStatus('KMK_24129_PROPOSAL', date);
    assert.equal(proposed.status, 'proposed');
    assert.equal(proposed.active, false);
    assert.equal(proposed.effectiveFrom, null);
  }
  const catalog = L.getRuleCatalog();
  catalog[0].sourceIds.push('INJECTED');
  catalog[0].status = 'proposed';
  assert.equal(L.getRuleCatalog()[0].status, 'in_force');
  assert.ok(!L.getRuleCatalog()[0].sourceIds.includes('INJECTED'));
  assert.throws(() => L.getRuleStatus('constructor', '2026-12-10'), errorCode('UNKNOWN_RULE'));
  assert.throws(() => L.getRuleStatus('KMK37_2026'), errorCode('INVALID_DATE'));
});

test('provisional project never finalizes through seven-day silence or a passed three-month date', () => {
  const before = Object.freeze(project());
  const review = L.reviewOperatingProject(before);
  assert.equal(review.dueOn, '2026-11-30');
  assert.equal(review.status, 'awaiting_assembly_approval');
  assert.equal(review.automaticApproval, false);
  assert.equal(review.canExecute, false);
  assert.equal(review.requiresReview, true);
  assert.equal(L.reviewOperatingProject(project({ asOf: '2026-11-30' })).status, 'assembly_review_due_today');
  const overdue = L.reviewOperatingProject(project({ asOf: '2026-12-01' }));
  assert.equal(overdue.status, 'assembly_review_overdue');
  assert.equal(overdue.assemblyApprovalRecorded, false);
  assert.equal(overdue.automaticApproval, false);
  assert.equal(before.state, 'provisional');
});

test('project evidence, exact amendment applicability and event order remain explicit', () => {
  assert.equal(L.reviewOperatingProject(project({ anchorReference: '' })).status, 'anchor_evidence_missing');
  assert.equal(L.reviewOperatingProject(project({ anchorOn: null })).dueOn, null);
  assert.equal(L.reviewOperatingProject(project({ state: 'approved' })).status, 'approval_evidence_missing');
  const approved = L.reviewOperatingProject(project({ state: 'approved', approvalReference: 'DEMO-KARAR' }));
  assert.equal(approved.assemblyApprovalRecorded, true);
  assert.equal(approved.canExecute, false);
  assert.equal(approved.requiresReview, true);
  assert.equal(L.reviewOperatingProject(project({ projectOn: '2026-05-21' })).status, 'historical_review_required');
  assert.equal(L.reviewOperatingProject(project({ projectOn: '2026-05-22' })).status, 'awaiting_assembly_approval');
  for (const extra of [{ asOf: '2026-08-30' }, { anchorOn: '2026-08-30' }, { anchorOn: '2026-09-09' }, { approvalOn: '2027-01-01' }, { state: 'auto_final' }]) assert.throws(() => L.reviewOperatingProject(project(extra)));
});

test('provisional YDO cap uses whole kuruş arithmetic; source/year are never invented', () => {
  const within = L.assessProvisionalBudget(Object.freeze(budget()));
  assert.equal(within.capCents, 125000);
  assert.equal(within.withinCap, true);
  assert.equal(within.canPostCharges, false);
  assert.equal(within.requiresReview, true);
  const above = L.assessProvisionalBudget(budget({ proposedBudgetCents: 125001 }));
  assert.equal(above.status, 'assembly_approval_required');
  assert.equal(above.withinCap, false);
  const fractional = L.assessProvisionalBudget(budget({ previousBudgetCents: 101, proposedBudgetCents: 127 }));
  assert.equal(fractional.capCents, 126);
  assert.equal(fractional.withinCap, false);
  assert.equal(L.assessProvisionalBudget(budget({ ydoYear: 2026 })).status, 'ydo_year_mismatch');
  assert.equal(L.assessProvisionalBudget(budget({ ydoSourceReference: '' })).status, 'ydo_evidence_missing');
  assert.equal(L.assessProvisionalBudget(budget({ ydoBasisPoints: undefined })).capCents, null);
  assert.equal(L.assessProvisionalBudget(budget({ previousBudgetCents: null })).status, 'previous_project_missing');
  assert.equal(L.assessProvisionalBudget(budget({ ydoBasisPoints: 0, proposedBudgetCents: 100000 })).withinCap, true);
});

test('assembly-approved actual budget does not inherit provisional cap but still needs recorded approval', () => {
  const actual = L.assessProvisionalBudget(budget({ kind: 'assembly_approved', proposedBudgetCents: 900000, approvalReference: 'DEMO-KARAR-42' }));
  assert.equal(actual.status, 'assembly_approval_recorded');
  assert.equal(actual.capApplies, false);
  assert.equal(actual.capCents, null);
  assert.equal(actual.withinCap, null);
  assert.equal(actual.canExecute, false);
  assert.equal(L.assessProvisionalBudget(budget({ kind: 'assembly_approved' })).status, 'approval_evidence_missing');
  assert.equal(L.assessProvisionalBudget(budget({ projectOn: '2026-05-21' })).status, 'historical_review_required');
  for (const extra of [{ proposedBudgetCents: 1.5 }, { previousBudgetCents: -1 }, { ydoBasisPoints: '2500' }, { ydoBasisPoints: -1 }, { ydoYear: 2025.5 }, { proposedBudgetCents: 0 }]) assert.throws(() => L.assessProvisionalBudget(budget(extra)));
  assert.throws(() => L.assessProvisionalBudget(budget({ previousBudgetCents: Number.MAX_SAFE_INTEGER })), errorCode('AMOUNT_RANGE_EXCEEDED'));
});

test('ordinary 4/5 and collective 2/3 use total eligible base without claiming legally valid decisions', () => {
  const common = { asOf: '2026-12-10', totalEligibleVotes: 10, affirmativeVotes: 7 };
  const ordinary = L.assessManagementPlanThreshold({ ...common, regime: 'ordinary' });
  const collective = L.assessManagementPlanThreshold({ ...common, regime: 'collective' });
  assert.equal(ordinary.requiredAffirmativeVotes, 8);
  assert.equal(ordinary.meetsArithmeticThreshold, false);
  assert.equal(collective.requiredAffirmativeVotes, 7);
  assert.equal(collective.meetsArithmeticThreshold, true);
  assert.equal(collective.decisionValidity, 'not_assessed');
  assert.equal(collective.canApproveDecision, false);
  assert.equal(collective.voteBasis, 'full_represented_independent_units');
  assert.equal(L.assessManagementPlanThreshold({ ...common, regime: 'collective', asOf: '2026-05-21' }).requiredAffirmativeVotes, null);
  for (const extra of [{ regime: 'site' }, { totalEligibleVotes: 0 }, { totalEligibleVotes: '10' }, { affirmativeVotes: 11 }, { affirmativeVotes: -1 }]) assert.throws(() => L.assessManagementPlanThreshold({ ...common, regime: 'ordinary', ...extra }));
});

test('UETS uses arrival plus five calendar days, independent of opening date or weekends', () => {
  const evidence = { arrivalOn: '2026-12-10', evidenceReference: 'DEMO-UETS-DELIL' };
  const unread = L.calculateUetsServiceDate(evidence);
  const opened = L.calculateUetsServiceDate({ ...evidence, readOn: '2026-12-11' });
  assert.equal(unread.dueOn, '2026-12-15');
  assert.equal(opened.dueOn, unread.dueOn);
  assert.equal(unread.endOfDay, true);
  assert.equal(unread.timezone, 'Europe/Istanbul');
  assert.equal(unread.requiresLawyerConfirmation, true);
  assert.equal(unread.confirmedDueOn, null);
  assert.equal(unread.canExecute, false);
  assert.equal(L.calculateUetsServiceDate({ ...evidence, arrivalOn: '2026-12-07' }).dueOn, '2026-12-12');
  assert.equal(L.calculateUetsServiceDate({ ...evidence, arrivalOn: '2026-12-28' }).dueOn, '2027-01-02');
  assert.equal(L.calculateUetsServiceDate({ ...evidence, evidenceReference: '' }).status, 'service_evidence_missing');
  assert.equal(L.calculateUetsServiceDate({ ...evidence, evidenceReference: null }).dueOn, null);
  assert.throws(() => L.calculateUetsServiceDate({ ...evidence, evidenceReference: true }), errorCode('INVALID_REFERENCE'));
  assert.throws(() => L.calculateUetsServiceDate({ ...evidence, arrivalOn: '2026-02-30' }), errorCode('INVALID_DATE'));
  assert.throws(() => L.calculateUetsServiceDate({ ...evidence, readOn: '2026-12-09' }), errorCode('INVALID_EVENT_ORDER'));
});

test('route-specific raw dates require the correct official event and lawyer confirmation', () => {
  const served = { triggerOn: '2026-08-31', evidenceReference: 'DEMO-RESMI-TEBLIG' };
  const objection = L.calculateDeadline({ ...served, route: 'general_execution_objection', triggerKind: 'payment_order_service' });
  const cancellation = L.calculateDeadline({ ...served, route: 'objection_cancellation', triggerKind: 'objection_service_to_creditor' });
  const removal = L.calculateDeadline({ ...served, route: 'objection_removal', triggerKind: 'objection_service_to_creditor' });
  assert.equal(objection.rawDueOn, '2026-09-07');
  assert.equal(cancellation.rawDueOn, '2027-08-31');
  assert.equal(removal.rawDueOn, '2027-02-28');
  for (const preview of [objection, cancellation, removal]) {
    assert.equal(preview.confirmedDueOn, null);
    assert.equal(preview.requiresLawyerConfirmation, true);
    assert.equal(preview.calendarAdjustmentsApplied, false);
    assert.equal(preview.canExecute, false);
  }
  const noEvidence = L.calculateDeadline({ ...served, evidenceReference: '', route: 'objection_removal', triggerKind: 'objection_service_to_creditor' });
  assert.equal(noEvidence.dueOn, null);
  assert.equal(noEvidence.status, 'deadline_evidence_missing');
  assert.throws(() => L.calculateDeadline({ ...served, route: 'general_execution_objection', triggerKind: 'sms_delivered' }), errorCode('WRONG_DEADLINE_TRIGGER'));
  assert.throws(() => L.calculateDeadline({ ...served, route: 'objection_cancellation', triggerKind: 'payment_order_service' }), errorCode('WRONG_DEADLINE_TRIGGER'));
  assert.throws(() => L.calculateDeadline({ ...served, route: 'constructor', triggerKind: 'payment_order_service' }), errorCode('UNKNOWN_LEGAL_ROUTE'));
});

test('browser UMD has no dependencies, network, storage or ambient clock and matches CommonJS previews', () => {
  const sandbox = vm.createContext({});
  vm.runInContext(readFileSync(new URL('../legal-rules.js', import.meta.url), 'utf8'), sandbox);
  assert.equal(sandbox.YonetirLegalRules.VERSION, L.VERSION);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.YonetirLegalRules.reviewOperatingProject(project()))), L.reviewOperatingProject(project()));
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.YonetirLegalRules.assessProvisionalBudget(budget()))), L.assessProvisionalBudget(budget()));
  assert.equal(Object.isFrozen(L), true);
});
