import { NextRequest, NextResponse, after } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { verifyApiKey, hasScope } from '@/lib/api-key'
import { computeCanonicalHash } from '@/lib/canonical-hash'
import { checkRateLimit, RATE_LIMITS } from '@/lib/middleware-utils'
import { captureWeatherForReading } from '@/lib/inverter-weather'

// n8n sends the clear reading data TOGETHER WITH the hash it already computed and
// already anchored on Hedera. The platform's job here is NOT to be the source of the
// attestation — it is to verify n8n's hash matches, then store the evidence trail.
const inverterPayloadSchema = z.object({
  serialNumber: z.string().min(1),
  productionNow: z.number(),
  productionTotal: z.number(),
  timestamp: z.string(), // ISO 8601 — must be the exact string n8n used to compute the hash
  n8nHash: z.string().length(64), // Hash_08 — SHA-256 hex digest computed by n8n before sending to Hedera
  hederaTransactionId: z.string().min(1), // proof n8n already anchored this hash on Hedera
  hederaConsensusAt: z.string().optional(), // consensus timestamp returned by Hedera, if available yet
})

// أقصى إنتاج (kWh) بين قراءتين يُعدّ طبيعياً مع بقاء العداد التراكمي ثابتاً.
// اضبطه ≈ ضعف دقة عداد الإجمالي في الإنفرتر (SG15RT: 1 kWh → 2).
const CUMULATIVE_FLAT_TOLERANCE_KWH = Number(process.env.CUMULATIVE_FLAT_TOLERANCE_KWH ?? 2)

function getLocalHour(date: Date, timezone: string = 'Asia/Riyadh'): number {
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone: timezone,
    }).format(date)
    return parseInt(formatted, 10)
  } catch {
    return date.getUTCHours()
  }
}

// POST /api/integrations/inverter
// Auth: Authorization: Bearer esg_xxxxx  (API key with "ingestion:write" scope)
export async function POST(request: NextRequest) {
  try {
    const rateCheck = checkRateLimit(request, RATE_LIMITS.ingestion, 'ingestion-inverter')
    if (!rateCheck.allowed && rateCheck.response) {
      return new NextResponse(rateCheck.response.body, {
        status: rateCheck.response.status,
        headers: rateCheck.response.headers,
      })
    }

    const apiKeyCtx = await verifyApiKey(request)
    if (!apiKeyCtx) {
      return NextResponse.json({ error: 'مفتاح API غير صالح أو مفقود' }, { status: 401 })
    }
    if (!hasScope(apiKeyCtx, 'ingestion:write')) {
      return NextResponse.json({ error: 'مفتاح API لا يملك صلاحية الاستيعاب' }, { status: 403 })
    }

    const body = await request.json()
    const parsed = inverterPayloadSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'بيانات غير صالحة', details: parsed.error.flatten() },
        { status: 400 },
      )
    }
    const {
      serialNumber,
      productionNow,
      productionTotal,
      timestamp,
      n8nHash,
      hederaTransactionId,
      hederaConsensusAt,
    } = parsed.data

    // Resolve device/project by serial number (checks both Device table and Project.inverterSerial)
    const device = await db.device.findUnique({
      where: { serialNumber },
      select: { id: true, projectId: true, siteId: true, assetId: true },
    })

    let projectId: string
    let deviceId: string | null = null
    let siteId: string | undefined
    let assetId: string | undefined

    if (device) {
      projectId = device.projectId
      deviceId = device.id
      siteId = device.siteId || undefined
      assetId = device.assetId || undefined
    } else {
      const projectBySerial = await db.project.findFirst({
        where: { inverterSerial: serialNumber },
        select: { id: true },
      })
      if (!projectBySerial) {
        return NextResponse.json(
          { error: `لا يوجد جهاز أو مشروع مرتبط بالرقم التسلسلي: ${serialNumber}` },
          { status: 404 },
        )
      }
      projectId = projectBySerial.id
    }

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: {
        organizationId: true,
        name: true,
        nameAr: true,
        latitude: true,
        longitude: true,
        timezone: true,
        capacityKwp: true,
      },
    })
    if (!project || project.organizationId !== apiKeyCtx.organizationId) {
      return NextResponse.json({ error: 'هذا الجهاز لا ينتمي لمؤسستك' }, { status: 403 })
    }

    const measuredAt = new Date(timestamp)
    if (isNaN(measuredAt.getTime())) {
      return NextResponse.json({ error: 'تاريخ/وقت غير صالح' }, { status: 400 })
    }

    // === THE CORE VERIFICATION STEP ===
    // Recompute the hash from the clear data using the exact same canonical format n8n used.
    // If this doesn't match n8nHash, either n8n's workflow has a bug, or the payload was
    // tampered with in transit between n8n and the platform.
    const checkHash = computeCanonicalHash({ serialNumber, productionNow, productionTotal, timestamp })
    const hashMatchStatus = checkHash === n8nHash ? 'match' : 'mismatch'

    if (hashMatchStatus === 'mismatch') {
      console.error(
        `[Inverter Ingestion] HASH MISMATCH for ${serialNumber} at ${timestamp}. ` +
        `n8n sent: ${n8nHash}, platform computed: ${checkHash}`,
      )
    }

    // Idempotency: avoid double-inserting the same reading if n8n retries the request
    const existing = await db.energyReading.findFirst({
      where: { deviceId: deviceId || undefined, metricType: 'energy_export_kwh', intervalStart: measuredAt },
    })
    if (existing) {
      if (deviceId) {
        await db.device.updateMany({
          where: {
            id: deviceId,
            status: { notIn: ['disabled', 'decommissioned', 'maintenance'] },
          },
          data: { lastSeenAt: new Date(), status: 'connected' },
        }).catch(() => {})
      }
      return NextResponse.json({
        success: true,
        duplicate: true,
        readingId: existing.id,
        hashMatchStatus: existing.hashMatchStatus,
      })
    }

    // === SANITY & VALIDATION CHECKS ===
    // 1. Fetch previous reading for cumulative and physical delta checks
    const previousReading = await db.energyReading.findFirst({
      where: {
        deviceId: deviceId || undefined,
        metricType: 'energy_export_kwh',
        measuredAt: { lt: measuredAt },
      },
      orderBy: { measuredAt: 'desc' },
      select: { cumulativeValue: true, measuredAt: true },
    })

    let anomaly: { reason: string; ruleCode: string; severity: string } | null = null

    // 1) Hash mismatch (highest priority security issue)
    if (hashMatchStatus === 'mismatch') {
      anomaly = {
        reason: 'عدم تطابق الهاش المرسل من n8n مع الهاش المحسوب بالمنصة',
        ruleCode: 'HASH_MISMATCH',
        severity: 'critical',
      }
    }

    // 2) Negative values
    if (!anomaly && (productionNow < 0 || productionTotal < 0)) {
      anomaly = {
        reason: `قيمة إنتاج سالبة (${productionNow} kWh) — غير ممكن فيزيائياً لمقاييس الطاقة الشمسية`,
        ruleCode: 'NEGATIVE_VALUE',
        severity: 'critical',
      }
    }

    // 3) Cumulative meter checks (decreased, unchanged with production, or delta mismatch)
    if (!anomaly && previousReading && previousReading.cumulativeValue !== null && previousReading.cumulativeValue !== undefined) {
      const prevCum = previousReading.cumulativeValue
      const cumulativeDelta = productionTotal - prevCum

      if (productionTotal < prevCum) {
        anomaly = {
          reason: `القيمة التراكمية (${productionTotal}) أقل من القراءة السابقة (${prevCum}) بتاريخ ${previousReading.measuredAt.toISOString()} — هذا غير ممكن فيزيائياً لعداد تراكمي إلا في حال استبدال العداد`,
          ruleCode: 'CUMULATIVE_DECREASED',
          severity: 'critical',
        }
      } else if (productionTotal === prevCum && productionNow > CUMULATIVE_FLAT_TOLERANCE_KWH) {
        anomaly = {
          reason: `القيمة التراكمية (${productionTotal}) مطابقة للقراءة السابقة بتاريخ ${previousReading.measuredAt.toISOString()} رغم إنتاج مُبلَّغ (${productionNow} kWh) أكبر من دقة العداد (${CUMULATIVE_FLAT_TOLERANCE_KWH} kWh) — يُحتمل خلل بمصدر البيانات`,
          ruleCode: 'CUMULATIVE_UNCHANGED',
          severity: 'medium',
        }
      } else if (cumulativeDelta >= 0 && productionNow > cumulativeDelta + CUMULATIVE_FLAT_TOLERANCE_KWH) {
        // تناقض فيزيائي صارخ: الإنتاج اللحظي أكبر بكثير من تحرك العداد التراكمي
        anomaly = {
          reason: `الإنتاج اللحظي المُبلَّغ (${productionNow} kWh) أكبر بكثير من الزيادة في العداد التراكمي (${cumulativeDelta} kWh) مقارنة بالقراءة السابقة (${prevCum}) — تناقض غير ممكن فيزيائياً`,
          ruleCode: 'CUMULATIVE_DELTA_MISMATCH',
          severity: 'critical',
        }
      }
    }

    // 4) Nighttime production (الساعات من 20:00 مساءً حتى 06:00 صباحاً بالتوقيت المحلي لموقع المشروع)
    if (!anomaly) {
      const tz = project.timezone || 'Asia/Riyadh'
      const localHour = getLocalHour(measuredAt, tz)
      const isNight = localHour < 6 || localHour >= 20
      if (isNight && productionNow > 0.5) {
        anomaly = {
          reason: `قراءة إنتاج كبيرة (${productionNow} kWh) في ساعة غير نهارية (${localHour}:00 بتوقيت ${tz}) — غير منطقي فيزيائياً لعدم وجود إشعاع شمسي`,
          ruleCode: 'NIGHTTIME_PRODUCTION',
          severity: 'critical',
        }
      }
    }

    // 5) Capacity limit (سقف السعة القصوى الممكنة للمشروع)
    if (!anomaly && project.capacityKwp && project.capacityKwp > 0) {
      const hoursSincePrev = previousReading
        ? Math.max((measuredAt.getTime() - previousReading.measuredAt.getTime()) / (1000 * 60 * 60), 0.25)
        : 1
      const maxAllowedKwh = project.capacityKwp * Math.min(hoursSincePrev, 4) * 1.3
      if (productionNow > maxAllowedKwh && productionNow > 10) {
        anomaly = {
          reason: `الإنتاج المُسجل (${productionNow} kWh) يتجاوز السعة القصوى الممكنة للمشروع (${project.capacityKwp} kWp) خلال الفترة`,
          ruleCode: 'CAPACITY_EXCEEDED',
          severity: 'critical',
        }
      }
    }

    const reading = await db.energyReading.create({
      data: {
        projectId,
        siteId,
        assetId,
        deviceId,
        metricType: 'energy_export_kwh',
        measuredAt,
        intervalStart: measuredAt,
        value: productionNow,
        unit: 'kWh',
        cumulativeValue: productionTotal,
        sourceEventId: `${serialNumber}:${measuredAt.toISOString()}`,
        qualityStatus: anomaly ? 'suspect' : 'validated',
        validationStatus: anomaly ? 'invalid' : 'valid',
        canonicalPayloadHash: checkHash,
        n8nProvidedHash: n8nHash,
        hashMatchStatus,
        hederaTransactionId,
        hederaConsensusAt: hederaConsensusAt || null,
        suspectReason: anomaly?.reason || null,
        suspectRuleCode: anomaly?.ruleCode || null,
        suspectSeverity: anomaly?.severity || null,
      },
    })

    if (deviceId) {
      await db.device.updateMany({
        where: {
          id: deviceId,
          status: { notIn: ['disabled', 'decommissioned', 'maintenance'] },
        },
        data: { lastSeenAt: new Date(), status: 'connected' },
      }).catch(() => {})
    }

    // سحب بيانات Open-Meteo (طقس + إشعاع) لإحداثيات المشروع وحفظها مع وقت السحب.
    // يُنفَّذ بعد إرسال الاستجابة (after) كي لا يتأخر ردّ n8n، ولا يؤثر فشله على استيعاب القراءة.
    after(async () => {
      await captureWeatherForReading({
        projectId,
        projectName: project.nameAr || project.name,
        latitude: project.latitude,
        longitude: project.longitude,
        readingId: reading.id,
        deviceId,
        measuredAt,
      }).catch((e) => console.error('[Inverter Ingestion] weather capture error:', e))
    })

    await db.auditEvent.create({
      data: {
        organizationId: project.organizationId,
        actor: 'n8n-inverter-ingestion',
        action: 'reading.ingest_attested',
        resource: 'energy_reading',
        resourceId: reading.id,
        result: hashMatchStatus === 'match' && !anomaly ? 'success' : 'failure',
        metadata: JSON.stringify({ serialNumber, hederaTransactionId, hashMatchStatus, anomaly: anomaly?.ruleCode || null }),
      },
    }).catch(() => {})

    return NextResponse.json(
      {
        success: true,
        readingId: reading.id,
        hashMatchStatus,
        checkHash,
        hederaTransactionId,
        weatherCapture: 'queued',
        cumulativeCheck: anomaly
          ? { status: 'anomaly', ruleCode: anomaly.ruleCode, reason: anomaly.reason }
          : { status: 'ok' },
        validationCheck: anomaly
          ? { status: 'anomaly', ruleCode: anomaly.ruleCode, reason: anomaly.reason }
          : { status: 'ok' },
      },
      { status: 201 },
    )
  } catch (error: any) {
    console.error('Inverter ingestion error:', error)
    return NextResponse.json({ error: error.message || 'خطأ داخلي بالسيرفر' }, { status: 500 })
  }
}
