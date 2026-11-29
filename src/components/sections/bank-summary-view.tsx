'use client'

// عرض "ملخص ضابط التمويل الأخضر" في معاينة التقرير. البيانات من buildBankSummary (src/lib/report-bank-summary.ts)
// وهي نفسها التي تُعرض في PDF والتنزيل، فلا تختلف الأرقام بين الشاشة والملف.

import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { basisLabel, type BankSummary, type Basis, type ConfidenceLevel } from '@/lib/report-bank-summary'
import { useLocale } from '@/components/providers/locale-provider'

const num = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 })

const BASIS_STYLE: Record<Basis, string> = {
  measured: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  calculated: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
  recorded: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
  estimate: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
}

const LEVEL: Record<ConfidenceLevel, { label: string; labelEn: string; box: string }> = {
  high: { label: 'ثقة عالية بالبيانات', labelEn: 'High data confidence', box: 'border-green-300 bg-green-50 dark:bg-green-950/30 dark:border-green-800' },
  medium: { label: 'ثقة متوسطة بالبيانات', labelEn: 'Medium data confidence', box: 'border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800' },
  low: { label: 'ثقة منخفضة بالبيانات', labelEn: 'Low data confidence', box: 'border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-800' },
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2 py-1 text-xs border-b border-dashed last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <b className="text-end">{value}</b>
    </div>
  )
}

export function BankSummaryView({ summary: b, fmtDate }: { summary: BankSummary; fmtDate: (d: Date | string) => string }) {
  const { t, locale } = useLocale()
  const a = b.asset
  const fin = b.financing
  const im = b.impact
  const lv = LEVEL[b.confidence.level]

  return (
    <Card className="p-4 border-emerald-300 dark:border-emerald-800 space-y-4">
      <p className="text-base font-bold">{t('ملخص لضابط التمويل الأخضر', 'Green Finance Officer Summary')}</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-lg border p-3">
          <p className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400 mb-1">{t('الأصل المموَّل', 'Financed asset')}</p>
          <Row label={t('المشروع', 'Project')} value={`${a.name} (${a.code})`} />
          <Row label={t('النوع', 'Type')} value={a.typeLabel} />
          <Row label={t('الموقع', 'Location')} value={a.location || '—'} />
          {a.capacityKwp && <Row label={t('القدرة المركّبة', 'Installed capacity')} value={`${num(a.capacityKwp)} kWp`} />}
          <Row label={t('تاريخ التشغيل', 'Commissioning date')} value={a.commissionedAt ? fmtDate(a.commissionedAt) : '—'} />
          <Row label={t('الأجهزة المربوطة', 'Connected devices')} value={String(a.devicesCount)} />
          <Row label={t('فترة التقرير', 'Reporting period')} value={`${fmtDate(a.periodStart)} — ${fmtDate(a.periodEnd)} (${a.periodDays} ${t('يومًا)', 'days)')}`} />
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400 mb-1">{t('التمويل', 'Financing')}</p>
          {fin ? (
            <>
              {fin.projectValue && <Row label={t('قيمة المشروع', 'Project value')} value={`${num(fin.projectValue)} ${fin.currency}`} />}
              {fin.fundedAmount && <Row label={t('مبلغ التمويل', 'Funding amount')} value={`${num(fin.fundedAmount)} ${fin.currency}${fin.fundedPct ? ` (${fin.fundedPct}%)` : ''}`} />}
              {fin.funders.map((f) => (
                <Row key={f.name} label={f.name} value={t(`نصيبه من الأثر ${f.sharePct}% ≈ ${num(f.attributedTons)} طن CO₂e`, `Share of impact ${f.sharePct}% ≈ ${num(f.attributedTons)} tCO₂e`)} />
              ))}
              {fin.annualisedSavings && <Row label={t('الوفر السنوي المتوقع (تقديري)', 'Expected annual savings (estimate)')} value={`${num(fin.annualisedSavings)} ${fin.currency}`} />}
              {fin.simplePaybackYears && <Row label={t('فترة الاسترداد البسيطة (تقديرية)', 'Simple payback (estimate)')} value={`${fin.simplePaybackYears} ${t('سنة', 'years')}`} />}
            </>
          ) : (
            <p className="text-xs text-muted-foreground">{t('لم تُسجَّل بيانات ممولين لهذا المشروع.', 'No funder data recorded for this project.')}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {b.headline.map((h) => (
          <div key={h.key} className="rounded-lg bg-muted/40 p-3 text-center">
            <p className="text-[11px] text-muted-foreground">{h.label}</p>
            <p className="text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{num(h.value)}</p>
            <p className="text-[10px] text-muted-foreground">{h.unit}</p>
            <span className={`inline-block mt-1 text-[9px] px-2 py-0.5 rounded-full ${BASIS_STYLE[h.basis]}`}>{basisLabel(h.basis, locale)}</span>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/20 dark:border-emerald-900 p-3 text-xs space-y-1">
        <p className="font-semibold">{t('الأثر البيئي', 'Environmental impact')}</p>
        {im.equivalents && (
          <p>
            {locale === 'en' ? (
              <>Equivalent to planting about <b>{num(im.equivalents.trees)}</b> trees, or avoiding about <b>{num(im.equivalents.carKm)}</b> km of car driving.</>
            ) : (
              <>يعادل زراعة نحو <b>{num(im.equivalents.trees)}</b> شجرة، أو تجنّب نحو <b>{num(im.equivalents.carKm)}</b> كم قيادة بسيارة.</>
            )}
          </p>
        )}
        <p className="text-muted-foreground">{im.howCalculated}</p>
        {im.gridFactor && (
          <p className="text-muted-foreground">
            {t('معامل الشبكة', 'Grid factor')}: {im.gridFactor.kgCo2PerKwh} {t('كغ', 'kg')} CO₂/kWh — {im.gridFactor.basis} — {t('المصدر', 'Source')}: {im.gridFactor.source} ({im.gridFactor.version})
          </p>
        )}
        {im.reference && (
          <p>
            {t('المرجع:', 'Reference:')}{' '}
            <a href={im.reference.url} target="_blank" rel="noreferrer" className="underline text-emerald-700 dark:text-emerald-400">
              {im.reference.name} (Guardian)
            </a>
          </p>
        )}
      </div>

      <div className={`rounded-lg border p-3 text-xs ${lv.box}`}>
        <p>
          <b>{locale === 'en' ? lv.labelEn : lv.label}</b> — {b.confidence.oneLine}
        </p>
        <p className="text-[10px] text-muted-foreground mt-1">{b.confidence.rule}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {b.sdgs.map((s) => (
          <Badge key={s} variant="outline" className="text-[10px]">
            {s}
          </Badge>
        ))}
      </div>

      {b.assumptions.length > 0 && (
        <div className="text-[11px] text-muted-foreground">
          <p className="font-semibold">{t('افتراضات وقيود:', 'Assumptions & limitations:')}</p>
          <ul className="list-disc ps-5 space-y-0.5">
            {b.assumptions.map((as) => (
              <li key={as}>{as}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-[10px] text-muted-foreground">{im.purposeNote}</p>
    </Card>
  )
}
