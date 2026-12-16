/**
 * Report data generation — single shared source
 * ================================================
 * Previously this logic (fetch report + readings + calc runs + attestations,
 * compute totals) was duplicated almost verbatim in both
 * app/api/reports/[id]/download/route.ts and app/api/reports/[id]/pdf/route.ts.
 * That meant any fix here (e.g. the emission-factor bug, the date-calendar bug)
 * had to be applied twice and was easy to miss in one of the two files.
 *
 * This module is now the only place that builds report data. Both routes call
 * generateReportData() and render it (CSV / HTML+print-to-PDF) from the same object.
 */
import { db } from '@/lib/db'
import { calculateFunderAttribution } from '@/lib/attribution'
import { getEmissionFactor, getConversionFactor } from '@/lib/reference-data'
import { getHederaNetwork, getHashscanUrl } from '@/lib/hedera'
import { calculateWaterSavings, estimateBaselineWaterUseM3 } from '@/lib/irrigation'
import { computeIndicativeTreeRemovals } from '@/lib/methodologies'
import { pick, type Locale } from '@/lib/i18n'
import { buildKpiCatalog, estimateAfforestation } from '@/lib/report-kpi-catalog'
import {
  buildBankSummary,
  ASSUMED_SELF_CONSUMPTION_SHARE,
  DEFAULT_TARIFF_RETAIL,
  DEFAULT_TARIFF_FEED_IN,
} from '@/lib/report-bank-summary'
import {
  resolveMethodologyVersion,
  resolveCarbonMethodologyCode,
  effectiveGridFactor,
  evaluateRunStaleness,
  type EffectiveGridFactor,
} from '@/lib/methodologies/resolve'
import { resolveReportProfile, type KpiGroupKey } from '@/lib/report-profiles'
import QRCode from 'qrcode'

// === Date formatting — always Gregorian ===
// 'ar-SA' (and most 'ar-*' locales) default to the Islamic Umm al-Qura calendar in
// JS's Intl implementation, which silently rendered every report date in the Hijri
// calendar. '-u-ca-gregory' pins the calendar explicitly; 'en-GB' base gives
// Western digits in DD/MM/YYYY order, matching how dates are read elsewhere in
// the platform.
const REPORT_DATE_LOCALE = 'en-GB-u-ca-gregory'

export function fmtReportDate(d: Date | string): string {
  return new Date(d).toLocaleDateString(REPORT_DATE_LOCALE, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
}

export function fmtReportDateTime(d: Date | string): string {
  return new Date(d).toLocaleString(REPORT_DATE_LOCALE, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const TREE_WARNING_EN: Record<string, string> = {
  'تقدير مبني على معامل ثابت لكل شجرة وليس على كتلة حيوية مقيسة؛ غير مطابق لـ AR-ACM0003.':
    'An estimate based on a fixed per-tree factor rather than measured biomass; does not conform to AR-ACM0003.',
  'نسبة البقاء مستهدفة (survivalRateTarget) وليست مقيسة حقليًا.':
    'The survival rate is a target (survivalRateTarget), not measured in the field.',
}

export async function generateReportData(reportId: string, lang: Locale = 'ar') {
  const t = (ar: string, en: string) => pick(lang, ar, en)
  const report = await db.report.findUnique({
    where: { id: reportId },
    include: {
      project: {
        select: {
          id: true, name: true, nameAr: true, code: true,
          country: true, city: true, capacityKwp: true, currency: true,
          tariffRetail: true, tariffFeedIn: true, sponsorName: true, sponsorPhone: true,
          inverterSerial: true, inverterType: true, commissionedAt: true,
          methodology: true, status: true, latitude: true, longitude: true,
          waterMeterSerial: true, waterMeterType: true, irrigationMethod: true,
          soilType: true, waterSourceType: true,
          iotSensorType: true, iotSensorModel: true, iotSensorSerial: true,
          iotGatewayId: true, iotProtocol: true, iotDataFrequency: true,
          hederaTopicId: true,
          projectType: true, treeSpecies: true, treeCount: true,
          plantedAreaM2: true, survivalRateTarget: true, plantingDate: true,
          cropType: true, irrigatedAreaM2: true, dailyWaterBudgetM3: true,
          baselineWaterUseLM2Day: true, waterTariffPerM3: true, pumpEnergyKwhPerM3: true,
          organization: {
            select: { id: true, name: true, nameAr: true, code: true, country: true },
          },
          devices: {
            select: {
              id: true, name: true, manufacturer: true, model: true,
              serialNumber: true, protocol: true, status: true,
              firmwareVersion: true, lastSeenAt: true,
            },
          },
          baselines: {
            where: { status: 'confirmed' },
            orderBy: { createdAt: 'desc' },
            take: 2, // كلا الفئتين المحتملتين (طاقة/مياه) إن وُجدتا معًا
            select: {
              id: true, category: true, baselinePeriodMonths: true,
              totalEnergyKwh: true, totalWaterLiters: true,
              baselineCo2eTons: true, pumpingCo2eTons: true, waterIntensityPerSqm: true,
              emissionFactorValue: true, emissionFactorSource: true, emissionFactorVersion: true,
              methodologyVersion: true, standardsApplied: true, dmrvLinkageNotes: true,
              esgAlignment: true, createdAt: true,
            },
          },
          funders: {
            where: { isActive: true },
            select: {
              id: true, funderName: true, funderNameAr: true,
              fundingAmount: true, projectTotalValue: true,
              attributionShare: true, attributionMethod: true, currency: true, isActive: true,
            },
          },
        },
      },
    },
  })

  if (!report) return null

  const reportProfile = resolveReportProfile(report.reportType, report.data, lang)

  const allReadings = await db.energyReading.findMany({
    where: {
      projectId: report.projectId,
      measuredAt: { gte: report.periodStart, lte: report.periodEnd },
    },
    select: {
      measuredAt: true,
      value: true,
      unit: true,
      metricType: true,
      qualityStatus: true,
      validationStatus: true,
      cumulativeValue: true,
      suspectReason: true,
      deviceId: true,
      canonicalPayloadHash: true,
      n8nProvidedHash: true,
      hashMatchStatus: true,
      hederaTransactionId: true,
      hederaConsensusAt: true,
    },
    orderBy: { measuredAt: 'asc' },
  })

  // Only verified/approved readings feed the actual calculations below (validated,
  // approved, corrected). Suspect and rejected readings are counted separately
  // (summary.suspectReadings / rejectedReadings) so the report can show how much
  // data was excluded, without that data ever entering a sum.
  const verifiedStatuses = ['validated', 'approved', 'corrected']
  // نُقيّد قراءات "الطاقة" بـ metricType = energy_export_kwh صراحة حتى لا تختلط
  // قراءات مستشعرات أخرى (رطوبة تربة/مياه لمشاريع التشجير والري الذكي) بحساب الطاقة.
  const readings = allReadings.filter((r) => verifiedStatuses.includes(r.qualityStatus) && r.metricType === 'energy_export_kwh')

  const calcRuns = await db.calculationRun.findMany({
    where: {
      projectId: report.projectId,
      periodStart: { gte: report.periodStart },
      periodEnd: { lte: report.periodEnd },
    },
    orderBy: { createdAt: 'desc' },
  })

  const attestationBatches = await db.attestationBatch.findMany({
    where: {
      projectId: report.projectId,
      createdAt: { gte: report.periodStart, lte: report.periodEnd },
    },
    orderBy: { createdAt: 'desc' },
  })

  // === Energy totals ===
  const totalEnergy = readings.reduce((s, r) => s + r.value, 0)
  const validReadings = allReadings.filter((r) => verifiedStatuses.includes(r.qualityStatus))
  const suspectReadings = allReadings.filter((r) => r.qualityStatus === 'suspect')
  const rejectedReadings = allReadings.filter((r) => r.qualityStatus === 'rejected')

  // === Carbon — same per-country, per-reading-date emission factor lookup used by
  // the Calculations (KPI Catalog) section, instead of a hardcoded 0.432 constant
  // that silently ignored the project's actual country and the factor's validity
  // period. This is what makes the report's CO2 figure consistent with the
  // Calculations section's figure for the same project/period. ===
  const countryCode = (report.project.country || 'SA').substring(0, 2).toUpperCase()
  // المنهجية الكربونية للمشروع (نسخة ثابتة من DB؛ صيغتها منقولة من Guardian) — انظر src/lib/methodologies.
  const carbonMethodologyCode = resolveCarbonMethodologyCode(report.project)
  type CachedEf = Awaited<ReturnType<typeof getEmissionFactor>> & { eff: EffectiveGridFactor }
  const emissionFactorCache = new Map<string, CachedEf>()
  const getCachedEmissionFactor = async (date: Date) => {
    const bucketKey = `${date.getUTCFullYear()}-${date.getUTCMonth()}`
    if (!emissionFactorCache.has(bucketKey)) {
      const ef = await getEmissionFactor(countryCode, date)
      const meth = await resolveMethodologyVersion('cdm_ams_id', date)
      emissionFactorCache.set(bucketKey, { ...ef, eff: effectiveGridFactor(ef, meth.parameters) })
    }
    return emissionFactorCache.get(bucketKey)!
  }

  let totalCo2Avoided = 0
  for (const r of readings) {
    const ef = await getCachedEmissionFactor(r.measuredAt)
    totalCo2Avoided += r.value * ef.eff.meterToNetFactor * ef.eff.factor
  }
  const blendedEmissionFactor = totalEnergy > 0 ? totalCo2Avoided / totalEnergy : 0
  const emissionFactorsUsed = Array.from(
    new Map(
      Array.from(emissionFactorCache.values()).map((ef) => [
        `${ef.version}|${ef.eff.factor}`,
        { factor: ef.eff.factor, basis: ef.eff.basis, source: ef.source, version: ef.version, fromDb: ef.fromDb },
      ]),
    ).values(),
  )

  // الوفر المالي تقدير: لا يوجد قياس فعلي لتقسيم الاستهلاك الذاتي/التصدير، فالافتراض معلَن في
  // bankSummary.assumptions ولا يُعرض كمؤشر طاقة. (انظر ASSUMED_SELF_CONSUMPTION_SHARE)
  const tariffRetailUsed = report.project.tariffRetail || DEFAULT_TARIFF_RETAIL
  const tariffFeedInUsed = report.project.tariffFeedIn || DEFAULT_TARIFF_FEED_IN
  const totalSavings =
    totalEnergy * ASSUMED_SELF_CONSUMPTION_SHARE * tariffRetailUsed +
    totalEnergy * (1 - ASSUMED_SELF_CONSUMPTION_SHARE) * tariffFeedInUsed
  const specificYield = report.project.capacityKwp ? totalEnergy / report.project.capacityKwp : 0
  const days = (report.periodEnd.getTime() - report.periodStart.getTime()) / (1000 * 60 * 60 * 24)
  // عامل السعة = الطاقة الفعلية ÷ (القدرة × ساعات الفترة): مشتق من القياس فقط، بلا إنتاج مرجعي مفترض.
  const periodDaysRounded = Math.max(1, Math.round(days))
  const capacityFactorPct = report.project.capacityKwp
    ? (totalEnergy / (report.project.capacityKwp * periodDaysRounded * 24)) * 100
    : 0

  const treeFactorData = await getConversionFactor('tree_co2', report.periodEnd)
  const carFactorData = await getConversionFactor('car_co2_per_km', report.periodEnd)
  const treeEquivalent = totalCo2Avoided / treeFactorData.value
  const carKmAvoided = totalCo2Avoided / carFactorData.value

  // === Water: مياه تنظيف الألواح بمعامل ثابت — لا تُعرض في التقرير (تُستخدم فقط في مقارنة خط أساس المياه إن وُجد) ===
  const waterConsumed = totalEnergy * 0.02

  // === Afforestation / biodiversity (only non-zero for afforestation-type projects) ===
  const isAfforestation = report.project.projectType === 'afforestation'
  const treeFactor = report.project.treeSpecies === 'السدر (Ziziphus spina-christi)' ? 22 : 21
  // تقدير واحد يُستخدم في كل التقرير؛ نهاية الحساب = نهاية الفترة (لا تاريخ اليوم) فيبقى الرقم ثابتًا عند إعادة التوليد.
  const afforestEst = isAfforestation
    ? estimateAfforestation({
        treeCount: report.project.treeCount || 0,
        survivalTarget: report.project.survivalRateTarget,
        plantingDate: report.project.plantingDate,
        periodStart: report.periodStart,
        periodEnd: report.periodEnd,
        kgCo2PerTreePerYear: treeFactor,
      })
    : null
  const aliveTrees = afforestEst?.alive ?? 0
  const treeYears = afforestEst?.yearsToEnd ?? 0
  const co2Sequestered = afforestEst?.cumulativeKg ?? 0
  const restoredAreaHa = isAfforestation ? (report.project.plantedAreaM2 || 0) / 10000 : 0

  // === Smart irrigation (only non-zero for smart_irrigation-type projects) ===
  // مبنية على قراءات فعلية من عداد المياه الذكي، وليست تقديرًا ثابتًا كما في حالة "الماء" أعلاه.
  const isSmartIrrigation = report.project.projectType === 'smart_irrigation'
  let irrigationWaterUsedM3 = 0
  let irrigationWaterSavedM3 = 0
  let irrigationWaterSavedPct = 0
  let irrigationAvgSoilMoisturePct: number | null = null
  let irrigationBaselineM3: number | null = null
  if (isSmartIrrigation) {
    const waterReadings = allReadings.filter(
      (r) => verifiedStatuses.includes(r.qualityStatus) && (r.metricType === 'water_meter_m3' || r.metricType === 'water_flow_m3h'),
    )
    const soilReadings = allReadings.filter((r) => verifiedStatuses.includes(r.qualityStatus) && r.metricType === 'soil_moisture_pct')
    irrigationWaterUsedM3 = waterReadings.reduce((s, r) => s + r.value, 0)
    const baselineM3 = estimateBaselineWaterUseM3({
      irrigatedAreaM2: report.project.irrigatedAreaM2 || 0,
      days: Math.max(1, days),
      dailyWaterBudgetM3: report.project.dailyWaterBudgetM3,
      baselineWaterUseLM2Day: report.project.baselineWaterUseLM2Day,
    })
    irrigationBaselineM3 = baselineM3
    const savings = calculateWaterSavings({ actualM3: irrigationWaterUsedM3, baselineM3 })
    irrigationWaterSavedM3 = savings.savedM3
    irrigationWaterSavedPct = savings.savedPct
    irrigationAvgSoilMoisturePct = soilReadings.length > 0
      ? soilReadings.reduce((s, r) => s + r.value, 0) / soilReadings.length
      : null
  }

  // === Economy ===
  const currency = report.project.currency || 'SAR'
  // قيمة المشروع الفعلية من بيانات الممولين المسجّلة. لا تقدير بالقدرة × سعر ثابت: بدون قيمة مسجّلة تبقى null.
  const greenInvestment = (report.project.funders || []).reduce((m, f) => Math.max(m, f.projectTotalValue || 0), 0) || null
  const costPerTCo2e = greenInvestment && totalCo2Avoided > 0 ? greenInvestment / (totalCo2Avoided / 1000) : null
  const costPerKwh = greenInvestment && totalEnergy > 0 ? greenInvestment / totalEnergy : null

  // === Data quality ===
  const dataQualityRate = allReadings.length > 0 ? (validReadings.length / allReadings.length) * 100 : 0

  // === Attestation / verification (Hedera) ===
  // These batches were already fetched above for the report's period — verifiedDataPercent
  // mirrors the Calculations section's definition (share of this project's readings whose
  // attested batches are confirmed on-chain), scoped to just this report's own period.
  const confirmedBatches = attestationBatches.filter((a) => a.status === 'confirmed')
  const attestedItemCount = confirmedBatches.reduce((s, a) => s + a.itemCount, 0)
  const verifiedDataPercent = allReadings.length > 0 ? Math.min(100, (attestedItemCount / allReadings.length) * 100) : 0

  const hederaNetwork = await getHederaNetwork()
  const attestations = await Promise.all(
    attestationBatches.map(async (a) => {
      const explorerUrl = getHashscanUrl(hederaNetwork, a.hederaTransactionId)
      let qrCodeDataUrl: string | null = null
      if (explorerUrl) {
        try {
          qrCodeDataUrl = await QRCode.toDataURL(explorerUrl, { width: 160, margin: 1 })
        } catch {
          qrCodeDataUrl = null // QR generation is best-effort; the report still works without it
        }
      }
      return {
        id: a.id,
        status: a.status,
        itemCount: a.itemCount,
        hederaTransactionId: a.hederaTransactionId,
        consensusTimestamp: a.consensusTimestamp,
        batchHash: a.batchHash,
        merkleRoot: a.merkleRoot,
        periodStart: a.periodStart,
        periodEnd: a.periodEnd,
        kgCO2eClaimed: a.kgCO2eClaimed,
        eligibilityStatus: a.eligibilityStatus,
        eligibilityNormalPct: a.eligibilityNormalPct,
        confirmedAt: a.confirmedAt,
        createdAt: a.createdAt,
        explorerUrl,
        qrCodeDataUrl,
      }
    }),
  )

  // Daily aggregation for the trend chart
  const dailyData: { date: string; energy: number; co2: number; savings: number }[] = []
  const dailyEnergyMap = new Map<string, number>()
  for (const r of readings) {
    const date = new Date(r.measuredAt).toISOString().slice(0, 10)
    dailyEnergyMap.set(date, (dailyEnergyMap.get(date) || 0) + r.value)
  }
  for (const [date, energy] of dailyEnergyMap) {
    const dayReadings = readings.filter((r) => new Date(r.measuredAt).toISOString().slice(0, 10) === date)
    const dayCo2 = dayReadings.reduce((s, r) => {
      const ef = emissionFactorCache.get(`${r.measuredAt.getUTCFullYear()}-${r.measuredAt.getUTCMonth()}`)
      return s + r.value * (ef ? ef.eff.meterToNetFactor * ef.eff.factor : blendedEmissionFactor)
    }, 0)
    dailyData.push({
      date,
      energy: Math.round(energy * 100) / 100,
      co2: Math.round(dayCo2 * 100) / 100,
      savings: Math.round(energy * tariffRetailUsed * 100) / 100,
    })
  }

  const fundingAttribution = calculateFunderAttribution(totalCo2Avoided, report.project.funders, totalEnergy)

  // === Before-vs-After baseline comparison ===
  // يعتمد على آخر ProjectBaseline بحالة confirmed لكل فئة (طاقة/مياه)، ويُسقِط (pro-rate)
  // القيمة السنوية/الدورية لخط الأساس على طول فترة التقرير الفعلية (report.periodStart→
  // periodEnd) حتى تكون المقارنة بين "قبل" و"بعد" على نفس عدد الأيام تمامًا. الرقم الخام
  // (غير المُسقَط) يبقى محفوظًا في baselineRaw للتدقيق.
  const reportPeriodDays = Math.max(1, days)
  const baselineComparisons = (report.project.baselines || []).map((b) => {
    const baselinePeriodDays = Math.max(1, (b.baselinePeriodMonths || 12) * 30)
    const scaleFactor = reportPeriodDays / baselinePeriodDays
    const isEnergyCategory = b.category === 'RENEWABLE_ENERGY'
    const baselineCo2eTonsProRated = (b.baselineCo2eTons || 0) * scaleFactor
    const afterCo2eTons = isEnergyCategory
      ? totalCo2Avoided / 1000
      : (waterConsumed > 0 ? (waterConsumed * blendedEmissionFactor) / 1000 : 0) // مقارب فقط لفئة المياه إن لم يوجد قسم ري ذكي فعلي
    const reductionTons = baselineCo2eTonsProRated - afterCo2eTons
    const reductionPct = baselineCo2eTonsProRated > 0 ? (reductionTons / baselineCo2eTonsProRated) * 100 : null
    let standardsApplied: string[] = []
    let esgAlignment: { griStandards: string[]; sdgGoals: string[] } | null = null
    try { standardsApplied = b.standardsApplied ? JSON.parse(b.standardsApplied) : [] } catch { standardsApplied = [] }
    try { esgAlignment = b.esgAlignment ? JSON.parse(b.esgAlignment) : null } catch { esgAlignment = null }
    return {
      category: b.category,
      categoryLabelAr: isEnergyCategory ? 'الطاقة المتجددة / كفاءة الطاقة' : 'استدامة المياه والري',
      categoryLabel: isEnergyCategory ? t('الطاقة المتجددة / كفاءة الطاقة', 'Renewable energy / energy efficiency') : t('استدامة المياه والري', 'Water sustainability & irrigation'),
      baselinePeriodMonths: b.baselinePeriodMonths,
      baselineCo2eTonsRaw: b.baselineCo2eTons,
      baselineCo2eTonsProRated: Math.round(baselineCo2eTonsProRated * 1000) / 1000,
      afterCo2eTons: Math.round(afterCo2eTons * 1000) / 1000,
      reductionTons: Math.round(reductionTons * 1000) / 1000,
      reductionPct: reductionPct !== null ? Math.round(reductionPct * 10) / 10 : null,
      totalEnergyKwh: b.totalEnergyKwh,
      totalWaterLiters: b.totalWaterLiters,
      waterIntensityPerSqm: b.waterIntensityPerSqm,
      emissionFactorValue: b.emissionFactorValue,
      emissionFactorSource: b.emissionFactorSource,
      emissionFactorVersion: b.emissionFactorVersion,
      methodologyVersion: b.methodologyVersion,
      standardsApplied,
      esgAlignment,
      dmrvLinkageNotes: b.dmrvLinkageNotes,
      createdAt: b.createdAt,
    }
  })

  // === Methodology provenance (Guardian-backed) ===
  // تجمع: المنهجية/النسخة السارية، مرجع Guardian، درجة الادعاء، وحالة تقادم كل عملية حساب
  // (stale إذا عُدّلت المنهجية أو تغيّر منطق Guardian بعد إجرائها).
  const carbonMethodology = await resolveMethodologyVersion(carbonMethodologyCode, report.periodEnd)
  // مشاريع الري الذكي تعتمد معادلة ميزان مائي خاصة بالمنصة (ليس لها سياسة مقابلة في Guardian)،
  // فلا تُقيَّم نسخها مقابل منهجية CDM ولا تُوسَم stale بسبب غياب بصمة Guardian.
  const guardianBackedRuns = calcRuns.filter((c) => c.runType !== 'water_savings')
  const staleness = await evaluateRunStaleness(
    guardianBackedRuns.map((c) => ({ id: c.id, periodStart: c.periodStart, methodologyHash: c.methodologyHash, methodologyVersionId: c.methodologyVersionId })),
    carbonMethodologyCode,
  )
  const staleById = new Map(staleness.map((x) => [x.runId, x]))
  const cachedEfs = Array.from(emissionFactorCache.values())
  const avoidedClaimGrade: 'methodology_compliant' | 'indicative' = 'indicative'
  const methodologyWarnings: string[] = []
  if (!isAfforestation) {
    methodologyWarnings.push(t('لا يوجد تقييم موثق للإضافية؛ نتائج تخفيض الانبعاثات تظل تقديرية حتى استكمال التقييم.', 'There is no documented additionality assessment; emission-reduction results remain indicative until it is completed.'))
  }
  if (!isAfforestation && (cachedEfs.length === 0 || cachedEfs.some((e) => !e.eff.isCombinedMargin))) {
    methodologyWarnings.push(
      t(
        'الكربون المُتجنَّب محسوب بمعامل شبكة متوسط (location-based) وليس Combined Margin وفق CDM Tool 07؛ ' +
          'الرقم مؤشر لجرد Scope 2 ولا يُقدَّم كتخفيض مطابق لـ AMS-I.D.',
        'Avoided carbon is calculated with an average (location-based) grid factor, not the Combined Margin per CDM Tool 07; ' +
          'the figure is an indicator for a Scope 2 inventory and is not presented as a reduction compliant with AMS-I.D.',
      ),
    )
  }
  if (isAfforestation) {
    methodologyWarnings.push(
      ...computeIndicativeTreeRemovals({ aliveTrees, years: treeYears, kgCo2PerTreePerYear: treeFactor, survivalIsMeasured: false }).warnings.map((w) =>
        lang === 'en' ? TREE_WARNING_EN[w] ?? w : w,
      ),
    )
  }
  const staleRuns = staleness.filter((x) => x.stale).length
  if (staleRuns > 0) {
    methodologyWarnings.push(t(`${staleRuns} من عمليات الحساب أُجريت بنسخة منهجية سابقة أو بلا نسخة موثّقة؛ أعد تشغيل الحساب لمطابقة النسخة الحالية.`, `${staleRuns} calculation run(s) used an earlier or undocumented methodology version; re-run the calculation to match the current version.`))
  }
  const methodology = {
    code: carbonMethodology.code,
    name: carbonMethodology.name,
    version: carbonMethodology.versionNumber,
    label: carbonMethodology.label,
    contentHash: carbonMethodology.contentHash,
    parameters: carbonMethodology.parameters,
    guardian: carbonMethodology.guardian,
    claimGrades: {
      co2Avoided: isAfforestation ? null : avoidedClaimGrade,
      co2Sequestered: isAfforestation ? ('indicative' as const) : null,
    },
    warnings: methodologyWarnings,
    staleRuns,
    // مؤشرات تُحسب بثوابت وليست مقيسة — يجب أن يعرضها التقرير كـ"تقديرية"
    customMethodologies: report.project.projectType === 'smart_irrigation'
      ? [{
          code: 'smart_irrigation_water_balance_v1',
          guardianBacked: false,
          note: t(
            'معادلة ميزان مائي خاصة بالمنصة (FAO-56/ISO 14046)؛ لا توجد سياسة مكافئة في Guardian Methodology Library. ' +
              'الجزء الكربوني (طاقة الضخ المُوفَّرة × معامل الشبكة) يمكن ربطه بـ CDM Tool 05 + Tool 07 في مرحلة لاحقة.',
            'Platform-specific water-balance equation (FAO-56/ISO 14046); there is no equivalent policy in the Guardian Methodology Library. ' +
              'The carbon part (pumping energy saved × grid factor) can be linked to CDM Tool 05 + Tool 07 at a later stage.',
          ),
        }]
      : [],
    estimatedKpis: [
      'energy.energyExported', 'energy.selfConsumption', 'water.waterSaved', 'water.waterConsumed',
      'economy.greenInvestment', 'dataQuality.accuracy', 'dataQuality.timeliness', 'attestation.auditCoveragePercent',
      t('summary.performanceRatio (5.5 kWh/kWp/day ثابتة)', 'summary.performanceRatio (fixed 5.5 kWh/kWp/day)'), t('summary.selfConsumed/exported (70/30 افتراضية)', 'summary.selfConsumed/exported (default 70/30)'),
    ],
  }

  // === ملخص الأثر البيئي (بسيط، للقارئ غير التقني) ===
  // الطاقة المُنتَجة من قراءات العدّاد ← أثرها البيئي بصيغة منهجية مرجعها Guardian. التفاصيل التقنية في `methodology`.
  const gfFirst = emissionFactorsUsed[0]
  const guardianBase = 'https://github.com/hashgraph/guardian/tree/' + (carbonMethodology.guardian.commit ?? 'main')
  const impactLines: Array<{ label: string; value: number; unit: string; estimate?: boolean }> = []
  if (isAfforestation) {
    impactLines.push(
      { label: t('أشجار مزروعة', 'Trees planted'), value: report.project.treeCount || 0, unit: t('شجرة', 'trees') },
      { label: t('إزالة الكربون المقدّرة (إجمالي منذ الزراعة)', 'Estimated carbon removal (cumulative since planting)'), value: Math.round(co2Sequestered / 10) / 100, unit: t('طن CO₂e', 'tCO₂e'), estimate: true },
    )
  } else if (report.project.projectType === 'smart_irrigation') {
    impactLines.push(
      { label: t('مياه الري المستخدمة', 'Irrigation water used'), value: Math.round(irrigationWaterUsedM3 * 100) / 100, unit: t('م³', 'm³') },
      { label: t('مياه موفَّرة', 'Water saved'), value: irrigationWaterSavedM3, unit: t('م³', 'm³') },
    )
  } else {
    impactLines.push(
      { label: t('الطاقة المُنتَجة', 'Energy generated'), value: Math.round(totalEnergy * 100) / 100, unit: 'kWh' },
      { label: t('الانبعاثات المتجنَّبة', 'Avoided emissions'), value: Math.round((totalCo2Avoided / 1000) * 100) / 100, unit: t('طن CO₂e', 'tCO₂e') },
    )
  }
  const impactSummary = {
    kind: isAfforestation ? 'afforestation' : report.project.projectType === 'smart_irrigation' ? 'irrigation' : 'energy',
    lines: impactLines,
    equivalents: isAfforestation || report.project.projectType === 'smart_irrigation'
      ? null
      : { trees: Math.round(treeEquivalent), carKm: Math.round(carKmAvoided) },
    // كيف حُسب الرقم، بجملة واحدة
    howCalculated: isAfforestation
      ? t('تقدير مبني على عدد الأشجار ومعدل امتصاص سنوي لكل شجرة (تقريبي، لا يعتمد على قياس الكتلة الحيوية).', 'An estimate based on the number of trees and an annual per-tree uptake rate (approximate; not based on biomass measurement).')
      : report.project.projectType === 'smart_irrigation'
        ? t('ميزان مائي مبني على قراءات عدّاد المياه ومجسّات الرطوبة (معادلة خاصة بالمنصة، لا يوجد مقابل لها في Guardian).', 'A water balance based on water-meter and soil-moisture readings (a platform-specific equation with no Guardian equivalent).')
        : t('الانبعاثات المتجنَّبة = الطاقة المُنتَجة × معامل انبعاثات الشبكة (صيغة CDM AMS-I.D كما في Guardian).', 'Avoided emissions = energy generated × grid emission factor (CDM AMS-I.D formula, as in Guardian).'),
    gridFactor: isAfforestation || report.project.projectType === 'smart_irrigation' || !gfFirst
      ? null
      : {
          kgCo2PerKwh: Math.round(blendedEmissionFactor * 10000) / 10000,
          basis: gfFirst.basis === 'combined_margin' ? 'Combined Margin (CDM Tool 07)' : t('متوسط انبعاثات الشبكة', 'Average grid emissions'),
          source: gfFirst.source,
          version: gfFirst.version,
        },
    reference: isAfforestation || report.project.projectType === 'smart_irrigation'
      ? null
      : {
          name: carbonMethodology.name,
          guardianPolicy: carbonMethodology.guardian.policy,
          url: `${guardianBase}/${encodeURI(carbonMethodology.guardian.sourcePath)}`,
        },
    // الغرض: إفصاح وتمويل أخضر. ليس رصيد كربون معتمدًا (لذلك لا يُشترط تقييم إضافية).
    purposeNote: t('أرقام للإفصاح البيئي والتمويل الأخضر محسوبة آليًا من قراءات موثّقة؛ ليست رصيد كربون معتمدًا.', 'Figures for environmental disclosure and green finance, computed automatically from attested readings; not a certified carbon credit.'),
  }

  // === ملخص ضابط التمويل الأخضر (مصدر واحد للـ PDF والتنزيل والواجهة) ===
  const validDays = new Set(validReadings.map((r) => new Date(r.measuredAt).toISOString().slice(0, 10)))
  const hashMismatches = allReadings.filter((r) => r.hashMatchStatus === 'mismatch').length
  const bankSummary = buildBankSummary({
    kind: impactSummary.kind as 'energy' | 'afforestation' | 'irrigation',
    project: {
      name: lang === 'ar' ? report.project.nameAr || report.project.name : report.project.name || report.project.nameAr || '',
      code: report.project.code,
      city: report.project.city,
      country: report.project.country,
      capacityKwp: report.project.capacityKwp,
      commissionedAt: report.project.commissionedAt,
      sponsorName: report.project.sponsorName,
      currency,
      hasOwnTariffs: !!(report.project.tariffRetail && report.project.tariffFeedIn),
      tariffRetail: tariffRetailUsed,
      tariffFeedIn: tariffFeedInUsed,
      devicesCount: (report.project.devices || []).length,
      treeCount: report.project.treeCount,
      plantedAreaM2: report.project.plantedAreaM2,
    },
    period: { start: report.periodStart, end: report.periodEnd },
    energy: {
      totalEnergyKwh: totalEnergy,
      specificYield,
      avoidedCo2Tons: totalCo2Avoided / 1000,
      savings: totalSavings,
      meterToNetFactor: Array.from(emissionFactorCache.values())[0]?.eff.meterToNetFactor ?? 1,
      gridFactorIsCombinedMargin: emissionFactorCache.size > 0 && Array.from(emissionFactorCache.values()).every((e) => e.eff.isCombinedMargin),
    },
    afforestation: isAfforestation ? { estimatedSequestrationTons: co2Sequestered / 1000, survivalIsDefault: afforestEst?.survivalIsDefault } : null,
    irrigation: isSmartIrrigation
      ? { waterUsedM3: irrigationWaterUsedM3, waterSavedM3: irrigationWaterSavedM3, waterSavedPct: irrigationWaterSavedPct }
      : null,
    impact: {
      equivalents: impactSummary.equivalents,
      howCalculated: impactSummary.howCalculated,
      gridFactor: impactSummary.gridFactor,
      reference: impactSummary.reference,
      purposeNote: impactSummary.purposeNote,
    },
    quality: {
      totalReadings: allReadings.length,
      validReadings: validReadings.length,
      suspect: suspectReadings.length,
      rejected: rejectedReadings.length,
      daysWithData: validDays.size,
      hashMismatches,
      onChainVerifiedPct: verifiedDataPercent,
      confirmedBatches: confirmedBatches.length,
    },
    funders: fundingAttribution.map((f) => ({
      funderName: f.funderName,
      funderNameAr: f.funderNameAr,
      fundingAmount: f.fundingAmount,
      projectTotalValue: f.projectTotalValue,
      attributionSharePct: f.attributionSharePct,
      attributableCo2AvoidedTons: f.attributableCo2AvoidedTons,
    })),
  }, lang)

  // === Governance / ESG & green-lending standards matrix ===
  // مصفوفة ثابتة تربط كل قسم من التقرير بالإطار/المعيار الذي يستند إليه، لتسهيل استخدام
  // التقرير كأساس لتقرير ESG منفصل أو كمستند داعم لطلب قرض أخضر لدى بنك/جهة تمويل.
  const standardsMatrix = [
    { section: t('الطاقة والانبعاثات (Scope 2 — جرد مؤسسي)', 'Energy & emissions (Scope 2 — corporate inventory)'), frameworks: ['GHG Protocol – Scope 2 (location-based)', 'ISO 14064-1', 'GRI 302: Energy', 'GRI 305: Emissions'] },
    { section: t('التخفيض على مستوى المشروع (Emission Reductions)', 'Project-level reductions (Emission Reductions)'), frameworks: ['CDM AMS-I.D (Guardian Methodology Library)', 'CDM Tool 07 – Combined Margin', 'ISO 14064-2'] },
    { section: t('نصيب الجهات الممولة من الأثر', 'Funders’ share of impact'), frameworks: ['PCAF Global GHG Accounting & Reporting Standard, Part A (Project Finance)'] },
    { section: t('المياه والري الذكي', 'Water & smart irrigation'), frameworks: ['ISO 14046 Water Footprint', 'FAO CROPWAT Guidelines', 'GRI 303: Water and Effluents'] },
    { section: t('التشجير والتنوع الحيوي', 'Afforestation & biodiversity'), frameworks: ['GHG Protocol – Land Use, Land-Use Change (LULUCF, indicative)', 'GRI 304: Biodiversity'] },
    { section: t('خط الأساس (Before-State)', 'Baseline (Before-State)'), frameworks: ['GHG Protocol – Baseline & Additionality Guidance', t('ISO 14046 (فئة المياه)', 'ISO 14046 (water category)')] },
    { section: t('التحقق والتوثيق', 'Verification & attestation'), frameworks: [t('Hedera Hashgraph DLT (سجل غير قابل للتعديل)', 'Hedera Hashgraph DLT (immutable ledger)'), t('Assurance principles أقرب لـ ISAE 3410 (Greenhouse Gas Assertions)', 'Assurance principles closest to ISAE 3410 (Greenhouse Gas Assertions)')] },
    { section: t('الحوكمة والإفصاح العام', 'Governance & public disclosure'), frameworks: [t('TCFD Recommendations (المقاييس والأهداف)', 'TCFD Recommendations (metrics and targets)'), 'SDG 7 / SDG 6 / SDG 13'] },
  ]

  // === Data provenance / traceability chain ===
  const attestedTxCount = allReadings.filter((r) => !!r.hederaTransactionId).length
  const hashMatchedCount = allReadings.filter((r) => r.hashMatchStatus === 'match').length
  const hashMismatchCount = allReadings.filter((r) => r.hashMatchStatus === 'mismatch').length
  const dataProvenance = {
    devices: (report.project as any).devices || [],
    primaryMeter: report.project.projectType === 'smart_irrigation'
      ? { label: t('عداد المياه الذكي', 'Smart water meter'), serial: report.project.waterMeterSerial, type: report.project.waterMeterType }
      : report.project.projectType === 'afforestation'
        ? { label: t('مستشعر IoT', 'IoT sensor'), serial: report.project.iotSensorSerial, type: report.project.iotSensorModel, protocol: report.project.iotProtocol, frequency: report.project.iotDataFrequency }
        : { label: t('الإنفرتر الرئيسي', 'Main inverter'), serial: report.project.inverterSerial, type: report.project.inverterType },
    ingestionPath: t('جهاز قياس ميداني → n8n (حساب Hash_08) → واجهة الإدخال /api/integrations → إعادة حساب canonicalPayloadHash داخل المنصة ومطابقته → تصنيف الجودة (qualityStatus) → تجميع في AttestationBatch → تثبيت على شبكة Hedera', 'Field metering device → n8n (Hash_08 computation) → ingestion API /api/integrations → canonicalPayloadHash recomputed and matched inside the platform → quality classification (qualityStatus) → grouped into an AttestationBatch → anchored on the Hedera network'),
    totalReadings: allReadings.length,
    readingsWithHederaTx: attestedTxCount,
    readingsHashMatched: hashMatchedCount,
    readingsHashMismatched: hashMismatchCount,
    hederaTopicId: report.project.hederaTopicId,
  }

  // === Detailed readings log (appendix) — filtered by user-selected readingsScope ===
  const READINGS_LOG_CAP = reportProfile.readingsLimit
  const mapReadingForLog = (r: (typeof allReadings)[number]) => ({
    measuredAt: r.measuredAt,
    value: Math.round(r.value * 1000) / 1000,
    unit: r.unit,
    metricType: r.metricType,
    qualityStatus: r.qualityStatus,
    validationStatus: r.validationStatus,
    hashMatchStatus: r.hashMatchStatus,
    hederaTransactionId: r.hederaTransactionId,
  })
  const scopedReadings = allReadings.filter((r) => {
    switch (reportProfile.readingsScope) {
      case 'valid_only':
        return verifiedStatuses.includes(r.qualityStatus)
      case 'flagged_only':
        return r.qualityStatus === 'suspect' || r.qualityStatus === 'rejected' || r.hashMatchStatus === 'mismatch'
      case 'attested_only':
        return !!r.hederaTransactionId
      default:
        return true
    }
  })
  const readingsLog = scopedReadings.slice(0, READINGS_LOG_CAP).map(mapReadingForLog)
  const readingsLogTruncated = scopedReadings.length > READINGS_LOG_CAP
  const readingsFull = scopedReadings.map(mapReadingForLog)
  const readingsFilterMeta = {
    scope: reportProfile.readingsScope,
    scopeLabel: reportProfile.readingsScopeLabel,
    matchedCount: scopedReadings.length,
    totalCount: allReadings.length,
    displayedCount: readingsLog.length,
  }

  // === كتالوج المؤشرات الديناميكي: يتكيّف مع نوع المشروع والبيانات المتوفرة ونوع التقرير ===
  const allKpiGroups = buildKpiCatalog({
    kind: impactSummary.kind as 'energy' | 'afforestation' | 'irrigation',
    currency,
    periodDays: Math.max(1, Math.round(days)),
    energy: impactSummary.kind === 'energy'
      ? {
          totalEnergyKwh: totalEnergy,
          capacityKwp: report.project.capacityKwp,
          avoidedCo2Tons: totalCo2Avoided / 1000,
          methodLabel: carbonMethodology.guardian.policy,
          gridFactor: impactSummary.gridFactor,
          treeEquivalent,
          carKm: carKmAvoided,
          savings: totalSavings,
          selfConsumptionSharePct: Math.round(ASSUMED_SELF_CONSUMPTION_SHARE * 100),
          projectValue: greenInvestment,
        }
      : undefined,
    afforestation: afforestEst
      ? {
          treesPlanted: report.project.treeCount || 0,
          plantedAreaM2: report.project.plantedAreaM2 ?? null,
          treeSpecies: report.project.treeSpecies ?? null,
          plantingDate: report.project.plantingDate ?? null,
          kgCo2PerTreePerYear: treeFactor,
          estimate: afforestEst,
        }
      : undefined,
    irrigation: isSmartIrrigation
      ? {
          waterUsedM3: irrigationWaterUsedM3,
          waterSavedM3: irrigationWaterSavedM3,
          waterSavedPct: irrigationWaterSavedPct,
          baselineM3: irrigationBaselineM3,
          avgSoilMoisturePct: irrigationAvgSoilMoisturePct,
          irrigatedAreaM2: report.project.irrigatedAreaM2 ?? null,
          waterTariffPerM3: report.project.waterTariffPerM3 ?? null,
          pumpEnergyKwhPerM3: report.project.pumpEnergyKwhPerM3 ?? null,
        }
      : undefined,
    quality: {
      validPct: bankSummary.confidence.validPct,
      coveragePct: bankSummary.confidence.coveragePct,
      suspect: suspectReadings.length,
      rejected: rejectedReadings.length,
      hashMismatches,
    },
    attestation: { onChainVerifiedPct: verifiedDataPercent, confirmedBatches: confirmedBatches.length },
  }, lang)

  // Strict adherence to reportProfile.kpiGroups: never silently fall back to allKpiGroups
  const allowedKpiGroupSet = new Set<KpiGroupKey>(reportProfile.kpiGroups)
  const kpiGroups = allKpiGroups.filter((g) => allowedKpiGroupSet.has(g.key as KpiGroupKey))

  const mappedCalculations = calcRuns.map((c) => ({
    id: c.id,
    type: c.runType,
    status: c.status,
    periodStart: c.periodStart,
    periodEnd: c.periodEnd,
    totalEnergyKwh: c.totalEnergyKwh,
    totalCo2AvoidedKg: c.totalCo2AvoidedKg,
    totalSavings: c.totalSavings,
    performanceRatio: c.performanceRatio,
    methodologyVersion: c.methodologyVersion,
    claimGrade: c.claimGrade ?? null,
    methodologyHash: c.methodologyHash ?? null,
    stale: c.runType === 'water_savings' ? false : (staleById.get(c.id)?.stale ?? true),
    staleReason: c.runType === 'water_savings' ? 'custom_not_guardian_backed' : (staleById.get(c.id)?.reason ?? 'legacy_unversioned'),
  }))

  // === Type-specific Executive Spotlight ===
  const r2 = (n: number) => Math.round(n * 100) / 100
  const latestPrRun = mappedCalculations.find((c) => c.performanceRatio != null)
  const avgDailyEnergy = dailyData.length > 0 ? totalEnergy / dailyData.length : 0
  const totalAttributedTons = fundingAttribution.reduce((s, f) => s + (f.attributableCo2AvoidedTons || 0), 0)
  const primaryBaseline = baselineComparisons[0]

  type SpotlightItem = { label: string; value: string; unit: string; tone?: 'accent' | 'info' | 'warn' | 'danger' }
  let typeSpotlight: { title: string; subtitle: string; items: SpotlightItem[] }

  switch (reportProfile.typeId) {
    case 'energy': {
      const items: SpotlightItem[] = isSmartIrrigation
        ? [
            { label: t('مياه الري المقيسة', 'Measured water used'), value: r2(irrigationWaterUsedM3).toLocaleString('en-US'), unit: t('م³', 'm³'), tone: 'accent' },
            { label: t('المياه الموفَّرة', 'Water saved'), value: r2(irrigationWaterSavedM3).toLocaleString('en-US'), unit: t('م³', 'm³'), tone: 'info' },
            { label: t('نسبة التوفير', 'Savings rate'), value: r2(irrigationWaterSavedPct).toFixed(1), unit: '%', tone: 'accent' },
            { label: t('الأجهزة المربوطة', 'Connected devices'), value: String(dataProvenance.devices.length), unit: t('جهاز', 'devices'), tone: 'info' },
          ]
        : [
            { label: t('الطاقة المُنتَجة', 'Energy generated'), value: r2(totalEnergy).toLocaleString('en-US'), unit: 'kWh', tone: 'accent' },
            { label: t('العائد النوعي', 'Specific yield'), value: r2(specificYield).toLocaleString('en-US'), unit: 'kWh/kWp', tone: 'info' },
            { label: t('عامل السعة', 'Capacity factor'), value: r2(capacityFactorPct).toFixed(2), unit: '%', tone: 'accent' },
            { label: t('متوسط الإنتاج اليومي', 'Avg daily energy'), value: r2(avgDailyEnergy).toLocaleString('en-US'), unit: t('kWh/يوم', 'kWh/day'), tone: 'info' },
          ]
      typeSpotlight = {
        title: t('مؤشرات التشغيل والطاقة المركّزة', 'Operational Generation Spotlight'),
        subtitle: t('ملخص الإنتاج والأصل التشغيلي خلال الفترة المحددة.', 'Production yield, capacity utilization, and operational meter throughput.'),
        items,
      }
      break
    }
    case 'carbon': {
      const co2Tons = isAfforestation ? co2Sequestered / 1000 : totalCo2Avoided / 1000
      typeSpotlight = {
        title: t('ملخص جرد الكربون وإسناد الممولين', 'Carbon Inventory & Attribution Spotlight'),
        subtitle: t('الأثر الكربوني، معامل الشبكة، وصافي الخفض مقابل خط الأساس.', 'Avoided/removed emissions, grid factor basis, baseline delta, and PCAF attribution.'),
        items: [
          {
            label: isAfforestation ? t('إزالة الكربون التقديرية', 'Estimated carbon removal') : t('الكربون المتجنَّب', 'Avoided emissions'),
            value: r2(co2Tons).toLocaleString('en-US'),
            unit: t('طن CO₂e', 'tCO₂e'),
            tone: 'accent',
          },
          {
            label: t('معامل الشبكة المعتمد', 'Grid emission factor'),
            value: blendedEmissionFactor > 0 ? blendedEmissionFactor.toFixed(4) : '—',
            unit: 'kgCO₂/kWh',
            tone: 'info',
          },
          {
            label: t('صافي خفض خط الأساس', 'Baseline net reduction'),
            value: primaryBaseline ? r2(primaryBaseline.reductionTons).toLocaleString('en-US') : '—',
            unit: primaryBaseline ? t('طن CO₂e', 'tCO₂e') : t('غير مسجل', 'N/A'),
            tone: 'accent',
          },
          {
            label: t('الحصة المُسنَدة للممولين', 'PCAF attributed impact'),
            value: r2(totalAttributedTons).toLocaleString('en-US'),
            unit: t('طن CO₂e', 'tCO₂e'),
            tone: 'info',
          },
        ],
      }
      break
    }
    case 'performance': {
      typeSpotlight = {
        title: t('تحليل الأداء والكفاءة الهندسية', 'Engineering Performance & Efficiency Spotlight'),
        subtitle: t('معامل الأداء (PR)، العائد النوعي، وسجل عمليات الحساب.', 'Performance Ratio runs, specific yield, capacity factor, and calculation currency.'),
        items: [
          {
            label: t('آخر معامل أداء (PR)', 'Latest Performance Ratio'),
            value: latestPrRun?.performanceRatio != null ? latestPrRun.performanceRatio.toFixed(2) : '—',
            unit: latestPrRun?.performanceRatio != null ? 'PR' : t('لا توجد عملية', 'No run'),
            tone: 'accent',
          },
          { label: t('العائد النوعي', 'Specific yield'), value: r2(specificYield).toLocaleString('en-US'), unit: 'kWh/kWp', tone: 'info' },
          { label: t('عامل السعة', 'Capacity factor'), value: r2(capacityFactorPct).toFixed(2), unit: '%', tone: 'accent' },
          {
            label: t('عمليات الحساب في الفترة', 'Calculation runs'),
            value: String(mappedCalculations.length),
            unit: staleRuns > 0 ? t(`(${staleRuns} قديمة)`, `(${staleRuns} stale)`) : t('محدّثة', 'current'),
            tone: staleRuns > 0 ? 'warn' : 'info',
          },
        ],
      }
      break
    }
    case 'quality': {
      typeSpotlight = {
        title: t('مؤشرات سلامة وجودة البيانات', 'Data Quality & Telemetry Audit Spotlight'),
        subtitle: t('تصنيف القراءات، الاستثناءات المستبعدة، وتطابق البصمات الرقمية.', 'Valid vs excluded readings, day coverage, and cryptographic hash integrity.'),
        items: [
          { label: t('نسبة القراءات الصالحة', 'Valid readings rate'), value: dataQualityRate.toFixed(1), unit: '%', tone: dataQualityRate >= 95 ? 'accent' : 'warn' },
          { label: t('قراءات مشبوهة', 'Suspect readings'), value: String(suspectReadings.length), unit: t('قراءة', 'readings'), tone: suspectReadings.length > 0 ? 'warn' : 'info' },
          { label: t('قراءات مرفوضة', 'Rejected readings'), value: String(rejectedReadings.length), unit: t('قراءة', 'readings'), tone: rejectedReadings.length > 0 ? 'danger' : 'info' },
          { label: t('تعارض البصمات (Hash)', 'Hash mismatches'), value: String(hashMismatches), unit: t('سجل', 'records'), tone: hashMismatches > 0 ? 'danger' : 'accent' },
        ],
      }
      break
    }
    case 'attestation': {
      typeSpotlight = {
        title: t('ملخص التوثيق على سجل Hedera', 'Hedera Distributed Ledger Spotlight'),
        subtitle: t('الدفعات المثبّتة، التغطية على السلسلة، ومعرّف الموضوع والشبكة.', 'Confirmed Hedera batches, on-chain reading coverage, and ledger provenance.'),
        items: [
          { label: t('دفعات مؤكدة على Hedera', 'Confirmed batches'), value: String(confirmedBatches.length), unit: t(`من ${attestationBatches.length}`, `of ${attestationBatches.length}`), tone: 'accent' },
          { label: t('نسبة التغطية الموثقة', 'On-chain coverage'), value: verifiedDataPercent.toFixed(1), unit: '%', tone: 'info' },
          { label: t('قراءات مرتبطة بـ Tx', 'Tx-linked readings'), value: String(attestedTxCount), unit: t('قراءة', 'readings'), tone: 'accent' },
          { label: t('شبكة Hedera', 'Hedera network'), value: hederaNetwork.toUpperCase(), unit: report.project.hederaTopicId || '—', tone: 'info' },
        ],
      }
      break
    }
    default: {
      // comprehensive / custom: summarize dynamically from enabled KPI groups
      const topItems: SpotlightItem[] = kpiGroups
        .flatMap((g) => g.items)
        .slice(0, 4)
        .map((it, idx) => ({
          label: it.label,
          value: it.value.toLocaleString('en-US', { maximumFractionDigits: it.decimals ?? 2 }),
          unit: it.unit,
          tone: idx % 2 === 0 ? ('accent' as const) : ('info' as const),
        }))
      typeSpotlight = {
        title: reportProfile.typeId === 'custom'
          ? t(`ملخص مخصّص: ${reportProfile.typeLabel}`, `Custom Summary: ${reportProfile.typeLabel}`)
          : t('الملخص التنفيذي الشامل', 'Comprehensive Executive Highlights'),
        subtitle: t(
          `يعرض أبرز ${topItems.length || 0} مؤشرات وفق اختياراتك (${reportProfile.sections.length} أقسام • ${kpiGroups.length} مجموعات مؤشرات).`,
          `Highlights top ${topItems.length || 0} metrics matching your selection (${reportProfile.sections.length} sections • ${kpiGroups.length} KPI groups).`,
        ),
        items: topItems.length > 0
          ? topItems
          : [
              { label: t('إجمالي القراءات', 'Total readings'), value: String(allReadings.length), unit: t('قراءة', 'readings'), tone: 'info' },
              { label: t('نسبة الجودة', 'Quality rate'), value: dataQualityRate.toFixed(1), unit: '%', tone: 'accent' },
            ],
      }
      break
    }
  }

  return {
    report,
    reportProfile,
    typeSpotlight,
    readingsFilterMeta,
    project: report.project,
    organization: (report.project as any).organization || null,
    fundingAttribution,
    baselineComparisons,
    standardsMatrix,
    dataProvenance,
    readingsLog,
    readingsLogTruncated,
    readingsFull,
    hederaNetwork,
    summary: {
      periodStart: report.periodStart,
      periodEnd: report.periodEnd,
      totalReadings: allReadings.length,
      validReadings: validReadings.length,
      suspectReadings: suspectReadings.length,
      rejectedReadings: rejectedReadings.length,
      includedInCalculations: readings.length,
      dataQualityRate,
      totalEnergy: Math.round(totalEnergy * 100) / 100,
      totalCo2Avoided: Math.round(totalCo2Avoided * 100) / 100,
      totalCo2AvoidedTons: Math.round((totalCo2Avoided / 1000) * 100) / 100,
      totalSavings: Math.round(totalSavings * 100) / 100,
      specificYield: Math.round(specificYield * 100) / 100,
      capacityFactor: Math.round(capacityFactorPct * 100) / 100,
      treeEquivalent: Math.round(treeEquivalent),
      carKmAvoided: Math.round(carKmAvoided),
      emissionFactor: Math.round(blendedEmissionFactor * 10000) / 10000,
      emissionFactorsUsed,
      capacityKwp: report.project.capacityKwp,
    },
    kpiGroups,
    allKpiGroups,
    dailyData,
    calculations: mappedCalculations,
    bankSummary,
    impactSummary,
    methodology,
    attestations,
    suspectReasons: suspectReadings.slice(0, 10).map((r) => ({
      measuredAt: r.measuredAt,
      value: r.value,
      reason: r.suspectReason,
    })),
  }
}

export type ReportData = NonNullable<Awaited<ReturnType<typeof generateReportData>>>
