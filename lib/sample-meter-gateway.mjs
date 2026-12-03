const devices = [
  { serial: 'DEMO-SU-1003', unit: 'A-03', kind: 'water' },
  { serial: 'DEMO-SU-2008', unit: 'B-08', kind: 'water' },
  { serial: 'DEMO-EL-2008', unit: 'B-08', kind: 'electric' },
  { serial: 'DEMO-GAZ-2008', unit: 'B-08', kind: 'gas' },
  { serial: 'DEMO-SU-3021', unit: 'C-21', kind: 'water' },
  { serial: 'DEMO-ISI-2008', unit: 'B-08', kind: 'heat', unitOfMeasure: 'kWh' },
  { serial: 'DEMO-ISI-1003', unit: 'A-03', kind: 'heat', unitOfMeasure: 'MWh' },
  { serial: 'DEMO-IP-2008-S', unit: 'B-08', kind: 'heat_allocator', point: 'Salon' },
  { serial: 'DEMO-IP-2008-Y', unit: 'B-08', kind: 'heat_allocator', point: 'Yatak odası' },
];

// [serial, unit, previous endeks, latest endeks, battery]
const meterSamples = [
  ['DEMO-SU-1003', 'm³', 201, 202.05, 92],
  ['DEMO-SU-2008', 'm³', 318.4, 320, 78],
  ['DEMO-EL-2008', 'kWh', 2094, 2106, 97],
  ['DEMO-GAZ-2008', 'm³', 176, 176.45, 88],
  ['DEMO-SU-3021', 'm³', 495.8, 496.3, 54],
  ['DEMO-ISI-2008', 'kWh', 2450, 2468, 94],
  ['DEMO-ISI-1003', 'MWh', 4, 4.125, 90],
  ['DEMO-IP-2008-S', 'cihaz birimi', 126, 130, 82],
  ['DEMO-IP-2008-Y', 'cihaz birimi', 95, 98, 76],
];

function readBatch(now) {
  const before = (minutes) => new Date(now.getTime() - minutes * 60_000).toISOString();
  const packets = meterSamples.flatMap(([serial, unitOfMeasure, previous, latest, batteryPct], meter) => [
    { id: `${serial}-1`, serial, unitOfMeasure, index: previous, readAt: before(65 + meter), batteryPct },
    { id: `${serial}-2`, serial, unitOfMeasure, index: latest, readAt: before(5 + meter), batteryPct },
  ]);

  // One retransmission and two newer readings requiring review.
  packets.push(
    { ...packets[3] },
    { id: 'DEMO-SU-2008-3', serial: 'DEMO-SU-2008', unitOfMeasure: 'm³', index: null, readAt: before(2), batteryPct: 78 },
    { id: 'DEMO-SU-3021-3', serial: 'DEMO-SU-3021', unitOfMeasure: 'm³', index: 402, readAt: before(1), batteryPct: 54 },
  );
  return { devices, packets };
}

export const sampleMeterGateway = {
  id: 'DEMO-GW-01',
  name: 'Çınar Park örnek ağ geçidi',
  readBatch,
};
