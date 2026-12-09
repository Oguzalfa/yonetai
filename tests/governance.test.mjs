import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

const require = createRequire(import.meta.url);
const governance = require('../governance.js');
const { createSeed, parseMoney, select, summary, apply, validateStore } = governance;
const ADMIN = Object.freeze({ tenantId: 'demo-yonetir', buildingId: 'cinar-park', period: '2026-12', role: 'admin', actorName: 'Murat Kaya' });
const AUDITOR = Object.freeze({ ...ADMIN, role: 'auditor', actorName: 'Selin Demir' });
const MEETING = 'meeting-demo-aralik';
const MISSING = 'expense-demo-asansor';
const MISMATCH = 'expense-demo-elektrik';
const COMPLETE = 'expense-demo-temizlik';

function frozen(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
}

function expenseCommand(overrides = {}) {
  return { type: 'expense.create', title: 'Bahçe bakımı', date: '2026-12-10', supplier: 'Örnek Bahçe', amount: '1.234,56', meetingId: MEETING, note: 'Örnek bakım gideri.', ...overrides };
}

function evidenceCommand(overrides = {}) {
  return { type: 'expense.evidence', expenseId: MISSING, reference: 'DEMO-BAKIM-12', title: 'Örnek bakım belge özeti', amount: '8.500,00', body: 'Yalnız sentetik belge özeti; dosya yüklenmedi.', ...overrides };
}

function findingCommand(overrides = {}) {
  return { type: 'finding.create', expenseId: MISSING, title: 'Belge özeti eksik', description: 'Bakım giderine ait belge özetini ekleyin.', priority: 'normal', ...overrides };
}

test('UMD exposes the same dependency-free API in a browser context', () => {
  const context = vm.createContext({ crypto: webcrypto });
  vm.runInContext(readFileSync(new URL('../governance.js', import.meta.url), 'utf8'), context);
  const browser = context.YonetirGovernance;
  assert.equal(typeof browser.apply, 'function');
  assert.equal(browser.parseMoney('0,29'), 29);
  const result = browser.apply(browser.createSeed(), ADMIN, expenseCommand());
  assert.equal(result.expenses.length, 4);
  assert.match(result.expenses.at(-1).id, /^expense-[0-9a-f-]{36}$/);
});

test('money text uses exact integer kuruş for Turkish and decimal-dot formats', () => {
  const cases = new Map([
    ['0,01', 1], ['0.29', 29], ['0,1', 10], ['10', 1000], [' 12,50 ', 1250],
    ['1234,56', 123456], ['1234.56', 123456], ['1.234,56', 123456], ['1,234.56', 123456],
    ['1.234', 123400], ['1,234', 123400], ['1.234.567', 123456700], ['1,234,567.89', 123456789],
    ['9.007.199.254.740,91', 900719925474091], ['90071992547409.91', Number.MAX_SAFE_INTEGER],
  ]);
  for (const [input, expected] of cases) assert.equal(parseMoney(input), expected, input);
});

test('money rejects zero, negative, unsafe, exponent, signs, broken grouping and excess precision', () => {
  const invalid = [
    '', ' ', '0', '0,00', '-1', '+1', '₺100', '100 TL', '1e3', 'Infinity', 'NaN',
    '1 234,56', '1\u00a0234,56', '1.23.456', '1234,567', '1,2345', '1.234,567',
    '1.234.56', '1,234,56', '1,23.45', '1.23,45', '.50', ',50', '1.', '1,',
    '1..000', '1,,000', '90071992547409.92', '9999999999999999999999999999999999999999',
    12.50, NaN, Infinity, null, undefined, {}, [],
  ];
  invalid.forEach((input) => assert.throws(() => parseMoney(input), Error, String(input)));
});

test('seed totals reconcile independently: missing documents are separate from differences', () => {
  const seed = createSeed();
  assert.deepEqual(summary(seed, ADMIN), {
    expenseCount: 3, totalExpenseCents: 2445000, totalEvidenceCents: 1570000,
    missingEvidence: 1, mismatchCount: 1, differenceCents: 25000,
    missingBookReferences: 1, openFindings: 0, answeredFindings: 0, resolvedFindings: 0,
  });
  assert.equal(seed.meetings.length, 1);
  assert.equal(seed.meetings[0].bookReference, null);
  assert.equal(seed.findings.length, 0);
  assert.equal(seed.events.length, 6);
  assert.deepEqual(createSeed(), seed, 'fresh seeds have stable synthetic identities');
  seed.expenses[0].amountCents = 1;
  assert.equal(createSeed().expenses[0].amountCents, 850000, 'seeds never share mutable records');
});

test('selectors and summaries isolate tenant, building and period without mutating source', () => {
  const seed = createSeed();
  // Other-building sentinel exists only in this fixture, never in the product seed.
  seed.expenses.push({ ...structuredClone(seed.expenses[0]), id: 'expense-other-building', buildingId: 'other-building', amountCents: 100, meetingId: null });
  seed.expenses.push({ ...structuredClone(seed.expenses[0]), id: 'expense-other-tenant', tenantId: 'other-tenant', amountCents: 200, meetingId: null });
  seed.expenses.push({ ...structuredClone(seed.expenses[0]), id: 'expense-other-period', period: '2026-11', date: '2026-11-10', amountCents: 300, meetingId: null });
  seed.meetings.push({ ...structuredClone(seed.meetings[0]), id: 'meeting-other-building', buildingId: 'other-building' });
  seed.events.push({ ...structuredClone(seed.events[0]), id: 'event-other-building', buildingId: 'other-building', entityId: 'meeting-other-building', source: { type: 'meeting', id: 'meeting-other-building' } });
  const finding = apply(createSeed(), AUDITOR, findingCommand()).findings[0];
  seed.findings.push({ ...finding, id: 'finding-other-building', buildingId: 'other-building', expenseId: 'expense-other-building' });
  const before = JSON.stringify(seed);
  const visible = select(frozen(seed), AUDITOR);
  assert.equal(visible.expenses.length, 3);
  assert.equal(visible.meetings.length, 1);
  assert.equal(visible.events.length, 6);
  assert.equal(visible.findings.length, 0);
  assert.equal(summary(seed, ADMIN).totalExpenseCents, 2445000);
  visible.expenses[0].title = 'Changed copy';
  assert.equal(JSON.stringify(seed), before, 'selection is detached from source');
  const other = summary(seed, { ...ADMIN, buildingId: 'other-building' });
  assert.equal(other.totalExpenseCents, 100);
  assert.equal(other.openFindings, 1);
});

test('admin creates a dated expense with exact cents and a traceable decision source', () => {
  const original = frozen(createSeed());
  const result = apply(original, ADMIN, expenseCommand());
  const added = result.expenses.at(-1);
  assert.notEqual(result, original);
  assert.equal(original.expenses.length, 3);
  assert.equal(result.revision, 1);
  assert.equal(added.amountCents, 123456);
  assert.equal(added.meetingId, MEETING);
  assert.equal(added.version, 1);
  assert.equal(added.createdBy, 'Murat Kaya');
  assert.equal(added.period, ADMIN.period);
  assert.equal(new Date(added.createdAt).toISOString(), added.createdAt);
  const event = result.events.at(-1);
  assert.equal(event.entityId, added.id);
  assert.equal(event.entityVersion, 1);
  assert.equal(event.actorRole, 'admin');
  assert.equal(event.previousEventId, original.events.at(-1).id);
  assert.deepEqual(event.source, { type: 'meeting', id: MEETING });
  assert.equal(summary(result, ADMIN).totalExpenseCents, 2568456);
});

test('meeting creation and physical-book reference revisions preserve prior details', () => {
  let result = apply(createSeed(), ADMIN, { type: 'meeting.create', title: 'Yeni toplantı', date: '2026-12-10', agenda: 'Bakım teklifi değerlendirildi.' });
  const meetingId = result.meetings.at(-1).id;
  assert.equal(result.meetings.at(-1).bookReference, null);
  const reference = { type: 'meeting.reference', meetingId, bookNumber: 'KD-2026', pageNumber: '12–13', decisionNumber: '2026/18', note: 'Fiziksel defterle karşılaştırıldı.' };
  result = apply(result, ADMIN, reference);
  const first = structuredClone(result.meetings.at(-1));
  result = apply(result, ADMIN, { ...reference, pageNumber: '14', note: 'Sayfa referansı düzeltildi.' });
  const meeting = result.meetings.at(-1);
  assert.equal(meeting.id, meetingId);
  assert.equal(meeting.version, 3);
  assert.equal(meeting.bookReference.version, 2);
  assert.equal(meeting.bookReference.pageNumber, '14');
  assert.equal(meeting.history.length, 2);
  assert.equal(meeting.history[0].bookReference, null);
  assert.deepEqual(meeting.history[1].bookReference, first.bookReference);
  assert.equal(meeting.createdAt, first.createdAt);
  assert.equal(summary(result, ADMIN).missingBookReferences, 1, 'original seed meeting still awaits its reference');
});

test('evidence updates keep old amounts and bring reconciliation totals back into agreement', () => {
  let result = apply(createSeed(), ADMIN, evidenceCommand());
  assert.equal(summary(result, ADMIN).missingEvidence, 0);
  assert.equal(summary(result, ADMIN).totalEvidenceCents, 2420000);
  const oldEvidence = structuredClone(result.expenses.find((expense) => expense.id === MISMATCH).evidence);
  result = apply(result, ADMIN, evidenceCommand({ expenseId: MISMATCH, reference: 'DEMO-ELK-2026-12', title: 'Düzeltilmiş elektrik özeti', amount: '12.750,00', body: '250 TL kaleminin eklenmesiyle tutar düzeltildi.' }));
  const totals = summary(result, ADMIN);
  assert.equal(totals.totalExpenseCents, 2445000);
  assert.equal(totals.totalEvidenceCents, 2445000);
  assert.equal(totals.mismatchCount, 0);
  assert.equal(totals.differenceCents, 0);
  const expense = result.expenses.find((item) => item.id === MISMATCH);
  assert.equal(expense.amountCents, 1275000, 'recorded monetary amount is not rewritten by evidence');
  assert.equal(expense.version, 3);
  assert.equal(expense.evidence.version, 2);
  assert.deepEqual(expense.history.at(-1).evidence, oldEvidence);
  assert.equal(expense.history.at(-1).version, 2);
});

test('absolute differences add rather than cancelling over- and under-stated evidence', () => {
  const result = apply(createSeed(), ADMIN, evidenceCommand({ expenseId: MISSING, amount: '8.750,00' }));
  assert.equal(summary(result, ADMIN).differenceCents, 50000);
  assert.equal(summary(result, ADMIN).mismatchCount, 2);
  assert.equal(summary(result, ADMIN).totalExpenseCents, summary(result, ADMIN).totalEvidenceCents);
});

test('duplicate evidence references are rejected across periods in the same building', () => {
  let seed = createSeed();
  assert.throws(() => apply(seed, ADMIN, evidenceCommand({ reference: '  demo-elk-2026-12  ' })), /başka bir gider/);
  seed.expenses.push({ ...structuredClone(seed.expenses.find((expense) => expense.id === COMPLETE)), id: 'prior-period-expense', period: '2026-11', date: '2026-11-10', meetingId: null, evidence: { ...seed.expenses[2].evidence, reference: 'ÖNCEKİ-DÖNEM' } });
  assert.throws(() => apply(seed, ADMIN, evidenceCommand({ reference: 'önceki-dönem' })), /başka bir gider/);
  // The same reference in another building is not a duplicate in this building.
  seed.expenses.at(-1).buildingId = 'other-building';
  const result = apply(seed, ADMIN, evidenceCommand({ reference: 'önceki-dönem' }));
  assert.equal(result.expenses.find((expense) => expense.id === MISSING).evidence.reference, 'önceki-dönem');
});

test('auditor opens, manager responds, auditor resolves with actor and source trace', () => {
  const seed = frozen(createSeed());
  let result = apply(seed, AUDITOR, findingCommand());
  const findingId = result.findings[0].id;
  assert.equal(result.findings[0].status, 'open');
  assert.equal(summary(result, ADMIN).openFindings, 1);
  assert.throws(() => apply(result, AUDITOR, { type: 'finding.resolve', findingId, message: 'İncelendi.' }), /yönetici yanıtından sonra/);
  result = apply(result, ADMIN, evidenceCommand());
  result = apply(result, ADMIN, { type: 'finding.respond', findingId, message: 'Bakım belge özeti eklendi.' });
  assert.equal(result.findings[0].status, 'answered');
  assert.equal(summary(result, AUDITOR).openFindings, 1, 'answered remains open until auditor closes');
  assert.equal(summary(result, AUDITOR).answeredFindings, 1);
  result = apply(result, ADMIN, { type: 'finding.respond', findingId, message: 'Tutarı ayrıca kontrol ettim.' });
  assert.equal(result.findings[0].responses.length, 2);
  result = apply(result, AUDITOR, { type: 'finding.resolve', findingId, message: 'Belge özeti ve tutarı incelendi; bulgu kapatıldı.' });
  assert.equal(result.findings[0].status, 'resolved');
  assert.equal(result.findings[0].version, 4);
  assert.equal(result.findings[0].createdBy, AUDITOR.actorName);
  assert.equal(result.findings[0].response.actorName, ADMIN.actorName);
  assert.equal(result.findings[0].resolution.actorName, AUDITOR.actorName);
  assert.equal(summary(result, ADMIN).openFindings, 0);
  assert.equal(summary(result, ADMIN).resolvedFindings, 1);
  assert.equal(result.revision, 5);
  const events = result.events.slice(seed.events.length);
  assert.deepEqual(events.map((event) => event.actorRole), ['auditor', 'admin', 'admin', 'admin', 'auditor']);
  for (let i = 0; i < result.events.length; i++) {
    assert.equal(result.events[i].previousEventId, i ? result.events[i - 1].id : null);
  }
  assert.deepEqual(result.events.at(-1).source, { type: 'expense', id: MISSING });
  assert.equal(result.events.at(-1).entityId, findingId);
  assert.throws(() => apply(result, ADMIN, { type: 'finding.respond', findingId, message: 'Tekrar yanıt' }), /Kapatılmış/);
  assert.throws(() => apply(result, AUDITOR, { type: 'finding.resolve', findingId, message: 'Tekrar kapanış' }), /yönetici yanıtından sonra/);
  assert.equal(seed.findings.length, 0);
});

test('demo role gates reject monetary writes by auditors and finding closure by managers', () => {
  const seed = createSeed();
  for (const command of [
    expenseCommand(), evidenceCommand(),
    { type: 'meeting.create', title: 'Toplantı', date: '2026-12-10', agenda: 'Gündem' },
    { type: 'meeting.reference', meetingId: MEETING, bookNumber: '1', pageNumber: '1', decisionNumber: '1' },
    { type: 'finding.respond', findingId: 'x', message: 'Yanıt' },
  ]) assert.throws(() => apply(seed, AUDITOR, command), /demo rolü/);
  assert.throws(() => apply(seed, ADMIN, findingCommand()), /demo rolü/);
  assert.throws(() => apply(seed, ADMIN, { type: 'finding.resolve', findingId: 'x', message: 'Kapanış' }), /demo rolü/);
  for (const role of ['resident', 'field', null, 'ADMIN']) {
    const ctx = { ...ADMIN, role };
    assert.throws(() => select(seed, ctx), /yalnızca yönetici veya denetçi/);
    assert.throws(() => summary(seed, ctx), /yalnızca yönetici veya denetçi/);
    assert.throws(() => apply(seed, ctx, expenseCommand()), /yalnızca yönetici veya denetçi/);
  }
});

test('cross-scope entity references are rejected, including finding expense links', () => {
  const seed = createSeed();
  seed.meetings.push({ ...structuredClone(seed.meetings[0]), id: 'meeting-other-building', buildingId: 'other-building' });
  seed.expenses.push({ ...structuredClone(seed.expenses[0]), id: 'expense-other-tenant', tenantId: 'other-tenant', meetingId: null });
  seed.expenses.push({ ...structuredClone(seed.expenses[0]), id: 'expense-other-period', period: '2026-11', date: '2026-11-10', meetingId: null });
  const cases = [
    [ADMIN, expenseCommand({ meetingId: 'meeting-other-building' })],
    [ADMIN, { type: 'meeting.reference', meetingId: 'meeting-other-building', bookNumber: '1', pageNumber: '2', decisionNumber: '3' }],
    [ADMIN, evidenceCommand({ expenseId: 'expense-other-tenant' })],
    [ADMIN, evidenceCommand({ expenseId: 'expense-other-period' })],
    [AUDITOR, findingCommand({ expenseId: 'expense-other-tenant' })],
  ];
  const before = JSON.stringify(seed);
  for (const [ctx, command] of cases) assert.throws(() => apply(frozen(seed), ctx, command), /kurum, bina ve dönemde/);
  assert.equal(JSON.stringify(seed), before);
  const withFinding = apply(seed, AUDITOR, findingCommand());
  withFinding.findings[0].expenseId = 'expense-other-tenant';
  assert.throws(() => apply(withFinding, ADMIN, { type: 'finding.respond', findingId: withFinding.findings[0].id, message: 'Yanıt' }), /kurum, bina ve dönemde/);
});

test('invalid dates, wrong periods and malformed context fail before producing a new record', () => {
  const seed = frozen(createSeed());
  const badDates = ['2026-12-32', '2026-12-00', '2026-13-01', '2026-11-31', '2026-02-29', '2026-12-1', '10.12.2026', '2026-12-10T00:00:00Z', '2026-11-30', '2027-01-01'];
  badDates.forEach((value) => assert.throws(() => apply(seed, ADMIN, expenseCommand({ date: value })), Error, value));
  assert.throws(() => apply(seed, { ...ADMIN, period: '2026-13' }, expenseCommand()), /Dönem/);
  assert.throws(() => apply(seed, { ...ADMIN, period: '2026-1' }, expenseCommand()), /Dönem/);
  assert.throws(() => apply(seed, { ...ADMIN, tenantId: '' }, expenseCommand()), /Kurum/);
  assert.throws(() => apply(seed, { ...ADMIN, actorName: ' ' }, expenseCommand()), /kişi/);
  const leap = apply(seed, { ...ADMIN, period: '2028-02' }, expenseCommand({ date: '2028-02-29', meetingId: null }));
  assert.equal(leap.expenses.at(-1).date, '2028-02-29');
  assert.equal(seed.expenses.length, 3);
});

test('invalid commands and failed validations never change source or append audit events', () => {
  const seed = frozen(createSeed());
  const before = JSON.stringify(seed);
  const invalid = [
    null, {}, { type: 'expense.delete' }, expenseCommand({ title: '' }), expenseCommand({ supplier: '' }),
    expenseCommand({ amount: '0' }), expenseCommand({ amount: '12,3456' }), expenseCommand({ amount: 10 }),
    expenseCommand({ title: 'X'.repeat(161) }), expenseCommand({ title: 'invalid\u0000title' }),
    evidenceCommand({ reference: '' }), evidenceCommand({ body: '' }),
    { type: 'meeting.reference', meetingId: MEETING, bookNumber: '', pageNumber: '1', decisionNumber: '1' },
  ];
  for (const command of invalid) assert.throws(() => apply(seed, ADMIN, command));
  assert.throws(() => apply(seed, AUDITOR, findingCommand({ priority: 'critical' })), /önceliği/);
  assert.throws(() => apply({ ...seed, version: 2 }, ADMIN, expenseCommand()), /sürümü/);
  assert.throws(() => apply({ ...seed, revision: Number.MAX_SAFE_INTEGER }, ADMIN, expenseCommand()), /revizyonu/);
  assert.equal(JSON.stringify(seed), before);
});

test('period totals cannot silently exceed safe integer precision', () => {
  const seed = createSeed();
  seed.expenses[0].amountCents = Number.MAX_SAFE_INTEGER;
  assert.throws(() => summary(seed, ADMIN), /toplamı/);
  const clean = frozen(createSeed());
  assert.throws(() => apply(clean, ADMIN, expenseCommand({ amount: '90071992547409.91' })), /toplamı/);
  assert.equal(clean.expenses.length, 3);
  assert.equal(clean.revision, 0);
});

test('the audit chain follows the selected context even with interleaved building events', () => {
  const seed = createSeed();
  seed.meetings.push({ ...structuredClone(seed.meetings[0]), id: 'meeting-other-building', buildingId: 'other-building' });
  seed.events.push({ ...structuredClone(seed.events[0]), id: 'event-another-scope', buildingId: 'other-building', entityId: 'meeting-other-building', source: { type: 'meeting', id: 'meeting-other-building' }, previousEventId: null });
  const result = apply(seed, ADMIN, expenseCommand());
  assert.equal(result.events.at(-1).previousEventId, 'event-demo-006');
  assert.equal(select(result, ADMIN).events.length, 7);
  assert.equal(select(result, { ...ADMIN, buildingId: 'other-building' }).events.length, 1);
});

test('validateStore accepts fresh, empty, round-tripped and fully resolved stores without rewriting them', () => {
  const empty = frozen({ version: 1, revision: 0, meetings: [], expenses: [], findings: [], events: [] });
  assert.equal(validateStore(empty), true);
  assert.equal(summary(empty, ADMIN).expenseCount, 0);
  const added = apply(empty, ADMIN, expenseCommand({ meetingId: null, amount: '0,29' }));
  assert.equal(validateStore(added), true);
  let store = apply(createSeed(), AUDITOR, findingCommand());
  const findingId = store.findings[0].id;
  store = apply(store, ADMIN, { type: 'finding.respond', findingId, message: 'Belge incelendi.' });
  store = apply(store, AUDITOR, { type: 'finding.resolve', findingId, message: 'Kontrol edildi.' });
  const roundTrip = frozen(JSON.parse(JSON.stringify(store)));
  const before = structuredClone(roundTrip);
  assert.equal(validateStore(roundTrip), true);
  assert.deepEqual(roundTrip, before);
});

test('loaded records reject missing critical fields and malformed metadata with controlled errors', () => {
  const corruptions = [
    (store) => { store.expenses[0].history = null; },
    (store) => { delete store.expenses[0].note; },
    (store) => { delete store.expenses[0].meetingId; },
    (store) => { store.expenses[0].supplier = ''; },
    (store) => { store.expenses[0].amountCents = -1; },
    (store) => { store.expenses[0].amountCents = 0; },
    (store) => { store.expenses[0].amountCents = 12.5; },
    (store) => { store.expenses[0].amountCents = Number.MAX_SAFE_INTEGER + 1; },
    (store) => { store.expenses[1].evidence.amountCents = null; },
    (store) => { store.expenses[1].evidence.reference = 12; },
    (store) => { store.expenses[1].evidence.recordedAt = '2026-12-04'; },
    (store) => { store.expenses[1].history[0].version = 99; },
    (store) => { store.expenses[1].history[0].evidence = {}; },
    (store) => { store.expenses[0].version = 0; },
    (store) => { store.expenses[0].date = '2026-12-32'; },
    (store) => { store.expenses[0].date = '2026-11-30'; },
    (store) => { store.meetings[0].bookReference = {}; },
    (store) => { store.meetings[0].agenda = null; },
    (store) => { store.meetings[0].period = '2026-13'; },
    (store) => { store.meetings[0].createdAt = 'not a date'; },
    (store) => { store.meetings[0].createdAt = '2026-02-30T09:00:00.000Z'; },
    (store) => { store.meetings[0].updatedBy = null; },
    (store) => { store.expenses.push(structuredClone(store.expenses[0])); },
  ];
  for (const corrupt of corruptions) {
    const store = createSeed();
    corrupt(store);
    const before = structuredClone(store);
    assert.throws(() => validateStore(frozen(store)), (error) => error instanceof Error && !(error instanceof TypeError));
    assert.deepEqual(store, before, 'validation never repairs or discards loaded values');
  }
});

test('loaded findings require consistent status, response history, priority and closure notes', () => {
  const opened = apply(createSeed(), AUDITOR, findingCommand());
  const findingId = opened.findings[0].id;
  const answered = apply(opened, ADMIN, { type: 'finding.respond', findingId, message: 'Belgeye bakıldı.' });
  const corruptions = [
    [opened, (finding) => { delete finding.responses; }],
    [opened, (finding) => { finding.status = 'unknown'; }],
    [opened, (finding) => { finding.priority = 'critical'; }],
    [opened, (finding) => { finding.response = {}; }],
    [opened, (finding) => { finding.expenseId = 'missing-expense'; }],
    [opened, (finding) => { finding.description = ''; }],
    [opened, (finding) => { finding.status = 'resolved'; }],
    [answered, (finding) => { finding.responses = []; }],
    [answered, (finding) => { finding.response.message = 'History differs'; }],
    [answered, (finding) => { finding.resolution = { message: 'Kapatıldı.', actorName: 'Denetçi', createdAt: '2026-12-10T12:00:00.000Z' }; }],
  ];
  for (const [base, corrupt] of corruptions) {
    const store = structuredClone(base);
    corrupt(store.findings[0]);
    assert.throws(() => validateStore(store), (error) => error instanceof Error && !(error instanceof TypeError));
  }
});

test('loaded histories reject dangling or cross-scope relations and broken event links', () => {
  const corruptions = [
    (store) => { store.expenses[0].meetingId = 'unknown-meeting'; },
    (store) => { store.meetings[0].buildingId = 'another-building'; },
    (store) => { store.events[0].entityId = 'unknown-record'; },
    (store) => { store.events[0].entityVersion = 99; },
    (store) => { store.events[0].actorRole = 'auditor'; },
    (store) => { store.events[0].source = null; },
    (store) => { store.events[0].source.type = '__proto__'; },
    (store) => { store.events[0].source.id = 'missing-source'; },
    (store) => { store.events[1].previousEventId = null; },
    (store) => { store.events[1].createdAt = '2026-12-03T99:00:00.000Z'; },
    (store) => { store.events[1].type = {}; },
    (store) => { store.expenses[2].evidence.reference = store.expenses[1].evidence.reference; },
  ];
  for (const corrupt of corruptions) {
    const store = createSeed();
    corrupt(store);
    assert.throws(() => validateStore(store), (error) => error instanceof Error && !(error instanceof TypeError));
  }
});

test('startup validation checks hidden periods and their financial totals as well as the active view', () => {
  const hidden = { ...structuredClone(createSeed().expenses[0]), id: 'hidden-period-expense', period: '2026-11', date: '2026-11-10', meetingId: null };
  const store = createSeed();
  store.expenses.push(hidden);
  assert.equal(validateStore(store), true);
  assert.equal(select(store, ADMIN).expenses.length, 3);
  store.expenses.at(-1).amountCents = '850000';
  assert.throws(() => validateStore(store), /kuruş/);
  assert.throws(() => select(store, ADMIN), /kuruş/);
  store.expenses.at(-1).amountCents = Number.MAX_SAFE_INTEGER;
  store.expenses.push({ ...structuredClone(hidden), id: 'hidden-period-extra', amountCents: 1 });
  assert.throws(() => validateStore(store), /toplamı/);
});
