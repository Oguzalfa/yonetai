import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const D = require('../document-templates.js');
const make = (extra = {}, fields = {}) => ({
  id: 'DOC-QA-001', tenantId: 'demo-yonetir', buildingId: 'cinar-park',
  templateCode: 'meeting_pack', templateVersion: D.TEMPLATE_VERSION,
  version: 1, revision: 1, title: 'QA hazırlık dosyası', status: 'draft',
  fields: {
    buildingName: 'QA Apartmanı', buildingAddress: 'Örnek adres',
    firstMeetingOn: '2026-12-28', firstMeetingTime: '19:00',
    secondMeetingOn: '2027-01-04', secondMeetingTime: '19:00',
    venue: 'Toplantı odası', secondVenue: 'Toplantı odası',
    noticeOn: '2026-12-10', proposerName: 'QA Hazırlayan',
    meetingKind: 'ordinary', extraordinaryReason: '', agenda: ['Dönem işlerinin görüşülmesi'],
    managementPlanReference: '', planReviewed: false,
    signers: [], decisionText: '', candidateName: '', termStartOn: null, termEndOn: null,
    actualMeetingOn: null, actualMeetingRound: null, minutesReference: '', decisionNumber: '',
    actualDecisionConfirmed: false, votes: null, ...fields,
  },
  review: null, decisionConfirmation: null, signedCopy: null, bookReference: null, ...extra,
});
const errorCode = code => error => error.code === code;
const freezeDeep = object => {
  if (object && typeof object === 'object') {
    Object.values(object).forEach(freezeDeep);
    Object.freeze(object);
  }
  return object;
};

test('all three templates create standalone draft documents with separate instructions and decision-book copy', () => {
  for (const templateCode of ['meeting_pack', 'manager_election', 'house_rules']) {
    const result = D.render(make({ templateCode }));
    assert.equal(result.draft, true);
    assert.equal(result.templateVersion, '2026-12-10.1');
    assert.ok(result.html.startsWith('<!doctype html>'));
    assert.ok(result.html.includes('<html lang="tr">'));
    assert.ok(result.html.includes('href="/document-print.css"'));
    assert.ok(result.html.includes('document-watermark'));
    assert.ok(result.sections.some(section => section.id === 'instructions' && section.signable === false));
    assert.ok(result.sections.some(section => section.id === 'invitation'));
    assert.ok(result.sections.some(section => section.id === 'delivery_tracker'));
    assert.ok(result.sections.some(section => section.id === 'attendance_sheet'));
    assert.ok(result.sections.some(section => section.id === 'decision_book_copy' && section.signable === true));
    assert.equal(result.sectionCount, result.sections.length);
    assert.ok(!/<script\b|<iframe\b|<img\b|<button\b/i.test(result.html));
    assert.ok(!/(?:src|href)=["'](?:https?:)?\/\//i.test(result.html));
    assert.ok(result.html.includes('Gerçek toplantı tarihi'));
    assert.ok(result.html.includes('Doldurulacak') || result.html.includes('document-blank'));
  }
  assert.equal(D.renderDocument, D.render);
});

test('renderer accepts domain-normalized limit values and complete 200-person signature lists', () => {
  const W = require('../document-workflows.js');
  const P = require('../plans.js');
  const actor = { tenantId: 'qa', buildingId: 'qa-building', role: 'admin', actorName: 'QA', planCode: 'PLUS', planVersion: P.CURRENT_VERSION };
  for (const templateCode of ['meeting_pack', 'manager_election', 'house_rules']) {
    const store = W.apply(W.createSeed(), actor, {
      type: 'document.create', templateCode,
      fields: {
        buildingName: 'B'.repeat(160), buildingAddress: 'A'.repeat(500), venue: 'V'.repeat(300),
        secondVenue: 'S'.repeat(300), proposerName: 'P'.repeat(120), decisionText: 'D'.repeat(12000),
        extraordinaryReason: 'E'.repeat(2000), managementPlanReference: 'M'.repeat(500),
        candidateName: 'C'.repeat(120), minutesReference: 'T'.repeat(500), decisionNumber: 'N'.repeat(120),
        agenda: Array.from({ length: 40 }, () => 'G'.repeat(1000)),
        signers: Array.from({ length: 200 }, () => ({ name: 'K'.repeat(120), capacity: 'Y'.repeat(160) })),
      },
    });
    assert.equal(W.validateStore(store), true);
    const record = store.documents[0];
    assert.doesNotThrow(() => D.render(record));
    assert.doesNotThrow(() => D.render({ ...record, id: 'I'.repeat(180) }));
  }
});

test('reviewed, signed-copy and book-reference stages alone never remove the draft mark or invent an actual decision', () => {
  for (const status of ['draft', 'reviewed', 'signed_copy_recorded', 'book_reference_recorded']) {
    const result = D.render(make({
      status, review: { revision: 1, acknowledgeDraft: true },
      signedCopy: { revision: 1, reference: 'QA-IMZA-SURETI' },
      bookReference: { revision: 1, reference: 'QA-DEFTER' },
    }));
    assert.equal(result.draft, true);
    assert.ok(result.html.includes('Toplantı sonucu, kabul, oybirliği veya imza tamamlanmış sayılmaz.'));
    assert.ok(!result.html.includes('Katılanlar oybirliğiyle kabul etmiştir'));
    assert.ok(!result.html.includes('Teslim edilmiştir'));
  }
});

test('only matching explicit actual-decision confirmation changes the label; edit/revision mismatch returns to draft', () => {
  const record = make({
    status: 'reviewed',
    review: { revision: 1, acknowledgeDraft: true },
    decisionConfirmation: {
      revision: 1, confirmedBy: 'qa-admin', confirmedRole: 'admin',
      confirmedAt: '2026-12-28T17:30:00.000Z', acknowledgeActualDecision: true,
    },
  }, {
    actualMeetingOn: '2026-12-28', actualMeetingRound: 'first',
    minutesReference: 'QA-TUTANAK', decisionNumber: '2026/12',
    decisionText: 'Kullanıcının sonradan kaydettiği örnek karar metni.',
    actualDecisionConfirmed: true,
  });
  const actual = D.render(record);
  assert.equal(actual.draft, false);
  assert.ok(actual.html.includes('KULLANICI BEYANINA DAYALI KARAR KAYDI'));
  assert.ok(actual.html.includes('hukuki geçerlilik doğrulanmış sayılmaz'));
  assert.ok(!actual.html.includes('<div class="document-watermark"'));
  for (const override of [
    { decisionConfirmation: null }, { revision: 2 },
    { decisionConfirmation: { ...record.decisionConfirmation, confirmedRole: 'advisor' } },
    { decisionConfirmation: { ...record.decisionConfirmation, acknowledgeActualDecision: false } },
    { review: { revision: 0 } },
    { fields: { ...record.fields, actualDecisionConfirmed: false } },
    { fields: { ...record.fields, actualMeetingOn: null } },
    { fields: { ...record.fields, decisionText: '' } },
  ]) assert.equal(D.render({ ...record, ...override }).draft, true);
});

test('user text is escaped in text, headings and record headers; no executable markup is introduced', () => {
  const hostile = '<script>alert("x")</script><img src=x onerror="alert(1)">& \'quote\'';
  const record = make({ id: hostile, title: hostile }, {
    buildingName: hostile, buildingAddress: hostile, venue: hostile, secondVenue: hostile,
    proposerName: hostile, agenda: [hostile], decisionText: hostile,
    candidateName: hostile, managementPlanReference: hostile,
    signers: [{ name: hostile, capacity: hostile }],
  });
  const output = D.render(record).html;
  assert.ok(output.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'));
  assert.ok(output.includes('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp; &#39;quote&#39;'));
  assert.ok(!output.includes(hostile));
  assert.ok(!/<script\b|<img\b|<iframe\b|<object\b/i.test(output));
  assert.ok(!output.includes('onerror="'));
  assert.equal((output.match(/href=/g) || []).length, 1);
  const cssHostile = '</style><script>alert(1)</script>";url(https://invalid.test)';
  const cssOutput = D.render(make({}, { buildingName: cssHostile })).html;
  const styles = cssOutput.match(/<style class="document-page-metadata">([\s\S]*?)<\/style>/);
  assert.ok(styles);
  assert.ok(!styles[1].includes('<'));
  assert.ok(styles[1].includes('\\3c '));
  assert.ok(styles[1].includes('\\22 '));
  assert.ok(!/<script\b/i.test(cssOutput));
});

test('missing draft fields stay blank; roster names do not become attendance, delivery or a quorum', () => {
  const record = make({}, {
    buildingName: '', firstMeetingOn: null, secondMeetingOn: null, firstMeetingTime: '',
    secondMeetingTime: '', venue: '', secondVenue: '', proposerName: '',
    signers: [{ name: 'QA Kat Maliki', capacity: 'Malik adayı / kontrol edilecek' }],
    tcIdentityNumber: '12345678901',
  });
  const rendered = D.render(record);
  assert.equal(rendered.draft, true);
  assert.ok(rendered.html.includes('Bina / site adı doldurulacak'));
  assert.ok(rendered.html.includes('İsimler yalnız hazırlanan alanlardır'));
  assert.ok(rendered.html.includes('bu çizelge tek başına tebligat veya teslim kanıtı değildir'));
  assert.ok(rendered.html.includes('Bu imza karar metninin imzası yerine geçmez'));
  assert.ok(!rendered.html.includes('12345678901'));
  assert.ok(!rendered.html.includes('TCKN'));
  assert.ok(!rendered.html.includes('Katılan sayısı: 1'));
  const delivery = D.render(make(), { section: 'delivery_tracker' });
  assert.ok(delivery.html.includes('Birinci toplantı tarihi (planlanan)'));
  assert.ok(delivery.html.includes('Çağrı hazırlık tarihi'));
  assert.ok(!delivery.html.includes('Toplantı tarihi (gerçekleşen)'));
});

test('section selection keeps instructions, attachments and decision-book text distinct', () => {
  const record = make();
  const copy = D.render(record, { section: 'decision_book_copy' });
  assert.equal(copy.sectionCount, 1);
  assert.ok(copy.html.includes('data-document-section="decision_book_copy"'));
  assert.ok(!copy.html.includes('data-document-section="instructions"'));
  assert.ok(!copy.html.includes('data-document-section="invitation"'));
  const invitation = D.render(record, { section: 'invitation' });
  assert.equal(invitation.sectionCount, 1);
  assert.ok(!invitation.html.includes('data-document-section="decision_book_copy"'));
  const withoutInstructions = D.render(record, { includeInstructions: false });
  assert.equal(withoutInstructions.sectionCount, D.render(record).sectionCount - 1);
  assert.ok(!withoutInstructions.html.includes('data-document-section="instructions"'));
  assert.throws(() => D.render(record, { section: 'constructor' }), errorCode('UNKNOWN_SECTION'));
  assert.throws(() => D.render(record, { section: 'instructions', includeInstructions: false }), errorCode('EMPTY_SELECTION'));
});

test('long rosters use continuation sheets and never prefill a signature, delivery date or landshare', () => {
  const signers = Array.from({ length: 17 }, (_, index) => ({ name: 'QA Kişi ' + (index + 1), capacity: '' }));
  const result = D.render(make({}, { signers }));
  assert.ok(result.sections.some(section => section.id === 'delivery_tracker_3'));
  assert.ok(result.sections.some(section => section.id === 'attendance_sheet_3'));
  const delivery = D.render(make({}, { signers }), { section: 'delivery_tracker_3' }).html;
  assert.ok(delivery.includes('QA Kişi 17'));
  assert.ok(!delivery.includes('QA Kişi 18'));
  assert.ok(delivery.includes('Gerçek teslim tarihi ve yöntemi'));
  assert.ok(delivery.includes('document-signature-space'));
  const election = D.render(make({ templateCode: 'manager_election' })).html;
  assert.ok(election.includes('Toplam arsa payı'));
  assert.ok(election.includes('Kararla verilecek yetkiler ve kapsam / tutar / süre sınırları'));
  assert.ok(election.includes('İkinci toplantı bu özel nisabı düşürmez'));
  assert.ok(!election.includes('yönetici seçilmiştir'));
});

test('house-use text is a proposal and no default unilateral management-plan change or sanction is granted', () => {
  const html = D.render(make({ templateCode: 'house_rules' })).html;
  assert.ok(html.includes('Kurula sunulacak ortak alan kullanım önerileri'));
  assert.ok(html.includes('Tescilli yönetim planı değişikliği veya tek taraflı bağlayıcı yeni yaptırım metni değildir.'));
  assert.ok(html.includes('Kendiliğinden para cezası, hizmet kesme veya mülkiyet hakkını daraltma yetkisi oluşturmaz.'));
  assert.ok(html.includes('Öneri üzerinde anlaşılması ve gerçek kararın alınması ayrı olaylardır.'));
});

test('invalid typed fields, dates, times, list shapes and unsupported versions fail before producing a document', () => {
  for (const bad of [null, [], 'record', 1]) assert.throws(() => D.render(bad), errorCode('INVALID_RECORD'));
  for (const patch of [
    { templateCode: 'constructor' }, { templateCode: 'missing' }, { templateVersion: '1900-01-01' },
    { version: 0 }, { revision: '1' }, { status: 'legally_approved' }, { id: '' }, { fields: [] },
  ]) assert.throws(() => D.render(make(patch)));
  for (const badFields of [
    { title: {} , buildingName: {} }, { venue: true }, { decisionText: 'x'.repeat(16001) },
    { firstMeetingOn: '2026-02-29' }, { firstMeetingOn: '2026-04-31' }, { firstMeetingOn: '2026-12-10T00:00:00Z' },
    { firstMeetingTime: '24:00' }, { firstMeetingTime: '9:30' }, { firstMeetingTime: 930 },
    { planReviewed: 'true' }, { actualDecisionConfirmed: 1 }, { meetingKind: 'auto' },
    { agenda: 'one item' }, { agenda: [{}] }, { signers: [true] }, { signers: [{ name: 123 }] },
    { buildingAddress: 'hidden\u0000control' }, { votes: { eligibleVotes: 10 } },
  ]) assert.throws(() => D.render(make({}, badFields)));
  for (const options of [null, [], { includeInstructions: 'true' }, { section: {} }]) assert.throws(() => D.render(make(), options));
  assert.ok(D.render(make({}, { firstMeetingOn: '2024-02-29' })).html.includes('29.02.2024'));
});

test('manual votes need a real-event reference, stay a record and never establish legal validity', () => {
  const votes = { eligibleVotes: 20, presentVotes: 12, yesVotes: 9, noVotes: 2, abstainVotes: 1 };
  assert.throws(() => D.render(make({}, { votes })), errorCode('ACTUAL_EVENT_REQUIRED'));
  const actual = { actualMeetingOn: '2026-12-28', actualMeetingRound: 'first', minutesReference: 'QA-TUTANAK', votes };
  assert.equal(D.render(make({}, actual)).draft, true);
  assert.ok(D.render(make({}, actual)).html.includes('bu çizelge nisap veya karar geçerliliği sonucu üretmez'));
  assert.throws(() => D.render(make({}, { ...actual, votes: { ...votes, yesVotes: 20 } })), errorCode('INVALID_VOTES'));
  assert.throws(() => D.render(make({}, { ...actual, votes: { ...votes, presentVotes: 21 } })), errorCode('INVALID_VOTES'));
});

test('rendering is pure, result metadata is detached, and the browser UMD API works without DOM or network', () => {
  const record = freezeDeep(make({}, { signers: [{ name: 'QA Kişi', capacity: 'Malik' }] }));
  const before = JSON.stringify(record);
  const one = D.render(record);
  one.sections[0].title = 'modified';
  assert.equal(JSON.stringify(record), before);
  assert.notEqual(D.render(record).sections[0].title, 'modified');
  const context = vm.createContext({});
  vm.runInContext(readFileSync(new URL('../document-templates.js', import.meta.url), 'utf8'), context);
  assert.equal(context.YonetirDocumentTemplates.render(record).html, D.render(record).html);
  assert.equal(context.YonetirDocumentTemplates.listTemplates().length, 3);
  const css = readFileSync(new URL('../document-print.css', import.meta.url), 'utf8');
  assert.match(css, /size:\s*A4 portrait/);
  assert.match(css, /@top-left/);
  assert.match(css, /counter\(page\)/);
  assert.match(css, /min-height:\s*18mm/);
  assert.match(css, /table-header-group/);
  assert.match(css, /break-inside:\s*avoid/);
  assert.ok(!/overflow:\s*hidden/.test(css));
});
