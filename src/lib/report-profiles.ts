import { pick, type Locale } from '@/lib/i18n'

export type ReportTypeId =
  | 'comprehensive'
  | 'energy'
  | 'carbon'
  | 'performance'
  | 'quality'
  | 'attestation'
  | 'custom'

export type ReportSectionKey =
  | 'bankSummary'
  | 'boundaries'
  | 'kpiCatalog'
  | 'dailyChart'
  | 'dataQuality'
  | 'baselineComparison'
  | 'projectInfo'
  | 'methodology'
  | 'dataProvenance'
  | 'fundingAttribution'
  | 'attestations'
  | 'suspectReadings'
  | 'standardsMatrix'
  | 'appendixFormulas'
  | 'appendixFactors'
  | 'readingsLog'
  | 'assurance'

export type KpiGroupKey =
  | 'energy'
  | 'carbon'
  | 'economy'
  | 'vegetation'
  | 'sequestration'
  | 'water'
  | 'soil'
  | 'irrigationEconomy'
  | 'quality'
  | 'attestation'

export type ReadingsScope = 'all' | 'valid_only' | 'flagged_only' | 'attested_only'

export interface AccentPaletteOption {
  id: string
  hex: string
  gradient: string
  labelAr: string
  labelEn: string
}

export const REPORT_ACCENT_PALETTE: AccentPaletteOption[] = [
  {
    id: 'emerald',
    hex: '#15803d',
    gradient: 'linear-gradient(135deg, #15803d, #0f766e)',
    labelAr: 'أخضر مستدام',
    labelEn: 'Eco Emerald',
  },
  {
    id: 'ocean',
    hex: '#0284c7',
    gradient: 'linear-gradient(135deg, #047857, #0284c7)',
    labelAr: 'أزرق طاقة',
    labelEn: 'Solar Ocean',
  },
  {
    id: 'teal',
    hex: '#0d9488',
    gradient: 'linear-gradient(135deg, #166534, #0d9488)',
    labelAr: 'فيروزي كربون',
    labelEn: 'Carbon Teal',
  },
  {
    id: 'cobalt',
    hex: '#1d4ed8',
    gradient: 'linear-gradient(135deg, #0f766e, #1d4ed8)',
    labelAr: 'أزرق هندسي',
    labelEn: 'Engineering Blue',
  },
  {
    id: 'slate',
    hex: '#334155',
    gradient: 'linear-gradient(135deg, #0369a1, #334155)',
    labelAr: 'رمادي تدقيق',
    labelEn: 'Audit Slate',
  },
  {
    id: 'indigo',
    hex: '#4338ca',
    gradient: 'linear-gradient(135deg, #065f46, #312e81)',
    labelAr: 'نيلي Hedera',
    labelEn: 'Hedera Indigo',
  },
  {
    id: 'cyan',
    hex: '#0891b2',
    gradient: 'linear-gradient(135deg, #1d7347, #0891b2)',
    labelAr: 'سماوي مخصص',
    labelEn: 'Custom Cyan',
  },
]

const VALID_ACCENT_BY_HEX = new Map(REPORT_ACCENT_PALETTE.map((a) => [a.hex.toLowerCase(), a]))

export interface ReportCustomConfig {
  customTypeName?: string
  audienceLabel?: string
  focusNotes?: string
  accentColor?: string
  readingsScope: ReadingsScope
  sections: ReportSectionKey[]
  kpiGroups: KpiGroupKey[]
  readingsLimit: number
  includeDailyTable: boolean
  includeCalculations: boolean
  includeEquivalents: boolean
}

export interface ReportSectionMeta {
  key: ReportSectionKey
  labelAr: string
  labelEn: string
}

export interface KpiGroupMeta {
  key: KpiGroupKey
  labelAr: string
  labelEn: string
}

export interface ReadingsScopeMeta {
  key: ReadingsScope
  labelAr: string
  labelEn: string
}

export const READINGS_SCOPE_OPTIONS: ReadingsScopeMeta[] = [
  { key: 'all', labelAr: 'كل القراءات في الفترة', labelEn: 'All readings in period' },
  { key: 'valid_only', labelAr: 'القراءات المعتمدة فقط', labelEn: 'Valid readings only' },
  { key: 'flagged_only', labelAr: 'المشبوهة والمرفوضة وتعارض Hash', labelEn: 'Flagged / suspect / hash mismatch' },
  { key: 'attested_only', labelAr: 'الموثّقة على Hedera فقط', labelEn: 'Hedera-attested readings only' },
]

export interface ReportTypePreset {
  id: ReportTypeId
  labelAr: string
  labelEn: string
  headingAr: string
  headingEn: string
  descriptionAr: string
  descriptionEn: string
  classificationAr: string
  classificationEn: string
  defaultAudienceAr: string
  defaultAudienceEn: string
  suggestedTitleAr: string
  suggestedTitleEn: string
  accentColor: string
  headerGradient: string
  defaultReadingsScope: ReadingsScope
  defaultSections: ReportSectionKey[]
  defaultKpiGroups: KpiGroupKey[]
  defaultReadingsLimit: number
  defaultIncludeDailyTable: boolean
  defaultIncludeCalculations: boolean
  defaultIncludeEquivalents: boolean
}

export const ALL_REPORT_SECTIONS: ReportSectionMeta[] = [
  { key: 'bankSummary', labelAr: 'ملخص التمويل الأخضر', labelEn: 'Green Finance Summary' },
  { key: 'boundaries', labelAr: 'نطاق التقرير والحدود', labelEn: 'Scope & Boundaries' },
  { key: 'kpiCatalog', labelAr: 'الحسابات البيئية (KPIs)', labelEn: 'Environmental KPI Catalog' },
  { key: 'dailyChart', labelAr: 'منحنى الإنتاج اليومي', labelEn: 'Daily Production Trend' },
  { key: 'dataQuality', labelAr: 'جودة وسلامة البيانات', labelEn: 'Data Quality' },
  { key: 'baselineComparison', labelAr: 'مقارنة خط الأساس (قبل/بعد)', labelEn: 'Baseline (Before vs After)' },
  { key: 'projectInfo', labelAr: 'معلومات المشروع والأجهزة', labelEn: 'Project Information' },
  { key: 'methodology', labelAr: 'المنهجية ومرجع Guardian', labelEn: 'Methodology & Guardian' },
  { key: 'dataProvenance', labelAr: 'سلسلة تتبع البيانات والأجهزة', labelEn: 'Data Provenance & Devices' },
  { key: 'fundingAttribution', labelAr: 'نصيب الممولين (PCAF)', labelEn: 'Funder Attribution (PCAF)' },
  { key: 'attestations', labelAr: 'توثيقات Hedera ورموز QR', labelEn: 'Hedera Attestations & QR' },
  { key: 'suspectReadings', labelAr: 'القراءات المشبوهة', labelEn: 'Suspect Readings' },
  { key: 'standardsMatrix', labelAr: 'التوافق مع معايير ESG', labelEn: 'ESG Standards Matrix' },
  { key: 'appendixFormulas', labelAr: 'ملحق الصيغ الرياضية', labelEn: 'Appendix: Formulas' },
  { key: 'appendixFactors', labelAr: 'ملحق معاملات الانبعاث', labelEn: 'Appendix: Emission Factors' },
  { key: 'readingsLog', labelAr: 'سجل القراءات التفصيلي', labelEn: 'Detailed Readings Log' },
  { key: 'assurance', labelAr: 'بيان التوكيد والمصطلحات', labelEn: 'Assurance & Glossary' },
]

export const ALL_KPI_GROUPS: KpiGroupMeta[] = [
  { key: 'energy', labelAr: 'إنتاج الطاقة', labelEn: 'Energy production' },
  { key: 'carbon', labelAr: 'الأثر الكربوني', labelEn: 'Carbon impact' },
  { key: 'economy', labelAr: 'الجدوى المالية', labelEn: 'Financial viability' },
  { key: 'vegetation', labelAr: 'الغطاء النباتي', labelEn: 'Vegetation cover' },
  { key: 'sequestration', labelAr: 'إزالة الكربون (تشجير)', labelEn: 'Carbon removal' },
  { key: 'water', labelAr: 'استهلاك وتوفير المياه', labelEn: 'Water consumption' },
  { key: 'soil', labelAr: 'رطوبة التربة', labelEn: 'Soil moisture' },
  { key: 'irrigationEconomy', labelAr: 'أثر توفير المياه', labelEn: 'Water savings impact' },
  { key: 'quality', labelAr: 'جودة البيانات', labelEn: 'Data quality' },
  { key: 'attestation', labelAr: 'التوثيق والتتبع', labelEn: 'Attestation & traceability' },
]

const ALL_SECTION_KEYS = ALL_REPORT_SECTIONS.map((s) => s.key)
const ALL_KPI_GROUP_KEYS = ALL_KPI_GROUPS.map((g) => g.key)
const VALID_READINGS_SCOPES = new Set<ReadingsScope>(['all', 'valid_only', 'flagged_only', 'attested_only'])

export const REPORT_TYPE_PRESETS: Record<ReportTypeId, ReportTypePreset> = {
  comprehensive: {
    id: 'comprehensive',
    labelAr: 'شامل (ESG & dMRV)',
    labelEn: 'Comprehensive (ESG & dMRV)',
    headingAr: 'تقرير الأداء البيئي الشامل',
    headingEn: 'Comprehensive Environmental Performance Report',
    descriptionAr: 'تغطية كاملة للتمويل الأخضر، الطاقة، الكربون، خط الأساس، جودة البيانات، وتوثيق Hedera.',
    descriptionEn: 'Full coverage of green finance, energy, carbon, baseline, data quality, and Hedera attestation.',
    classificationAr: 'تقرير شامل للتمويل الأخضر وملفات الإفصاح المؤسسي ESG',
    classificationEn: 'Comprehensive green finance & corporate ESG disclosure report',
    defaultAudienceAr: 'الإدارة التنفيذية والتمويل الأخضر',
    defaultAudienceEn: 'Executive Leadership & Green Finance',
    suggestedTitleAr: 'تقرير الأداء البيئي الشامل',
    suggestedTitleEn: 'Comprehensive ESG & dMRV Report',
    accentColor: '#15803d',
    headerGradient: 'linear-gradient(135deg, #15803d, #0f766e)',
    defaultReadingsScope: 'all',
    defaultSections: ALL_SECTION_KEYS,
    defaultKpiGroups: ALL_KPI_GROUP_KEYS,
    defaultReadingsLimit: 60,
    defaultIncludeDailyTable: false,
    defaultIncludeCalculations: true,
    defaultIncludeEquivalents: true,
  },
  energy: {
    id: 'energy',
    labelAr: 'الطاقة والإنتاج التشغيلي',
    labelEn: 'Energy & Generation',
    headingAr: 'تقرير الطاقة والإنتاج التشغيلي',
    headingEn: 'Energy & Operational Generation Report',
    descriptionAr: 'يركز على الطاقة المُنتَجة (kWh)، العائد النوعي، عامل السعة، الإنتاج اليومي، وحالة المحولات والعدادات.',
    descriptionEn: 'Focuses on energy generated (kWh), specific yield, capacity factor, daily curve, and device telemetry.',
    classificationAr: 'تقرير تشغيلي لأداء توليد الطاقة المتجددة وإدارة الأصول',
    classificationEn: 'Operational renewable energy generation & asset telemetry report',
    defaultAudienceAr: 'فريق التشغيل والصيانة (O&M)',
    defaultAudienceEn: 'Operations & Asset Maintenance (O&M)',
    suggestedTitleAr: 'تقرير الطاقة والإنتاج التشغيلي',
    suggestedTitleEn: 'Energy & Generation Operational Report',
    accentColor: '#0284c7',
    headerGradient: 'linear-gradient(135deg, #047857, #0284c7)',
    defaultReadingsScope: 'valid_only',
    defaultSections: [
      'boundaries',
      'kpiCatalog',
      'dailyChart',
      'projectInfo',
      'dataProvenance',
      'readingsLog',
    ],
    defaultKpiGroups: ['energy', 'economy', 'water', 'soil', 'irrigationEconomy'],
    defaultReadingsLimit: 60,
    defaultIncludeDailyTable: true,
    defaultIncludeCalculations: false,
    defaultIncludeEquivalents: false,
  },
  carbon: {
    id: 'carbon',
    labelAr: 'الكربون والانبعاثات المتجنّبة',
    labelEn: 'Carbon & Avoided Emissions',
    headingAr: 'تقرير الكربون والانبعاثات المتجنّبة',
    headingEn: 'Carbon & Avoided Emissions Report',
    descriptionAr: 'يركز على الانبعاثات المتجنّبة/المُزالة، مقارنة خط الأساس (قبل/بعد)، معاملات الشبكة، وإسناد الممولين PCAF.',
    descriptionEn: 'Focuses on avoided/sequestered CO₂e, before/after baseline, grid factors, and PCAF funder attribution.',
    classificationAr: 'تقرير جرد الانبعاثات وإسناد الأثر الكربوني وفق GHG Protocol وPCAF',
    classificationEn: 'Carbon inventory & impact attribution report per GHG Protocol & PCAF',
    defaultAudienceAr: 'جهات التمويل والإفصاح الكربوني (PCAF / GHG)',
    defaultAudienceEn: 'Climate Finance & Carbon Disclosure (PCAF / GHG)',
    suggestedTitleAr: 'تقرير الكربون والانبعاثات المتجنّبة',
    suggestedTitleEn: 'Carbon & Avoided Emissions Inventory Report',
    accentColor: '#0d9488',
    headerGradient: 'linear-gradient(135deg, #166534, #0d9488)',
    defaultReadingsScope: 'valid_only',
    defaultSections: [
      'bankSummary',
      'boundaries',
      'kpiCatalog',
      'baselineComparison',
      'methodology',
      'fundingAttribution',
      'standardsMatrix',
      'appendixFormulas',
      'appendixFactors',
    ],
    defaultKpiGroups: ['carbon', 'sequestration', 'vegetation'],
    defaultReadingsLimit: 30,
    defaultIncludeDailyTable: false,
    defaultIncludeCalculations: false,
    defaultIncludeEquivalents: true,
  },
  performance: {
    id: 'performance',
    labelAr: 'الأداء والكفاءة',
    labelEn: 'Performance & Efficiency',
    headingAr: 'تقرير الأداء والكفاءة التشغيلية',
    headingEn: 'Operational Performance & Efficiency Report',
    descriptionAr: 'يحلل مؤشرات الكفاءة، عمليات الحساب الدورية، العائد النوعي، الاتجاه اليومي، ومواصفات المحطة.',
    descriptionEn: 'Analyzes efficiency ratios, calculation runs, specific yield, daily trend, and site technical specs.',
    classificationAr: 'تقرير تحليل الكفاءة التشغيلية ومؤشرات الأداء الهندسي للموقع',
    classificationEn: 'Site engineering efficiency & operational KPI analysis report',
    defaultAudienceAr: 'الفريق الهندسي ومراقبة الأداء',
    defaultAudienceEn: 'Engineering & Performance Assurance Team',
    suggestedTitleAr: 'تقرير الأداء والكفاءة الهندسية',
    suggestedTitleEn: 'Performance Ratio & Engineering Efficiency Report',
    accentColor: '#1d4ed8',
    headerGradient: 'linear-gradient(135deg, #0f766e, #1d4ed8)',
    defaultReadingsScope: 'valid_only',
    defaultSections: [
      'boundaries',
      'kpiCatalog',
      'dailyChart',
      'baselineComparison',
      'projectInfo',
      'methodology',
      'appendixFormulas',
    ],
    defaultKpiGroups: ['energy', 'economy', 'water', 'irrigationEconomy', 'quality'],
    defaultReadingsLimit: 30,
    defaultIncludeDailyTable: true,
    defaultIncludeCalculations: true,
    defaultIncludeEquivalents: false,
  },
  quality: {
    id: 'quality',
    labelAr: 'جودة البيانات والتدقيق',
    labelEn: 'Data Quality & Audit',
    headingAr: 'تقرير جودة البيانات والتدقيق الرقمي',
    headingEn: 'Data Quality & Digital Audit Report',
    descriptionAr: 'يركز على القراءات الصحيحة والمشبوهة والمرفوضة، مطابقة البصمات (Hash)، سلسلة التتبع، وسجل القراءات الكامل.',
    descriptionEn: 'Focuses on valid/suspect/rejected readings, hash verification, data provenance, and audit reading logs.',
    classificationAr: 'تقرير تدقيق سلامة البيانات وموثوقية القياس الميداني',
    classificationEn: 'Data integrity audit & field telemetry verification report',
    defaultAudienceAr: 'المراجع الداخلي ومدقق جودة القياس',
    defaultAudienceEn: 'Internal Audit & Telemetry Quality Assurance',
    suggestedTitleAr: 'تقرير جودة البيانات والتدقيق الرقمي',
    suggestedTitleEn: 'Data Quality & Telemetry Audit Report',
    accentColor: '#334155',
    headerGradient: 'linear-gradient(135deg, #0369a1, #334155)',
    defaultReadingsScope: 'flagged_only',
    defaultSections: [
      'boundaries',
      'kpiCatalog',
      'dataQuality',
      'suspectReadings',
      'dataProvenance',
      'readingsLog',
      'assurance',
    ],
    defaultKpiGroups: ['quality', 'attestation'],
    defaultReadingsLimit: 120,
    defaultIncludeDailyTable: false,
    defaultIncludeCalculations: false,
    defaultIncludeEquivalents: false,
  },
  attestation: {
    id: 'attestation',
    labelAr: 'التوثيق على Hedera',
    labelEn: 'Hedera Attestation',
    headingAr: 'تقرير التوثيق والتحقق على Hedera',
    headingEn: 'Hedera Attestation & Verification Report',
    descriptionAr: 'يعرض دفعات التوثيق المسجّلة على شبكة Hedera، أرقام المعاملات، رموز QR، وحالة الأهلية والمطابقة.',
    descriptionEn: 'Displays anchored Hedera batches, transaction IDs, HashScan QR codes, and eligibility checks.',
    classificationAr: 'تقرير إثبات البيانات غير القابل للتعديل على سجل Hedera الموزّع',
    classificationEn: 'Immutable distributed ledger proof report on Hedera network',
    defaultAudienceAr: 'المدقق الخارجي وأطراف التحقق المستقل',
    defaultAudienceEn: 'External Verifier & Third-Party Assurance',
    suggestedTitleAr: 'تقرير التوثيق والتحقق على Hedera',
    suggestedTitleEn: 'Hedera Attestation & Ledger Proof Report',
    accentColor: '#4338ca',
    headerGradient: 'linear-gradient(135deg, #065f46, #312e81)',
    defaultReadingsScope: 'attested_only',
    defaultSections: [
      'boundaries',
      'kpiCatalog',
      'attestations',
      'dataProvenance',
      'standardsMatrix',
      'readingsLog',
      'assurance',
    ],
    defaultKpiGroups: ['attestation', 'quality', 'carbon'],
    defaultReadingsLimit: 60,
    defaultIncludeDailyTable: false,
    defaultIncludeCalculations: false,
    defaultIncludeEquivalents: false,
  },
  custom: {
    id: 'custom',
    labelAr: 'تقرير مخصص',
    labelEn: 'Custom Report',
    headingAr: 'تقرير بيئي مخصص',
    headingEn: 'Custom Environmental Report',
    descriptionAr: 'اختر الأقسام والمؤشرات والتفاصيل التي تناسب احتياجك مع إمكانية تسمية نوع التقرير وتخصيص ملاحظاته ولونه ونطاق قراءاته.',
    descriptionEn: 'Choose exact sections, KPI categories, theme, readings filter, and audit depth tailored to your reporting need.',
    classificationAr: 'تقرير مخصص مُعدّ حسب مدخلات واختيارات المستخدم',
    classificationEn: 'Custom report tailored by user inputs and selected modules',
    defaultAudienceAr: 'مُخصّص حسب الجهة المستفيدة',
    defaultAudienceEn: 'Tailored to target stakeholder',
    suggestedTitleAr: 'تقرير بيئي مخصص',
    suggestedTitleEn: 'Custom Environmental Report',
    accentColor: '#0891b2',
    headerGradient: 'linear-gradient(135deg, #1d7347, #0891b2)',
    defaultReadingsScope: 'all',
    defaultSections: [
      'bankSummary',
      'kpiCatalog',
      'dailyChart',
      'dataQuality',
      'projectInfo',
      'attestations',
    ],
    defaultKpiGroups: ['energy', 'carbon', 'quality', 'attestation'],
    defaultReadingsLimit: 60,
    defaultIncludeDailyTable: false,
    defaultIncludeCalculations: true,
    defaultIncludeEquivalents: true,
  },
}

const VALID_SECTION_SET = new Set<ReportSectionKey>(ALL_SECTION_KEYS)
const VALID_KPI_SET = new Set<KpiGroupKey>(ALL_KPI_GROUP_KEYS)

export function normalizeReportType(rawType?: string | null): ReportTypeId {
  if (!rawType) return 'comprehensive'
  const lower = rawType.trim().toLowerCase()
  if (lower in REPORT_TYPE_PRESETS) return lower as ReportTypeId
  if (lower === 'availability' || lower === 'incidents') return 'quality'
  return 'custom'
}

export function getPresetForReportType(rawType?: string | null): ReportTypePreset {
  return REPORT_TYPE_PRESETS[normalizeReportType(rawType)]
}

export function getReportTypeLabel(
  rawType: string | null | undefined,
  lang: Locale,
  customTypeName?: string | null,
): string {
  if (customTypeName && customTypeName.trim()) return customTypeName.trim()
  const preset = getPresetForReportType(rawType)
  return lang === 'ar' ? preset.labelAr : preset.labelEn
}

export function getReadingsScopeLabel(scope: ReadingsScope, lang: Locale): string {
  const found = READINGS_SCOPE_OPTIONS.find((o) => o.key === scope) || READINGS_SCOPE_OPTIONS[0]
  return lang === 'ar' ? found.labelAr : found.labelEn
}

export function defaultConfigForType(rawType?: string | null): ReportCustomConfig {
  const preset = getPresetForReportType(rawType)
  return {
    customTypeName: '',
    audienceLabel: '',
    focusNotes: '',
    accentColor: preset.accentColor,
    readingsScope: preset.defaultReadingsScope,
    sections: [...preset.defaultSections],
    kpiGroups: [...preset.defaultKpiGroups],
    readingsLimit: preset.defaultReadingsLimit,
    includeDailyTable: preset.defaultIncludeDailyTable,
    includeCalculations: preset.defaultIncludeCalculations,
    includeEquivalents: preset.defaultIncludeEquivalents,
  }
}

function sameStringSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  const setB = new Set(b)
  return a.every((item) => setB.has(item))
}

export function sanitizeReportCustomConfig(
  rawType: string | null | undefined,
  input: unknown,
): ReportCustomConfig {
  const fallback = defaultConfigForType(rawType)
  if (!input || typeof input !== 'object') return fallback

  const obj = input as Record<string, unknown>
  const sectionsRaw = Array.isArray(obj.sections)
    ? obj.sections.filter((s): s is ReportSectionKey => typeof s === 'string' && VALID_SECTION_SET.has(s as ReportSectionKey))
    : null
  const kpiRaw = Array.isArray(obj.kpiGroups)
    ? obj.kpiGroups.filter((g): g is KpiGroupKey => typeof g === 'string' && VALID_KPI_SET.has(g as KpiGroupKey))
    : null

  const limitNum = typeof obj.readingsLimit === 'number' ? Math.round(obj.readingsLimit) : fallback.readingsLimit
  const readingsLimit = Number.isFinite(limitNum) ? Math.min(200, Math.max(10, limitNum)) : fallback.readingsLimit

  const customTypeName =
    typeof obj.customTypeName === 'string' ? obj.customTypeName.trim().slice(0, 80) : ''
  const audienceLabel =
    typeof obj.audienceLabel === 'string' ? obj.audienceLabel.trim().slice(0, 80) : ''
  const focusNotes =
    typeof obj.focusNotes === 'string' ? obj.focusNotes.trim().slice(0, 800) : ''

  const rawAccent = typeof obj.accentColor === 'string' ? obj.accentColor.trim().toLowerCase() : ''
  const matchedAccent = VALID_ACCENT_BY_HEX.get(rawAccent)

  const rawScope = typeof obj.readingsScope === 'string' ? obj.readingsScope.trim() : ''
  const readingsScope: ReadingsScope = VALID_READINGS_SCOPES.has(rawScope as ReadingsScope)
    ? (rawScope as ReadingsScope)
    : fallback.readingsScope

  return {
    ...(customTypeName ? { customTypeName } : {}),
    ...(audienceLabel ? { audienceLabel } : {}),
    ...(focusNotes ? { focusNotes } : {}),
    accentColor: matchedAccent ? matchedAccent.hex : fallback.accentColor,
    readingsScope,
    sections: sectionsRaw && sectionsRaw.length > 0 ? Array.from(new Set(sectionsRaw)) : fallback.sections,
    kpiGroups: kpiRaw && kpiRaw.length > 0 ? Array.from(new Set(kpiRaw)) : fallback.kpiGroups,
    readingsLimit,
    includeDailyTable:
      typeof obj.includeDailyTable === 'boolean' ? obj.includeDailyTable : fallback.includeDailyTable,
    includeCalculations:
      typeof obj.includeCalculations === 'boolean' ? obj.includeCalculations : fallback.includeCalculations,
    includeEquivalents:
      typeof obj.includeEquivalents === 'boolean' ? obj.includeEquivalents : fallback.includeEquivalents,
  }
}

export function parseReportCustomConfig(
  rawType: string | null | undefined,
  rawDataJson?: string | null,
): ReportCustomConfig & { isCustomized: boolean } {
  const preset = getPresetForReportType(rawType)
  if (!rawDataJson || typeof rawDataJson !== 'string') {
    return { ...defaultConfigForType(rawType), isCustomized: false }
  }
  try {
    const parsed = JSON.parse(rawDataJson)
    const sanitized = sanitizeReportCustomConfig(rawType, parsed)
    const isCustomized =
      !sameStringSet(sanitized.sections, preset.defaultSections) ||
      !sameStringSet(sanitized.kpiGroups, preset.defaultKpiGroups) ||
      sanitized.readingsLimit !== preset.defaultReadingsLimit ||
      sanitized.readingsScope !== preset.defaultReadingsScope ||
      sanitized.includeDailyTable !== preset.defaultIncludeDailyTable ||
      sanitized.includeCalculations !== preset.defaultIncludeCalculations ||
      sanitized.includeEquivalents !== preset.defaultIncludeEquivalents ||
      (!!sanitized.accentColor && sanitized.accentColor.toLowerCase() !== preset.accentColor.toLowerCase()) ||
      !!sanitized.customTypeName ||
      !!sanitized.audienceLabel ||
      !!sanitized.focusNotes
    return { ...sanitized, isCustomized }
  } catch {
    return { ...defaultConfigForType(rawType), isCustomized: false }
  }
}

export interface ResolvedReportProfile {
  typeId: ReportTypeId
  typeLabel: string
  heading: string
  description: string
  classification: string
  audienceLabel: string
  accentColor: string
  headerGradient: string
  customTypeName?: string
  focusNotes?: string
  isCustomized: boolean
  readingsScope: ReadingsScope
  readingsScopeLabel: string
  sections: ReportSectionKey[]
  kpiGroups: KpiGroupKey[]
  readingsLimit: number
  includeDailyTable: boolean
  includeCalculations: boolean
  includeEquivalents: boolean
}

export function resolveReportProfile(
  rawType: string | null | undefined,
  rawDataJson: string | null | undefined,
  lang: Locale,
): ResolvedReportProfile {
  const preset = getPresetForReportType(rawType)
  const config = parseReportCustomConfig(rawType, rawDataJson)
  const customLabel = config.customTypeName?.trim()
  const typeLabel = customLabel || pick(lang, preset.labelAr, preset.labelEn)
  const heading = customLabel || pick(lang, preset.headingAr, preset.headingEn)
  const audienceLabel =
    config.audienceLabel?.trim() || pick(lang, preset.defaultAudienceAr, preset.defaultAudienceEn)

  const accentPalette = config.accentColor
    ? VALID_ACCENT_BY_HEX.get(config.accentColor.toLowerCase())
    : undefined
  const accentColor = accentPalette?.hex || preset.accentColor
  const headerGradient =
    accentPalette && accentColor.toLowerCase() !== preset.accentColor.toLowerCase()
      ? accentPalette.gradient
      : preset.headerGradient

  return {
    typeId: preset.id,
    typeLabel,
    heading,
    description: pick(lang, preset.descriptionAr, preset.descriptionEn),
    classification: pick(lang, preset.classificationAr, preset.classificationEn),
    audienceLabel,
    accentColor,
    headerGradient,
    customTypeName: customLabel || undefined,
    focusNotes: config.focusNotes || undefined,
    isCustomized: config.isCustomized,
    readingsScope: config.readingsScope,
    readingsScopeLabel: getReadingsScopeLabel(config.readingsScope, lang),
    sections: config.sections,
    kpiGroups: config.kpiGroups,
    readingsLimit: config.readingsLimit,
    includeDailyTable: config.includeDailyTable,
    includeCalculations: config.includeCalculations,
    includeEquivalents: config.includeEquivalents,
  }
}
