import { processMeterReadings } from '../lib/meter-readings.mjs';
import { sampleMeterGateway } from '../lib/sample-meter-gateway.mjs';

const DEMO_RESIDENT_UNIT = 'B-08';

async function buildMeterSnapshot(scope, source = sampleMeterGateway) {
  const now = new Date();
  const { devices, packets } = await source.readBatch(now);
  const visibleDevices = scope === 'resident' ? devices.filter((device) => device.unit === DEMO_RESIDENT_UNIT) : devices;
  const serials = new Set(visibleDevices.map((device) => device.serial));
  const visiblePackets = scope === 'resident' ? packets.filter((packet) => serials.has(packet.serial)) : packets;
  const { readings, counts } = processMeterReadings(visibleDevices, visiblePackets, { now });
  return {
    demo: true,
    gateway: { id: source.id, name: source.name },
    collectedAt: now.toISOString(),
    counts,
    readings,
  };
}

export async function GET(request) {
  const scope = new URL(request.url).searchParams.get('scope') ?? 'site';
  const headers = { 'Cache-Control': 'no-store' };
  if (scope !== 'site' && scope !== 'resident') {
    return Response.json({ message: 'Sayaç kapsamı geçersiz.' }, { status: 400, headers });
  }
  return Response.json(await buildMeterSnapshot(scope), { headers });
}
