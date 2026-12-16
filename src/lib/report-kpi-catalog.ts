// ============== كتالوج المؤشرات البيئية الديناميكي (Environmental KPI Catalog) ==============
//
// وحدة نقية تبني مجموعات المؤشرات حسب نوع المشروع وما يتوفر من بيانات:
//  - لا فئات فارغة ولا أصفار "غير منطبقة" (لا نفايات/تنوع حيوي لمشروع شمسي، ولا طاقة لمشروع تشجير).
//  - لا مؤشرات مكررة بأسماء مختلفة (كان الاكتمال والتحقق والتتبع وتغطية التدقيق رقمًا واحدًا).
//  - كل مؤشر بأساسه: مقيس / محسوب بمنهجية / مُسجَّل / تقديري.
//  - وحدات موحّدة (الكربون بالطن) ونتائج قابلة لإعادة التوليد: لا يدخل تاريخ اليوم في حساب فترة منتهية.

import { basisLabel, type Basis, type ProjectKind } from './report-bank-summary'
import { pick, type Locale } from './i18n'

export interface KpiItem {
  key: string
  label: string
  value: number
  unit: string
  basis: Basis
  /** تفسير قصير يظهر تحت المؤشر (مصدر المعامل، الافتراض...) */
  note?: string
  decimals?: number
}

export interface KpiGroup {
  key: string
  title: string
  note?: string
  items: KpiItem[]
}

const YEAR_MS = 365 * 24 * 60 * 60 * 1000
export const DEFAULT_SURVIVAL_RATE = 0.85

// ---------------- التشجير: حساب واحد يُستخدم في كل التقرير ----------------
export interface AfforestationEstimate {
  alive: number
  survivalUsed: number
  survivalIsDefault: boolean
  yearsToEnd: number
  yearsInPeriod: number
  /** كغ CO₂e — تراكمي منذ الزراعة حتى نهاية الفترة (أو اليوم إن لم تنتهِ الفترة) */
  cumulativeKg: number
  /** كغ CO₂e — خلال الفترة فقط */
  periodKg: number
  /** كغ CO₂e/سنة بالمعدل الحالي */
  annualKg: number
}

export function estimateAfforestation(i: {
  treeCount: number
  survivalTarget?: number | null
  plantingDate?: Date | string | null
  periodStart: Date
  periodEnd: Date
  kgCo2PerTreePerYear: number
  now?: Date
}): AfforestationEstimate {
  const survivalIsDefault = !i.survivalTarget
  const survivalUsed = i.survivalTarget || DEFAULT_SURVIVAL_RATE
  const alive = Math.round((i.treeCount || 0) * survivalUsed)
  // نهاية الحساب = نهاية الفترة (وليس اليوم) حتى يعطي التقرير نفس الرقم كلما أُعيد توليده.
  const asOf = Math.min(i.periodEnd.getTime(), (i.now ?? new Date()).getTime())
  const planting = i.plantingDate ? new Date(i.plantingDate).getTime() : null
  const yearsToEnd = planting ? Math.max(0, (asOf - planting) / YEAR_MS) : 0
  const yearsInPeriod = planting ? Math.max(0, (asOf - Math.max(planting, i.periodStart.getTime())) / YEAR_MS) : 0
  return {
    alive,
    survivalUsed,
    survivalIsDefault,
    yearsToEnd,
    yearsInPeriod,
    cumulativeKg: alive * i.kgCo2PerTreePerYear * yearsToEnd,
    periodKg: alive * i.kgCo2PerTreePerYear * yearsInPeriod,
    annualKg: alive * i.kgCo2PerTreePerYear,
  }
}

// ---------------- بناء المجموعات ----------------
export interface KpiCatalogInput {
  kind: ProjectKind
  currency: string
  periodDays: number
  energy?: {
    totalEnergyKwh: number
    capacityKwp: number | null
    avoidedCo2Tons: number
    methodLabel: string
    gridFactor: { kgCo2PerKwh: number; basis: string; source: string; version: string } | null
    treeEquivalent: number
    carKm: number
    savings: number
    selfConsumptionSharePct: number
    projectValue: number | null
  }
  afforestation?: {
    treesPlanted: number
    plantedAreaM2: number | null
    treeSpecies: string | null
    plantingDate: Date | string | null
    kgCo2PerTreePerYear: number
    estimate: AfforestationEstimate
  }
  irrigation?: {
    waterUsedM3: number
    waterSavedM3: number
    waterSavedPct: number
    baselineM3: number | null
    avgSoilMoisturePct: number | null
    irrigatedAreaM2: number | null
    waterTariffPerM3: number | null
    pumpEnergyKwhPerM3: number | null
  }
  quality: { validPct: number; coveragePct: number; suspect: number; rejected: number; hashMismatches: number }
  attestation: { onChainVerifiedPct: number; confirmedBatches: number }
}

const ok = (n: number | null | undefined): n is number => typeof n === 'number' && Number.isFinite(n)

export function buildKpiCatalog(i: KpiCatalogInput, lang: Locale = 'ar'): KpiGroup[] {
  const t = (ar: string, en: string) => pick(lang, ar, en)
  const tCo2 = t('طن CO₂e', 'tCO₂e')
  const m3 = t('م³', 'm³')
  const unitTree = t('شجرة', 'trees')
  const unitReading = t('قراءة', 'readings')
  const groups: KpiGroup[] = []
  const push = (g: KpiGroup) => {
    const items = g.items.filter((it) => ok(it.value))
    if (items.length > 0) groups.push({ ...g, items })
  }

  if (i.kind === 'energy' && i.energy) {
    const e = i.energy
    const cap = e.capacityKwp && e.capacityKwp > 0 ? e.capacityKwp : null
    push({
      key: 'energy',
      title: t('إنتاج الطاقة', 'Energy production'),
      items: [
        { key: 'capacity', label: t('القدرة المركّبة', 'Installed capacity'), value: cap as number, unit: 'kWp', basis: 'recorded' },
        { key: 'energy', label: t('الطاقة المُنتَجة', 'Energy generated'), value: e.totalEnergyKwh, unit: 'kWh', basis: 'measured', note: t('مجموع قراءات العدّاد المعتمدة', 'Sum of approved meter readings') },
        ...(cap
          ? [
              { key: 'yield', label: t('العائد النوعي', 'Specific yield'), value: e.totalEnergyKwh / cap, unit: 'kWh/kWp', basis: 'measured' as Basis, note: t('الطاقة ÷ القدرة المركّبة', 'Energy ÷ installed capacity') },
              {
                key: 'cf',
                label: t('عامل السعة', 'Capacity factor'),
                value: (e.totalEnergyKwh / (cap * i.periodDays * 24)) * 100,
                unit: '%',
                basis: 'measured' as Basis,
                note: t('الطاقة ÷ (القدرة × ساعات الفترة)', 'Energy ÷ (capacity × period hours)'),
              },
            ]
          : []),
      ],
    })
    push({
      key: 'carbon',
      title: t('الأثر الكربوني', 'Carbon impact'),
      items: [
        { key: 'avoided', label: t('الانبعاثات المتجنَّبة', 'Avoided emissions'), value: e.avoidedCo2Tons, unit: tCo2, basis: 'calculated', note: t(`الطاقة × معامل الشبكة — ${e.methodLabel} (Guardian)`, `Energy × grid factor — ${e.methodLabel} (Guardian)`) },
        ...(e.gridFactor
          ? [{ key: 'ef', label: t('معامل الشبكة المستخدم', 'Grid factor used'), value: e.gridFactor.kgCo2PerKwh, unit: 'kgCO₂/kWh', basis: 'recorded' as Basis, decimals: 4, note: `${e.gridFactor.basis} — ${e.gridFactor.source} (${e.gridFactor.version})` }]
          : []),
        { key: 'trees', label: t('أشجار مكافئة', 'Tree equivalent'), value: e.treeEquivalent, unit: t('شجرة/سنة', 'trees/year'), basis: 'calculated', decimals: 0, note: t('مكافئ توضيحي بعامل تحويل مرجعي', 'Illustrative equivalent using a reference conversion factor') },
        { key: 'km', label: t('كم سيارة متجنَّب', 'Car km avoided'), value: e.carKm, unit: 'km', basis: 'calculated', decimals: 0, note: t('مكافئ توضيحي بعامل تحويل مرجعي', 'Illustrative equivalent using a reference conversion factor') },
      ],
    })
    push({
      key: 'economy',
      title: t('الجدوى المالية', 'Financial viability'),
      items: [
        {
          key: 'savings',
          label: t('الوفر المالي', 'Financial savings'),
          value: e.savings,
          unit: i.currency,
          basis: 'estimate',
          note: t(`يفترض ${e.selfConsumptionSharePct}% استهلاكًا ذاتيًا والباقي تصديرًا`, `Assumes ${e.selfConsumptionSharePct}% self-consumption and the rest exported`),
        },
        ...(e.projectValue ? [{ key: 'value', label: t('قيمة المشروع', 'Project value'), value: e.projectValue, unit: i.currency, basis: 'recorded' as Basis, decimals: 0 }] : []),
      ],
    })
  }

  if (i.kind === 'afforestation' && i.afforestation) {
    const a = i.afforestation
    const ha = a.plantedAreaM2 && a.plantedAreaM2 > 0 ? a.plantedAreaM2 / 10_000 : null
    const est = a.estimate
    push({
      key: 'vegetation',
      title: t('الغطاء النباتي', 'Vegetation cover'),
      items: [
        { key: 'trees', label: t('أشجار مزروعة', 'Trees planted'), value: a.treesPlanted, unit: unitTree, basis: 'recorded', decimals: 0, note: a.treeSpecies ? t(`النوع: ${a.treeSpecies}`, `Species: ${a.treeSpecies}`) : undefined },
        { key: 'area', label: t('مساحة مزروعة', 'Area planted'), value: ha as number, unit: t('هكتار', 'ha'), basis: 'recorded' },
        ...(ha ? [{ key: 'density', label: t('كثافة الزراعة', 'Planting density'), value: a.treesPlanted / ha, unit: t('شجرة/هكتار', 'trees/ha'), basis: 'calculated' as Basis, decimals: 0 }] : []),
        {
          key: 'survival',
          label: t('نسبة البقاء المعتمدة', 'Survival rate used'),
          value: est.survivalUsed * 100,
          unit: '%',
          basis: est.survivalIsDefault ? 'estimate' : 'recorded',
          decimals: 1,
          note: est.survivalIsDefault ? t('افتراضية (85%) لعدم تسجيل نسبة للمشروع', 'Default (85%) because none is recorded for the project') : t('مستهدفة ومُسجَّلة، وليست مقيسة حقليًا', 'Targeted and recorded; not measured in the field'),
        },
        { key: 'alive', label: t('أشجار حيّة (تقديري)', 'Living trees (estimated)'), value: est.alive, unit: unitTree, basis: 'estimate', decimals: 0 },
      ],
    })
    const hasPlanting = !!a.plantingDate
    push({
      key: 'sequestration',
      title: t('إزالة الكربون (تقديرية)', 'Carbon removal (estimated)'),
      note: hasPlanting
        ? t(`تقدير بمعدل ${a.kgCo2PerTreePerYear} كغ CO₂/شجرة/سنة، وليس قياسًا للكتلة الحيوية؛ لا يطابق AR-ACM0003.`, `Estimated at ${a.kgCo2PerTreePerYear} kg CO₂/tree/year; not a biomass measurement and does not conform to AR-ACM0003.`)
        : t('تاريخ الزراعة غير مسجّل، فلا يمكن تقدير الإزالة.', 'Planting date is not recorded, so removal cannot be estimated.'),
      items: hasPlanting
        ? [
            { key: 'cum', label: t('إجمالي حتى نهاية الفترة', 'Cumulative to end of period'), value: est.cumulativeKg / 1000, unit: tCo2, basis: 'estimate' },
            { key: 'period', label: t('خلال الفترة', 'During the period'), value: est.periodKg / 1000, unit: tCo2, basis: 'estimate' },
            { key: 'annual', label: t('المعدل السنوي', 'Annual rate'), value: est.annualKg / 1000, unit: t('طن CO₂e/سنة', 'tCO₂e/year'), basis: 'estimate' },
          ]
        : [],
    })
  }

  if (i.kind === 'irrigation' && i.irrigation) {
    const w = i.irrigation
    const area = w.irrigatedAreaM2 && w.irrigatedAreaM2 > 0 ? w.irrigatedAreaM2 : null
    push({
      key: 'water',
      title: t('استهلاك المياه', 'Water consumption'),
      items: [
        { key: 'used', label: t('مياه الري المستخدمة', 'Irrigation water used'), value: w.waterUsedM3, unit: m3, basis: 'measured', note: t('من عدّاد المياه الذكي', 'From the smart water meter') },
        { key: 'baseline', label: t('استهلاك خط الأساس', 'Baseline consumption'), value: w.baselineM3 as number, unit: m3, basis: 'estimate', note: t('من ميزانية الري/المعدل المسجّل للمشروع', 'From the irrigation budget / recorded project rate') },
        { key: 'saved', label: t('مياه موفَّرة', 'Water saved'), value: w.waterSavedM3, unit: m3, basis: 'calculated', note: t('خط الأساس − المقيس', 'Baseline − measured') },
        { key: 'pct', label: t('نسبة التوفير', 'Savings rate'), value: w.waterSavedPct, unit: '%', basis: 'calculated', decimals: 1 },
        ...(area ? [{ key: 'intensity', label: t('كثافة الري', 'Irrigation intensity'), value: (w.waterUsedM3 * 1000) / (area * i.periodDays), unit: t('لتر/م²/يوم', 'L/m²/day'), basis: 'calculated' as Basis }] : []),
      ],
    })
    push({
      key: 'soil',
      title: t('رطوبة التربة', 'Soil moisture'),
      items: [{ key: 'moisture', label: t('متوسط رطوبة التربة', 'Average soil moisture'), value: w.avgSoilMoisturePct as number, unit: '%', basis: 'measured', decimals: 1, note: t('قراءات معتمدة فقط', 'Approved readings only') }],
    })
    push({
      key: 'irrigationEconomy',
      title: t('أثر التوفير', 'Savings impact'),
      note: t('يُحسب فقط من معاملات مسجّلة للمشروع (تعرفة المياه، طاقة الضخ لكل م³).', 'Calculated only from parameters recorded for the project (water tariff, pumping energy per m³).'),
      items: [
        ...(w.waterTariffPerM3 ? [{ key: 'cost', label: t('قيمة المياه الموفَّرة', 'Value of water saved'), value: w.waterSavedM3 * w.waterTariffPerM3, unit: i.currency, basis: 'calculated' as Basis }] : []),
        ...(w.pumpEnergyKwhPerM3 ? [{ key: 'pump', label: t('طاقة ضخ موفَّرة', 'Pumping energy saved'), value: w.waterSavedM3 * w.pumpEnergyKwhPerM3, unit: 'kWh', basis: 'calculated' as Basis }] : []),
      ],
    })
  }

  push({
    key: 'quality',
    title: t('جودة البيانات', 'Data quality'),
    items: [
      { key: 'valid', label: t('قراءات صالحة', 'Valid readings'), value: i.quality.validPct, unit: '%', basis: 'measured', decimals: 1 },
      { key: 'coverage', label: t('تغطية أيام الفترة', 'Period day coverage'), value: i.quality.coveragePct, unit: '%', basis: 'measured', decimals: 1 },
      { key: 'suspect', label: t('قراءات مشبوهة', 'Suspect readings'), value: i.quality.suspect, unit: unitReading, basis: 'measured', decimals: 0, note: t('مستبعدة من الحسابات', 'Excluded from calculations') },
      { key: 'rejected', label: t('قراءات مرفوضة', 'Rejected readings'), value: i.quality.rejected, unit: unitReading, basis: 'measured', decimals: 0, note: t('مستبعدة من الحسابات', 'Excluded from calculations') },
      { key: 'hash', label: t('عدم تطابق البصمات', 'Hash mismatches'), value: i.quality.hashMismatches, unit: unitReading, basis: 'measured', decimals: 0 },
    ],
  })
  push({
    key: 'attestation',
    title: t('التوثيق والتتبع', 'Attestation & traceability'),
    items: [
      { key: 'onchain', label: t('موثّقة على Hedera', 'Attested on Hedera'), value: i.attestation.onChainVerifiedPct, unit: '%', basis: 'measured', decimals: 1 },
      { key: 'batches', label: t('دفعات توثيق مؤكدة', 'Confirmed attestation batches'), value: i.attestation.confirmedBatches, unit: t('دفعة', 'batches'), basis: 'measured', decimals: 0 },
    ],
  })
  return groups
}

// ---------------- العرض ----------------
const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))

export const fmtKpi = (it: KpiItem) =>
  it.value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: it.decimals ?? 2 })

export function renderKpiCatalogHtml(
  groups: KpiGroup[],
  lang: Locale = 'ar',
  accentColor = '#16a34a',
): string {
  const body = groups
    .map(
      (g) => `
  <div class="kc-group">
    <h3>${esc(g.title)}</h3>
    ${g.note ? `<p class="kc-gnote">${esc(g.note)}</p>` : ''}
    <div class="kc-grid">
      ${g.items
        .map(
          (it) => `<div class="kc-card"><div class="kc-l">${esc(it.label)}</div><div class="kc-v">${fmtKpi(it)}</div><div class="kc-u">${esc(it.unit)}</div><span class="kc-chip kc-${it.basis}">${basisLabel(it.basis, lang)}</span>${it.note ? `<div class="kc-n">${esc(it.note)}</div>` : ''}</div>`,
        )
        .join('')}
    </div>
  </div>`,
    )
    .join('')
  return `
<div class="kc">
<style>
  .kc h3 { margin:12px 0 6px; font-size:12px; color:${accentColor}; }
  .kc-gnote { margin:0 0 6px; font-size:9.5px; color:#92400e; }
  .kc-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(125px,1fr)); gap:8px; }
  .kc-card { background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:8px 6px; text-align:center; }
  .kc-l { font-size:9.5px; color:#64748b; } .kc-v { font-size:16px; font-weight:700; color:${accentColor}; } .kc-u { font-size:9px; color:#64748b; }
  .kc-n { font-size:8px; color:#94a3b8; margin-top:3px; line-height:1.4; }
  .kc-chip { display:inline-block; margin-top:3px; font-size:8px; padding:1px 6px; border-radius:10px; }
  .kc-measured { background:#dcfce7; color:#166534; } .kc-calculated { background:#cffafe; color:#155e75; }
  .kc-recorded { background:#e0e7ff; color:#3730a3; } .kc-estimate { background:#fef3c7; color:#92400e; }
</style>${body}
</div>`
}

const csvCell = (v: unknown) => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function kpiGroupsToCsvRows(groups: KpiGroup[], lang: Locale = 'ar'): string[] {
  const rows = [pick(lang, 'الفئة,المؤشر,القيمة,الوحدة,الأساس', 'Category,Indicator,Value,Unit,Basis')]
  for (const g of groups) {
    for (const it of g.items) {
      rows.push([g.title, it.label, it.value.toFixed(it.decimals ?? 2), it.unit, basisLabel(it.basis, lang)].map(csvCell).join(','))
    }
  }
  return rows
}
