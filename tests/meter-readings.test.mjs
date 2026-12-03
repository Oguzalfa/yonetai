import assert from 'node:assert/strict';
import test from 'node:test';
import { processMeterReadings } from '../lib/meter-readings.mjs';

const now = '2026-12-04T12:00:00Z';
const devices = Object.freeze([
  Object.freeze({ serial: 'W-01', unit: 'B-08', kind: 'water' }),
  Object.freeze({ serial: 'E-01', unit: 'B-08', kind: 'electric' }),
  Object.freeze({ serial: 'G-01', unit: 'A-03', kind: 'gas' }),
]);

function packet(id, index, readAt, changes = {}) {
  return Object.freeze({ id, serial: 'W-01', index, unitOfMeasure: 'm³', readAt, ...changes });
}

test('compares accepted readings chronologically within each registered serial', () => {
  const packets = Object.freeze([
    packet('w-later', 13, '2026-12-04T09:00:00Z'),
    packet('e-later', 305, '2026-12-04T09:00:00Z', { serial: 'E-01', unitOfMeasure: 'kWh' }),
    packet('w-first', 0, '2026-12-04T07:00:00Z', { batteryPct: 0 }),
    packet('e-first', 300, '2026-12-04T08:00:00Z', { serial: 'E-01', unitOfMeasure: 'kWh' }),
    packet('g-first', 6, '2026-12-04T08:00:00Z', { serial: 'G-01' }),
    packet('w-unchanged', 13, '2026-12-04T09:10:00Z'),
  ]);
  const result = processMeterReadings(devices, packets, { now: new Date(now) });

  assert.deepEqual(result.counts, { accepted: 6, review: 0, duplicate: 0 });
  assert.deepEqual(result.readings.map(({ id, unit, previousIndex, consumption }) => [id, unit, previousIndex, consumption]), [
    ['w-first', 'B-08', null, null], ['e-first', 'B-08', null, null], ['g-first', 'A-03', null, null],
    ['w-later', 'B-08', 0, 13], ['e-later', 'B-08', 300, 5], ['w-unchanged', 'B-08', 13, 0],
  ]);
  assert.equal(result.readings[0].batteryPct, 0);
  assert.equal(result.readings[2].kind, 'gas');
  assert.ok(result.readings.every(({ status, reason }) => status === 'accepted' && reason === null));
  assert.equal(packets[0].id, 'w-later');
});

test('retains invalid packets for review without resetting the last accepted index', () => {
  const { counts, readings } = processMeterReadings(devices, [
    packet('base', 100, '2026-12-04T07:00:00Z'),
    packet('unsupported-unit', 280, '2026-12-04T08:00:00Z', { unitOfMeasure: 'kWh' }),
    packet('negative', -6, '2026-12-04T08:10:00Z'),
    packet('drop', 99, '2026-12-04T08:20:00Z'),
    packet('index-type', '508', '2026-12-04T08:30:00Z'),
    packet('missing-index', null, '2026-12-04T08:40:00Z'),
    packet(null, 999, '2026-12-04T08:50:00Z'),
    packet('after-review', 105, '2026-12-04T09:00:00Z', { batteryPct: 200 }),
    packet('unknown', 900, '2026-12-04T10:00:00Z', { serial: 'W-UNKNOWN' }),
  ], { now });

  assert.deepEqual(counts, { accepted: 2, review: 7, duplicate: 0 });
  const reviews = readings.filter(({ status }) => status === 'review');
  assert.ok(reviews.every(({ consumption, reason }) => consumption === null && reason.endsWith('.')));
  assert.match(reviews[0].reason, /Ölçü birimi/);
  assert.match(reviews[2].reason, /son kabul edilen/);
  assert.equal(reviews[3].index, null);
  assert.match(reviews[5].reason, /Paket kimliği/);
  assert.deepEqual([reviews[6].unit, reviews[6].kind, reviews[6].previousIndex], [null, null, null]);
  const good = readings.find(({ id }) => id === 'after-review');
  assert.deepEqual([good.previousIndex, good.consumption], [100, 5]);
  assert.equal(Object.hasOwn(good, 'batteryPct'), false);
});

test('deduplicates repeated packet IDs and equivalent time offsets without changing consumption', () => {
  const original = packet('first', 10, '2026-12-04T08:00:00Z');
  const { counts, readings } = processMeterReadings(devices, [
    original, original,
    packet('same-time', 900, '2026-12-04T11:00:00+03:00'),
    packet('different-meter', 21, '2026-12-04T11:00:00+03:00', { serial: 'G-01' }),
    packet('next', 12, '2026-12-04T08:30:00Z'),
  ], { now });

  assert.deepEqual(counts, { accepted: 3, review: 0, duplicate: 2 });
  assert.deepEqual(readings.map(({ id }) => id), ['first', 'different-meter', 'next']);
  assert.equal(readings[1].readAt, '2026-12-04T08:00:00.000Z');
  assert.equal(readings[2].consumption, 2);
});

test('accepts a valid sample in place of an invalid packet at the same timestamp', () => {
  const { counts, readings } = processMeterReadings(devices, [
    packet('base', 10, '2026-12-04T07:00:00Z'),
    packet('drop', 8, '2026-12-04T08:00:00Z'),
    packet('corrected', 15, '2026-12-04T08:00:00Z'),
    packet('later', 20, '2026-12-04T09:00:00Z'),
  ], { now });

  assert.deepEqual(counts, { accepted: 3, review: 0, duplicate: 1 });
  assert.deepEqual(readings.map(({ id, consumption }) => [id, consumption]), [['base', null], ['corrected', 5], ['later', 5]]);
});

test('checks calendar validity and explicit time zone and retains future readings as review', () => {
  const { counts, readings } = processMeterReadings(devices, [
    packet('local-time', 1, '2026-12-04T09:00:00'),
    packet('bad-day', 1, '2026-11-31T09:00:00Z'),
    packet('no-time', 1, null),
    packet('at-reference', 4, '2026-12-04T15:00:00+03:00'),
    packet('future', 9, '2026-12-04T15:00:00.001+03:00'),
  ], { now });

  assert.deepEqual(counts, { accepted: 1, review: 4, duplicate: 0 });
  assert.equal(readings[0].id, 'at-reference');
  assert.match(readings[1].reason, /gelecekte/);
  assert.ok(readings.slice(2).every(({ readAt, previousIndex, reason }) => readAt === null && previousIndex === null && /geçersiz/.test(reason)));
  assert.throws(() => processMeterReadings(devices, [], { now: '2026-12-04' }), TypeError);
});

test('does not attach records to a unit when a serial has conflicting registrations', () => {
  const { readings, counts } = processMeterReadings([...devices, { serial: 'W-01', unit: 'D-12', kind: 'water' }], [
    packet(1, 28, '2026-12-04T08:00:00Z'),
  ], { now });

  assert.deepEqual(counts, { accepted: 0, review: 1, duplicate: 0 });
  assert.equal(readings[0].unit, null);
  assert.match(readings[0].reason, /birden fazla daire/);
});

test('uses exactly the registered physical unit for each heat meter', () => {
  const heatMeters = [
    { serial: 'H-KWH', unit: 'B-08', kind: 'heat', unitOfMeasure: 'kWh' },
    { serial: 'H-MWH', unit: 'A-03', kind: 'heat', unitOfMeasure: 'MWh' },
    { serial: 'H-GJ', unit: 'C-21', kind: 'heat', unitOfMeasure: 'GJ' },
    { serial: 'H-INVALID', unit: 'C-21', kind: 'heat', unitOfMeasure: 'm³' },
    { serial: 'H-NOUNIT', unit: 'B-08', kind: 'heat' },
  ];
  const { counts, readings } = processMeterReadings(heatMeters, [
    packet('first', 100, '2026-12-04T07:00:00Z', { serial: 'H-KWH', unitOfMeasure: 'kWh' }),
    packet('other-energy-unit', 124, '2026-12-04T08:00:00Z', { serial: 'H-KWH', unitOfMeasure: 'MWh' }),
    packet('latest', 132, '2026-12-04T09:00:00Z', { serial: 'H-KWH', unitOfMeasure: 'kWh' }),
    packet('mwh', 2.5, '2026-12-04T09:00:00Z', { serial: 'H-MWH', unitOfMeasure: 'MWh' }),
    packet('gj', 4, '2026-12-04T09:00:00Z', { serial: 'H-GJ', unitOfMeasure: 'GJ' }),
    packet('invalid-unit', 10, '2026-12-04T09:00:00Z', { serial: 'H-INVALID', unitOfMeasure: 'm³' }),
    packet('missing-unit', 10, '2026-12-04T09:00:00Z', { serial: 'H-NOUNIT', unitOfMeasure: 'kWh' }),
  ], { now });

  assert.deepEqual(counts, { accepted: 4, review: 3, duplicate: 0 });
  assert.deepEqual(readings.map(({ id, kind, status, consumption }) => [id, kind, status, consumption]), [
    ['first', 'heat', 'accepted', null], ['other-energy-unit', 'heat', 'review', null],
    ['latest', 'heat', 'accepted', 32], ['mwh', 'heat', 'accepted', null], ['gj', 'heat', 'accepted', null],
    ['invalid-unit', 'heat', 'review', null], ['missing-unit', 'heat', 'review', null],
  ]);
});

test('keeps heat allocator devices independent and rejects physical units', () => {
  const allocators = [
    { serial: 'ALLOC-SALON', unit: 'B-08', kind: 'heat_allocator', point: 'Salon' },
    { serial: 'ALLOC-YATAK', unit: 'B-08', kind: 'heat_allocator', point: 'Yatak odası' },
  ];
  const reading = (id, index, time, serial, unitOfMeasure = 'cihaz birimi') =>
    packet(id, index, `2026-12-04T${time}:00Z`, { serial, unitOfMeasure, point: 'Packet label ignored' });
  const { counts, readings } = processMeterReadings(allocators, [
    reading('salon-first', 100, '07:00', 'ALLOC-SALON'),
    reading('yatak-first', 40, '07:00', 'ALLOC-YATAK'),
    reading('invalid-kwh', 200, '08:00', 'ALLOC-SALON', 'kWh'),
    reading('salon-next', 108, '09:00', 'ALLOC-SALON'),
    reading('yatak-next', 45, '09:00', 'ALLOC-YATAK'),
  ], { now });

  assert.deepEqual(counts, { accepted: 4, review: 1, duplicate: 0 });
  assert.deepEqual(readings.map(({ point, kind, status, consumption }) => [point, kind, status, consumption]), [
    ['Salon', 'heat_allocator', 'accepted', null], ['Yatak odası', 'heat_allocator', 'accepted', null],
    ['Salon', 'heat_allocator', 'review', null], ['Salon', 'heat_allocator', 'accepted', 8],
    ['Yatak odası', 'heat_allocator', 'accepted', 5],
  ]);
});
