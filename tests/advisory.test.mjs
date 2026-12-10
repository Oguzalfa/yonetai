import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

const require = createRequire(import.meta.url);
const A = require('../advisory.js');
const PLANS = require('../plans.js');
const ADMIN = Object.freeze({ tenantId: 'demo-yonetir', buildingId: 'cinar-park', role: 'admin', actorName: 'Murat Kaya', planCode: 'PLUS', planVersion: PLANS.CURRENT_VERSION });
const ADVISOR = Object.freeze({ ...ADMIN, role: 'advisor', actorName: 'Deniz Acar' });
const LAWYER = Object.freeze({ ...ADMIN, role: 'lawyer', actorName: 'Av. Ece Demir' });
const B21 = 'advisory-demo-b21';
const C21 = 'advisory-demo-c21';
const MANAGEMENT = 'advisory-demo-management';
const current = (store, caseId = B21) => store.cases.find((record) => record.id === caseId);
const frozen = (value) => {
  if (value && typeof value === 'object') { Object.values(value).forEach(frozen); Object.freeze(value); }
  return value;
};
const proposal = (overrides = {}) => ({ type: 'case.cost_proposal', caseId: B21, amount: '1.250,50', description: 'Toplam dış işlem masraf tavanı önerisi; gerçek harcama yapılmadı.', ...overrides });
const approval = (overrides = {}) => ({ type: 'case.legal_request', caseId: B21, approvedBudget: '1.250,50', approveLegalScope: true, authorityReference: 'DEMO-KARAR-2026-12', lawyerName: LAWYER.actorName, ...overrides });
const decision = (overrides = {}) => ({ type: 'case.legal_review', caseId: B21, route: 'enforcement', note: 'Sentetik kayıtlar değerlendirildi. Uygun dış süreç referansı manuel kaydedilecek.', ...overrides });
const external = (overrides = {}) => ({ type: 'case.external_record', caseId: B21, kind: 'icra', reference: 'DEMO-ICRA-2026/001', date: '2026-12-09', note: 'Kurgu dış işlem referansı; gerçek takip başlatılmadı.', ...overrides });
const payment = (overrides = {}) => ({ type: 'case.payment', caseId: B21, amount: '1.000,25', reference: 'DEMO-ODEME-001', date: '2026-12-09', ...overrides });
function approved(store = A.createSeed(), overrides = {}) {
  return A.apply(A.apply(store, ADVISOR, proposal(overrides)), ADMIN, approval(overrides));
}

test('seed contains three synthetic cases, one draft and no invented legal actions or cost prices', () => {
  const seed = A.createSeed();
  assert.equal(A.validateStore(seed), true);
  assert.deepEqual(A.summary(seed, ADMIN), {
    caseCount: 3, openCount: 3, closedCount: 0, totalPrincipalCents: 1350000, totalPaidCents: 0,
    totalBalanceCents: 1350000, pendingApproval: 0, legalCount: 0, reminderDrafts: 1,
    managementCount: 1, debtCount: 2, approvedBudgetCents: 0, proposedBudgetCents: 0,
  });
  assert.equal(current(seed).stage, 'reconciliation');
  assert.equal(current(seed, C21).reminderDraft.status, 'Taslak hazır');
  assert.equal(current(seed, MANAGEMENT).stage, 'intake');
  assert.ok(seed.cases.every((record) => !record.externalRecords.length && !record.payments.length && !record.legalScopeApproved));
  assert.deepEqual(A.createSeed(), seed);
  seed.cases[0].title = 'Mutated test';
  assert.notEqual(A.createSeed().cases[0].title, 'Mutated test');
});

test('browser UMD reuses the versioned plan catalog and governance money parser', () => {
  const context = vm.createContext({ crypto: webcrypto });
  vm.runInContext(readFileSync(new URL('../plans.js', import.meta.url), 'utf8'), context);
  vm.runInContext(readFileSync(new URL('../governance.js', import.meta.url), 'utf8'), context);
  vm.runInContext(readFileSync(new URL('../advisory.js', import.meta.url), 'utf8'), context);
  const browser = context.YonetirAdvisory;
  const result = browser.apply(browser.createSeed(), ADMIN, payment({ amount: '0,29' }));
  assert.equal(current(result).paidCents, 29);
  assert.equal(browser.validateStore(result), true);
});

test('admin and advisor can intake debt or non-monetary management cases with strict values', () => {
  const seed = frozen(A.createSeed());
  const command = { type: 'case.create', title: 'D-01 borç kayıt kontrolü', topic: 'debt', unit: 'D-01', amount: '4.500,29' };
  const result = A.apply(seed, ADMIN, command);
  const added = result.cases.at(-1);
  assert.equal(added.principalCents, 450029);
  assert.equal(added.stage, 'intake');
  assert.equal(added.costProposal, null);
  assert.equal(added.legalScopeApproved, false);
  assert.equal(seed.cases.length, 3);
  const management = A.apply(seed, ADVISOR, { type: 'case.create', title: 'Yönetim planı danışmanlığı', topic: 'management' });
  assert.equal(management.cases.at(-1).principalCents, 0);
  for (const overrides of [{ amount: '0' }, { amount: '-12' }, { amount: 4500 }, { unit: '' }, { title: '' }, { topic: 'unknown' }]) assert.throws(() => A.apply(seed, ADMIN, { ...command, ...overrides }));
  assert.throws(() => A.apply(seed, ADVISOR, { ...command, topic: 'management' }), /borç tutarı/);
});

test('Premium 250 has workflow rights while Temel retains scoped reads and cannot mutate', () => {
  const seed = A.createSeed();
  assert.equal(A.select(seed, { ...ADMIN, planCode: 'TEMEL' }).cases.length, 3);
  assert.throws(() => A.apply(seed, { ...ADMIN, planCode: 'TEMEL' }, payment()), /hizmet hakkı/);
  for (const planCode of ['PLUS', 'KURUMSAL']) {
    const paid = A.apply(seed, { ...ADMIN, planCode }, payment());
    assert.equal(current(paid).paidCents, 100025);
    assert.equal(seed.revision, 0, 'capabilities do not mutate the source');
  }
  for (const role of ['resident', 'field', 'auditor', null, 'ADMIN']) {
    assert.throws(() => A.select(seed, { ...ADMIN, role }), /yalnız yönetici, danışman veya avukat/);
    assert.throws(() => A.apply(seed, { ...ADMIN, role }, payment()), /yalnız yönetici, danışman veya avukat/);
  }
  assert.throws(() => A.apply(seed, ADVISOR, payment()), /demo rolü/);
  assert.throws(() => A.apply(seed, LAWYER, approval()), /demo rolü/);
  assert.throws(() => A.apply(seed, ADMIN, decision()), /demo rolü/);
  assert.throws(() => A.apply(seed, ADMIN, { type: 'case.close', caseId: MANAGEMENT, closureNote: 'Bitti.' }), /demo rolü/);
  assert.throws(() => A.apply(seed, LAWYER, { type: 'case.reminder', caseId: B21, draftText: 'Taslak' }), /demo rolü/);
});

test('every advisory mutation checks the capability and cannot be unlocked by a caller-supplied feature list', () => {
  const seed = frozen(A.createSeed());
  const before = structuredClone(seed);
  const commands = [
    [ADMIN, { type: 'case.create', title: 'Yeni danışmanlık', topic: 'management' }],
    [ADVISOR, { type: 'case.review', caseId: B21, authorityReference: 'DEMO', ledgerReference: 'DEMO' }],
    [ADVISOR, { type: 'case.reminder', caseId: B21, draftText: 'Örnek taslak' }],
    [ADVISOR, proposal()], [ADMIN, approval()], [LAWYER, decision()], [LAWYER, external()],
    [ADMIN, payment()], [ADVISOR, { type: 'case.close', caseId: MANAGEMENT, closureNote: 'Tamamlandı.' }],
    [ADVISOR, { type: 'case.note', caseId: B21, message: 'Kontrol notu.' }],
  ];
  for (const [ctx, command] of commands) {
    const lowerPlan = { ...ctx, planCode: 'TEMEL', features: PLANS.getPlan('PLUS').features };
    assert.throws(() => A.apply(seed, lowerPlan, command), /hizmet hakkı/);
  }
  assert.deepEqual(seed, before);
});

test('unknown plan or plan version fails closed without changing existing case data', () => {
  const seed = frozen(A.createSeed());
  const before = structuredClone(seed);
  for (const override of [{ planCode: 'PREMIUM-UNKNOWN' }, { planVersion: 'future-version' }, { planVersion: null }]) {
    assert.throws(() => A.select(seed, { ...ADMIN, ...override }), /paket|Paket/);
    assert.throws(() => A.apply(seed, { ...ADMIN, ...override }, payment()), /paket|Paket/);
  }
  const legacyContext = { ...ADMIN };
  delete legacyContext.planVersion;
  assert.equal(A.select(seed, legacyContext).cases.length, 3, 'existing contexts without a version use the current explicit catalog');
  assert.deepEqual(seed, before);
});

test('Kurumsal compatibility preserves the approval, legal handoff, payment and closure flow', () => {
  const corporateAdmin = { ...ADMIN, planCode: 'KURUMSAL' };
  const corporateAdvisor = { ...ADVISOR, planCode: 'KURUMSAL' };
  const corporateLawyer = { ...LAWYER, planCode: 'KURUMSAL' };
  let result = A.apply(A.createSeed(), corporateAdvisor, proposal());
  result = A.apply(result, corporateAdmin, approval());
  result = A.apply(result, corporateLawyer, decision());
  result = A.apply(result, corporateLawyer, external());
  result = A.apply(result, corporateAdmin, payment({ amount: '9000' }));
  result = A.apply(result, corporateLawyer, { type: 'case.close', caseId: B21, closureNote: 'Harici süreç ve bakiye kontrol edildi.' });
  assert.equal(current(result).stage, 'closed');
  assert.equal(current(result).budgetApprovals.length, 1);
  assert.equal(current(result).externalRecords.length, 1);
  assert.equal(A.validateStore(result), true);
});

test('debt reconciliation requires authority and ledger evidence before drafting or legal review', () => {
  let result = A.apply(A.createSeed(), ADMIN, { type: 'case.create', title: 'A-01 borç kontrolü', unit: 'A-01', topic: 'debt', amount: '100' });
  const caseId = result.cases.at(-1).id;
  assert.throws(() => A.apply(result, ADVISOR, proposal({ caseId })), /Önce danışman kontrolü/);
  assert.throws(() => A.apply(result, ADVISOR, { type: 'case.reminder', caseId, draftText: 'Taslak' }), /aşamasında/);
  assert.throws(() => A.apply(result, ADVISOR, { type: 'case.review', caseId, authorityReference: '', ledgerReference: 'DEMO-BORC' }), /Yetki/);
  assert.throws(() => A.apply(result, ADVISOR, { type: 'case.review', caseId, authorityReference: 'DEMO-YETKI', ledgerReference: '' }), /Borç kayıt/);
  result = A.apply(result, ADVISOR, { type: 'case.review', caseId, authorityReference: 'DEMO-YETKI', ledgerReference: 'DEMO-BORC' });
  assert.equal(current(result, caseId).stage, 'reconciliation');
  assert.equal(current(result, caseId).reviewedBy, ADVISOR.actorName);
});

test('payment reminders remain unsent drafts with prior content preserved', () => {
  const seed = frozen(A.createSeed());
  let result = A.apply(seed, ADVISOR, { type: 'case.reminder', caseId: B21, draftText: 'Lütfen örnek borç kaydınızı kontrol edin.' });
  result = A.apply(result, ADVISOR, { type: 'case.reminder', caseId: B21, draftText: 'Ödeme yapıldıysa örnek referansı paylaşın.' });
  const record = current(result);
  assert.equal(record.reminderDraft.status, 'Taslak hazır');
  assert.equal(record.reminderDraft.sentAt, undefined);
  assert.equal(record.history.at(-1).prior.reminderDraft.draftText, 'Lütfen örnek borç kaydınızı kontrol edin.');
  assert.equal(record.stage, 'reminder');
  assert.equal(record.nextDueOn, null);
  assert.match(result.events.at(-1).summary, /gönderilmedi/);
});

test('separate cost proposal and explicit manager approval prevent hidden or mismatched budgets', () => {
  const seed = A.createSeed();
  assert.throws(() => A.apply(seed, ADMIN, approval()), /ayrı bir masraf/);
  const proposed = A.apply(seed, ADVISOR, proposal());
  assert.equal(A.summary(proposed, ADMIN).pendingApproval, 1);
  assert.equal(current(proposed).approvedBudgetCents, null);
  assert.throws(() => A.apply(proposed, ADMIN, approval({ approveLegalScope: false })), /açık onayı/);
  assert.throws(() => A.apply(proposed, ADMIN, approval({ approvedBudget: '1.300' })), /aynı olmalı/);
  assert.throws(() => A.apply(proposed, ADMIN, approval({ authorityReference: '' })), /Yetki/);
  assert.throws(() => A.apply(proposed, ADMIN, approval({ lawyerName: '' })), /avukat/);
  const result = A.apply(proposed, ADMIN, approval());
  assert.equal(current(result).approvedBudgetCents, 125050);
  assert.equal(current(result).legalScopeApproved, true);
  assert.equal(current(result).budgetApprovals.length, 1);
  assert.equal(current(result).stage, 'legal_review');
  assert.equal(current(result).externalRecords.length, 0);
  assert.throws(() => A.apply(result, ADMIN, approval()), /zaten onaylı/);
  let zero = A.apply(seed, ADVISOR, proposal({ amount: '0,00', description: 'Ek dış masraf öngörülmüyor; açık 0 TL tavan.' }));
  zero = A.apply(zero, ADMIN, approval({ approvedBudget: '0' }));
  assert.equal(current(zero).approvedBudgetCents, 0);
  assert.equal(current(zero).legalScopeApproved, true);
});

test('lawyer can choose direct enforcement without mandatory reminder or notice stages', () => {
  let result = approved();
  assert.equal(current(result).reminderDraft, null);
  assert.throws(() => A.apply(result, LAWYER, external()), /Önce avukat/);
  result = A.apply(result, LAWYER, decision());
  assert.equal(current(result).stage, 'legal_review', 'decision alone does not claim an external proceeding');
  assert.equal(current(result).externalRecords.length, 0);
  result = A.apply(result, LAWYER, external());
  assert.equal(current(result).stage, 'enforcement');
  assert.equal(current(result).externalRecords[0].kind, 'icra');
  assert.equal(current(result).externalRecords[0].reference, 'DEMO-ICRA-2026/001');
  assert.equal(current(result).nextDueOn, null);
  assert.match(result.events.at(-1).summary, /manuel/);
  assert.match(result.events.at(-1).summary, /gönderim veya tebligat yapılmadı/);
});

test('notice and enforcement routes require matching manually recorded external references', () => {
  let result = A.apply(approved(), LAWYER, decision({ route: 'notice' }));
  assert.throws(() => A.apply(result, LAWYER, external()), /uygun yolu/);
  result = A.apply(result, LAWYER, external({ kind: 'noter_ihtar', reference: 'DEMO-NOTER-01' }));
  assert.equal(current(result).stage, 'notice');
  assert.throws(() => A.apply(result, LAWYER, external({ kind: 'noter_ihtar', reference: ' demo-noter-01 ' })), /zaten kayıtlı/);
  result = A.apply(result, LAWYER, decision({ route: 'enforcement' }));
  result = A.apply(result, LAWYER, external({ kind: 'dava', reference: 'DEMO-DAVA-01' }));
  assert.equal(current(result).stage, 'enforcement');
  assert.equal(current(result).externalRecords.length, 2);
  assert.equal(current(result).externalReference, 'DEMO-DAVA-01');
  assert.throws(() => A.apply(result, LAWYER, external({ date: '2026-02-30' })), /takvim/);
});

test('lawyer returns incomplete files to reconciliation and suspends prior authorization', () => {
  let result = A.apply(approved(), LAWYER, decision({ route: 'return', note: 'Yetki dayanağı ayrıntısı tamamlanmalı.' }));
  assert.equal(current(result).stage, 'reconciliation');
  assert.equal(current(result).legalScopeApproved, false);
  assert.equal(current(result).approvedBudgetCents, null);
  assert.equal(current(result).budgetApprovals.length, 1);
  assert.throws(() => A.apply(result, LAWYER, external()), /aşamasında/);
  result = A.apply(result, ADVISOR, { type: 'case.review', caseId: B21, authorityReference: 'DEMO-YETKI-DETAY', ledgerReference: 'DEMO-BORC-B21' });
  result = A.apply(result, ADMIN, approval({ authorityReference: 'DEMO-YETKI-DETAY' }));
  assert.equal(current(result).budgetApprovals.length, 2);
  assert.equal(current(result).legalReview, null, 'new authorization needs a fresh lawyer decision');
});

test('a revised cost ceiling invalidates approval and preserves the old ceiling in history', () => {
  let result = A.apply(approved(), LAWYER, decision());
  result = A.apply(result, LAWYER, proposal({ amount: '1.500', description: 'Güncellenmiş toplam masraf tavanı önerisi.' }));
  assert.equal(current(result).costProposal.version, 2);
  assert.equal(current(result).legalScopeApproved, false);
  assert.equal(current(result).approvedBudgetCents, null);
  assert.equal(current(result).legalReview, null);
  assert.equal(current(result).history.at(-1).prior.approvedBudgetCents, 125050);
  assert.throws(() => A.apply(result, LAWYER, external()), /açıkça onaylamalı/);
  assert.throws(() => A.apply(result, ADMIN, approval()), /aynı olmalı/);
  result = A.apply(result, ADMIN, approval({ approvedBudget: '1.500' }));
  assert.equal(current(result).approvedBudgetCents, 150000);
  assert.equal(current(result).budgetApprovals.length, 2);
});

test('payments stay exact, reject overpayments and reject duplicate references across scoped cases', () => {
  let result = A.apply(A.createSeed(), ADMIN, payment({ amount: '0,29' }));
  assert.equal(current(result).paidCents, 29);
  assert.equal(A.select(result, ADMIN).cases.find((record) => record.id === B21).balanceCents, 899971);
  assert.throws(() => A.apply(result, ADMIN, payment({ reference: ' demo-odeme-001 ' })), /ikinci kez işlenmedi/);
  assert.throws(() => A.apply(result, ADMIN, payment({ caseId: C21, reference: 'DEMO-ODEME-001' })), /ikinci kez işlenmedi/);
  assert.throws(() => A.apply(result, ADMIN, payment({ amount: '9000', reference: 'DEMO-TOO-MUCH' })), /kalan borcu aşamaz/);
  result = A.apply(result, ADMIN, payment({ amount: '8.999,71', reference: 'DEMO-REST' }));
  assert.equal(current(result).paidCents, 900000);
  assert.equal(current(result).stage, 'outcome');
  assert.equal(current(result).payments.length, 2);
  assert.throws(() => A.apply(result, ADMIN, payment({ amount: '8.999,71', reference: 'DEMO-REST' })), /ikinci kez işlenmedi/);
  assert.equal(A.summary(result, ADMIN).totalBalanceCents, 450000);
});

test('payment before legal work permits advisor closure without notice or enforcement', () => {
  let result = A.apply(A.createSeed(), ADMIN, payment({ amount: '9000' }));
  assert.equal(current(result).stage, 'outcome');
  assert.equal(current(result).legalRequestedAt, null);
  assert.throws(() => A.apply(result, LAWYER, { type: 'case.close', caseId: B21, closureNote: 'Bitti.' }), /danışman kapatmalı/);
  result = A.apply(result, ADVISOR, { type: 'case.close', caseId: B21, closureNote: 'Ödeme referansı incelendi; hukuki aşamaya geçmeden kapatıldı.' });
  assert.equal(current(result).stage, 'closed');
  assert.equal(current(result).externalRecords.length, 0);
  assert.throws(() => A.apply(result, ADMIN, payment({ reference: 'EXTRA' })), /Kapatılmış/);
  assert.equal(A.summary(result, ADMIN).closedCount, 1);
});

test('after legal authorization only the lawyer can close a fully paid file', () => {
  let result = A.apply(approved(), LAWYER, decision());
  result = A.apply(result, LAWYER, external());
  assert.throws(() => A.apply(result, LAWYER, { type: 'case.close', caseId: B21, closureNote: 'Bitti.' }), /Kalan borç/);
  result = A.apply(result, ADMIN, payment({ amount: '4000' }));
  assert.equal(current(result).stage, 'enforcement');
  result = A.apply(result, ADMIN, payment({ amount: '5000', reference: 'DEMO-SON-ODEME' }));
  assert.equal(current(result).stage, 'outcome');
  assert.throws(() => A.apply(result, ADVISOR, { type: 'case.close', caseId: B21, closureNote: 'Bitti.' }), /avukat kapatmalı/);
  assert.throws(() => A.apply(result, LAWYER, decision()), /aşamasında/);
  result = A.apply(result, LAWYER, { type: 'case.close', caseId: B21, closureNote: 'Harici süreç ve ödeme referansları manuel kontrol edildi; dosya kapatıldı.' });
  assert.equal(current(result).stage, 'closed');
  assert.equal(current(result).externalRecords.length, 1, 'closure preserves external references, never asserts external withdrawal');
  assert.match(result.events.at(-1).summary, /otomatik teyit edilmedi/);
});

test('management advice carries no resident debt and can close after the adviser completes the scope', () => {
  let result = A.apply(A.createSeed(), ADVISOR, { type: 'case.review', caseId: MANAGEMENT, note: 'Yönetim planı ve toplantı hazırlığı incelendi.' });
  assert.equal(current(result, MANAGEMENT).principalCents, 0);
  assert.throws(() => A.apply(result, ADMIN, payment({ caseId: MANAGEMENT })), /borç dosyası/);
  assert.throws(() => A.apply(result, ADVISOR, { type: 'case.reminder', caseId: MANAGEMENT, draftText: 'Hatırlatma' }), /açık borç/);
  result = A.apply(result, ADVISOR, { type: 'case.close', caseId: MANAGEMENT, closureNote: 'Kapsam görüşmesi tamamlandı ve öneri özeti kaydedildi.' });
  assert.equal(current(result, MANAGEMENT).stage, 'closed');
});

test('follow-up dates are manually supplied by lawyers and never calculated from notices', () => {
  const seed = A.createSeed();
  assert.throws(() => A.apply(seed, ADVISOR, { type: 'case.note', caseId: B21, message: 'Takip', nextDueOn: '2026-12-20' }), /yalnız avukat/);
  let result = A.apply(seed, ADVISOR, { type: 'case.note', caseId: B21, message: 'Belge bekleniyor.', nextAction: 'Yönetim belgeyi paylaşacak.' });
  assert.equal(current(result).nextDueOn, null);
  result = A.apply(result, LAWYER, { type: 'case.note', caseId: B21, message: 'Manuel kontrol tarihi belirlendi.', nextDueOn: '2026-12-20' });
  assert.equal(current(result).nextDueOn, '2026-12-20');
  assert.throws(() => A.apply(result, LAWYER, { type: 'case.note', caseId: B21, message: 'Tarih', nextDueOn: '2026-02-29' }), /takvim/);
  result = A.apply(result, LAWYER, { type: 'case.note', caseId: B21, message: 'Takip tarihi kaldırıldı.', nextDueOn: '' });
  assert.equal(current(result).nextDueOn, null);
  assert.equal(current(result).notes.length, 3);
});

test('scope isolation rejects cross-building access and allows separate-building payment references', () => {
  let result = A.apply(A.createSeed(), ADMIN, payment());
  const otherCtx = { ...ADMIN, buildingId: 'another-building' };
  result = A.apply(result, otherCtx, { type: 'case.create', title: 'Diğer bina demo dosyası', unit: 'X-01', topic: 'debt', amount: '2000' });
  const otherId = result.cases.at(-1).id;
  assert.equal(A.select(result, ADMIN).cases.length, 3);
  assert.equal(A.select(result, otherCtx).cases.length, 1);
  assert.throws(() => A.apply(result, ADMIN, payment({ caseId: otherId })), /bu kurum ve binada/);
  result = A.apply(result, otherCtx, payment({ caseId: otherId }));
  assert.equal(current(result, otherId).paidCents, 100025);
  const detached = A.select(result, ADMIN);
  detached.cases[0].title = 'Edited copy';
  assert.notEqual(result.cases[0].title, 'Edited copy');
});

test('failures do not mutate source data, create events or advance file versions', () => {
  const seed = frozen(A.createSeed());
  const before = structuredClone(seed);
  const failures = [
    [ADMIN, payment({ amount: '0' })], [ADMIN, payment({ amount: '1,2345' })],
    [ADMIN, payment({ reference: '' })], [ADMIN, payment({ date: '2026-13-01' })],
    [ADVISOR, proposal({ amount: '-1' })], [LAWYER, external()],
    [ADMIN, { type: 'case.delete', caseId: B21 }], [ADMIN, null],
    [ADVISOR, { type: 'case.close', caseId: MANAGEMENT, closureNote: '' }],
  ];
  for (const [ctx, command] of failures) assert.throws(() => A.apply(seed, ctx, command));
  assert.deepEqual(seed, before);
});

test('loaded files validate receipts, amounts, role history, stages and approval consistency', () => {
  const original = A.apply(approved(), ADMIN, payment());
  const corruptions = [
    (store) => { current(store).paidCents = 1; },
    (store) => { current(store).principalCents = '900000'; },
    (store) => { current(store).stage = 'unknown'; },
    (store) => { current(store).approvedBudgetCents = 1; },
    (store) => { current(store).legalScopeApproved = false; },
    (store) => { current(store).payments = null; },
    (store) => { current(store).payments[0].date = '2026-02-30'; },
    (store) => { current(store).budgetApprovals = []; },
    (store) => { current(store).history = null; },
    (store) => { current(store).history[0].actorRole = 'resident'; },
    (store) => { current(store).createdAt = 'yesterday'; },
    (store) => { store.events[0].caseId = 'missing'; },
    (store) => { store.events[1].previousEventId = null; },
    (store) => { store.cases.push(structuredClone(store.cases[0])); },
    (store) => { current(store, C21).reminderDraft.status = 'Gönderildi'; },
  ];
  for (const corrupt of corruptions) {
    const store = structuredClone(original);
    corrupt(store);
    const before = structuredClone(store);
    assert.throws(() => A.validateStore(store), (error) => error instanceof Error && !(error instanceof TypeError));
    assert.deepEqual(store, before);
  }
  assert.equal(A.validateStore(JSON.parse(JSON.stringify(original))), true);
  assert.equal(A.validateStore({ version: 1, revision: 0, cases: [], events: [] }), true);
});

test('exact monetary totals reject unsafe aggregate precision', () => {
  const seed = frozen(A.createSeed());
  assert.throws(() => A.apply(seed, ADMIN, { type: 'case.create', title: 'Büyük tutar', unit: 'A-01', topic: 'debt', amount: '90071992547409.91' }), /Toplam/);
  assert.equal(seed.cases.length, 3);
  assert.equal(seed.revision, 0);
});

test('actor audit history records every approval, manual reference and payment with stable source IDs', () => {
  let store = approved();
  store = A.apply(store, LAWYER, decision());
  store = A.apply(store, LAWYER, external());
  store = A.apply(store, ADMIN, payment());
  assert.equal(store.revision, 5);
  assert.deepEqual(store.events.slice(-5).map((event) => event.actorRole), ['advisor', 'admin', 'lawyer', 'lawyer', 'admin']);
  store.events.forEach((event, index) => assert.equal(event.previousEventId, index ? store.events[index - 1].id : null));
  assert.ok(store.events.slice(-5).every((event) => event.entityId === B21 && event.caseId === B21));
  assert.equal(current(store).history.at(-1).prior.paidCents, 0);
  assert.equal(current(store).history.at(-1).version, current(store).version);
  assert.equal(A.validateStore(store), true);
});
