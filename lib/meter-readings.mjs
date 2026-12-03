const FIXED_UNITS = new Map([['water', 'm³'], ['electric', 'kWh'], ['gas', 'm³'], ['heat_allocator', 'cihaz birimi']]);
const HEAT_UNITS = new Set(['kWh', 'MWh', 'GJ']);
const ISO_TIMESTAMP = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

function timestamp(value) {
  if (value instanceof Date) return value.getTime();
  const match = typeof value === 'string' && ISO_TIMESTAMP.exec(value);
  if (!match) return NaN;

  const monthEnd = new Date(0);
  monthEnd.setUTCFullYear(Number(match[1]), Number(match[2]), 0);
  return Number(match[3]) <= monthEnd.getUTCDate() ? Date.parse(value) : NaN;
}

function label(value) {
  return typeof value === 'string' && value.trim() ? value : null;
}

function registeredUnit(device) {
  if (device?.kind === 'heat') return HEAT_UNITS.has(device.unitOfMeasure) ? device.unitOfMeasure : null;
  return FIXED_UNITS.get(device?.kind) ?? null;
}

function issueFor(reading, at, now, ambiguousDevice, expectedUnit) {
  if (reading.id === null) return 'Paket kimliği eksik veya geçersiz.';
  if (ambiguousDevice) return 'Sayaç seri numarası çakışan birden fazla daire veya cihaz kaydıyla eşleşiyor.';
  if (reading.unit === null) return 'Sayaç kayıtlı bir daireyle eşleşmiyor.';
  if (reading.kind === null) return 'Sayaç türü desteklenmiyor.';
  if (expectedUnit === null) return 'Kalorimetre kaydında geçerli bir ölçü birimi bulunmuyor.';
  if (reading.unitOfMeasure !== expectedUnit) return reading.kind === 'heat'
    ? 'Ölçü birimi kalorimetre kaydıyla uyuşmuyor.'
    : 'Ölçü birimi sayaç türüyle uyuşmuyor.';
  if (reading.index === null) return 'Sayaç endeksi eksik veya geçersiz.';
  if (reading.index < 0) return 'Sayaç endeksi negatif olamaz.';
  if (!Number.isFinite(at)) return 'Okuma zamanı eksik veya geçersiz.';
  if (at > now) return 'Okuma zamanı gelecekte.';
  if (reading.previousIndex !== null && reading.index < reading.previousIndex) return 'Endeks son kabul edilen okumadan düşük.';
  return null;
}

/** Process a packet history without changing its registry or input packets. */
export function processMeterReadings(devices, packets, { now = new Date() } = {}) {
  const nowMs = timestamp(now);
  if (!Number.isFinite(nowMs)) throw new TypeError('Geçerli ve saat dilimi belirtilmiş bir referans zamanı gerekli.');

  const registry = new Map();
  for (const device of devices) {
    if (!label(device?.serial)) continue;
    const existing = registry.get(device.serial);
    if (existing === null) continue;
    const ambiguous = existing && (
      existing.unit !== device.unit || existing.kind !== device.kind ||
      label(existing.point) !== label(device.point) || registeredUnit(existing) !== registeredUnit(device)
    );
    registry.set(device.serial, ambiguous ? null : device);
  }

  const seenIds = new Set();
  const pending = [];
  const counts = { accepted: 0, review: 0, duplicate: 0 };

  for (const value of packets) {
    const packet = value ?? {};
    const id = Number.isSafeInteger(packet.id) ? packet.id : label(packet.id);
    if (id !== null && seenIds.has(id)) {
      counts.duplicate++;
      continue;
    }
    if (id !== null) seenIds.add(id);

    const at = timestamp(packet.readAt);
    pending.push({ packet, id, at, order: Number.isFinite(at) ? at : Infinity });
  }
  pending.sort((first, second) => first.order - second.order);

  const acceptedIndexes = new Map();
  const seenTimestamps = new Map();
  const readings = [];

  for (const { packet, id, at } of pending) {
    const serial = label(packet.serial);
    const device = registry.get(serial);
    const reading = {
      id,
      serial,
      unit: label(device?.unit),
      point: label(device?.point),
      kind: device?.kind === 'heat' || FIXED_UNITS.has(device?.kind) ? device.kind : null,
      index: Number.isFinite(packet.index) ? packet.index : null,
      unitOfMeasure: label(packet.unitOfMeasure),
      readAt: Number.isFinite(at) ? new Date(at).toISOString() : null,
      previousIndex: Number.isFinite(at) ? acceptedIndexes.get(serial) ?? null : null,
      consumption: null,
      status: 'review',
      reason: null,
    };
    const battery = packet.batteryPct;
    if (Number.isFinite(battery) && battery >= 0 && battery <= 100) reading.batteryPct = battery;
    reading.reason = issueFor(reading, at, nowMs, device === null, registeredUnit(device));

    const timeKey = device && reading.readAt ? JSON.stringify([serial, at]) : null;
    const priorRowIndex = timeKey === null ? undefined : seenTimestamps.get(timeKey);
    if (priorRowIndex !== undefined) {
      counts.duplicate++;
      // A valid correction may replace an invalid row from the same instant.
      if (reading.reason || readings[priorRowIndex].status === 'accepted') continue;
      counts.review--;
    }

    if (reading.reason) {
      counts.review++;
    } else {
      reading.status = 'accepted';
      if (reading.previousIndex !== null) reading.consumption = reading.index - reading.previousIndex;
      acceptedIndexes.set(serial, reading.index);
      counts.accepted++;
    }

    if (priorRowIndex !== undefined) {
      readings[priorRowIndex] = reading;
    } else {
      if (timeKey !== null) seenTimestamps.set(timeKey, readings.length);
      readings.push(reading);
    }
  }

  return { readings, counts };
}
