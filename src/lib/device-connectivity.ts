import { db } from '@/lib/db'

function maxDate(a: Date | null | undefined, b: Date | null | undefined): Date | null {
  if (!a && !b) return null
  if (!a) return b ?? null
  if (!b) return a
  return a.getTime() >= b.getTime() ? a : b
}

/**
 * Fetches the latest reading timestamp (max of receivedAt and measuredAt) per deviceId
 * in a single grouped database query so device connectivity checks never ignore
 * devices that have active readings even if `Device.lastSeenAt` was not stamped.
 */
export async function getLatestDeviceReadingMap(deviceIds: string[]): Promise<Map<string, Date>> {
  const map = new Map<string, Date>()
  const uniqueIds = Array.from(new Set(deviceIds.filter(Boolean)))
  if (uniqueIds.length === 0) return map

  const grouped = await db.energyReading.groupBy({
    by: ['deviceId'],
    where: { deviceId: { in: uniqueIds } },
    _max: {
      receivedAt: true,
      measuredAt: true,
    },
  })

  for (const row of grouped) {
    if (!row.deviceId) continue
    const latest = maxDate(row._max.receivedAt, row._max.measuredAt)
    if (latest) {
      map.set(row.deviceId, latest)
    }
  }

  return map
}
