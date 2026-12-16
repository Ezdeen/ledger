import { escapeDeep, escapeHtml } from '@/lib/html'
import { fmtReportDate, fmtReportDateTime, type ReportData } from '@/lib/report-data'
import { renderBankSummaryHtml } from '@/lib/report-bank-summary'
import { renderKpiCatalogHtml } from '@/lib/report-kpi-catalog'
import { getPresetForReportType, type ReportSectionKey } from '@/lib/report-profiles'
import { dirOf, pick, type Locale } from '@/lib/i18n'

function safeAccentHex(raw?: string | null, fallback = '#16a34a'): string {
  if (raw && /^#[0-9a-f]{6}$/i.test(raw)) return raw
  return fallback
}

/**
 * Generates customized HTML for both PDF export and downloadable HTML reports.
 * Only renders sections enabled in `rawData.reportProfile.sections`, using the
 * report type's theme, spotlight KPIs, audience label, and readings filter.
 */
export function generateCustomHTMLReport(
  rawData: ReportData,
  rawReportName: string,
  lang: Locale = 'ar',
): string {
  const t = (ar: string, en: string) => pick(lang, ar, en)
  const data = escapeDeep(rawData, ['bankSummary', 'kpiGroups', 'allKpiGroups'])
  const reportName = escapeHtml(rawReportName)
  const projectName =
    lang === 'ar'
      ? data.project.nameAr || data.project.name
      : data.project.name || data.project.nameAr
  const orgName =
    lang === 'ar'
      ? data.organization?.nameAr || data.organization?.name
      : data.organization?.name || data.organization?.nameAr

  const profile = data.reportProfile
  const preset = getPresetForReportType(data.report?.reportType)
  const accentColor = safeAccentHex(profile?.accentColor, preset.accentColor || '#16a34a')
  const headerGradient = rawData.reportProfile?.headerGradient || preset.headerGradient
  const enabledSections = new Set<ReportSectionKey>(profile?.sections || preset.defaultSections)
  const hasSection = (key: ReportSectionKey) => enabledSections.has(key)

  const fmt = (n: number | null | undefined) =>
    n !== null && n !== undefined ? Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '0'
  const fmtDate = fmtReportDate

  const maxEnergy = Math.max(...(data.dailyData || []).map((d) => d.energy), 1)
  const chartWidth = 580
  const chartHeight = 180
  const barWidth = chartWidth / Math.max((data.dailyData || []).length, 1)

  const bars = (data.dailyData || [])
    .map((d, i) => {
      const h = (d.energy / maxEnergy) * (chartHeight - 30)
      const x = i * barWidth
      const y = chartHeight - h - 20
      return `<rect x="${x}" y="${y}" width="${Math.max(2, barWidth - 2)}" height="${h}" fill="${accentColor}" rx="2"/>
              <text x="${x + barWidth / 2}" y="${chartHeight - 5}" font-size="8" text-anchor="middle" fill="#666">${d.date.slice(5)}</text>`
    })
    .join('')

  const validPct = data.summary.dataQualityRate
  const suspectPct =
    data.summary.totalReadings > 0
      ? (data.summary.suspectReadings / data.summary.totalReadings) * 100
      : 0
  const rejectedPct =
    data.summary.totalReadings > 0
      ? (data.summary.rejectedReadings / data.summary.totalReadings) * 100
      : 0

  const reportHeading = data.report.title || `${profile.heading} — ${projectName}`
  const showCalculations =
    (profile.typeId === 'performance' || profile.includeCalculations) &&
    data.calculations &&
    data.calculations.length > 0

  const calculationsTableHtml = showCalculations
    ? `<table>
        <thead><tr><th>${t('نوع الحساب', 'Calculation type')}</th><th>${t('الحالة', 'Status')}</th><th>${t('الطاقة (kWh)', 'Energy (kWh)')}</th><th>${t('الكربون (kgCO₂e)', 'CO₂e (kg)')}</th><th>${t('معامل الأداء (PR)', 'PR')}</th><th>${t('نسخة المنهجية', 'Version')}</th></tr></thead>
        <tbody>
          ${data.calculations
            .slice(0, 15)
            .map(
              (c) =>
                `<tr><td>${c.type}</td><td>${c.status}${c.stale ? ` <span class="badge badge-warn">${t('قديم', 'stale')}</span>` : ''}</td><td>${c.totalEnergyKwh != null ? fmt(c.totalEnergyKwh) : '—'}</td><td>${c.totalCo2AvoidedKg != null ? fmt(c.totalCo2AvoidedKg) : '—'}</td><td>${c.performanceRatio != null ? c.performanceRatio.toFixed(2) : '—'}</td><td>${c.methodologyVersion || '—'}</td></tr>`,
            )
            .join('')}
        </tbody>
      </table>`
    : ''

  return `<!DOCTYPE html>
<html dir="${dirOf(lang)}" lang="${lang}">
<head>
<meta charset="UTF-8">
<title>${reportName}</title>
<style>
  @page { size: A4; margin: 1.5cm; }
  * { box-sizing: border-box; }
  body { font-family: 'Tajawal', 'Cairo', 'Noto Sans Arabic', Arial, sans-serif; color: #1a1a1a; margin: 0; padding: 20px; }
  .header { background: ${headerGradient}; color: white; padding: 24px; border-radius: 12px; margin-bottom: 22px; }
  .type-pill { display: inline-block; background: rgba(255,255,255,0.2); border: 1px solid rgba(255,255,255,0.38); border-radius: 999px; padding: 3px 11px; font-size: 10px; font-weight: 600; margin-bottom: 8px; }
  .header h1 { margin: 0; font-size: 21px; line-height: 1.3; }
  .header .subtitle { font-size: 13px; opacity: 0.92; margin-top: 5px; }
  .section { margin-bottom: 22px; page-break-inside: avoid; }
  .section h2 { color: ${accentColor}; border-bottom: 2px solid ${accentColor}; padding-bottom: 6px; font-size: 17px; margin: 0 0 12px 0; }
  .spotlight-box { background: #f8fafc; border: 1px solid #e2e8f0; border-inline-start: 4px solid ${accentColor}; border-radius: 10px; padding: 14px; margin-bottom: 20px; }
  .spotlight-title { font-size: 14px; font-weight: 700; color: ${accentColor}; margin: 0 0 3px; }
  .spotlight-sub { font-size: 10.5px; color: #64748b; margin: 0 0 10px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 10px 0 0; }
  .kpi-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; text-align: center; }
  .kpi-card .label { font-size: 10px; color: #64748b; margin-bottom: 3px; }
  .kpi-card .value { font-size: 19px; font-weight: 700; color: ${accentColor}; }
  .kpi-card .unit { font-size: 10px; color: #64748b; }
  .kpi-card.warn .value { color: #d97706; }
  .kpi-card.danger .value { color: #dc2626; }
  .kpi-card.info .value { color: #0891b2; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 11px; }
  th { background: ${accentColor}; color: white; padding: 6px; text-align: start; font-weight: 600; }
  td { padding: 6px; border-bottom: 1px solid #e2e8f0; }
  tr:nth-child(even) { background: #f8fafc; }
  .badge { display: inline-block; padding: 2px 6px; border-radius: 10px; font-size: 10px; font-weight: 600; }
  .badge-success { background: #dcfce7; color: #166534; }
  .badge-warn { background: #fef3c7; color: #92400e; }
  .badge-danger { background: #fee2e2; color: #991b1b; }
  .info-row { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px dotted #e2e8f0; font-size: 12px; gap: 10px; }
  .info-row .label { color: #64748b; }
  .info-row .value { font-weight: 600; text-align: end; }
  .chart-container { background: #f8fafc; border-radius: 8px; padding: 12px; margin: 12px 0; text-align: center; }
  .footer { margin-top: 25px; padding-top: 12px; border-top: 2px solid ${accentColor}; font-size: 10px; color: #64748b; text-align: center; }
  .quality-bar { display: flex; height: 22px; border-radius: 11px; overflow: hidden; margin: 8px 0; }
  .quality-bar div { display: flex; align-items: center; justify-content: center; color: white; font-size: 9px; font-weight: 600; }
  .two-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
  .page-break { page-break-before: always; }
  .note-box { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 10px 12px; font-size: 10.5px; color: #14532d; margin: 10px 0; line-height: 1.6; }
  .warn-box { background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 10px 12px; font-size: 10.5px; color: #78350f; margin: 10px 0; line-height: 1.6; }
  .tag { display: inline-block; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; border-radius: 6px; padding: 2px 7px; font-size: 9.5px; margin: 2px 3px 2px 0; }
  .compare-grid { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 10px; margin: 10px 0; }
  .compare-card { background: #f8fafc; border-radius: 8px; padding: 12px; text-align: center; }
  .compare-card.before { border: 1px dashed #94a3b8; }
  .compare-card.after { border: 1px solid ${accentColor}; }
  .compare-arrow { font-size: 22px; color: ${accentColor}; text-align: center; }
  .mono { font-family: 'Courier New', monospace; font-size: 9px; }
  .cover-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 20px; margin-top: 10px; font-size: 11px; }
  .cover-meta .info-row { border-bottom: 1px dotted rgba(255,255,255,0.35); }
  .cover-meta .info-row .label, .cover-meta .info-row .value { color: white; }
  .classification { display: inline-block; background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.4); border-radius: 6px; padding: 3px 10px; font-size: 10px; margin-top: 8px; }
</style>
</head>
<body>
  <div class="header">
    <div class="type-pill">${profile.typeLabel}${profile.isCustomized ? ` • ${t('مُخصَّص', 'Customized')}` : ''}</div>
    <h1>${reportHeading}</h1>
    <div class="subtitle">
      ${projectName} (${data.project.code}) ${data.project.city ? `• ${data.project.city}` : ''} ${t('• الفترة:', '• Period:')} ${fmtDate(data.report.periodStart)} ${t('إلى', 'to')} ${fmtDate(data.report.periodEnd)}
    </div>
    <div class="cover-meta">
      <div class="info-row"><span class="label">${t('نوع التقرير', 'Report type')}</span><span class="value">${profile.heading}</span></div>
      <div class="info-row"><span class="label">${t('الجهة المستفيدة', 'Target audience')}</span><span class="value">${profile.audienceLabel}</span></div>
      <div class="info-row"><span class="label">${t('الجهة المُصدِرة', 'Issuing entity')}</span><span class="value">${orgName || '—'}${data.organization?.code ? ' (' + data.organization.code + ')' : ''}</span></div>
      <div class="info-row"><span class="label">${t('نطاق القراءات', 'Readings filter')}</span><span class="value">${profile.readingsScopeLabel}</span></div>
      <div class="info-row"><span class="label">${t('تاريخ الإصدار', 'Issue date')}</span><span class="value">${fmtReportDateTime(new Date())}</span></div>
      <div class="info-row"><span class="label">${t('رقم التقرير / الإصدار', 'Report ID / Version')}</span><span class="value mono">${data.report.id.slice(0, 12)} • v${data.report.version || 1}</span></div>
    </div>
    <div class="classification">${profile.classification}</div>
  </div>

  ${
    data.report.summary || profile.focusNotes
      ? `<div class="note-box">
          ${data.report.summary ? `<p style="margin:0 0 4px;"><b>${t('ملخص التقرير:', 'Report summary:')}</b> ${data.report.summary}</p>` : ''}
          ${profile.focusNotes ? `<p style="margin:0;"><b>${t('نطاق التخصيص وملاحظات الإعداد:', 'Customization focus & notes:')}</b> ${profile.focusNotes}</p>` : ''}
        </div>`
      : ''
  }

  ${
    data.typeSpotlight && data.typeSpotlight.items.length > 0
      ? `<div class="spotlight-box">
          <div class="spotlight-title">${data.typeSpotlight.title}</div>
          <div class="spotlight-sub">${data.typeSpotlight.subtitle}</div>
          <div class="kpi-grid">
            ${data.typeSpotlight.items
              .map(
                (item) => `<div class="kpi-card ${item.tone && item.tone !== 'accent' ? item.tone : ''}">
                  <div class="label">${item.label}</div>
                  <div class="value">${item.value}</div>
                  <div class="unit">${item.unit}</div>
                </div>`,
              )
              .join('')}
          </div>
        </div>`
      : ''
  }

  ${hasSection('bankSummary') ? renderBankSummaryHtml(rawData.bankSummary, fmtDate, lang, { accentColor, includeEquivalents: profile.includeEquivalents }) : ''}

  ${
    hasSection('boundaries')
      ? `<div class="section">
          <h2>${t('نطاق التقرير وحدوده (Scope &amp; Boundaries)', 'Report Scope &amp; Boundaries')}</h2>
          <div class="two-cols">
            <div>
              <div class="info-row"><span class="label">${t('الحد التنظيمي', 'Organizational boundary')}</span><span class="value">${t('مشروع واحد (', 'A single project (')}${data.project.code}${t(') ضمن منشأة/منظمة واحدة', ') within a single facility/organization')}</span></div>
              <div class="info-row"><span class="label">${t('الحد الزمني', 'Temporal boundary')}</span><span class="value">${fmtDate(data.report.periodStart)} — ${fmtDate(data.report.periodEnd)} (${data.dailyData.length} ${t('يوم بيانات)', 'days of data)')}</span></div>
              <div class="info-row"><span class="label">${t('نوع المشروع', 'Project type')}</span><span class="value">${data.project.projectType === 'afforestation' ? t('تشجير/استعادة بيئية', 'Afforestation / ecological restoration') : data.project.projectType === 'smart_irrigation' ? t('ري ذكي واستدامة مياه', 'Smart irrigation &amp; water sustainability') : t('طاقة شمسية (', 'Solar energy (') + (data.project.projectType || 'grid_tied') + ')'}</span></div>
              <div class="info-row"><span class="label">${t('نطاق الانبعاثات (GHG Scope)', 'Emissions scope (GHG Scope)')}</span><span class="value">${data.methodology?.guardian?.policy ? t('الأثر المتجنَّب على مستوى المشروع (', 'Project-level avoided impact (') + data.methodology.guardian.policy + ' — Guardian)' : t('Scope 2 — location-based', 'Scope 2 — location-based')}</span></div>
            </div>
            <div>
              <div class="info-row"><span class="label">${t('منهجية الاحتساب المعتمدة', 'Approved calculation methodology')}</span><span class="value">${data.methodology?.label || data.project.methodology || 'ghg_protocol_scope2'}</span></div>
              <div class="info-row"><span class="label">${t('فلتر القراءات المطبّق', 'Applied readings filter')}</span><span class="value">${profile.readingsScopeLabel} (${fmt(data.readingsFilterMeta?.matchedCount ?? data.summary.totalReadings)})</span></div>
              <div class="info-row"><span class="label">${t('الأقسام المضمَّنة', 'Included sections')}</span><span class="value">${profile.sections.length} ${t('أقسام مخصّصة', 'customized sections')}</span></div>
              <div class="info-row"><span class="label">${t('مرجعية التاريخ', 'Date calendar')}</span><span class="value">${t('ميلادي (Gregorian) DD/MM/YYYY', 'Gregorian DD/MM/YYYY')}</span></div>
            </div>
          </div>
        </div>`
      : ''
  }

  ${
    hasSection('kpiCatalog')
      ? `<div class="section">
          <h2>${t('الحسابات البيئية الشاملة (Environmental KPI Catalog)', 'Comprehensive Environmental Calculations (Environmental KPI Catalog)')}</h2>
          <p style="font-size:10px;color:#64748b;margin:0 0 4px;">${t('مؤشرات مخصّصة حسب نوع التقرير ونوع المشروع للفترة المحددة فقط.', 'Indicators tailored by report type and project type for the selected period only.')}</p>
          ${
            rawData.kpiGroups.length > 0
              ? renderKpiCatalogHtml(rawData.kpiGroups, lang, accentColor)
              : `<div class="warn-box">${t('لا توجد مؤشرات مطابقة لمجموعات الـ KPI المختارة ضمن نوع هذا المشروع.', 'No metrics match the selected KPI groups for this project type.')}</div>`
          }
        </div>`
      : ''
  }

  ${
    hasSection('dailyChart')
      ? `<div class="section">
          <h2>${t('اتجاه الإنتاج اليومي', 'Daily production trend')}</h2>
          ${
            data.dailyData.length > 0
              ? `<div class="chart-container">
                  <svg width="${chartWidth}" height="${chartHeight}" viewBox="0 0 ${chartWidth} ${chartHeight}">${bars}</svg>
                </div>`
              : `<div class="warn-box">${t('لا توجد قراءات طاقة يومية مسجلة لعرض المنحنى في هذه الفترة.', 'No daily energy readings recorded to display the trend chart for this period.')}</div>`
          }
          ${
            profile.includeDailyTable && data.dailyData.length > 0
              ? `<table>
                  <thead><tr><th>${t('التاريخ', 'Date')}</th><th>${t('الطاقة (kWh)', 'Energy (kWh)')}</th><th>CO₂e (kg)</th><th>${t('الوفر التقديري', 'Est. savings')} (${data.project.currency})</th></tr></thead>
                  <tbody>
                    ${data.dailyData
                      .slice(0, 45)
                      .map(
                        (d) =>
                          `<tr><td class="mono">${d.date}</td><td>${fmt(d.energy)}</td><td>${fmt(d.co2)}</td><td>${fmt(d.savings)}</td></tr>`,
                      )
                      .join('')}
                  </tbody>
                </table>`
              : ''
          }
        </div>`
      : ''
  }

  ${
    hasSection('dataQuality')
      ? `<div class="section">
          <h2>${t('جودة البيانات', 'Data quality')}</h2>
          <div class="quality-bar">
            <div style="background: #16a34a; width: ${validPct}%;">${validPct.toFixed(1)}${t('% صحيحة', '% valid')}</div>
            <div style="background: #d97706; width: ${suspectPct}%;">${suspectPct.toFixed(1)}${t('% مشبوهة', '% suspect')}</div>
            <div style="background: #dc2626; width: ${rejectedPct}%;">${rejectedPct.toFixed(1)}${t('% مرفوضة', '% rejected')}</div>
          </div>
          <div class="kpi-grid">
            <div class="kpi-card"><div class="label">${t('إجمالي القراءات', 'Total readings')}</div><div class="value">${fmt(data.summary.totalReadings)}</div></div>
            <div class="kpi-card"><div class="label">${t('صحيحة', 'Valid')}</div><div class="value">${fmt(data.summary.validReadings)}</div></div>
            <div class="kpi-card warn"><div class="label">${t('مشبوهة', 'Suspect')}</div><div class="value">${fmt(data.summary.suspectReadings)}</div></div>
            <div class="kpi-card danger"><div class="label">${t('مرفوضة', 'Rejected')}</div><div class="value">${fmt(data.summary.rejectedReadings)}</div></div>
          </div>
        </div>`
      : ''
  }

  ${
    hasSection('baselineComparison')
      ? data.baselineComparisons && data.baselineComparisons.length > 0
        ? `<div class="section">
            <h2>${t('مقارنة ما قبل وما بعد اعتماد الحل الأخضر (Baseline: Before vs. After)', 'Before vs. After Adopting the Green Solution (Baseline: Before vs. After)')}</h2>
            ${data.baselineComparisons
              .map(
                (b) => `
              <h3 style="font-size:12.5px;color:#0f172a;margin:14px 0 6px;">${b.categoryLabel}</h3>
              <div class="compare-grid">
                <div class="compare-card before">
                  <div class="label" style="font-size:10px;color:#64748b;">${t('قبل (خط الأساس)', 'Before (baseline)')}</div>
                  <div class="value" style="font-size:19px;font-weight:700;color:#64748b;">${fmt(b.baselineCo2eTonsProRated)}</div>
                  <div class="unit" style="font-size:10px;color:#64748b;">${t('طن CO₂e لنفس فترة التقرير', 'tCO₂e for the same report period')}</div>
                </div>
                <div class="compare-arrow">→</div>
                <div class="compare-card after">
                  <div class="label" style="font-size:10px;color:#64748b;">${t('بعد (الفترة الحالية)', 'After (current period)')}</div>
                  <div class="value" style="font-size:19px;font-weight:700;color:${accentColor};">${fmt(b.afterCo2eTons)}</div>
                  <div class="unit" style="font-size:10px;color:#64748b;">${t('طن CO₂e فعلي مقاس', 'tCO₂e actual measured')}</div>
                </div>
              </div>
              <div class="info-row"><span class="label">${t('صافي خفض الانبعاثات لهذه الفترة', 'Net emission reduction for this period')}</span><span class="value" style="color:${accentColor};">${fmt(b.reductionTons)} ${t('طن CO₂e', 'tCO₂e')}${b.reductionPct !== null ? ` (−${b.reductionPct}%)` : ''}</span></div>
              <div class="info-row"><span class="label">${t('فترة خط الأساس التاريخية المرجعية', 'Reference historical baseline period')}</span><span class="value">${b.baselinePeriodMonths} ${t('شهرًا', 'months')}</span></div>
              <div class="info-row"><span class="label">${t('معامل الانبعاث المستخدم لخط الأساس', 'Emission factor used for the baseline')}</span><span class="value">${b.emissionFactorValue ?? '—'} kgCO₂e/kWh (${b.emissionFactorSource || '—'}, ${b.emissionFactorVersion || '—'})</span></div>
              ${b.standardsApplied && b.standardsApplied.length > 0 ? `<div style="margin:6px 0;">${b.standardsApplied.map((s) => `<span class="tag">${s}</span>`).join('')}</div>` : ''}
            `,
              )
              .join('')}
          </div>`
        : `<div class="section">
            <h2>${t('مقارنة ما قبل وما بعد اعتماد الحل الأخضر (Baseline: Before vs. After)', 'Before vs. After Adopting the Green Solution (Baseline: Before vs. After)')}</h2>
            <div class="warn-box">${t('لم يُسجَّل خط أساس (Before-State) مؤكَّد لهذا المشروع بعد.', 'No confirmed baseline (Before-State) has been recorded for this project yet.')}</div>
          </div>`
      : ''
  }

  ${
    hasSection('projectInfo')
      ? `<div class="section">
          <h2>${t('معلومات المشروع', 'Project information')}</h2>
          <div class="two-cols">
            <div>
              <div class="info-row"><span class="label">${t('اسم المشروع', 'Project name')}</span><span class="value">${projectName}</span></div>
              <div class="info-row"><span class="label">${t('الرمز', 'Code')}</span><span class="value">${data.project.code}</span></div>
              <div class="info-row"><span class="label">${t('الموقع', 'Location')}</span><span class="value">${data.project.city || '—'}, ${data.project.country || '—'}</span></div>
              <div class="info-row"><span class="label">${t('القدرة', 'Capacity')}</span><span class="value">${fmt(data.project.capacityKwp)} kWp</span></div>
              <div class="info-row"><span class="label">${t('تاريخ التشغيل', 'Commissioning date')}</span><span class="value">${data.project.commissionedAt ? fmtDate(data.project.commissionedAt) : '—'}</span></div>
            </div>
            <div>
              <div class="info-row"><span class="label">${t('نوع الإنفرتر', 'Inverter type')}</span><span class="value">${data.project.inverterType || '—'}</span></div>
              <div class="info-row"><span class="label">${t('سيريال الإنفرتر', 'Inverter serial')}</span><span class="value">${data.project.inverterSerial || '—'}</span></div>
              <div class="info-row"><span class="label">${t('العملة', 'Currency')}</span><span class="value">${data.project.currency}</span></div>
              <div class="info-row"><span class="label">${t('تعرفة البيع', 'Retail tariff')}</span><span class="value">${data.project.tariffRetail || '—'} ${data.project.currency}/kWh</span></div>
              <div class="info-row"><span class="label">${t('تعرفة Feed-in', 'Feed-in tariff')}</span><span class="value">${data.project.tariffFeedIn || '—'} ${data.project.currency}/kWh</span></div>
            </div>
          </div>
          ${
            data.project.sponsorName
              ? `<div style="margin-top:12px;">
                  <div class="info-row"><span class="label">${t('المراقب / الممول', 'Monitor / Funder')}</span><span class="value">${data.project.sponsorName} (${data.project.sponsorPhone || '—'})</span></div>
                </div>`
              : ''
          }
        </div>`
      : ''
  }

  ${
    hasSection('methodology') && data.methodology
      ? `<div class="section">
          <h2>${t('المنهجية والمرجعية (Methodology &amp; Guardian Provenance)', 'Methodology &amp; Guardian Provenance')}</h2>
          <div class="info-row"><span class="label">${t('المنهجية', 'Methodology')}</span><span class="value">${data.methodology.name} — ${data.methodology.label}</span></div>
          <div class="info-row"><span class="label">${t('مرجع Guardian', 'Guardian reference')}</span><span class="value mono" style="font-size:9px;">${data.methodology.guardian.policy} — ${data.methodology.guardian.sourcePath}</span></div>
          <div class="info-row"><span class="label">${t('الأدوات المعتمدة', 'Approved tools')}</span><span class="value">${(data.methodology.guardian.tools || []).join(t('، ', ', ')) || '—'}</span></div>
          <div class="info-row"><span class="label">${t('بصمة المنهجية (SHA-256)', 'Methodology fingerprint (SHA-256)')}</span><span class="value mono" style="font-size:9px;">${data.methodology.contentHash}</span></div>
          ${(data.methodology.warnings || []).map((w) => `<p style="font-size:10px;color:#b45309;margin:4px 0;">⚠ ${w}</p>`).join('')}
          ${calculationsTableHtml}
        </div>`
      : showCalculations
        ? `<div class="section">
            <h2>${t('سجل عمليات الحساب ومعامل الأداء (Calculation Runs &amp; PR)', 'Calculation Runs &amp; Performance Ratio')}</h2>
            ${calculationsTableHtml}
          </div>`
        : ''
  }

  ${
    hasSection('dataProvenance')
      ? `<div class="section">
          <h2>${t('مصادر البيانات وسلسلة التتبع (Data Provenance &amp; Traceability)', 'Data Provenance &amp; Traceability')}</h2>
          <div class="info-row"><span class="label">${t('جهاز القياس الرئيسي', 'Primary metering device')}</span><span class="value">${data.dataProvenance.primaryMeter.label}${data.dataProvenance.primaryMeter.serial ? t(' — سيريال: ', ' — Serial: ') + data.dataProvenance.primaryMeter.serial : ''}${data.dataProvenance.primaryMeter.type ? ' (' + data.dataProvenance.primaryMeter.type + ')' : ''}</span></div>
          ${
            data.dataProvenance.devices && data.dataProvenance.devices.length > 0
              ? `<table>
                  <thead><tr><th>${t('الجهاز', 'Device')}</th><th>${t('الشركة/الموديل', 'Manufacturer/Model')}</th><th>${t('السيريال', 'Serial')}</th><th>${t('البروتوكول', 'Protocol')}</th><th>${t('الحالة', 'Status')}</th></tr></thead>
                  <tbody>
                    ${data.dataProvenance.devices
                      .map(
                        (d: { name: string; manufacturer?: string | null; model?: string | null; serialNumber: string; protocol: string; status: string }) =>
                          `<tr><td>${d.name}</td><td>${[d.manufacturer, d.model].filter(Boolean).join(' / ') || '—'}</td><td class="mono">${d.serialNumber}</td><td>${d.protocol}</td><td><span class="badge ${d.status === 'connected' ? 'badge-success' : d.status === 'offline' ? 'badge-danger' : 'badge-warn'}">${d.status}</span></td></tr>`,
                      )
                      .join('')}
                  </tbody>
                </table>`
              : ''
          }
          <p style="font-size:10px;color:#64748b;margin:6px 0 4px;"><b>${t('مسار تدفق البيانات:', 'Data flow path:')}</b> ${data.dataProvenance.ingestionPath}</p>
          <div class="kpi-grid">
            <div class="kpi-card"><div class="label">${t('إجمالي القراءات', 'Total readings')}</div><div class="value" style="font-size:16px;">${fmt(data.dataProvenance.totalReadings)}</div></div>
            <div class="kpi-card info"><div class="label">${t('موثّقة على Hedera', 'Attested on Hedera')}</div><div class="value" style="font-size:16px;">${fmt(data.dataProvenance.readingsWithHederaTx)}</div></div>
            <div class="kpi-card"><div class="label">${t('تطابق Hash', 'Hash match')}</div><div class="value" style="font-size:16px;">${fmt(data.dataProvenance.readingsHashMatched)}</div></div>
            <div class="kpi-card ${data.dataProvenance.readingsHashMismatched > 0 ? 'danger' : ''}"><div class="label">${t('تعارض Hash', 'Hash mismatch')}</div><div class="value" style="font-size:16px;">${fmt(data.dataProvenance.readingsHashMismatched)}</div></div>
          </div>
          ${data.dataProvenance.hederaTopicId ? `<div class="info-row"><span class="label">Hedera Topic ID</span><span class="value mono">${data.dataProvenance.hederaTopicId}</span></div>` : ''}
        </div>`
      : ''
  }

  ${
    hasSection('fundingAttribution') && data.fundingAttribution && data.fundingAttribution.length > 0
      ? `<div class="section">
          <h2>${t('نصيب الجهات الممولة من الأثر (PCAF Attribution)', 'Funders’ Share of Impact (PCAF Attribution)')}</h2>
          <div class="info-row"><span class="label">${t('إجمالي المشروع (100%)', 'Project total (100%)')}</span><span class="value">${fmt(data.summary.totalCo2AvoidedTons)} ${t('طن CO₂e', 'tCO₂e')}</span></div>
          <table>
            <thead><tr><th>${t('الجهة الممولة', 'Funder')}</th><th>${t('نسبة الإسناد', 'Attribution share')}</th><th>${t('طريقة الاحتساب', 'Calculation method')}</th><th>${t('النصيب المُسنَد (طن CO₂e)', 'Attributed share (tCO₂e)')}</th></tr></thead>
            <tbody>
              ${data.fundingAttribution
                .map(
                  (f) =>
                    `<tr><td>${lang === 'ar' ? f.funderNameAr || f.funderName : f.funderName || f.funderNameAr}</td><td>${f.attributionSharePct}%</td><td>${f.attributionMethod === 'capital_share' ? t('نسبة رأس المال (PCAF)', 'Capital share (PCAF)') : t('إدخال يدوي', 'Manual entry')}</td><td style="font-weight:700;">${fmt(f.attributableCo2AvoidedTons)}</td></tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>`
      : ''
  }

  ${
    hasSection('attestations')
      ? data.attestations.length > 0
        ? `<div class="section">
            <h2>${t('التوثيقات على Hedera', 'Hedera Attestations')}</h2>
            <p style="font-size:10px;color:#64748b;margin:0 0 10px;">${t('شبكة Hedera:', 'Hedera network:')} <b>${data.hederaNetwork}</b></p>
            <table>
              <thead><tr><th>${t('الحالة', 'Status')}</th><th>${t('الأهلية', 'Eligibility')}</th><th>${t('عدد العناصر', 'Item count')}</th><th>Transaction ID</th><th>${t('التحقق', 'Verification')}</th></tr></thead>
              <tbody>
                ${data.attestations
                  .map(
                    (a) =>
                      `<tr><td><span class="badge ${a.status === 'confirmed' ? 'badge-success' : a.status === 'failed' || a.status === 'mismatch' ? 'badge-danger' : 'badge-warn'}">${a.status}</span></td><td>${a.eligibilityStatus ? `<span class="badge ${a.eligibilityStatus === 'eligible' ? 'badge-success' : a.eligibilityStatus === 'ineligible' ? 'badge-danger' : 'badge-warn'}">${a.eligibilityStatus}</span>` : '—'}</td><td>${a.itemCount}</td><td class="mono">${a.hederaTransactionId || '—'}</td><td>${a.explorerUrl ? `<a href="${a.explorerUrl}" style="color:#0891b2;">HashScan ↗</a>` : '—'}</td></tr>`,
                  )
                  .join('')}
              </tbody>
            </table>
            <div class="two-cols" style="margin-top:10px;">
              ${data.attestations
                .filter((a) => a.qrCodeDataUrl)
                .map(
                  (a) =>
                    `<div style="text-align:center; padding:8px; background:#f8fafc; border-radius:8px;">
                      <img src="${a.qrCodeDataUrl}" width="100" height="100" alt="${t('QR للتحقق', 'Verification QR')}" />
                      <p style="font-size:9px;color:#64748b;margin:4px 0 0;">${t('امسح للتحقق المباشر على HashScan', 'Scan to verify directly on HashScan')}</p>
                    </div>`,
                )
                .join('')}
            </div>
          </div>`
        : `<div class="section">
            <h2>${t('التوثيقات على Hedera', 'Hedera Attestations')}</h2>
            <div class="warn-box">${t('لا توجد دفعات توثيق مسجلة على شبكة Hedera ضمن هذه الفترة.', 'No Hedera attestation batches are recorded within this period.')}</div>
          </div>`
      : ''
  }

  ${
    hasSection('suspectReadings') && data.suspectReasons.length > 0
      ? `<div class="section">
          <h2>${t('القراءات المشبوهة (آخر 10)', 'Suspect readings (last 10)')}</h2>
          <table>
            <thead><tr><th>${t('وقت القياس', 'Measured at')}</th><th>${t('القيمة', 'Value')}</th><th>${t('سبب الاشتباه', 'Reason for suspicion')}</th></tr></thead>
            <tbody>
              ${data.suspectReasons
                .map((s) => `<tr><td>${fmtDate(s.measuredAt)}</td><td>${fmt(s.value)}</td><td>${s.reason || '—'}</td></tr>`)
                .join('')}
            </tbody>
          </table>
        </div>`
      : ''
  }

  ${
    hasSection('standardsMatrix')
      ? `<div class="section page-break">
          <h2>${t('الحوكمة والتوافق مع أطر ESG والتمويل الأخضر', 'Governance &amp; Alignment with ESG and Green Finance Frameworks')}</h2>
          <table>
            <thead><tr><th>${t('قسم التقرير', 'Report section')}</th><th>${t('المعايير والأطر ذات الصلة', 'Relevant standards &amp; frameworks')}</th></tr></thead>
            <tbody>
              ${data.standardsMatrix
                .map(
                  (s) =>
                    `<tr><td style="font-weight:600;">${s.section}</td><td>${s.frameworks.map((f) => `<span class="tag">${f}</span>`).join('')}</td></tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>`
      : ''
  }

  ${
    hasSection('appendixFormulas')
      ? `<div class="section">
          <h2>${t('ملحق أ: منهجية الاحتساب والصيغ المستخدمة', 'Appendix A: Calculation Methodology &amp; Formulas Used')}</h2>
          <table>
            <thead><tr><th>${t('المؤشر', 'Indicator')}</th><th>${t('الصيغة', 'Formula')}</th></tr></thead>
            <tbody>
              <tr><td>${t('الكربون المتجنب (CO₂e)', 'Avoided carbon (CO₂e)')}</td><td class="mono">${t('الطاقة المُنتَجة (kWh) × معامل انبعاث الشبكة (kgCO₂/kWh)', 'Energy generated (kWh) × grid emission factor (kgCO₂/kWh)')}</td></tr>
              <tr><td>Specific Yield</td><td class="mono">${t('إجمالي الطاقة المُولَّدة ÷ القدرة المنصوبة (kWp)', 'Total energy generated ÷ installed capacity (kWp)')}</td></tr>
              <tr><td>${t('عامل السعة', 'Capacity factor')}</td><td class="mono">${t('الطاقة المُولَّدة ÷ (القدرة المنصوبة kWp × ساعات الفترة) × 100', 'Energy generated ÷ (installed capacity kWp × period hours) × 100')}</td></tr>
              <tr><td>${t('الوفر المالي (تقديري)', 'Financial savings (estimate)')}</td><td class="mono">${t('الطاقة × (نسبة الاستهلاك الذاتي × تعرفة البيع + (1 − النسبة) × تعرفة Feed-in)', 'Energy × (self-consumption share × retail tariff + (1 − share) × feed-in tariff)')}</td></tr>
              <tr><td>${t('نصيب الممول (PCAF)', 'Funder share (PCAF)')}</td><td class="mono">${t('Attribution Factor = مبلغ التمويل ÷ القيمة الإجمالية للمشروع', 'Attribution Factor = funding amount ÷ total project value')}</td></tr>
            </tbody>
          </table>
        </div>`
      : ''
  }

  ${
    hasSection('appendixFactors')
      ? `<div class="section">
          <h2>${t('ملحق ب: عوامل الانبعاث والتحويل المستخدمة في هذه الفترة', 'Appendix B: Emission &amp; Conversion Factors Used in This Period')}</h2>
          <table>
            <thead><tr><th>${t('القيمة (kgCO₂e/kWh)', 'Value (kgCO₂e/kWh)')}</th><th>${t('المصدر', 'Source')}</th><th>${t('الإصدار', 'Version')}</th><th>${t('الحالة', 'Status')}</th></tr></thead>
            <tbody>
              ${data.summary.emissionFactorsUsed
                .map(
                  (ef) =>
                    `<tr><td style="font-weight:700;">${ef.factor}</td><td>${ef.source}</td><td>${ef.version}</td><td>${ef.fromDb ? `<span class="badge badge-success">${t('قاعدة بيانات معتمدة', 'Approved DB')}</span>` : `<span class="badge badge-warn">${t('افتراضي', 'Fallback')}</span>`}</td></tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>`
      : ''
  }

  ${
    hasSection('readingsLog')
      ? `<div class="section">
          <h2>${t('ملحق سجل القراءات التفصيلي (للتدقيق)', 'Appendix: Detailed Readings Log (for audit)')}</h2>
          <p style="font-size:10px;color:#64748b;margin:0 0 10px;">
            ${t('نطاق الفلترة:', 'Filter scope:')} <b>${profile.readingsScopeLabel}</b> •
            ${t('المعروض:', 'Showing')} ${data.readingsLog.length} ${t('من أصل', 'of')} ${fmt(data.readingsFilterMeta?.matchedCount ?? data.summary.totalReadings)} ${t('قراءة مطابقة', 'matching readings')} (${t('إجمالي الفترة:', 'period total:')} ${fmt(data.summary.totalReadings)}).
          </p>
          ${
            data.readingsLog.length > 0
              ? `<table>
                  <thead><tr><th>${t('وقت القياس', 'Measured at')}</th><th>${t('القيمة', 'Value')}</th><th>${t('النوع', 'Type')}</th><th>${t('حالة الجودة', 'Quality')}</th><th>${t('تطابق Hash', 'Hash match')}</th><th>Hedera Tx</th></tr></thead>
                  <tbody>
                    ${data.readingsLog
                      .map(
                        (r) =>
                          `<tr><td>${fmtReportDateTime(r.measuredAt)}</td><td>${fmt(r.value)} ${r.unit}</td><td>${r.metricType}</td><td><span class="badge ${['validated', 'approved', 'corrected'].includes(r.qualityStatus) ? 'badge-success' : r.qualityStatus === 'suspect' ? 'badge-warn' : 'badge-danger'}">${r.qualityStatus}</span></td><td>${r.hashMatchStatus === 'match' ? '<span class="badge badge-success">match</span>' : r.hashMatchStatus === 'mismatch' ? '<span class="badge badge-danger">mismatch</span>' : '—'}</td><td class="mono" style="font-size:8px;">${r.hederaTransactionId ? r.hederaTransactionId.slice(0, 18) + '…' : '—'}</td></tr>`,
                      )
                      .join('')}
                  </tbody>
                </table>`
              : `<div class="warn-box">${t('لا توجد قراءات تطابق فلتر السجل المحدد في هذه الفترة.', 'No readings match the selected log filter within this period.')}</div>`
          }
        </div>`
      : ''
  }

  ${
    hasSection('assurance')
      ? `<div class="section">
          <h2>${t('بيان التوكيد والقيود (Assurance Statement &amp; Limitations)', 'Assurance Statement &amp; Limitations')}</h2>
          <div class="note-box">
            <b>${t('مستوى التوكيد:', 'Assurance level:')}</b> ${t('بيانات هذا التقرير مبنية على قراءات ميدانية موثّقة رقميًا بنسبة اكتمال', 'Data in this report is based on digitally attested field readings with completeness of')} ${data.bankSummary.confidence.validPct.toFixed(1)}% ${t('ونسبة موثّقة على Hedera', 'and on-chain attested share of')} ${data.bankSummary.confidence.onChainVerifiedPct.toFixed(1)}%.
          </div>
          <div class="warn-box">
            <b>${t('قيود يجب مراعاتها:', 'Limitations to consider:')}</b>
            ${t('القيم التقديرية مبنية على معاملات مرجعية قياسية وليست قياسًا مباشرًا، والقراءات المشبوهة والمرفوضة مستبعدة تمامًا من الحسابات.', 'Estimated values rely on standard reference factors rather than direct measurement, and suspect/rejected readings are fully excluded from calculations.')}
          </div>
        </div>`
      : ''
  }

  <div class="footer">
    <p>© 2026 Eco Ledger • ${profile.heading} • ${profile.audienceLabel}</p>
    <p>${t('تقرير مُولّد آليًا في', 'Report generated automatically on')} ${fmtReportDateTime(new Date())} • ${profile.typeLabel}</p>
  </div>
</body>
</html>`
}
