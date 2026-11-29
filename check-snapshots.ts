import { PrismaClient } from '@prisma/client'
const db = new PrismaClient()

const total = await db.inverterWeatherSnapshot.count()
console.log('Snapshots in table:', total)

const rows = await db.inverterWeatherSnapshot.findMany({
  orderBy: { fetchedAt: 'desc' },
  take: 10,
  select: { projectName: true, fetchedAt: true, observedAt: true, status: true, temperatureC: true, ghiWm2: true, errorMessage: true },
})
console.table(rows)

const missing = await db.energyReading.count({
  where: {
    metricType: 'energy_export_kwh',
    createdAt: { gt: new Date(Date.now() - 24 * 3600 * 1000) },
    weatherSnapshots: { none: {} },
  },
})
console.log('Inverter readings in last 24h WITHOUT a snapshot:', missing)

await db.$disconnect()
