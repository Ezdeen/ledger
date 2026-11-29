// مصدر واحد لحساب CO₂e المتجنَّب (CDM AMS-I.D) لقراءات الطاقة.
//
// كان الرقم يُحسب في موضعين مختلفين:
//   - GET /api/calculations (كتالوج المؤشرات): كل القراءات منذ البداية، معامل لكل شهر قياس.
//   - POST /api/calculations (تشغيل حساب):     آخر 30 يومًا فقط، معامل واحد لتاريخ بداية الفترة.
// فتظهر أرقام مختلفة لنفس المشروع. الآن يمرّ الاثنان من هنا، فيتطابقان لأي فترة محددة.
import { getEmissionFactor } from '@/lib/reference-data'
import { computeAmsId } from '@/lib/methodologies'
import {
  resolveMethodologyVersion,
  effectiveGridFactor,
  type EffectiveGridFactor,
} from '@/lib/methodologies/resolve'

export interface AvoidedCo2Reading {
  value: number // kWh
  measuredAt: Date
}

export interface AvoidedCo2Options {
  readings: AvoidedCo2Reading[]
  countryCode: string
  /** رمز المنهجية، مثل cdm_ams_id */
  methodologyCode: string
  /** تاريخ مرجعي لاختيار نسخة المنهجية (معاملات PE/LE) وللمعامل عند غياب القراءات */
  referenceDate: Date
}

export type AmsIdResult = ReturnType<typeof computeAmsId>

export interface AvoidedCo2Result {
  totalEnergyKwh: number
  /** ER_y بالكيلوغرام (= الطن × 1000) بعد خصم PE و LE */
  totalCo2AvoidedKg: number
  /** معامل الشبكة الفعلي المرجَّح بالطاقة الصافية (kgCO₂/kWh ≡ tCO₂/MWh) */
  blendedFactor: number
  gridEf: EffectiveGridFactor
  amsId: AmsIdResult
  /** نسخ المعاملات المطبّقة فعليًا (واحدة لكل بلد/نسخة/قيمة) */
  factorsUsed: Array<{ countryCode: string; factor: number; basis: string; source: string; version: string; fromDb: boolean }>
  /** المرجع الخام لمعامل الشبكة عند referenceDate (للتوثيق والـ hash) */
  referenceEmissionFactor: Awaited<ReturnType<typeof getEmissionFactor>>
  methodology: Awaited<ReturnType<typeof resolveMethodologyVersion>>
}

/**
 * يحسب CO₂e المتجنَّب لقراءات الفترة. لكل (بلد، شهر قياس) يُستخدم المعامل الساري وقتها،
 * ثم يُجمَّع الناتج ويُمرَّر عبر AMS-I.D بمعامل مرجَّح بالطاقة، فيساوي الناتج مجموع
 * (القراءة × meterToNet × المعامل) مطروحًا منه PE و LE مرة واحدة للفترة.
 */
export async function computeAvoidedCo2(opts: AvoidedCo2Options): Promise<AvoidedCo2Result> {
  const { readings, countryCode, methodologyCode, referenceDate } = opts

  const methodology = await resolveMethodologyVersion(methodologyCode, referenceDate)
  const referenceEmissionFactor = await getEmissionFactor(countryCode, referenceDate)

  type Bucket = { ef: Awaited<ReturnType<typeof getEmissionFactor>>; eff: EffectiveGridFactor }
  const cache = new Map<string, Bucket>()
  const bucketFor = async (date: Date): Promise<Bucket> => {
    // نُجمّع بالشهر: نسخ المعاملات لا تتغير أسرع من ذلك، فنحدّ عدد استعلامات قاعدة البيانات.
    const key = `${date.getUTCFullYear()}-${date.getUTCMonth()}`
    let b = cache.get(key)
    if (!b) {
      const ef = await getEmissionFactor(countryCode, date)
      const m = await resolveMethodologyVersion(methodologyCode, date)
      b = { ef, eff: effectiveGridFactor(ef, m.parameters) }
      cache.set(key, b)
    }
    return b
  }

  let totalEnergyKwh = 0
  let netKwh = 0
  let baselineKg = 0
  let allCombinedMargin = true
  for (const r of readings) {
    const { eff } = await bucketFor(r.measuredAt)
    const net = r.value * eff.meterToNetFactor
    totalEnergyKwh += r.value
    netKwh += net
    baselineKg += net * eff.factor
    if (!eff.isCombinedMargin) allCombinedMargin = false
  }

  // عند عدم وجود قراءات نعرض معامل بداية الفترة بدل صفر حتى يبقى المعامل المعروض مفهومًا.
  const refEff = effectiveGridFactor(referenceEmissionFactor, methodology.parameters)
  const usedBuckets = Array.from(cache.values())
  const distinctFactors = new Set(usedBuckets.map((b) => b.eff.factor))
  const single = distinctFactors.size === 1 ? usedBuckets[0].eff : null

  const blendedFactor = netKwh > 0 ? baselineKg / netKwh : refEff.factor
  const blendedMeterToNet = totalEnergyKwh > 0 ? netKwh / totalEnergyKwh : refEff.meterToNetFactor
  const isCm = readings.length > 0 ? allCombinedMargin : refEff.isCombinedMargin

  const gridEf: EffectiveGridFactor = {
    meterToNetFactor: blendedMeterToNet,
    factor: blendedFactor,
    isCombinedMargin: isCm,
    basis: isCm ? 'combined_margin' : 'average_grid_factor',
    omFactor: (single ?? (readings.length === 0 ? refEff : null))?.omFactor ?? null,
    bmFactor: (single ?? (readings.length === 0 ? refEff : null))?.bmFactor ?? null,
    weights: (single ?? (readings.length === 0 ? refEff : null))?.weights ?? null,
  }

  const amsId = computeAmsId({
    scenario: 'greenfield',
    netElectricityMwh: netKwh / 1000,
    meterToNetFactor: blendedMeterToNet,
    efGridTco2PerMwh: blendedFactor,
    efIsCombinedMargin: isCm,
    additionalityDemonstrated: false,
    projectEmissions: Number(methodology.parameters.projectEmissions ?? 0),
    leakage: Number(methodology.parameters.leakage ?? 0),
  })

  const factorsUsed = Array.from(
    new Map(
      (usedBuckets.length > 0 ? usedBuckets : [{ ef: referenceEmissionFactor, eff: refEff }]).map((b) => [
        `${b.ef.version}|${b.eff.factor}`,
        { countryCode, factor: b.eff.factor, basis: b.eff.basis, source: b.ef.source, version: b.ef.version, fromDb: b.ef.fromDb },
      ]),
    ).values(),
  )

  return {
    totalEnergyKwh,
    totalCo2AvoidedKg: amsId.details.emissionReductions * 1000,
    blendedFactor,
    gridEf,
    amsId,
    factorsUsed,
    referenceEmissionFactor,
    methodology,
  }
}

export type KpiPeriod = '7d' | '30d' | '90d' | 'all'

/** يحوّل معامل period (أو periodStart/periodEnd الصريحين) إلى نافذة زمنية. null = بلا حد. */
export function resolvePeriodWindow(params: {
  period?: string | null
  periodStart?: string | null
  periodEnd?: string | null
  now?: Date
}): { start: Date | null; end: Date; period: KpiPeriod | 'custom' } {
  const now = params.now ?? new Date()
  if (params.periodStart && params.periodEnd) {
    const s = new Date(params.periodStart)
    const e = new Date(params.periodEnd)
    if (!isNaN(s.getTime()) && !isNaN(e.getTime())) return { start: s, end: e, period: 'custom' }
  }
  const days: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90 }
  const p = (params.period ?? '30d') as string
  if (p === 'all') return { start: null, end: now, period: 'all' }
  const d = days[p] ?? 30
  return { start: new Date(now.getTime() - d * 86_400_000), end: now, period: (days[p] ? p : '30d') as KpiPeriod }
}
