// ينشئ مفتاح API للمنصة مباشرة في قاعدة البيانات (بنفس طريقة src/lib/api-key.ts)
// التشغيل من مجلد المنصة:   node --env-file=.env scripts/create-api-key.mjs "اسم المفتاح"
// المفتاح الكامل يظهر مرة واحدة فقط — ولا يُخزَّن منه إلا الهاش.
import crypto from 'node:crypto'
import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()
const name = process.argv[2] || 'Eco Inverter Agent'
const scopes = 'ingestion:write'

try {
  const orgs = await db.organization.findMany({ select: { id: true, name: true } })
  if (!orgs.length) throw new Error('لا توجد مؤسسة (Organization) في قاعدة البيانات. أنشئ مستخدماً/مؤسسة أولاً.')
  let org = orgs[0]
  if (orgs.length > 1) {
    org = orgs.find((o) => o.id === process.env.ORG_ID)
    if (!org) {
      console.log('توجد أكثر من مؤسسة. أعد التشغيل مع تحديد واحدة، مثل:  $env:ORG_ID="..." ; node --env-file=.env scripts/create-api-key.mjs')
      for (const o of orgs) console.log(`  ${o.id}   ${o.name}`)
      process.exit(1)
    }
  }

  const plaintext = 'esg_' + crypto.randomBytes(32).toString('hex')
  await db.apiKey.create({
    data: {
      organizationId: org.id,
      name,
      keyPrefix: plaintext.slice(0, 12),
      keyHash: crypto.createHash('sha256').update(plaintext).digest('hex'),
      scopes,
      createdBy: 'create-api-key.mjs',
    },
  })

  console.log('\n==============================================================')
  console.log(' تم إنشاء المفتاح للمؤسسة:', org.name)
  console.log(' الاسم   :', name)
  console.log(' الصلاحية:', scopes)
  console.log('\n ' + plaintext)
  console.log('\n انسخه الآن واحفظه — لن يظهر مرة أخرى.')
  console.log('==============================================================\n')
} catch (e) {
  console.error('فشل:', e.message)
  process.exitCode = 1
} finally {
  await db.$disconnect()
}
