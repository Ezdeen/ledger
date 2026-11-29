import { NextRequest, NextResponse } from 'next/server'
import { spawn } from 'child_process'
import { writeFile, mkdir, readFile, unlink } from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'
import { randomUUID } from 'crypto'
import { requireReportAccess } from '@/lib/authorization'
import { escapeDeep, escapeHtml, safeFileName, attachmentHeader } from '@/lib/html'
import { generateReportData, fmtReportDate, fmtReportDateTime } from '@/lib/report-data'
import { renderBankSummaryHtml } from '@/lib/report-bank-summary'
import { renderKpiCatalogHtml } from '@/lib/report-kpi-catalog'
import { dirOf, localeFromRequest, pick, type Locale } from '@/lib/i18n'

interface Params {
  params: Promise<{ id: string }>
}

// generateReportData lives in @/lib/report-data — shared with the download route so both
// always compute the exact same figures (dates, KPI catalog, attestations) from the same logic.

// أمان: كل القيم النصية القادمة من قاعدة البيانات (اسم المشروع، المدينة، الممول، الملاحظات...)
// تُهرَّب هنا مرة واحدة قبل حقنها في القالب. bankSummary وkpiGroups يهرّبان داخلياً (esc)
// فنستثنيهما لتفادي التهريب المزدوج.
function generateHTMLReport(rawData: any, rawReportName: string, lang: Locale = 'ar'): string {
  const t = (ar: string, en: string) => pick(lang, ar, en)
  const data = escapeDeep(rawData, ['bankSummary', 'kpiGroups'])
  const reportName = escapeHtml(rawReportName)
  const projectName = lang === 'ar' ? data.project.nameAr || data.project.name : data.project.name || data.project.nameAr
  const orgName = lang === 'ar' ? data.organization?.nameAr || data.organization?.name : data.organization?.name || data.organization?.nameAr
  const fmt = (n: number) => n?.toLocaleString('en-US', { maximumFractionDigits: 2 }) || '0'
  const fmtDate = fmtReportDate

  const maxEnergy = Math.max(...data.dailyData.map((d: any) => d.energy), 1)
  const chartWidth = 580
  const chartHeight = 180
  const barWidth = chartWidth / Math.max(data.dailyData.length, 1)

  const bars = data.dailyData.map((d: any, i: number) => {
    const h = (d.energy / maxEnergy) * (chartHeight - 30)
    const x = i * barWidth
    const y = chartHeight - h - 20
    return `<rect x="${x}" y="${y}" width="${barWidth - 2}" height="${h}" fill="#16a34a" rx="2"/>
            <text x="${x + barWidth/2}" y="${chartHeight - 5}" font-size="8" text-anchor="middle" fill="#666">${d.date.slice(5)}</text>`
  }).join('')

  const validPct = data.summary.dataQualityRate
  const suspectPct = data.summary.totalReadings > 0 ? (data.summary.suspectReadings / data.summary.totalReadings) * 100 : 0
  const rejectedPct = data.summary.totalReadings > 0 ? (data.summary.rejectedReadings / data.summary.totalReadings) * 100 : 0

  return `<!DOCTYPE html>
<html dir="${dirOf(lang)}" lang="${lang}">
<head>
<meta charset="UTF-8">
<title>${reportName}</title>
<style>
  @page { size: A4; margin: 1.5cm; }
  * { box-sizing: border-box; }
  body { font-family: 'Tajawal', 'Cairo', 'Noto Sans Arabic', Arial, sans-serif; color: #1a1a1a; margin: 0; padding: 20px; }
  .header { background: linear-gradient(135deg, #16a34a, #0891b2); color: white; padding: 25px; border-radius: 12px; margin-bottom: 25px; }
  .header h1 { margin: 0; font-size: 22px; }
  .header .subtitle { font-size: 13px; opacity: 0.9; margin-top: 5px; }
  .section { margin-bottom: 22px; page-break-inside: avoid; }
  .section h2 { color: #16a34a; border-bottom: 2px solid #16a34a; padding-bottom: 6px; font-size: 17px; margin: 0 0 12px 0; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 12px 0; }
  .kpi-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; text-align: center; }
  .kpi-card .label { font-size: 10px; color: #64748b; margin-bottom: 3px; }
  .kpi-card .value { font-size: 20px; font-weight: 700; color: #16a34a; }
  .kpi-card .unit { font-size: 10px; color: #64748b; }
  .kpi-card.warn .value { color: #d97706; }
  .kpi-card.danger .value { color: #dc2626; }
  .kpi-card.info .value { color: #0891b2; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 11px; }
  th { background: #16a34a; color: white; padding: 6px; text-align: start; font-weight: 600; }
  td { padding: 6px; border-bottom: 1px solid #e2e8f0; }
  tr:nth-child(even) { background: #f8fafc; }
  .badge { display: inline-block; padding: 2px 6px; border-radius: 10px; font-size: 10px; font-weight: 600; }
  .badge-success { background: #dcfce7; color: #166534; }
  .badge-warn { background: #fef3c7; color: #92400e; }
  .badge-danger { background: #fee2e2; color: #991b1b; }
  .info-row { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px dotted #e2e8f0; font-size: 12px; }
  .info-row .label { color: #64748b; }
  .info-row .value { font-weight: 600; }
  .chart-container { background: #f8fafc; border-radius: 8px; padding: 12px; margin: 12px 0; text-align: center; }
  .footer { margin-top: 25px; padding-top: 12px; border-top: 2px solid #16a34a; font-size: 10px; color: #64748b; text-align: center; }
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
  .compare-card.after { border: 1px solid #16a34a; }
  .compare-arrow { font-size: 22px; color: #16a34a; text-align: center; }
  .mono { font-family: 'Courier New', monospace; font-size: 9px; }
  .cover-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 20px; margin-top: 10px; font-size: 11px; }
  .cover-meta .info-row { border-bottom: 1px dotted rgba(255,255,255,0.35); }
  .cover-meta .info-row .label, .cover-meta .info-row .value { color: white; }
  .classification { display: inline-block; background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.4); border-radius: 6px; padding: 3px 10px; font-size: 10px; margin-top: 8px; }
</style>
</head>
<body>
  <div class="header">
    <h1>${t('تقرير الأداء البيئي الشامل -', 'Comprehensive Environmental Performance Report -')} ${projectName}</h1>
    <div class="subtitle">
      ${data.project.code} • ${data.project.city || ''} ${t('• الفترة:', '• Period:')} ${fmtDate(data.report.periodStart)} ${t('إلى', 'to')} ${fmtDate(data.report.periodEnd)}
    </div>
    <div class="cover-meta">
      <div class="info-row"><span class="label">${t('الجهة المُصدِرة', 'Issuing entity')}</span><span class="value">${orgName || '—'}${data.organization?.code ? ' (' + data.organization.code + ')' : ''}</span></div>
      <div class="info-row"><span class="label">${t('رقم التقرير', 'Report ID')}</span><span class="value mono">${data.report.id}</span></div>
      <div class="info-row"><span class="label">${t('تاريخ الإصدار', 'Issue date')}</span><span class="value">${fmtReportDateTime(new Date())}</span></div>
      <div class="info-row"><span class="label">${t('الإصدار', 'Version')}</span><span class="value">v${data.report.version || 1}</span></div>
    </div>
    <div class="classification">${t('إعداد لغرض: طلب تمويل/قرض أخضر ومرجع لبناء تقرير ESG • معدّ وفق منهجية dMRV قابلة للتدقيق', 'Prepared for: green financing/loan application and as a basis for an ESG report • Prepared under an auditable dMRV methodology')}</div>
  </div>

  ${renderBankSummaryHtml(data.bankSummary, fmtDate, lang)}

  <div class="section">
    <h2>${t('نطاق التقرير وحدوده (Scope &amp; Boundaries)', 'Report Scope &amp; Boundaries')}</h2>
    <div class="two-cols">
      <div>
        <div class="info-row"><span class="label">${t('الحد التنظيمي', 'Organizational boundary')}</span><span class="value">${t('مشروع واحد (', 'A single project (')}${data.project.code}${t(') ضمن منشأة/منظمة واحدة', ') within a single facility/organization')}</span></div>
        <div class="info-row"><span class="label">${t('الحد الزمني', 'Temporal boundary')}</span><span class="value">${fmtDate(data.report.periodStart)} — ${fmtDate(data.report.periodEnd)} (${data.dailyData.length} ${t('يوم بيانات)', 'days of data)')}</span></div>
        <div class="info-row"><span class="label">${t('نوع المشروع', 'Project type')}</span><span class="value">${data.project.projectType === 'afforestation' ? t('تشجير/استعادة بيئية', 'Afforestation / ecological restoration') : data.project.projectType === 'smart_irrigation' ? t('ري ذكي واستدامة مياه', 'Smart irrigation &amp; water sustainability') : t('طاقة شمسية (', 'Solar energy (') + (data.project.projectType || 'grid_tied') + ')'}</span></div>
        <div class="info-row"><span class="label">${t('نطاق الانبعاثات (GHG Scope)', 'Emissions scope (GHG Scope)')}</span><span class="value">${data.methodology?.guardian?.policy ? t('الأثر المتجنَّب على مستوى المشروع (', 'Project-level avoided impact (') + data.methodology.guardian.policy + ' — Guardian)' : t('Scope 2 — location-based (استبدال طاقة الشبكة/الضخ التقليدي)', 'Scope 2 — location-based (displacing grid/conventional pumping energy)')}</span></div>
      </div>
      <div>
        <div class="info-row"><span class="label">${t('منهجية الاحتساب المعتمدة', 'Approved calculation methodology')}</span><span class="value">${data.methodology?.label || data.project.methodology || 'ghg_protocol_scope2'}</span></div>
        <div class="info-row"><span class="label">${t('حالة المشروع', 'Project status')}</span><span class="value">${data.project.status || '—'}</span></div>
        <div class="info-row"><span class="label">${t('ما لا يشمله التقرير', 'Not covered by this report')}</span><span class="value">${t('انبعاثات Scope 1/3 خارج حدود المشروع، ودورة حياة تصنيع المعدات (Embodied Carbon)', 'Scope 1/3 emissions outside the project boundary, and the equipment manufacturing life cycle (Embodied Carbon)')}</span></div>
        <div class="info-row"><span class="label">${t('لغة ومرجعية التاريخ', 'Date format & calendar')}</span><span class="value">${t('تواريخ ميلادية (Gregorian) بصيغة DD/MM/YYYY', 'Gregorian dates in DD/MM/YYYY format')}</span></div>
      </div>
    </div>
  </div>

  <div class="section">
    <h2>${t('الحسابات البيئية الشاملة (Environmental KPI Catalog)', 'Comprehensive Environmental Calculations (Environmental KPI Catalog)')}</h2>
    <p style="font-size:10px;color:#64748b;margin:0 0 4px;">${t('مؤشرات هذا المشروع وهذه الفترة فقط، حسب نوع المشروع والبيانات المتوفرة. لكل مؤشر أساسه: مقيس، أو محسوب بمنهجية، أو مُسجَّل، أو تقديري.', 'Indicators for this project and this period only, according to the project type and the available data. Each indicator carries its basis: measured, calculated by methodology, recorded, or estimated.')}</p>
    ${renderKpiCatalogHtml(data.kpiGroups, lang)}
  </div>

  <div class="section">
    <h2>${t('اتجاه الإنتاج اليومي', 'Daily production trend')}</h2>
    <div class="chart-container">
      <svg width="${chartWidth}" height="${chartHeight}" viewBox="0 0 ${chartWidth} ${chartHeight}">${bars}</svg>
    </div>
  </div>

  <div class="section">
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
  </div>

  ${data.baselineComparisons && data.baselineComparisons.length > 0 ? `
  <div class="section">
    <h2>${t('مقارنة ما قبل وما بعد اعتماد الحل الأخضر (Baseline: Before vs. After)', 'Before vs. After Adopting the Green Solution (Baseline: Before vs. After)')}</h2>
    <p style="font-size:10px;color:#64748b;margin:0 0 10px;">
      ${t('خط الأساس (Before) مُشتق من بيانات تاريخية فعلية للمنشأة (فواتير كهرباء/مياه أو ساعات تشغيل مضخة) قبل التحول الأخضر، مُسقَطًا على طول فترة هذا التقرير لإتاحة مقارنة عادلة بنفس عدد الأيام. هذه المقارنة هي الدليل الكمّي على "الإضافية" (Additionality) المطلوب عادة من جهات التمويل الأخضر.', 'The baseline (Before) is derived from the facility’s actual historical data (electricity/water bills or pump operating hours) before the green transition, pro-rated to the length of this report period to allow a fair comparison over the same number of days. This comparison is the quantitative evidence of “additionality” usually required by green financiers.')}
    </p>
    ${data.baselineComparisons.map((b: any) => `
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
          <div class="value" style="font-size:19px;font-weight:700;color:#16a34a;">${fmt(b.afterCo2eTons)}</div>
          <div class="unit" style="font-size:10px;color:#64748b;">${t('طن CO₂e فعلي مقاس', 'tCO₂e actual measured')}</div>
        </div>
      </div>
      <div class="info-row"><span class="label">${t('صافي خفض الانبعاثات لهذه الفترة', 'Net emission reduction for this period')}</span><span class="value" style="color:#16a34a;">${fmt(b.reductionTons)} ${t('طن CO₂e', 'tCO₂e')}${b.reductionPct !== null ? ` (−${b.reductionPct}%)` : ''}</span></div>
      <div class="info-row"><span class="label">${t('فترة خط الأساس التاريخية المرجعية', 'Reference historical baseline period')}</span><span class="value">${b.baselinePeriodMonths} ${t('شهرًا', 'months')}</span></div>
      <div class="info-row"><span class="label">${t('معامل الانبعاث المستخدم لخط الأساس', 'Emission factor used for the baseline')}</span><span class="value">${b.emissionFactorValue ?? '—'} kgCO₂e/kWh (${b.emissionFactorSource || '—'}, ${b.emissionFactorVersion || '—'})</span></div>
      ${b.standardsApplied && b.standardsApplied.length > 0 ? `<div style="margin:6px 0;">${b.standardsApplied.map((s: string) => `<span class="tag">${s}</span>`).join('')}</div>` : ''}
      ${b.dmrvLinkageNotes ? `<p style="font-size:9.5px;color:#64748b;margin:4px 0 0;line-height:1.6;">${b.dmrvLinkageNotes}</p>` : ''}
    `).join('')}
  </div>
  ` : `
  <div class="section">
    <h2>${t('مقارنة ما قبل وما بعد اعتماد الحل الأخضر (Baseline: Before vs. After)', 'Before vs. After Adopting the Green Solution (Baseline: Before vs. After)')}</h2>
    <div class="warn-box">${t('لم يُسجَّل خط أساس (Before-State) مؤكَّد لهذا المشروع بعد. تسجيل خط الأساس (عبر فواتير الكهرباء/المياه التاريخية) يقوّي هذا التقرير كدليل على "الإضافية" عند تقديمه لجهة تمويل، ويُنصح به قبل الاستخدام النهائي كمرجع لقرض أخضر.', 'No confirmed baseline (Before-State) has been recorded for this project yet. Recording the baseline (from historical electricity/water bills) strengthens this report as evidence of “additionality” when submitted to a financier, and is recommended before final use as a reference for a green loan.')}</div>
  </div>
  `}

  <div class="section">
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
  </div>

  ${data.project.sponsorName ? `
  <div class="section">
    <h2>${t('المراقب / الممول', 'Monitor / Funder')}</h2>
    <div class="info-row"><span class="label">${t('اسم الممول', 'Funder name')}</span><span class="value">${data.project.sponsorName}</span></div>
    <div class="info-row"><span class="label">${t('رقم الاتصال', 'Contact number')}</span><span class="value">${data.project.sponsorPhone || '—'}</span></div>
  </div>
  ` : ''}

  ${data.methodology ? `
  <div class="section">
    <h2>${t('المنهجية والمرجعية (Methodology &amp; Guardian Provenance)', 'Methodology &amp; Guardian Provenance')}</h2>
    <div class="info-row"><span class="label">${t('المنهجية', 'Methodology')}</span><span class="value">${data.methodology.name} — ${data.methodology.label}</span></div>
    <div class="info-row"><span class="label">${t('مرجع Guardian', 'Guardian reference')}</span><span class="value mono" style="font-size:9px;">${data.methodology.guardian.policy} — ${data.methodology.guardian.sourcePath}</span></div>
    <div class="info-row"><span class="label">${t('الأدوات المعتمدة', 'Approved tools')}</span><span class="value">${(data.methodology.guardian.tools || []).join(t('، ', ', ')) || '—'}</span></div>
    <div class="info-row"><span class="label">${t('بصمة المنهجية (SHA-256)', 'Methodology fingerprint (SHA-256)')}</span><span class="value mono" style="font-size:9px;">${data.methodology.contentHash}</span></div>
    <div class="info-row"><span class="label">${t('درجة الادعاء — الكربون المُتجنَّب', 'Claim grade — avoided carbon')}</span><span class="value">${data.methodology.claimGrades.co2Avoided === 'methodology_compliant' ? t('مطابق للمنهجية', 'Methodology compliant') : data.methodology.claimGrades.co2Avoided === 'indicative' ? t('تقديري (Indicative)', 'Indicative') : '—'}</span></div>
    <div class="info-row"><span class="label">${t('درجة الادعاء — الإزالة بالتشجير', 'Claim grade — afforestation removal')}</span><span class="value">${data.methodology.claimGrades.co2Sequestered === 'indicative' ? t('تقديري (Indicative)', 'Indicative') : '—'}</span></div>
    ${(data.methodology.warnings || []).map((w: string) => `<p style="font-size:10px;color:#b45309;margin:4px 0;">⚠ ${w}</p>`).join('')}
    ${(data.methodology.customMethodologies || []).map((m: any) => `<p style="font-size:10px;color:#64748b;margin:4px 0;">ℹ ${m.code}: ${m.note}</p>`).join('')}
    <p style="font-size:9px;color:#64748b;margin:6px 0 0;">${t('مؤشرات تقديرية بثوابت (غير مقيسة):', 'Estimated indicators based on constants (not measured):')} ${(data.methodology.estimatedKpis || []).join(t('، ', ', '))}</p>
  </div>
  ` : ''}

  <div class="section">
    <h2>${t('مصادر البيانات وسلسلة التتبع (Data Provenance &amp; Traceability)', 'Data Provenance &amp; Traceability')}</h2>
    <div class="info-row"><span class="label">${t('جهاز القياس الرئيسي', 'Primary metering device')}</span><span class="value">${data.dataProvenance.primaryMeter.label}${data.dataProvenance.primaryMeter.serial ? t(' — سيريال: ', ' — Serial: ') + data.dataProvenance.primaryMeter.serial : ''}${data.dataProvenance.primaryMeter.type ? ' (' + data.dataProvenance.primaryMeter.type + ')' : ''}</span></div>
    ${data.dataProvenance.devices && data.dataProvenance.devices.length > 0 ? `
    <table>
      <thead><tr><th>${t('الجهاز', 'Device')}</th><th>${t('الشركة المصنّعة/الموديل', 'Manufacturer/Model')}</th><th>${t('السيريال', 'Serial')}</th><th>${t('البروتوكول', 'Protocol')}</th><th>${t('الحالة', 'Status')}</th></tr></thead>
      <tbody>
        ${data.dataProvenance.devices.map((d: any) => `<tr>
          <td>${d.name}</td>
          <td>${[d.manufacturer, d.model].filter(Boolean).join(' / ') || '—'}</td>
          <td class="mono">${d.serialNumber}</td>
          <td>${d.protocol}</td>
          <td><span class="badge ${d.status === 'connected' ? 'badge-success' : d.status === 'offline' ? 'badge-danger' : 'badge-warn'}">${d.status}</span></td>
        </tr>`).join('')}
      </tbody>
    </table>
    ` : ''}
    <p style="font-size:10px;color:#64748b;margin:6px 0 4px;"><b>${t('مسار تدفق البيانات:', 'Data flow path:')}</b> ${data.dataProvenance.ingestionPath}</p>
    <div class="kpi-grid">
      <div class="kpi-card"><div class="label">${t('إجمالي القراءات المستلمة', 'Total readings received')}</div><div class="value" style="font-size:16px;">${fmt(data.dataProvenance.totalReadings)}</div></div>
      <div class="kpi-card info"><div class="label">${t('قراءات موثّقة على Hedera', 'Readings attested on Hedera')}</div><div class="value" style="font-size:16px;">${fmt(data.dataProvenance.readingsWithHederaTx)}</div></div>
      <div class="kpi-card"><div class="label">${t('تطابق Hash (سليمة)', 'Hash match (intact)')}</div><div class="value" style="font-size:16px;">${fmt(data.dataProvenance.readingsHashMatched)}</div></div>
      <div class="kpi-card ${data.dataProvenance.readingsHashMismatched > 0 ? 'danger' : ''}"><div class="label">${t('تعارض Hash (بحاجة مراجعة)', 'Hash mismatch (needs review)')}</div><div class="value" style="font-size:16px;">${fmt(data.dataProvenance.readingsHashMismatched)}</div></div>
    </div>
    ${data.dataProvenance.hederaTopicId ? `<div class="info-row"><span class="label">${t('Hedera Topic ID الخاص بالمشروع', 'Project Hedera Topic ID')}</span><span class="value mono">${data.dataProvenance.hederaTopicId}</span></div>` : ''}
    <p style="font-size:9.5px;color:#64748b;margin-top:4px;line-height:1.6;">
      ${t('لكل قراءة يُحسِب النظام "canonicalPayloadHash" محليًا ويقارنه فوريًا بالـ Hash المُرسَل من نظام الاستقبال (n8n)؛ فقط القراءات ذات حالة جودة "مُصادَق عليها/مُعتمَدة/مُصحَّحة" (validated/approved/corrected) تدخل في الحسابات أعلاه — راجع قسم "جودة البيانات" وملحق "سجل القراءات التفصيلي" أدناه.', 'For each reading the system computes a “canonicalPayloadHash” locally and immediately compares it with the hash sent by the ingestion system (n8n); only readings with a quality status of “validated/approved/corrected” enter the calculations above — see the “Data quality” section and the “Detailed readings log” appendix below.')}
    </p>
  </div>

  ${data.fundingAttribution && data.fundingAttribution.length > 0 ? `
  <div class="section">
    <h2>${t('نصيب الجهات الممولة من الأثر (PCAF Attribution)', 'Funders’ Share of Impact (PCAF Attribution)')}</h2>
    <div class="info-row"><span class="label">${t('إجمالي المشروع (100%)', 'Project total (100%)')}</span><span class="value">${fmt(data.summary.totalCo2AvoidedTons)} ${t('طن CO₂e', 'tCO₂e')}</span></div>
    <table>
      <thead><tr><th>${t('الجهة الممولة', 'Funder')}</th><th>${t('نسبة الإسناد', 'Attribution share')}</th><th>${t('طريقة الاحتساب', 'Calculation method')}</th><th>${t('النصيب المُسنَد (طن CO₂e)', 'Attributed share (tCO₂e)')}</th></tr></thead>
      <tbody>
        ${data.fundingAttribution.map((f: any) => `<tr>
          <td>${lang === 'ar' ? f.funderNameAr || f.funderName : f.funderName || f.funderNameAr}</td>
          <td>${f.attributionSharePct}%</td>
          <td>${f.attributionMethod === 'capital_share' ? t('نسبة رأس المال (PCAF)', 'Capital share (PCAF)') : t('إدخال يدوي', 'Manual entry')}</td>
          <td style="font-weight:700;">${fmt(f.attributableCo2AvoidedTons)}</td>
        </tr>`).join('')}
      </tbody>
    </table>
    <p style="font-size:10px;color:#64748b;margin-top:6px;">
      ${t('النصيب المُسنَد لكل ممول مُشتق من إجمالي أثر المشروع أعلاه بحسب نسبة مساهمة كل جهة (Attribution Factor = Outstanding Amount / Total Project Value)، وفق منهجية PCAF لتمويل المشاريع. لا يُستبدل رقم المشروع الكلي بهذه الأنصبة في أي مكان من هذا التقرير.', 'Each funder’s attributed share is derived from the project’s total impact above according to each party’s contribution share (Attribution Factor = Outstanding Amount / Total Project Value), following the PCAF methodology for project finance. The project’s overall figure is not replaced by these shares anywhere in this report.')}
    </p>
  </div>
  ` : ''}

  ${data.attestations.length > 0 ? `
  <div class="section">
    <h2>${t('التوثيقات على Hedera', 'Hedera Attestations')}</h2>
    <p style="font-size:10px;color:#64748b;margin:0 0 10px;">${t('شبكة Hedera:', 'Hedera network:')} <b>${data.hederaNetwork}</b> ${t('— كل دفعة تمثّل تجزئة (hash) غير قابلة للتعديل لبيانات هذه الفترة، مسجّلة على سلسلة الكتل.', '— each batch represents an immutable hash of this period’s data, recorded on the blockchain.')}</p>
    <table>
      <thead><tr><th>${t('الحالة', 'Status')}</th><th>${t('الأهلية', 'Eligibility')}</th><th>${t('عدد العناصر', 'Item count')}</th><th>Transaction ID</th><th>${t('التحقق', 'Verification')}</th></tr></thead>
      <tbody>
        ${data.attestations.map((a: any) => `<tr>
          <td><span class="badge ${a.status === 'confirmed' ? 'badge-success' : a.status === 'failed' || a.status === 'mismatch' ? 'badge-danger' : 'badge-warn'}">${a.status}</span></td>
          <td>${a.eligibilityStatus ? `<span class="badge ${a.eligibilityStatus === 'eligible' ? 'badge-success' : a.eligibilityStatus === 'ineligible' ? 'badge-danger' : 'badge-warn'}">${a.eligibilityStatus}</span>` : '—'}</td>
          <td>${a.itemCount}</td>
          <td style="font-family: monospace; font-size: 9px;">${a.hederaTransactionId || '—'}</td>
          <td>${a.explorerUrl ? `<a href="${a.explorerUrl}" style="color:#0891b2;">HashScan ↗</a>` : '—'}</td>
        </tr>`).join('')}
      </tbody>
    </table>
    <div class="two-cols" style="margin-top:10px;">
      ${data.attestations.filter((a: any) => a.qrCodeDataUrl).map((a: any) => `
        <div style="text-align:center; padding:8px; background:#f8fafc; border-radius:8px;">
          <img src="${a.qrCodeDataUrl}" width="100" height="100" alt="${t('QR للتحقق', 'Verification QR')}" />
          <p style="font-size:9px;color:#64748b;margin:4px 0 0;">${t('امسح للتحقق المباشر على HashScan', 'Scan to verify directly on HashScan')}</p>
        </div>
      `).join('')}
    </div>
  </div>
  ` : ''}

  ${data.suspectReasons.length > 0 ? `
  <div class="section">
    <h2>${t('القراءات المشبوهة (آخر 10)', 'Suspect readings (last 10)')}</h2>
    <table>
      <thead><tr><th>${t('وقت القياس', 'Measured at')}</th><th>${t('القيمة', 'Value')}</th><th>${t('سبب الاشتباه', 'Reason for suspicion')}</th></tr></thead>
      <tbody>
        ${data.suspectReasons.map((s: any) => `<tr><td>${fmtDate(s.measuredAt)}</td><td>${fmt(s.value)} kWh</td><td>${s.reason || '—'}</td></tr>`).join('')}
      </tbody>
    </table>
  </div>
  ` : ''}

  <div class="section page-break">
    <h2>${t('الحوكمة والتوافق مع أطر ESG والتمويل الأخضر', 'Governance &amp; Alignment with ESG and Green Finance Frameworks')}</h2>
    <p style="font-size:10px;color:#64748b;margin:0 0 10px;">
      ${t('يربط الجدول التالي كل قسم من أقسام هذا التقرير بالمعيار/الإطار الدولي الذي يستند إليه منهجيًا، لتسهيل استخدام التقرير كوثيقة داعمة لطلب تمويل أخضر، أو كمدخل مباشر لبناء تقرير ESG مستقل للمنشأة.', 'The following table links each section of this report to the international standard/framework it is methodologically based on, to make it easier to use the report as a supporting document for a green finance application, or as a direct input to building a standalone ESG report for the facility.')}
    </p>
    <table>
      <thead><tr><th>${t('قسم التقرير', 'Report section')}</th><th>${t('المعايير والأطر ذات الصلة', 'Relevant standards &amp; frameworks')}</th></tr></thead>
      <tbody>
        ${data.standardsMatrix.map((s: any) => `<tr>
          <td style="font-weight:600;">${s.section}</td>
          <td>${s.frameworks.map((f: string) => `<span class="tag">${f}</span>`).join('')}</td>
        </tr>`).join('')}
      </tbody>
    </table>
  </div>

  <div class="section">
    <h2>${t('ملحق أ: منهجية الاحتساب والصيغ المستخدمة', 'Appendix A: Calculation Methodology &amp; Formulas Used')}</h2>
    <table>
      <thead><tr><th>${t('المؤشر', 'Indicator')}</th><th>${t('الصيغة', 'Formula')}</th></tr></thead>
      <tbody>
        <tr><td>${t('الكربون المتجنب (CO₂e)', 'Avoided carbon (CO₂e)')}</td><td class="mono">${t('الطاقة المُنتَجة (kWh) × معامل انبعاث الشبكة (kgCO₂/kWh) — صيغة CDM AMS-I.D كما في Guardian', 'Energy generated (kWh) × grid emission factor (kgCO₂/kWh) — CDM AMS-I.D formula as in Guardian')}</td></tr>
                <tr><td>Specific Yield</td><td class="mono">${t('إجمالي الطاقة المُولَّدة ÷ القدرة المنصوبة (kWp)', 'Total energy generated ÷ installed capacity (kWp)')}</td></tr>
        <tr><td>${t('عامل السعة', 'Capacity factor')}</td><td class="mono">${t('الطاقة المُولَّدة ÷ (القدرة المنصوبة kWp × عدد ساعات الفترة) × 100', 'Energy generated ÷ (installed capacity kWp × period hours) × 100')}</td></tr>
        <tr><td>${t('الوفر المالي (تقديري)', 'Financial savings (estimate)')}</td><td class="mono">${t('الطاقة المُنتَجة × (نسبة الاستهلاك الذاتي المفترضة × تعرفة البيع + (1 − النسبة) × تعرفة Feed-in)', 'Energy generated × (assumed self-consumption share × retail tariff + (1 − share) × feed-in tariff)')}</td></tr>
        <tr><td>${t('نصيب الممول (PCAF)', 'Funder share (PCAF)')}</td><td class="mono">${t('Attribution Factor = مبلغ التمويل ÷ القيمة الإجمالية للمشروع؛ النصيب = Factor × إجمالي أثر المشروع', 'Attribution Factor = funding amount ÷ total project value; share = Factor × total project impact')}</td></tr>
        <tr><td>${t('أشجار/سيارات مكافئة', 'Equivalent trees/cars')}</td><td class="mono">${t('إجمالي CO₂e المتجنب ÷ عامل تحويل مرجعي (كغم CO₂/شجرة/سنة أو كغم CO₂/كم)', 'Total avoided CO₂e ÷ reference conversion factor (kg CO₂/tree/year or kg CO₂/km)')}</td></tr>
        ${data.bankSummary.kind === 'afforestation' ? `<tr><td>${t('الكربون المُحتجَز (تشجير)', 'Sequestered carbon (afforestation)')}</td><td class="mono">${t('تقدير: عدد الأشجار الحية (العدد × نسبة البقاء) × معدل امتصاص سنوي لكل شجرة × سنوات حتى نهاية الفترة (غير قياس للكتلة الحيوية)', 'Estimate: living trees (count × survival rate) × annual per-tree uptake rate × years to end of period (not a biomass measurement)')}</td></tr>` : ''}
        ${data.bankSummary.kind === 'irrigation' ? `<tr><td>${t('توفير المياه (ري ذكي)', 'Water savings (smart irrigation)')}</td><td class="mono">${t('(استهلاك خط الأساس التقديري − الاستهلاك الفعلي المقاس) ÷ استهلاك خط الأساس × 100%', '(estimated baseline consumption − actual measured consumption) ÷ baseline consumption × 100%')}</td></tr>` : `<tr><td>${t('مياه موفّرة (طاقة شمسية)', 'Water saved (solar energy)')}</td><td class="mono">${t('تقدير مرجعي = إجمالي الطاقة المُولَّدة × 1.5 لتر/kWh (مقارنة بمحطات توليد حرارية تقليدية)', 'Reference estimate = total energy generated × 1.5 L/kWh (compared with conventional thermal power plants)')}</td></tr>`}
        <tr><td>${t('خط الأساس - الطاقة (Before)', 'Baseline - energy (Before)')}</td><td class="mono">${t('kWh المُستهلَك = إجمالي الفاتورة التاريخية ÷ تعرفة الكهرباء؛ tCO₂e = kWh × معامل الانبعاث ÷ 1000', 'kWh consumed = total historical bill ÷ electricity tariff; tCO₂e = kWh × emission factor ÷ 1000')}</td></tr>
        <tr><td>${t('خط الأساس - المياه (Before)', 'Baseline - water (Before)')}</td><td class="mono">${t('حجم المياه = الفاتورة ÷ تعرفة اللتر (أو من قدرة/ساعات تشغيل المضخة)؛ الكربون المتضمَّن = طاقة الضخ × معامل الانبعاث ÷ 1000', 'Water volume = bill ÷ per-litre tariff (or from pump capacity/operating hours); embodied carbon = pumping energy × emission factor ÷ 1000')}</td></tr>
      </tbody>
    </table>
    <p style="font-size:9.5px;color:#64748b;margin-top:6px;">${t('جميع الصيغ أعلاه مطابقة لمنهجية القسم المقابل في لوحة "الحسابات" بالمنصة (نفس كود الاحتساب، مصدر بيانات واحد لا يتغير بين الشاشات والتقارير).', 'All formulas above match the methodology of the corresponding section in the platform’s “Calculations” panel (same calculation code, a single data source that does not change between screens and reports).')}</p>
  </div>

  <div class="section">
    <h2>${t('ملحق ب: عوامل الانبعاث والتحويل المستخدمة في هذه الفترة', 'Appendix B: Emission &amp; Conversion Factors Used in This Period')}</h2>
    <table>
      <thead><tr><th>${t('القيمة (kgCO₂e/kWh)', 'Value (kgCO₂e/kWh)')}</th><th>${t('المصدر', 'Source')}</th><th>${t('الإصدار', 'Version')}</th><th>${t('من قاعدة بيانات مُعتمَدة؟', 'From an approved database?')}</th></tr></thead>
      <tbody>
        ${data.summary.emissionFactorsUsed.map((ef: any) => `<tr>
          <td style="font-weight:700;">${ef.factor}</td>
          <td>${ef.source}</td>
          <td>${ef.version}</td>
          <td>${ef.fromDb ? `<span class="badge badge-success">${t('نعم', 'Yes')}</span>` : `<span class="badge badge-warn">${t('قيمة احتياطية افتراضية', 'Default fallback value')}</span>`}</td>
        </tr>`).join('')}
      </tbody>
    </table>
  </div>

  <div class="section">
    <h2>${t('ملحق ج: سجل القراءات التفصيلي (للتدقيق)', 'Appendix C: Detailed Readings Log (for audit)')}</h2>
    <p style="font-size:10px;color:#64748b;margin:0 0 10px;">
      ${t('عيّنة من سجل القراءات الخام لهذه الفترة (حتى', 'A sample of the raw readings log for this period (up to')} ${data.readingsLog.length} ${t('قراءة معروضة هنا للاختصار)', 'readings shown here for brevity)')}${data.readingsLogTruncated ? `${t('، من إجمالي', ', out of')} ${fmt(data.summary.totalReadings)} ${t('قراءة. السجل الكامل متاح عبر تصدير CSV/JSON من داخل المنصة لأي مراجع أو مدقق خارجي.', 'readings. The full log is available via CSV/JSON export from within the platform for any external reviewer or auditor.')}` : '.'}
    </p>
    <table>
      <thead><tr><th>${t('وقت القياس', 'Measured at')}</th><th>${t('القيمة', 'Value')}</th><th>${t('النوع', 'Type')}</th><th>${t('حالة الجودة', 'Quality status')}</th><th>${t('تطابق Hash', 'Hash match')}</th><th>Hedera Tx</th></tr></thead>
      <tbody>
        ${data.readingsLog.map((r: any) => `<tr>
          <td>${fmtReportDateTime(r.measuredAt)}</td>
          <td>${fmt(r.value)} ${r.unit}</td>
          <td>${r.metricType}</td>
          <td><span class="badge ${['validated', 'approved', 'corrected'].includes(r.qualityStatus) ? 'badge-success' : r.qualityStatus === 'suspect' ? 'badge-warn' : r.qualityStatus === 'rejected' ? 'badge-danger' : 'badge-warn'}">${r.qualityStatus}</span></td>
          <td>${r.hashMatchStatus === 'match' ? '<span class="badge badge-success">match</span>' : r.hashMatchStatus === 'mismatch' ? '<span class="badge badge-danger">mismatch</span>' : '—'}</td>
          <td class="mono" style="font-size:8px;">${r.hederaTransactionId ? r.hederaTransactionId.slice(0, 18) + '…' : '—'}</td>
        </tr>`).join('')}
      </tbody>
    </table>
  </div>

  <div class="section">
    <h2>${t('بيان التوكيد والقيود (Assurance Statement &amp; Limitations)', 'Assurance Statement &amp; Limitations')}</h2>
    <div class="note-box">
      <b>${t('مستوى التوكيد:', 'Assurance level:')}</b> ${t('بيانات هذا التقرير مبنية على قراءات ميدانية موثّقة رقميًا (Hash) ومُثبَّتة على سجل لامركزي غير قابل للتعديل (شبكة Hedera)، بنسبة اكتمال بيانات', 'This report’s data is based on digitally attested (hashed) field readings anchored on an immutable decentralized ledger (Hedera network), with a data completeness of')} ${data.bankSummary.confidence.validPct.toFixed(1)}${t('% ونسبة بيانات موثّقة على السلسلة', '% and an on-chain attested data share of')} ${data.bankSummary.confidence.onChainVerifiedPct.toFixed(1)}${t('% لهذه الفترة. هذا يوفّر توكيدًا قريبًا من مبادئ ISAE 3410 الخاصة بتأكيدات غازات الاحتباس الحراري، دون أن يشكّل توكيدًا رسميًا من طرف ثالث مستقل (third-party assurance) ما لم يُذكر خلاف ذلك صراحةً.', '% for this period. This provides assurance close to the ISAE 3410 principles for greenhouse gas assertions, without constituting formal independent third-party assurance unless explicitly stated otherwise.')}
    </div>
    <div class="warn-box">
      <b>${t('قيود يجب مراعاتها:', 'Limitations to consider:')}</b>
      ${t('القيم المُشار إليها في هذا التقرير بأنها "تقديرية" (مثل: توفير المياه لمشاريع الطاقة الشمسية غير المُزوَّدة بعداد مياه ذكي) مبنية على معاملات تحويل مرجعية قياسية وليست قياسًا مباشرًا. حدود التقرير تقتصر على Scope 2 لموقع المشروع، ولا تشمل انبعاثات دورة التصنيع للمعدات (Embodied Carbon) أو سلسلة الإمداد. القراءات المصنّفة "مشبوهة" أو "مرفوضة" (راجع قسم جودة البيانات) استُبعدت بالكامل من كل الحسابات أعلاه ولم تُدرَج في أي مجموع.', 'Values described in this report as “estimated” (e.g. water savings for solar projects without a smart water meter) are based on standard reference conversion factors and are not direct measurements. The report boundary is limited to Scope 2 at the project site and excludes equipment manufacturing life-cycle emissions (Embodied Carbon) and the supply chain. Readings classified as “suspect” or “rejected” (see the Data quality section) were fully excluded from all calculations above and are not included in any total.')}
    </div>
  </div>

  <div class="section">
    <h2>${t('قاموس المصطلحات', 'Glossary')}</h2>
    <table>
      <thead><tr><th>${t('المصطلح', 'Term')}</th><th>${t('التعريف', 'Definition')}</th></tr></thead>
      <tbody>
        <tr><td>dMRV</td><td>${t('القياس والتحقق والإبلاغ الرقمي (Digital Measurement, Reporting & Verification)', 'Digital Measurement, Reporting & Verification')}</td></tr>
        <tr><td>Scope 2</td><td>${t('الانبعاثات غير المباشرة الناتجة عن استهلاك الطاقة المُشتراة من الشبكة، وفق GHG Protocol', 'Indirect emissions from the consumption of purchased grid energy, per the GHG Protocol')}</td></tr>
        <tr><td>PCAF</td><td>${t('Partnership for Carbon Accounting Financials — منهجية موحدة لإسناد الأثر الكربوني للجهات المموِّلة', 'Partnership for Carbon Accounting Financials — a unified methodology for attributing carbon impact to financing parties')}</td></tr>
        <tr><td>Attribution Factor</td><td>${t('نسبة إسناد أثر المشروع لجهة تمويل معيّنة بحسب حصتها من إجمالي قيمة المشروع', 'The share of project impact attributed to a given funder according to its share of total project value')}</td></tr>
        <tr><td>Additionality</td><td>${t('الأثر الإضافي الذي لم يكن ليحدث لولا اعتماد الحل الأخضر — يُقاس بمقارنة "قبل/بعد"', 'The additional impact that would not have occurred without adopting the green solution — measured by a “before/after” comparison')}</td></tr>
        <tr><td>Attestation Batch</td><td>${t('دفعة بيانات مُجمَّعة ومُجزَّأة (hash) ومُثبَّتة على شبكة Hedera كسجل غير قابل للتعديل', 'A batch of aggregated, hashed data anchored on the Hedera network as an immutable record')}</td></tr>
        <tr><td>hashMatchStatus</td><td>${t('نتيجة مطابقة تجزئة (hash) البيانات المُعاد احتسابها داخل المنصة مع التجزئة المُرسَلة وقت الاستقبال', 'The result of matching the hash recomputed inside the platform against the hash sent at ingestion time')}</td></tr>
      </tbody>
    </table>
  </div>

  <div class="footer">
    <p>${t('© 2026 Eco Ledger • منصة dMRV للمنشآت الصغيرة والمتوسطة', '© 2026 Eco Ledger • dMRV Platform for SMEs')}</p>
    <p>${t('تقرير مُولّد آليًا في', 'Report generated automatically on')} ${fmtReportDateTime(new Date())} • GHG Protocol Scope 2 • Methodology v1.2</p>
    <p>${t('معامل الانبعاث المُستخدم لهذه الفترة:', 'Emission factor used for this period:')} ${data.summary.emissionFactor} ${t('kgCO₂e/kWh (بحسب دولة المشروع وتاريخ كل قراءة)', 'kgCO₂e/kWh (by project country and each reading’s date)')}</p>
    <p style="margin-top:4px;">${t('هذا التقرير مُعدّ آليًا من بيانات موثّقة رقميًا، ويُنصح بمراجعته من جهة تدقيق مستقلة قبل اعتماده رسميًا في ملفات تمويل أو إفصاح ESG خارجي.', 'This report is generated automatically from digitally attested data; an independent audit review is recommended before it is formally relied on in financing files or external ESG disclosure.')}</p>
  </div>
</body>
</html>`
}

export async function GET(request: NextRequest, { params }: Params) {
  let htmlPath: string | null = null
  let pdfPath: string | null = null
  const lang = localeFromRequest(request)
  const t = (ar: string, en: string) => pick(lang, ar, en)

  try {
    const { id } = await params
    // Authorization: require report:download permission
    // عزل المنظمات + عزل مدير المشروع على مستوى التقرير (كان الفحص بالدور فقط)
    const auth = await requireReportAccess(id, 'report:download')
    if (!auth.authorized) return auth.response

    const data = await generateReportData(id, lang)
    if (!data) {
      return NextResponse.json({ error: t('التقرير غير موجود', 'Report not found') }, { status: 404 })
    }

    // أمان: رمز المشروع يدخل المسار وترويسة التنزيل، فيُحوَّل لاسم آمن دائماً
    const reportName = safeFileName(`${data.project.code}-report-${data.report.periodStart.toISOString().slice(0, 10)}`)

    console.info('Generate PDF:', { reportId: data.report.id, project: data.project.code, readings: data.dailyData.length })

    // If no readings, return friendly HTML explaining empty data
    if (!data.dailyData || data.dailyData.length === 0 || (data.summary && data.summary.totalReadings === 0)) {
      const msgHtml = `<!doctype html><html dir="${dirOf(lang)}" lang="${lang}"><head><meta charset="utf-8"><title>${reportName}</title></head><body><div style="font-family:Arial,Helvetica,sans-serif;padding:30px;text-align:center;"><h2>${t('لا توجد بيانات للتقرير في الفترة المحددة', 'No report data for the selected period')}</h2><p>${t('لا توجد قراءات للطاقة ضمن الفترة', 'There are no energy readings within the period')} ${fmtReportDate(data.report.periodStart)} ${t('إلى', 'to')} ${fmtReportDate(data.report.periodEnd)}.</p></div></body></html>`
      return new NextResponse(msgHtml, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Disposition': attachmentHeader(reportName, 'html'),
        },
      })
    }

    const html = generateHTMLReport(data, reportName, lang)

    console.info('Generate PDF:', { reportId: data.report.id, project: data.project.code, readings: data.dailyData.length })

    // Save HTML to temp file
    const tmpDir = path.join(process.cwd(), 'tmp', 'report-pdfs')
    if (!existsSync(tmpDir)) {
      await mkdir(tmpDir, { recursive: true })
    }
    // اسم عشوائي بالكامل: لا يتأثر بأي مدخل من المستخدم
    const tmpBase = randomUUID()
    htmlPath = path.join(tmpDir, `${tmpBase}.html`)
    pdfPath = path.join(tmpDir, `${tmpBase}.pdf`)
    await writeFile(htmlPath, html, 'utf-8')

    // Use project-local script path so it works on developers' machines
    const scriptPath = path.join(process.cwd(), 'scripts', 'html-to-pdf.js')

    if (!existsSync(scriptPath)) {
      console.error('PDF script not found at:', scriptPath)
      // Fallback: return HTML
      return new NextResponse(html, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Disposition': attachmentHeader(reportName, 'html'),
        },
      })
    }

    // Run Playwright conversion with timeout
    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      const timeout = setTimeout(() => {
        try {
          proc.kill('SIGKILL')
        } catch (e) {}
        reject(new Error('PDF generation timeout after 30 seconds'))
      }, 30000)

      // PLAYWRIGHT_BROWSERS_PATH=0 يجبر Playwright على البحث عن المتصفح داخل
      // node_modules/playwright-core بدل المسار الافتراضي (~/.cache/ms-playwright)
      // الذي لا ينتقل مع .next/standalone على Render — انظر نفس الشرح المفصّل في
      // src/app/api/portfolio-reports/[id]/pdf/route.ts
      const proc = spawn('node', [scriptPath, htmlPath!, pdfPath!], {
        stdio: ['pipe', 'pipe', 'pipe'],
        cwd: process.cwd(),
        env: {
          ...process.env,
          PLAYWRIGHT_BROWSERS_PATH: '0',
        },
      })

      let stdout = ''
      let stderr = ''
      proc.stdout.on('data', (chunk) => {
        stdout += chunk.toString()
      })
      proc.stderr.on('data', (chunk) => {
        stderr += chunk.toString()
      })
      proc.on('close', async (code) => {
        clearTimeout(timeout)
        if (code !== 0) {
          console.error('Playwright exit code:', code, 'stderr:', stderr)
          reject(new Error(`Playwright failed (exit ${code}): ${stderr || stdout}`))
          return
        }
        try {
          const pdf = await readFile(pdfPath!)
          resolve(pdf)
        } catch (e: any) {
          console.error('Failed to read PDF file:', e.message)
          reject(new Error(`Failed to read generated PDF: ${e.message}`))
        }
      })
      proc.on('error', (err) => {
        clearTimeout(timeout)
        console.error('Process spawn error:', err)
        reject(err)
      })
    })

    // Cleanup temp files
    await unlink(htmlPath).catch(() => {})
    await unlink(pdfPath).catch(() => {})

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': attachmentHeader(reportName, 'pdf'),
        'Content-Length': pdfBuffer.length.toString(),
        'Cache-Control': 'no-cache',
      },
    })
  } catch (error: any) {
    console.error('PDF generation error:', error.message || error)
    // Cleanup on error
    if (htmlPath) await unlink(htmlPath).catch(() => {})
    if (pdfPath) await unlink(pdfPath).catch(() => {})

    return NextResponse.json(
      {
        error: t('فشل توليد ملف PDF', 'Failed to generate the PDF file'),
      },
      { status: 500 },
    )
  }
}
