'use client'

import { useEffect, useState, useCallback } from 'react'
import {
  Zap,
  Leaf,
  DollarSign,
  Sun,
  Cpu,
  AlertTriangle,
  ShieldCheck,
  Activity,
  CheckCircle2,
  TrendingUp,
  Trees,
  Car,
} from 'lucide-react'
import { KpiCard } from '@/components/platform/kpi-card'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { BentoFeatures, type BentoFeatureKey } from '@/components/ui/animated-bento-features'
import type { Section } from '@/components/platform/sidebar'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { StatusBadge } from '@/components/platform/status-badge'
import { useLocale } from '@/components/providers/locale-provider'

interface DashboardData {
  organization: { id: string; name: string; nameAr: string; code: string; currency: string }
  kpis: {
    totalEnergyKwh: number
    totalCo2AvoidedKg: number
    totalCo2AvoidedTons: number
    totalSavingsSar: number
    totalCapacityKwp: number
    activeProjects: number
    totalProjects: number
    connectedDevices: number
    offlineDevices: number
    totalDevices: number
    openCases: number
    criticalCases: number
    confirmedAttestations: number
    attestedItems: number
    dataQualityRate: number
    attestationRate: number
    unreadNotifications: number
    treeEquivalent: number
    carKmAvoided: number
    avgTariffRetail: number
  }
  // Real percentage change vs. the prior 30-day period; each field is null
  // when there's no prior-period data to compare against.
  periodTrends: { energy: number | null; co2: number | null; savings: number | null }
  trends: { date: string; energy: number; co2: number; savings: number }[]
  projectRanking: {
    id: string
    name: string
    nameAr: string
    code: string
    energy: number
    capacity: number
    specificYield: number
  }[]
  dataQuality: { validated: number; suspect: number; rejected?: number; total: number; includedInCalculations?: number }
  lastUpdated: string
}

interface DashboardSectionProps {
  onNavigate?: (section: Section) => void
}

export function DashboardSection({ onNavigate }: DashboardSectionProps = {}) {
  const { t, locale, dir } = useLocale()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/dashboard')
      if (!res.ok) {
        // API returned error (401, 500, etc.) - don't crash, just keep loading state
        console.warn('Dashboard API returned status:', res.status)
        setData(null)
        setLoading(false)
        return
      }
      const json = await res.json()
      // Validate response has expected structure
      if (json && json.kpis) {
        setData(json)
      } else {
        console.warn('Dashboard API returned unexpected data structure')
        setData(null)
      }
    } catch (e) {
      console.warn('Dashboard fetch error:', e)
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="h-[152px] rounded-[20px] animate-pulse bg-muted/60 border-border/40" />
          ))}
        </div>
        <Card className="h-96 rounded-[20px] animate-pulse bg-muted/60 border-border/40" />
      </div>
    )
  }

  const { kpis, periodTrends, trends, projectRanking, dataQuality, organization } = data

  // Format numbers
  const fmt = (n: number) => n.toLocaleString('en-US')
  const fmtCompact = (n: number) =>
    n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : n.toString()

  // Chart colors
  const COLORS = ['#16a34a', '#0891b2', '#ca8a04', '#2563eb', '#dc2626']

  const handleBentoCardAction = (key: BentoFeatureKey) => {
    if (!onNavigate) return
    const targetMap: Record<BentoFeatureKey, Section> = {
      connect: 'integrations',
      performance: 'data',
      action: 'reports',
      assets: 'calculations',
      flow: 'attestations',
    }
    onNavigate(targetMap[key])
  }

  return (
    <div className="space-y-5">
      {/* Top KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <KpiCard
          hero
          label={t('إجمالي الطاقة المُنتجة', 'Total energy produced')}
          value={fmtCompact(kpis.totalEnergyKwh)}
          unit="kWh"
          icon={Zap}
          variant="success"
          trend={periodTrends.energy ?? undefined}
          trendLabel={t('آخر 30 يوم', 'Last 30 days')}
          sublabel={`${t('القدرة المنصوبة:', 'Installed capacity:')} ${fmt(kpis.totalCapacityKwp)} kWp`}
          onOpen={onNavigate ? () => onNavigate('data') : undefined}
          openLabel={t('عرض بيانات الطاقة', 'View energy data')}
        />
        <KpiCard
          label={t('الكربون المتجنب', 'Avoided carbon')}
          value={fmtCompact(kpis.totalCo2AvoidedKg)}
          unit="kgCO₂e"
          icon={Leaf}
          variant="success"
          trend={periodTrends.co2 ?? undefined}
          trendLabel={t('آخر 30 يوم', 'Last 30 days')}
          sublabel={`≈ ${fmt(kpis.totalCo2AvoidedTons)} ${t('طن CO₂e', 'tCO₂e')}`}
          onOpen={onNavigate ? () => onNavigate('calculations') : undefined}
          openLabel={t('عرض حسابات الكربون', 'View carbon calculations')}
        />
        <KpiCard
          label={t('الوفر المالي', 'Financial savings')}
          value={fmtCompact(kpis.totalSavingsSar)}
          unit={organization.currency}
          icon={DollarSign}
          variant="info"
          trend={periodTrends.savings ?? undefined}
          trendLabel={t('آخر 30 يوم', 'Last 30 days')}
          sublabel={`${t('بمعدّل تعرفة متوسط', 'at an average tariff of')} ${kpis.avgTariffRetail.toFixed(3)} ${organization.currency}/kWh`}
          onOpen={onNavigate ? () => onNavigate('calculator') : undefined}
          openLabel={t('فتح الحاسبة الاستثمارية', 'Open investment calculator')}
        />
        <KpiCard
          label={t('المشاريع النشطة', 'Active projects')}
          value={kpis.activeProjects}
          unit={`/ ${kpis.totalProjects}`}
          icon={Sun}
          variant="default"
          sublabel={`${kpis.connectedDevices}/${kpis.totalDevices} ${t('جهاز متصل', 'device(s) connected')}`}
          onOpen={onNavigate ? () => onNavigate('projects') : undefined}
          openLabel={t('عرض المشاريع', 'View projects')}
        />
      </div>

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Energy trend */}
        <Card className="lg:col-span-2 rounded-[20px] border-border/50 eco-shadow">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">{t('اتجاه الإنتاج اليومي', 'Daily production trend')}</CardTitle>
                <CardDescription className="text-xs">{t('آخر 30 يومًا - الطاقة والكربون المتجنب', 'Last 30 days — energy and avoided carbon')}</CardDescription>
              </div>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-xs bg-emerald-600" aria-hidden="true" />
                  {t('الطاقة (kWh)', 'Energy (kWh)')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-xs bg-cyan-600" aria-hidden="true" />
                  CO₂e (kg)
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={trends} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="energyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#16a34a" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#16a34a" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="co2Grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0891b2" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#0891b2" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: '#6b7280' }}
                  tickFormatter={(d) => d.slice(5)}
                  interval={4}
                />
                <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} tickFormatter={(v) => fmtCompact(v)} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
                  formatter={(v: number, name: string) => [fmt(v), name === 'energy' ? t('الطاقة (kWh)', 'Energy (kWh)') : 'CO₂e (kg)']}
                />
                <Area type="monotone" dataKey="energy" stroke="#16a34a" strokeWidth={2} fill="url(#energyGrad)" />
                <Area type="monotone" dataKey="co2" stroke="#0891b2" strokeWidth={2} fill="url(#co2Grad)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Data Quality Donut */}
        <Card className="rounded-[20px] border-border/50 eco-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t('جودة البيانات', 'Data quality')}</CardTitle>
            <CardDescription className="text-xs">{t('حالة القراءات المستلَمة', 'Status of received readings')}</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={[
                    { name: t('متحقّق', 'Verified'), value: dataQuality.validated, color: '#16a34a' },
                    { name: t('مشبوه', 'Suspect'), value: dataQuality.suspect, color: '#ca8a04' },
                    { name: t('مرفوض', 'Rejected'), value: dataQuality.rejected ?? 0, color: '#dc2626' },
                  ]}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {[0, 1, 2].map((i) => (
                    <Cell key={i} fill={i === 0 ? '#16a34a' : i === 1 ? '#ca8a04' : '#dc2626'} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  formatter={(v: number) => [fmt(v), '']}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-col gap-2 mt-2">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>{t('متحقّق', 'Verified')}</span>
                </div>
                <span className="tabular-nums font-semibold">{fmt(dataQuality.validated)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <span>{t('مشبوه', 'Suspect')}</span>
                </div>
                <span className="tabular-nums font-semibold">{fmt(dataQuality.suspect)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  <span>{t('مرفوض', 'Rejected')}</span>
                </div>
                <span className="tabular-nums font-semibold">{fmt(dataQuality.rejected ?? 0)}</span>
              </div>
              <p className="text-[10px] text-muted-foreground pt-1">
                {t('القراءات المشبوهة والمرفوضة مستبعدة من كل حسابات الطاقة والانبعاثات والتوفير أعلاه.', 'Suspect and rejected readings are excluded from all the energy, emissions and savings calculations above.')}
              </p>
              <div className="pt-2 border-t">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{t('نسبة الجودة', 'Quality rate')}</span>
                  <span className="font-bold text-emerald-600 tabular-nums">{kpis.dataQualityRate}%</span>
                </div>
                <Progress value={kpis.dataQualityRate} className="h-1.5 mt-1" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <KpiCard
          label={t('الأجهزة المتصلة', 'Connected devices')}
          value={kpis.connectedDevices}
          unit={`/ ${kpis.totalDevices}`}
          icon={Cpu}
          variant={kpis.offlineDevices > 0 ? 'warning' : 'success'}
          sublabel={`${kpis.offlineDevices} ${t('غير متصل', 'offline')}`}
          onOpen={onNavigate ? () => onNavigate('data') : undefined}
          openLabel={t('عرض مركز البيانات', 'View data center')}
        />
        <KpiCard
          label={t('الحالات المفتوحة', 'Open cases')}
          value={kpis.openCases}
          icon={AlertTriangle}
          variant={kpis.criticalCases > 0 ? 'danger' : 'default'}
          sublabel={`${kpis.criticalCases} ${t('حرجة', 'critical')}`}
          onOpen={onNavigate ? () => onNavigate('monitoring') : undefined}
          openLabel={t('عرض مركز المراقبة', 'View monitoring')}
        />
        <KpiCard
          label={t('تأكيدات Hedera', 'Hedera attestations')}
          value={kpis.confirmedAttestations}
          icon={ShieldCheck}
          variant="success"
          sublabel={`${fmt(kpis.attestedItems)} ${t('عنصر موثّق', 'attested item(s)')}`}
          onOpen={onNavigate ? () => onNavigate('attestations') : undefined}
          openLabel={t('عرض التوثيق', 'View attestations')}
        />
        <KpiCard
          label={t('نسبة التوثيق', 'Attestation rate')}
          value={kpis.attestationRate}
          unit="%"
          icon={Activity}
          variant="info"
          sublabel={t('من إجمالي القراءات', 'of total readings')}
          onOpen={onNavigate ? () => onNavigate('attestations') : undefined}
          openLabel={t('عرض التوثيق', 'View attestations')}
        />
      </div>

      {/* Eco Ledger Capabilities Bento Overview */}
      <BentoFeatures
        dir={dir}
        accent="#16a34a"
        heading={
          locale === 'ar'
            ? 'منظومة Eco Ledger للقياس والتحقق الرقمي'
            : 'Eco Ledger dMRV & ESG Ecosystem'
        }
        subheading={
          locale === 'ar'
            ? 'ربط العدادات والمحولات والقياس الحي وتقارير ESG وتوثيق Hedera في لوحة موحدة'
            : 'Unified meter & inverter telemetry, live dMRV measurement, ESG reporting, and Hedera attestation'
        }
        liveLabel={t('قياس حي', 'Live dMRV')}
        livePercent={kpis.dataQualityRate}
        actionLabel={t('تصدير تقرير ESG', 'Export ESG report')}
        flowLabels={
          locale === 'ar'
            ? ['قراءات المحولات', 'عدادات المياه', 'الكربون المتجنب', 'توثيق Hedera', 'بيانات الفضاء']
            : ['Inverter Feeds', 'Water Meters', 'Avoided Carbon', 'Hedera Proof', 'Space Data']
        }
        logo={
          <div className="h-12 w-12 rounded-xl bg-white p-1 shadow-sm overflow-hidden flex items-center justify-center">
            <img
              src="/assets/aistudio/logo_3e906c96.jpg"
              alt={t('شعار Eco Ledger', 'Eco Ledger logo')}
              className="h-full w-full object-contain rounded-lg"
            />
          </div>
        }
        features={{
          connect: {
            title: t('ربط العدادات والمحولات', 'Meters & Inverters Connected'),
            description: t(
              `${kpis.connectedDevices} من أصل ${kpis.totalDevices} جهازًا متصلًا حاليًا لجمع قراءات الطاقة والمياه تلقائيًا.`,
              `${kpis.connectedDevices} of ${kpis.totalDevices} devices actively streaming solar inverter and water meter telemetry.`,
            ),
          },
          performance: {
            title: t('القياس البيئي الموثوق', 'Honest Environmental Measurement'),
            description: t(
              `نسبة جودة البيانات المتحققة ${kpis.dataQualityRate}% مع استبعاد القراءات المشبوهة والمرفوضة تلقائيًا.`,
              `${kpis.dataQualityRate}% verified data quality rate with suspect and rejected readings filtered automatically.`,
            ),
          },
          action: {
            title: t('تقارير ESG بنقرة واحدة', 'ESG Reports in One Click'),
            description: t(
              'أصدر تقارير الاستدامة والمطابقة الموثقة بصيغة PDF والبيانات المعتمدة للبنوك والمستثمرين.',
              'Generate bank-ready ESG & dMRV sustainability reports in one click without manual spreadsheets.',
            ),
          },
          assets: {
            title: t('الكربون المتجنب والأثر البيئي', 'Avoided Carbon & Impact Assets'),
            description: t(
              `تم توثيق تجنّب ${fmt(kpis.totalCo2AvoidedTons)} طن CO₂e وإنتاج ${fmtCompact(kpis.totalEnergyKwh)} kWh عبر ${kpis.activeProjects} مشاريع نشطة.`,
              `${fmt(kpis.totalCo2AvoidedTons)} tCO₂e avoided and ${fmtCompact(kpis.totalEnergyKwh)} kWh generated across ${kpis.activeProjects} active projects.`,
            ),
          },
          flow: {
            title: t('تدفق البيانات وتوثيق Hedera', 'Hedera Attestation & Data Flow'),
            description: t(
              `${fmt(kpis.confirmedAttestations)} تأكيدًا مسجلًا على شبكة Hedera لربط القراءات الميدانية والفضائية بسجل غير قابل للتعديل.`,
              `${fmt(kpis.confirmedAttestations)} confirmed Hedera attestations anchoring field and satellite telemetry to an immutable ledger.`,
            ),
          },
        }}
        onCardAction={onNavigate ? handleBentoCardAction : undefined}
      />

      {/* Equivalences + Project Ranking */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Equivalences */}
        <Card className="rounded-[20px] border-border/50 eco-shadow">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('المكافئات التوعوية', 'Awareness equivalents')}</CardTitle>
            <CardDescription className="text-xs">{t('تقديرات تواصلية لأثر بيئي مكافئ', 'Communication estimates of equivalent environmental impact')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div className="flex items-center gap-3 p-3.5 rounded-[14px] bg-[var(--fy-soft)]/70">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-card text-[var(--fy-text)] shadow-xs shrink-0">
                <Trees className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">{t('أشجار مكافئة', 'Tree equivalent')}</p>
                <p className="font-cairo text-xl font-bold tabular-nums">{fmt(kpis.treeEquivalent)}</p>
                <p className="text-[10px] text-muted-foreground">{t('شجرة/سنة', 'trees/year')}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3.5 rounded-[14px] bg-muted/70">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-500/12 text-sky-700 dark:text-sky-400 shrink-0">
                <Car className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">{t('كم سيارة متجنّب', 'Car km avoided')}</p>
                <p className="font-cairo text-xl font-bold tabular-nums">{fmt(kpis.carKmAvoided)}</p>
                <p className="text-[10px] text-muted-foreground">km</p>
              </div>
            </div>
            <p className="text-[10px] text-muted-foreground leading-relaxed pt-2 border-t border-border/60">
              {t('* هذه المكافئات تقديرية لأغراض التواصل وفق عوامل EPA. القيم الفعلية تتأثر بالمنهجية والعوامل المؤرخة.', '* These equivalents are estimates for communication purposes based on EPA factors. Actual values depend on the methodology and dated factors.')}
            </p>
          </CardContent>
        </Card>

        {/* Project Ranking */}
        <Card className="lg:col-span-2 rounded-[20px] border-border/50 eco-shadow">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">{t('ترتيب المشاريع بالإنتاج', 'Projects ranked by production')}</CardTitle>
                <CardDescription className="text-xs">{t('حسب الطاقة المُنتجة آخر 30 يومًا', 'By energy produced in the last 30 days')}</CardDescription>
              </div>
              <TrendingUp className="h-5 w-5 text-emerald-600" />
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={projectRanking} layout="vertical" margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#6b7280' }} tickFormatter={(v) => fmtCompact(v)} />
                <YAxis
                  type="category"
                  dataKey="code"
                  tick={{ fontSize: 11, fill: '#374151' }}
                  width={70}
                />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  formatter={(v: number) => [`${fmt(v)} kWh`, t('الطاقة', 'Energy')]}
                  labelFormatter={(code) => {
                    const p = projectRanking.find((p) => p.code === code)
                    return p?.nameAr || code
                  }}
                />
                <Bar dataKey="energy" radius={[0, 4, 4, 0]}>
                  {projectRanking.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>

            {/* Specific Yield table */}
            <div className="mt-3 space-y-1.5">
              {projectRanking.slice(0, 3).map((p, i) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between p-2 rounded-lg bg-muted/40 hover:bg-muted transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white shrink-0"
                      style={{ backgroundColor: COLORS[i] }}
                    >
                      {i + 1}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{p.nameAr}</p>
                      <p className="text-xs text-muted-foreground">{p.code}</p>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <p className="text-sm font-semibold tabular-nums">{fmtCompact(p.energy)} kWh</p>
                    <p className="text-xs text-muted-foreground tabular-nums">SY: {p.specificYield.toFixed(1)} kWh/kWp</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
