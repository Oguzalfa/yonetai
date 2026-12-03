import test from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../api/meter-readings.mjs';

const endpoint = 'https://yonetai.test/api/meter-readings';

test('site snapshot runs the sample batch through real validation', async () => {
  const response = await GET(new Request(endpoint));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const snapshot = await response.json();
  assert.equal(snapshot.demo, true);
  assert.equal(snapshot.gateway.id, 'DEMO-GW-01');
  assert.deepEqual(snapshot.counts, { accepted: 18, review: 2, duplicate: 1 });
  assert.deepEqual(new Set(snapshot.readings.map((row) => row.unit)), new Set(['A-03', 'B-08', 'C-21']));
  const missing = snapshot.readings.find((row) => row.id === 'DEMO-SU-2008-3');
  assert.equal(missing.index, null);
  assert.equal(missing.status, 'review');
  assert.equal(missing.consumption, null);
  assert.ok(missing.reason);
  const latestElectric = snapshot.readings.find((row) => row.id === 'DEMO-EL-2008-2');
  assert.equal(latestElectric.consumption, 12);
  assert.equal(latestElectric.unitOfMeasure, 'kWh');
  const calorimeters = snapshot.readings.filter((row) => row.kind === 'heat' && row.consumption !== null);
  assert.deepEqual(calorimeters.map(({ unit, unitOfMeasure, consumption }) => [unit, unitOfMeasure, consumption]), [
    ['A-03', 'MWh', 0.125], ['B-08', 'kWh', 18],
  ]);
  const allocators = snapshot.readings.filter((row) => row.kind === 'heat_allocator' && row.consumption !== null);
  assert.deepEqual(allocators.map(({ point, unitOfMeasure, consumption }) => [point, unitOfMeasure, consumption]), [
    ['Yatak odası', 'cihaz birimi', 3], ['Salon', 'cihaz birimi', 4],
  ]);
});

test('resident readings and counts only reflect the sample B-08 unit', async () => {
  const response = await GET(new Request(`${endpoint}?scope=resident`));
  assert.equal(response.status, 200);
  const snapshot = await response.json();
  assert.deepEqual(snapshot.counts, { accepted: 12, review: 1, duplicate: 1 });
  assert.ok(snapshot.readings.length > 0);
  assert.ok(snapshot.readings.every((row) => row.unit === 'B-08'));
  assert.deepEqual(new Set(snapshot.readings.map((row) => row.kind)), new Set(['water', 'electric', 'gas', 'heat', 'heat_allocator']));
  assert.equal(snapshot.readings.some((row) => row.kind === 'heat' && row.unitOfMeasure === 'MWh'), false);
});

test('a URL with an unsupported scope receives a client error', async () => {
  const response = await GET(new Request(`${endpoint}?scope=all`));
  assert.equal(response.status, 400);
  assert.ok((await response.json()).message);
});
