// يعرض الأجهزة المسجلة في المنصة وسيرياتها، ويفحص أن سيرياتي الإنفرترين موجودان بدقة
// التشغيل من مجلد المنصة:   node --env-file=.env scripts/list-devices.mjs
import { PrismaClient } from '@prisma/client'
const db = new PrismaClient()
const EXPECTED = ['A22B03B1317', 'A2283171460']
try {
  const devices = await db.device.findMany({ include: { project: { select: { name: true } } }, orderBy: { createdAt: 'asc' } })
  console.log(`\nعدد الأجهزة المسجلة: ${devices.length}`)
  for (const d of devices) console.log(`  [${d.serialNumber}] ${d.name}  | مشروع: ${d.project?.name}  | الحالة: ${d.status}  | البروتوكول: ${d.protocol}`)
  console.log('\nمطابقة السيريالات المتوقعة:')
  for (const sn of EXPECTED) {
    const exact = devices.find((d) => d.serialNumber === sn)
    const near = devices.find((d) => d.serialNumber.trim().toUpperCase().replace(/\s+/g, '') === sn)
    console.log(`  ${sn}: ${exact ? 'موجود ✔' : near ? `يوجد لكن مكتوب بشكل مختلف: "${near.serialNumber}" ✘ (عدّله)` : 'غير مسجل ✘'}`)
  }
  console.log()
} catch (e) { console.error('فشل:', e.message); process.exitCode = 1 } finally { await db.$disconnect() }
