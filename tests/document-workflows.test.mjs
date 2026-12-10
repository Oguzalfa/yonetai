import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const D = require('../document-workflows.js');
const P = require('../plans.js');
const ADMIN = Object.freeze({ tenantId: 'tenant-one', buildingId: 'building-one', role: 'admin', actorName: 'Örnek Yönetici', planCode: 'PLUS', planVersion: P.CURRENT_VERSION });
const ADVISOR = Object.freeze({ ...ADMIN, role: 'advisor', actorName: 'Örnek Danışman' });
const LAWYER = Object.freeze({ ...ADMIN, role: 'lawyer', actorName: 'Örnek Avukat' });
const AUDITOR = Object.freeze({ ...ADMIN, role: 'auditor', actorName: 'Örnek Denetçi' });
const current = (store) => store.documents.at(-1);
const code = (expected) => (error) => error.code === expected;
const frozen = (value) => {
  if (value && typeof value === 'object') { Object.values(value).forEach(frozen); Object.freeze(value); }
  return value;
};
const core = (extra = {}) => ({
  buildingName: 'Sentetik Apartman', buildingAddress: 'Örnek Mahalle, Deneme Sokak, 1',
  firstMeetingOn: '2026-12-01', firstMeetingTime: '19:00', venue: 'Örnek toplantı odası',
  secondMeetingOn: '2026-12-09', secondMeetingTime: '19:00', secondVenue: 'Örnek toplantı odası',
  agenda: ['Yönetim konularının görüşülmesi'], proposerName: 'Örnek Hazırlayan', meetingKind: 'ordinary',
  ...extra,
});
const actual = (extra = {}) => core({
  actualMeetingOn: '2026-12-01', actualMeetingRound: 'first', minutesReference: 'SENTETIK-TUTANAK-001',
  decisionNumber: 'SENTETIK-2026-01', decisionText: 'Bu metin yalnız sentetik bir toplantı kararı beyanı örneğidir.', ...extra,
});
function create(fields = core(), templateCode = 'meeting_pack', actor = ADMIN, sourceMeetingId = '') {
  return D.apply(D.createSeed(), actor, { type: 'document.create', templateCode, fields, sourceMeetingId });
}
function command(store, type, extra = {}, actor = ADMIN) {
  return D.apply(store, actor, { type, documentId: current(store).id, expectedVersion: current(store).version, ...extra });
}
function reviewed(store = create(actual())) { return command(store, 'document.review', { acknowledgeDraft: true, note: 'Hazırlık alanları insan tarafından incelendi.' }); }
function confirmed(store = reviewed()) { return command(store, 'document.confirm_decision', { acknowledgeActualDecision: true }); }
function signed(store = confirmed()) { return command(store, 'document.signed_copy', { reference: 'SENTETIK-IMZALI-KOPYA-001', signedOn: '2026-12-01', acknowledgeEvidenceOnly: true }); }
function booked(store = signed()) { return command(store, 'document.book_reference', { reference: 'SENTETIK-DEFTER-01-SAYFA-12', entryOn: '2026-12-02', acknowledgeEvidenceOnly: true }); }
function editable(fields) { return Object.fromEntries(D.EDITABLE_FIELDS.map((name) => [name, structuredClone(fields[name])])); }

test('empty stable seed and immutable template definitions invent no documents or meeting events', () => {
  const seed = D.createSeed();
  assert.deepEqual(seed, { version: 1, revision: 0, documents: [], events: [] });
  assert.equal(D.validateStore(seed), true);
  seed.documents.push({ synthetic: true });
  assert.deepEqual(D.createSeed(), { version: 1, revision: 0, documents: [], events: [] });
  assert.deepEqual(D.listTemplates().map((template) => template.code), ['meeting_pack', 'manager_election', 'house_rules']);
  assert.ok(D.listTemplates().every((template) => template.version === '2026-12-10.1'));
  assert.ok(Object.isFrozen(D.listTemplates()) && Object.isFrozen(D.getTemplate('meeting_pack')) && Object.isFrozen(D.EDITABLE_FIELDS));
  assert.throws(() => D.getTemplate('court_filing'), code('UNKNOWN_TEMPLATE'));
});

test('browser UMD and CommonJS use the same plan capability and require a secure identifier source', () => {
  const sandbox = vm.createContext({ crypto: webcrypto });
  vm.runInContext(readFileSync(new URL('../plans.js', import.meta.url), 'utf8'), sandbox);
  vm.runInContext(readFileSync(new URL('../document-workflows.js', import.meta.url), 'utf8'), sandbox);
  const browser = sandbox.YonetirDocumentWorkflows;
  const store = browser.apply(browser.createSeed(), ADMIN, { type: 'document.create', templateCode: 'house_rules', fields: { buildingName: 'Örnek' } });
  assert.equal(browser.validateStore(store), true);
  assert.equal(current(store).fields.actualDecisionConfirmed, false);
  const noCrypto = vm.createContext({});
  vm.runInContext(readFileSync(new URL('../plans.js', import.meta.url), 'utf8'), noCrypto);
  vm.runInContext(readFileSync(new URL('../document-workflows.js', import.meta.url), 'utf8'), noCrypto);
  assert.throws(() => noCrypto.YonetirDocumentWorkflows.apply(D.createSeed(), ADMIN, { type: 'document.create', templateCode: 'meeting_pack' }), code('CRYPTO_UNAVAILABLE'));
});

test('admin and advisor create incomplete drafts without fabricated attendance, votes, names or dates', () => {
  for (const actor of [ADMIN, ADVISOR]) {
    const store = create({ buildingName: '  Örnek Bina  ' }, 'meeting_pack', actor);
    const document = current(store);
    assert.equal(document.fields.buildingName, 'Örnek Bina');
    assert.equal(document.title, D.getTemplate('meeting_pack').title);
    assert.equal(document.status, 'draft');
    assert.equal(document.version, 1);
    assert.equal(document.revision, 1);
    assert.equal(document.fields.firstMeetingOn, null);
    assert.equal(document.fields.actualMeetingOn, null);
    assert.equal(document.fields.actualDecisionConfirmed, false);
    assert.equal(document.fields.votes, null);
    assert.deepEqual(document.fields.signers, []);
    assert.equal(document.fields.proposerName, '', 'actor metadata is never copied into a proposer or signature');
    assert.equal(document.fields.planReviewed, false);
    assert.equal(document.review, null);
    assert.equal(document.decisionConfirmation, null);
    assert.equal(document.signedCopy, null);
    assert.equal(document.bookReference, null);
    assert.equal(store.events[0].type, 'document.create');
    assert.equal(store.events[0].actorRole, actor.role);
    assert.equal(store.events[0].actorName, actor.actorName);
    assert.equal(D.readiness(document).canReview, false);
  }
});

test('draft readiness distinguishes missing preparation fields, plan unknowns and unverified decision facts', () => {
  const incomplete = current(create({}));
  const missing = D.readiness(incomplete);
  assert.ok(missing.missingFields.some((field) => field.field === 'firstMeetingOn'));
  assert.ok(missing.missingFields.some((field) => field.field === 'secondVenue'));
  assert.ok(missing.warnings.some((warning) => warning.code === 'MANAGEMENT_PLAN_REVIEW_MISSING'));
  assert.ok(missing.warnings.some((warning) => warning.code === 'MEETING_KIND_UNKNOWN'));
  assert.equal(missing.legalValidity, 'not_assessed');
  assert.throws(() => command(create({}), 'document.review', { acknowledgeDraft: true }), code('REVIEW_FIELDS_MISSING'));
  const manager = current(create(core(), 'manager_election'));
  assert.ok(D.readiness(manager).missingFields.some((field) => field.field === 'candidateName'));
  assert.ok(D.readiness(manager).warnings.some((warning) => warning.code === 'MANAGER_VOTE_EVIDENCE_MISSING'));
  assert.ok(D.readiness(current(create(core(), 'house_rules'))).missingFields.some((field) => field.field === 'decisionText'));
  const extraordinary = current(create(core({ meetingKind: 'extraordinary' })));
  assert.ok(D.readiness(extraordinary).missingFields.some((field) => field.field === 'extraordinaryReason'));
  const review = reviewed(create(core()));
  assert.equal(current(review).status, 'reviewed');
  assert.equal(current(review).fields.actualDecisionConfirmed, false);
  assert.equal(D.readiness(current(review)).canConfirmDecision, false);
  assert.ok(D.readiness(current(review)).decisionMissingFields.some((field) => field.field === 'minutesReference'));
});

test('typed draft inputs reject unknown assertions, coerced booleans, malformed lists and oversized text', () => {
  const invalid = [
    { buildingName: 123 }, { planReviewed: 'true' }, { planReviewed: true }, { meetingKind: 'general' },
    { actualMeetingRound: 1 }, { agenda: 'Gündem' }, { agenda: [''] }, { agenda: [7] },
    { agenda: Array(41).fill('Başlık') }, { signers: 'Yönetici' }, { signers: [{ name: 'Örnek', signed: true }] },
    { signers: [{}] }, { signers: Array(201).fill({ capacity: 'Malik' }) }, { buildingName: 'a'.repeat(161) },
    { decisionText: 'a'.repeat(12001) }, { actualDecisionConfirmed: true }, { actualDecisionConfirmed: false },
    { signed: true }, { signature: 'imza' }, { buildingAddress: 'Adres\u0000bozuk' },
  ];
  for (const fields of invalid) assert.throws(() => create(fields), `${JSON.stringify(fields).slice(0, 120)} must reject`);
  const valid = current(create(core({ planReviewed: true, managementPlanReference: ' SENTETIK-PLAN-REF ', signers: [{ name: 'Örnek Ad', capacity: 'B-1 maliki için imza alanı' }] })));
  assert.equal(valid.fields.managementPlanReference, 'SENTETIK-PLAN-REF');
  assert.deepEqual(valid.fields.signers, [{ name: 'Örnek Ad', capacity: 'B-1 maliki için imza alanı' }]);
  assert.equal(valid.signedCopy, null, 'a prepared signer row is not a real signature');
});

test('all template reviews require the common call pack; timing warnings distinguish ordinary and extraordinary notices', () => {
  for (const templateCode of ['meeting_pack', 'manager_election', 'house_rules']) {
    const document = current(create(core({ secondMeetingOn: null, secondMeetingTime: '', secondVenue: '', candidateName: 'Örnek aday', decisionText: 'Örnek kural metni' }), templateCode));
    const ready = D.readiness(document);
    assert.equal(ready.canReview, false);
    for (const field of ['secondMeetingOn', 'secondMeetingTime', 'secondVenue']) assert.ok(ready.missingFields.some((missing) => missing.field === field));
  }
  for (const [secondMeetingOn, warned] of [['2026-12-07', true], ['2026-12-08', false], ['2026-12-16', false], ['2026-12-17', true]]) {
    const ready = D.readiness(current(create(core({ secondMeetingOn }))));
    assert.equal(ready.warnings.some((warning) => warning.code === 'SECOND_MEETING_INTERVAL_REVIEW'), warned);
    assert.equal(ready.canReview, true, 'a preparation warning is not an automatic validity or invalidity judgment');
  }
  const shortNotice = { noticeOn: '2026-11-17', extraordinaryReason: 'Sentetik önemli sebep açıklaması' };
  const ordinary = D.readiness(current(create(core({ ...shortNotice, meetingKind: 'ordinary' }))));
  assert.equal(ordinary.warnings.some((warning) => warning.code === 'EXTRAORDINARY_NOTICE_INTERVAL_REVIEW'), false);
  const extraordinary = D.readiness(current(create(core({ ...shortNotice, meetingKind: 'extraordinary' }))));
  assert.equal(extraordinary.warnings.some((warning) => warning.code === 'EXTRAORDINARY_NOTICE_INTERVAL_REVIEW'), true);
  assert.equal(extraordinary.canReview, true);
  const fullNotice = D.readiness(current(create(core({ ...shortNotice, meetingKind: 'extraordinary', noticeOn: '2026-11-16' }))));
  assert.equal(fullNotice.warnings.some((warning) => warning.code === 'EXTRAORDINARY_NOTICE_INTERVAL_REVIEW'), false);
});

test('calendar inputs are exact, leap-aware and reject impossible time or event order', () => {
  for (const firstMeetingOn of ['2026-02-29', '2026-02-30', '2026-13-01', '2026-00-01', '2026-01-00', '2026-1-1', '2026-12-01T00:00:00Z', 20261201, true]) assert.throws(() => create({ firstMeetingOn }), code('INVALID_DATE'));
  assert.equal(current(create({ firstMeetingOn: '2024-02-29' })).fields.firstMeetingOn, '2024-02-29');
  for (const firstMeetingTime of ['24:00', '12:60', '9:00', '09:00:00', 900]) assert.throws(() => create({ firstMeetingTime }), code('INVALID_TIME'));
  assert.throws(() => create(core({ secondMeetingOn: '2026-12-01' })), code('INVALID_EVENT_ORDER'));
  assert.throws(() => create(core({ termStartOn: '2027-01-01', termEndOn: '2026-12-31' })), code('INVALID_EVENT_ORDER'));
  assert.throws(() => command(confirmed(), 'document.signed_copy', { reference: 'Örnek', signedOn: '2026-11-30', acknowledgeEvidenceOnly: true }), code('INVALID_EVENT_ORDER'));
  assert.throws(() => command(signed(), 'document.book_reference', { reference: 'Örnek', entryOn: '2026-11-30', acknowledgeEvidenceOnly: true }), code('INVALID_EVENT_ORDER'));
});

test('optional vote facts require explicit actual-meeting evidence and never produce a quorum conclusion', () => {
  const votes = { eligibleVotes: 40, presentVotes: 30, yesVotes: 20, noVotes: 5, abstainVotes: 5 };
  assert.throws(() => create(core({ votes })), code('VOTE_EVIDENCE_REQUIRED'));
  assert.throws(() => create(actual({ minutesReference: '', votes })), code('VOTE_EVIDENCE_REQUIRED'));
  for (const bad of [
    { ...votes, eligibleVotes: '40' }, { ...votes, yesVotes: 0.5 }, { ...votes, noVotes: -1 },
    { ...votes, presentVotes: 41 }, { ...votes, yesVotes: 31 }, { ...votes, yesVotes: Number.MAX_SAFE_INTEGER + 1 },
    { ...votes, majorityApproved: true },
  ]) assert.throws(() => create(actual({ votes: bad })));
  const document = current(create(actual({ votes, candidateName: 'Önerilen Örnek Aday' }), 'manager_election'));
  assert.deepEqual(document.fields.votes, votes);
  const ready = D.readiness(document);
  assert.ok(ready.warnings.some((warning) => warning.code === 'MANUAL_VOTES_NO_QUORUM'));
  assert.equal(ready.legalValidity, 'not_assessed');
  for (const field of ['quorumMet', 'electionValid', 'approved', 'landShareMajority']) assert.equal(Object.hasOwn(document, field), false);
  assert.equal(document.fields.actualDecisionConfirmed, false);
});

test('review, actual decision, signed copy and decision-book reference are distinct explicit events', () => {
  let store = create(actual(), 'meeting_pack', ADVISOR, 'SENTETIK-MEETING-ID');
  store = reviewed(store);
  assert.equal(current(store).status, 'reviewed');
  assert.equal(current(store).fields.actualDecisionConfirmed, false);
  assert.equal(current(store).signedCopy, null);
  assert.equal(D.readiness(current(store)).canConfirmDecision, true);
  store = confirmed(store);
  assert.equal(current(store).fields.actualDecisionConfirmed, true);
  assert.equal(current(store).decisionConfirmation.confirmedRole, 'admin');
  assert.equal(current(store).status, 'reviewed', 'decision confirmation is not signature or book entry');
  store = signed(store);
  assert.equal(current(store).status, 'signed_copy_recorded');
  assert.equal(current(store).bookReference, null);
  store = booked(store);
  const document = current(store);
  assert.equal(document.status, 'book_reference_recorded');
  assert.equal(document.sourceMeetingId, 'SENTETIK-MEETING-ID');
  assert.equal(document.version, 5);
  assert.equal(document.revision, 1);
  assert.equal(document.history.length, 0);
  assert.deepEqual(store.events.map((event) => event.type), ['document.create', 'document.review', 'document.confirm_decision', 'document.signed_copy', 'document.book_reference']);
  assert.ok(store.events.every((event) => event.tenantId === ADMIN.tenantId && event.buildingId === ADMIN.buildingId));
  assert.equal(document.signedCopy.acknowledgeEvidenceOnly, true);
  assert.equal(document.bookReference.acknowledgeEvidenceOnly, true);
  assert.equal(D.readiness(document).legalValidity, 'not_assessed');
  assert.equal(D.validateStore(store), true);
});

test('stage order and acknowledgments cannot be skipped or inferred from a print operation', () => {
  const draft = create(actual()), review = reviewed(draft), confirmation = confirmed(review), signature = signed(confirmation), complete = booked(signature);
  const mutations = [
    [draft, 'document.review', { acknowledgeDraft: 'true' }, 'REVIEW_ACK_REQUIRED'],
    [draft, 'document.confirm_decision', { acknowledgeActualDecision: true }, 'REVIEW_REQUIRED'],
    [review, 'document.confirm_decision', { acknowledgeActualDecision: 1 }, 'DECISION_ACK_REQUIRED'],
    [reviewed(create(core())), 'document.confirm_decision', { acknowledgeActualDecision: true }, 'DECISION_FIELDS_MISSING'],
    [review, 'document.signed_copy', { reference: 'X', signedOn: '2026-12-01', acknowledgeEvidenceOnly: true }, 'DECISION_CONFIRMATION_REQUIRED'],
    [confirmation, 'document.signed_copy', { reference: 'X', signedOn: '2026-12-01', acknowledgeEvidenceOnly: 'true' }, 'EVIDENCE_ACK_REQUIRED'],
    [confirmation, 'document.book_reference', { reference: 'X', entryOn: '2026-12-01', acknowledgeEvidenceOnly: true }, 'SIGNED_COPY_REQUIRED'],
    [review, 'document.review', { acknowledgeDraft: true }, 'ALREADY_REVIEWED'],
    [confirmation, 'document.confirm_decision', { acknowledgeActualDecision: true }, 'ALREADY_CONFIRMED'],
    [signature, 'document.signed_copy', { reference: 'Y', signedOn: '2026-12-01', acknowledgeEvidenceOnly: true }, 'ALREADY_RECORDED'],
    [complete, 'document.book_reference', { reference: 'Y', entryOn: '2026-12-01', acknowledgeEvidenceOnly: true }, 'ALREADY_RECORDED'],
  ];
  for (const [store, type, extra, expected] of mutations) {
    const before = structuredClone(store);
    assert.throws(() => command(store, type, extra), code(expected));
    assert.deepEqual(store, before);
  }
  for (const type of ['document.print', 'document.sign', 'document.approve_legal_validity']) assert.throws(() => command(draft, type), code('UNKNOWN_COMMAND'));
  assert.equal(current(draft).signedCopy, null);
});

test('editing a signed and recorded decision creates a new draft revision and preserves the full old evidence snapshot', () => {
  const source = frozen(booked());
  const before = structuredClone(source);
  const old = current(source);
  const fields = { ...editable(old.fields), decisionText: 'Revizyon için değiştirilen sentetik metin.' };
  const result = command(source, 'document.edit', { fields, title: 'Güncellenmiş başlık' }, ADVISOR);
  const document = current(result), archive = document.history[0];
  assert.deepEqual(source, before);
  assert.equal(document.version, 6);
  assert.equal(document.revision, 2);
  assert.equal(document.status, 'draft');
  assert.equal(document.fields.actualDecisionConfirmed, false);
  for (const property of ['review', 'decisionConfirmation', 'signedCopy', 'bookReference']) assert.equal(document[property], null);
  assert.equal(archive.revision, 1);
  assert.equal(archive.version, 5);
  assert.deepEqual(archive.fields, old.fields);
  for (const property of ['review', 'decisionConfirmation', 'signedCopy', 'bookReference']) assert.deepEqual(archive[property], old[property]);
  assert.equal(archive.archivedBy, ADVISOR.actorName);
  assert.equal(archive.archivedRole, 'advisor');
  assert.equal(archive.status, 'book_reference_recorded');
  assert.equal(D.validateStore(result), true);
  const again = command(result, 'document.edit', { fields: editable(document.fields) });
  assert.deepEqual(current(again).history.map((entry) => entry.revision), [1, 2]);
  assert.equal(current(again).revision, 3);
  assert.equal(D.validateStore(again), true);
});

test('stale or missing document versions and client-supplied confirmation fields cannot replace a later revision', () => {
  const seed = create(actual());
  const next = reviewed(seed), before = structuredClone(next);
  assert.throws(() => D.apply(next, ADMIN, { type: 'document.edit', documentId: current(seed).id, expectedVersion: 1, fields: core() }), code('STALE_VERSION'));
  assert.throws(() => D.apply(next, ADMIN, { type: 'document.edit', documentId: current(seed).id, fields: core() }), code('INVALID_INTEGER'));
  assert.throws(() => command(next, 'document.edit', { fields: { ...core(), actualDecisionConfirmed: true } }), code('UNKNOWN_FIELD'));
  assert.throws(() => command(next, 'document.edit', { fields: core(), decisionConfirmation: { confirmedBy: ADMIN.actorName } }), code('UNKNOWN_FIELD'));
  assert.deepEqual(next, before);
});

test('role permissions protect each mutation while auditors and lawyers retain scoped read access', () => {
  const seed = create(actual());
  for (const actor of [LAWYER, AUDITOR]) {
    assert.equal(D.select(seed, actor).documents.length, 1);
    for (const type of ['document.create', 'document.edit', 'document.review', 'document.confirm_decision', 'document.signed_copy', 'document.book_reference']) assert.throws(() => D.apply(seed, actor, { type }), code('ROLE_FORBIDDEN'));
  }
  for (const type of ['document.review', 'document.confirm_decision', 'document.signed_copy', 'document.book_reference']) assert.throws(() => D.apply(seed, ADVISOR, { type }), code('ROLE_FORBIDDEN'));
  for (const role of ['resident', 'field', null, 'ADMIN']) {
    assert.throws(() => D.select(seed, { ...ADMIN, role }), code('ROLE_FORBIDDEN'));
    assert.throws(() => D.apply(seed, { ...ADMIN, role }, { type: 'document.create' }), code('ROLE_FORBIDDEN'));
  }
});

test('downgrade and historical plan versions preserve all reads but fail closed on every new mutation', () => {
  const seed = frozen(booked());
  for (const context of [{ ...ADMIN, planCode: 'TEMEL' }, { ...ADMIN, planVersion: '2026-12-10' }]) {
    const selected = D.select(seed, context);
    assert.equal(selected.documents.length, 1);
    assert.equal(selected.documents[0].bookReference.reference, current(seed).bookReference.reference);
    for (const type of ['document.create', 'document.edit', 'document.review', 'document.confirm_decision', 'document.signed_copy', 'document.book_reference']) assert.throws(() => D.apply(seed, { ...context, features: [D.FEATURE] }, { type }), code('FEATURE_REQUIRED'));
  }
  for (const planCode of ['PLUS', 'KURUMSAL']) assert.equal(create(core(), 'meeting_pack', { ...ADMIN, planCode }).documents.length, 1);
  assert.throws(() => D.apply(seed, { ...ADMIN, planVersion: 'unknown' }, { type: 'document.create' }));
  assert.throws(() => D.apply(seed, { ...ADMIN, planCode: 'PRO' }, { type: 'document.create' }));
});

test('tenant and building scopes separate documents and events, including direct cross-scope mutation attempts', () => {
  let store = create(actual());
  const originalId = current(store).id;
  const otherBuilding = { ...ADMIN, buildingId: 'building-two' };
  const otherTenant = { ...ADMIN, tenantId: 'tenant-two' };
  store = D.apply(store, otherBuilding, { type: 'document.create', templateCode: 'house_rules', fields: {} });
  store = D.apply(store, otherTenant, { type: 'document.create', templateCode: 'manager_election', fields: {} });
  for (const ctx of [ADMIN, ADVISOR, LAWYER, AUDITOR, otherBuilding, otherTenant]) {
    const selected = D.select(store, ctx);
    assert.equal(selected.documents.length, 1);
    assert.equal(selected.events.length, 1);
    assert.ok(selected.documents.every((record) => record.tenantId === ctx.tenantId && record.buildingId === ctx.buildingId));
  }
  for (const ctx of [otherBuilding, otherTenant]) assert.throws(() => D.apply(store, ctx, { type: 'document.edit', documentId: originalId, expectedVersion: 1, fields: core() }), code('DOCUMENT_NOT_FOUND'));
  const selected = D.select(store, ADMIN);
  selected.documents[0].fields.buildingName = 'Changed local copy';
  selected.events[0].actorName = 'Changed local event';
  assert.equal(D.select(store, ADMIN).documents[0].fields.buildingName, 'Sentetik Apartman');
  assert.equal(D.select(store, ADMIN).events[0].actorName, ADMIN.actorName);
});

test('store validation rejects corrupt versions, evidence, revision snapshots, scope and missing event history', () => {
  const store = command(booked(), 'document.edit', { fields: actual() });
  const corruptions = [
    (s) => { s.version = 2; },
    (s) => { s.revision += 1; },
    (s) => { s.documents[0].templateVersion = 'unknown'; },
    (s) => { s.documents[0].version += 1; },
    (s) => { s.documents[0].fields.actualDecisionConfirmed = true; },
    (s) => { s.documents[0].fields.signers = [{ name: 'Örnek', capacity: '', signed: true }]; },
    (s) => { s.documents[0].history = []; },
    (s) => { s.documents[0].history[0].revision = 2; },
    (s) => { s.documents[0].history[0].bookReference.revision = 2; },
    (s) => { s.documents[0].history[0].signedCopy.reference = ''; },
    (s) => { s.documents[0].history[0].signedCopy.signedOn = '2026-02-30'; },
    (s) => { s.documents[0].history[0].review.reviewedRole = 'advisor'; },
    (s) => { s.documents[0].history[0].review.reviewedBy = 'Different person'; },
    (s) => { s.documents[0].history[0].archivedBy = 'Different person'; },
    (s) => { s.documents[0].history[0].bookReference = null; s.documents[0].history[0].status = 'signed_copy_recorded'; },
    (s) => { s.events[1].type = 'document.signed_copy'; },
    (s) => { s.events[1].buildingId = 'building-two'; },
    (s) => { s.events[1].actorRole = 'advisor'; },
    (s) => { s.events[1].documentVersion = 99; },
    (s) => { s.events[1].id = s.events[0].id; },
    (s) => { s.events.pop(); s.revision -= 1; },
  ];
  for (const corrupt of corruptions) {
    const copy = structuredClone(store);
    corrupt(copy);
    assert.throws(() => D.validateStore(copy));
    assert.throws(() => D.select(copy, ADMIN));
  }
  assert.equal(D.validateStore(store), true);
});

test('a JSON round-trip preserves readonly evidence and archived revisions without implicit reseeding', () => {
  const complete = booked();
  const edited = command(complete, 'document.edit', { fields: actual(), sourceMeetingId: 'SENTETIK-MEETING-02' });
  const snapshot = JSON.stringify(edited);
  const restored = JSON.parse(snapshot);
  assert.equal(D.validateStore(restored), true);
  assert.deepEqual(D.select(restored, AUDITOR), D.select(edited, AUDITOR));
  assert.equal(restored.documents[0].history[0].bookReference.reference, 'SENTETIK-DEFTER-01-SAYFA-12');
  assert.equal(restored.documents[0].history[0].fields.actualDecisionConfirmed, true);
  assert.equal(restored.documents[0].fields.actualDecisionConfirmed, false);
  assert.equal(JSON.stringify(restored), snapshot);
});
