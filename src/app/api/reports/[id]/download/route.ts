import { NextRequest, NextResponse } from 'next/server'
import { requireReportAccess } from '@/lib/authorization'
import { escapeDeep, escapeHtml, safeFileName, attachmentHeader } from '@/lib/html'
import { generateReportData, fmtReportDate, fmtReportDateTime } from '@/lib/report-data'
import { renderBankSummaryHtml } from '@/lib/report-bank-summary'
import { renderKpiCatalogHtml, kpiGroupsToCsvRows } from '@/lib/report-kpi-catalog'
import { dirOf, localeFromRequest, pick, type Locale } from '@/lib/i18n'

interface Params {
  params: Promise<{ id: string }>
}

// generateReportData lives in @/lib/report-data — shared with the PDF route so both
// always compute the exact same figures from the exact same logic.

export async function GET(request: NextRequest, { params }: Params) {
  const lang = localeFromRequest(request)
  const t = (ar: string, en: string) => pick(lang, ar, en)
  const projectLabel = (p: { nameAr?: string | null; name?: string | null }) =>
    lang === 'ar' ? p.nameAr || p.name : p.name || p.nameAr
  const funderLabel = (f: { funderNameAr?: string | null; funderName?: string | null }) =>
    lang === 'ar' ? f.funderNameAr || f.funderName : f.funderName || f.funderNameAr
  try {
    const { id } = await params
    // Authorization: require report:download permission
    // عزل المنظمات + عزل مدير المشروع على مستوى التقرير (كان الفحص بالدور فقط)
    const auth = await requireReportAccess(id, 'report:download')
    if (!auth.authorized) return auth.response

    const { searchParams } = new URL(request.url)
    const format = searchParams.get('format') || 'json' // json, csv, html

    const data = await generateReportData(id, lang)
    if (!data) {
      return NextResponse.json({ error: t('التقرير غير موجود', 'Report not found') }, { status: 404 })
    }

    // أمان: يُستخدم في ترويسة التنزيل، فيُحوَّل لاسم آمن دائماً
    const reportName = safeFileName(`${data.project.code}-report-${data.report.periodStart.toISOString().slice(0, 10)}`)

    if (format === 'csv') {
      // Generate CSV
      const rows: string[] = []
      rows.push(t('# تقرير الأداء الشامل', '# Comprehensive Performance Report'))
      rows.push(`${t('# المشروع,', '# Project,')}${projectLabel(data.project)}`)
      rows.push(`${t('# الرمز,', '# Code,')}${data.project.code}`)
      rows.push(`${t('# الفترة,', '# Period,')}${fmtReportDate(data.report.periodStart)} ${t('إلى', 'to')} ${fmtReportDate(data.report.periodEnd)}`)
      rows.push('')
      rows.push(t('# الملخص التنفيذي', '# Executive Summary'))
      rows.push(t('المؤشر,القيمة,الوحدة', 'Indicator,Value,Unit'))
      rows.push(`${t('إجمالي الطاقة,', 'Total energy,')}${data.summary.totalEnergy},kWh`)
      rows.push(`${t('الكربون المتجنب,', 'Avoided carbon,')}${data.summary.totalCo2Avoided},kgCO2e`)
      rows.push(`${t('الكربون المتجنب,', 'Avoided carbon,')}${data.summary.totalCo2AvoidedTons},tCO2e`)
      rows.push(`${t('الوفر المالي,', 'Financial savings,')}${data.summary.totalSavings},${data.project.currency}`)
      rows.push(`Specific Yield,${data.summary.specificYield},kWh/kWp`)
      rows.push(`${t('عامل السعة,', 'Capacity factor,')}${data.summary.capacityFactor},%`)
      rows.push(`${t('مستوى الثقة بالبيانات,', 'Data confidence level,')}${data.bankSummary.confidence.level},`)
      rows.push(`${t('تغطية أيام الفترة,', 'Period day coverage,')}${data.bankSummary.confidence.coveragePct},%`)
      rows.push(`${t('القراءات الصحيحة,', 'Valid readings,')}${data.summary.validReadings}${t(',قراءة', ',readings')}`)
      rows.push(`${t('القراءات المشبوهة,', 'Suspect readings,')}${data.summary.suspectReadings}${t(',قراءة', ',readings')}`)
      rows.push(`${t('القراءات المرفوضة,', 'Rejected readings,')}${data.summary.rejectedReadings}${t(',قراءة', ',readings')}`)
      rows.push(`${t('نسبة جودة البيانات,', 'Data quality rate,')}${data.summary.dataQualityRate.toFixed(2)},%`)
      rows.push(`${t('أشجار مكافئة,', 'Tree equivalent,')}${data.summary.treeEquivalent}${t(',شجرة', ',trees')}`)
      rows.push(`${t('كم سيارة متجنّب,', 'Car km avoided,')}${data.summary.carKmAvoided},km`)
      rows.push('')
      rows.push(t('# الحسابات البيئية الشاملة (Environmental KPI Catalog)', '# Comprehensive Environmental Calculations (Environmental KPI Catalog)'))
      rows.push(...kpiGroupsToCsvRows(data.kpiGroups, lang))
      rows.push('')
      rows.push(t('# البيانات اليومية', '# Daily data'))
      rows.push(t('التاريخ,الطاقة (kWh),CO2 (kg),الوفر', 'Date,Energy (kWh),CO2 (kg),Savings'))
      for (const d of data.dailyData) {
        rows.push(`${d.date},${d.energy},${d.co2},${d.savings}`)
      }
      rows.push('')
      rows.push(t('# التوثيقات على Hedera', '# Hedera attestations'))
      rows.push(t('الحالة,عدد العناصر,Transaction ID,Consensus Timestamp,رابط التحقق', 'Status,Item count,Transaction ID,Consensus Timestamp,Verification link'))
      for (const a of data.attestations) {
        rows.push(`${a.status},${a.itemCount},${a.hederaTransactionId || '—'},${a.consensusTimestamp || '—'},${a.explorerUrl || '—'}`)
      }

      if (data.fundingAttribution && data.fundingAttribution.length > 0) {
        rows.push('')
        rows.push(t('# نصيب الجهات الممولة من الأثر (PCAF Attribution)', '# Funders’ share of impact (PCAF Attribution)'))
        rows.push(`${t('# إجمالي المشروع (100%),', '# Project total (100%),')}${data.summary.totalCo2AvoidedTons},tCO2e`)
        rows.push(t('الجهة الممولة,نسبة الإسناد (%),طريقة الاحتساب,النصيب المُسنَد (tCO2e),النصيب المُسنَد (kgCO2e)', 'Funder,Attribution share (%),Calculation method,Attributed share (tCO2e),Attributed share (kgCO2e)'))
        for (const f of data.fundingAttribution) {
          const method = f.attributionMethod === 'capital_share' ? t('نسبة رأس المال (PCAF)', 'Capital share (PCAF)') : t('إدخال يدوي', 'Manual entry')
          rows.push(`${funderLabel(f)},${f.attributionSharePct},${method},${f.attributableCo2AvoidedTons},${f.attributableCo2AvoidedKg}`)
        }
      }

      if (data.baselineComparisons && data.baselineComparisons.length > 0) {
        rows.push('')
        rows.push(t('# مقارنة ما قبل/ما بعد اعتماد الحل الأخضر (Baseline)', '# Before/After adopting the green solution (Baseline)'))
        rows.push(t('الفئة,قبل (tCO2e مُسقَطة لنفس الفترة),بعد (tCO2e فعلي),صافي الخفض (tCO2e),نسبة الخفض (%),فترة خط الأساس (أشهر),مصدر معامل الانبعاث', 'Category,Before (tCO2e pro-rated to the same period),After (tCO2e actual),Net reduction (tCO2e),Reduction (%),Baseline period (months),Emission factor source'))
        for (const b of data.baselineComparisons) {
          rows.push(`${b.categoryLabel},${b.baselineCo2eTonsProRated},${b.afterCo2eTons},${b.reductionTons},${b.reductionPct ?? ''},${b.baselinePeriodMonths},${b.emissionFactorSource || ''}`)
        }
      }

      rows.push('')
      rows.push(t('# مصادر البيانات وسلسلة التتبع', '# Data provenance & traceability'))
      rows.push(`${t('# جهاز القياس الرئيسي,', '# Primary metering device,')}${data.dataProvenance.primaryMeter.label},${data.dataProvenance.primaryMeter.serial || '—'}`)
      rows.push(`${t('إجمالي القراءات,', 'Total readings,')}${data.dataProvenance.totalReadings}`)
      rows.push(`${t('قراءات موثّقة على Hedera,', 'Readings attested on Hedera,')}${data.dataProvenance.readingsWithHederaTx}`)
      rows.push(`${t('تطابق Hash (سليمة),', 'Hash match (intact),')}${data.dataProvenance.readingsHashMatched}`)
      rows.push(`${t('تعارض Hash (بحاجة مراجعة),', 'Hash mismatch (needs review),')}${data.dataProvenance.readingsHashMismatched}`)
      if (data.dataProvenance.devices && data.dataProvenance.devices.length > 0) {
        rows.push('')
        rows.push(t('# الأجهزة المسجّلة على المشروع', '# Devices registered on the project'))
        rows.push(t('الجهاز,الشركة المصنّعة,الموديل,السيريال,البروتوكول,الحالة', 'Device,Manufacturer,Model,Serial,Protocol,Status'))
        for (const dvc of data.dataProvenance.devices) {
          rows.push(`${dvc.name},${dvc.manufacturer || '—'},${dvc.model || '—'},${dvc.serialNumber},${dvc.protocol},${dvc.status}`)
        }
      }

      rows.push('')
      rows.push(t('# الحوكمة والتوافق مع أطر ESG والتمويل الأخضر', '# Governance & alignment with ESG and green finance frameworks'))
      rows.push(t('قسم التقرير,المعايير والأطر ذات الصلة', 'Report section,Relevant standards & frameworks'))
      for (const s of data.standardsMatrix) {
        rows.push(`${s.section},"${s.frameworks.join('; ')}"`)
      }

      rows.push('')
      rows.push(`${t('# سجل القراءات الكامل (', '# Full readings log (')}${data.readingsFull.length} ${t('قراءة — غير مُختصَر، لأغراض التدقيق الخارجي)', 'readings — not abbreviated, for external audit purposes)')}`)
      rows.push(t('وقت القياس,القيمة,الوحدة,النوع,حالة الجودة,حالة التحقق,تطابق Hash,Hedera Transaction ID', 'Measured at,Value,Unit,Type,Quality status,Validation status,Hash match,Hedera Transaction ID'))
      for (const r of data.readingsFull) {
        rows.push(`${fmtReportDateTime(r.measuredAt)},${r.value},${r.unit},${r.metricType},${r.qualityStatus},${r.validationStatus},${r.hashMatchStatus || '—'},${r.hederaTransactionId || '—'}`)
      }

      const csv = '\uFEFF' + rows.join('\n') // BOM for Arabic
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': attachmentHeader(reportName, 'csv'),
        },
      })
    }

    if (format === 'html') {
      // Generate HTML report with charts (for PDF conversion)
      const html = generateHTMLReport(data, reportName, lang)
      return new NextResponse(html, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Disposition': attachmentHeader(reportName, 'html'),
        },
      })
    }

    // Default: JSON
    return NextResponse.json(data)
  } catch (error) {
    console.error('Report download error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// أمان: تهريب كل القيم النصية قبل حقنها في القالب (انظر lib/html.ts)
function generateHTMLReport(rawData: any, rawReportName: string, lang: Locale = 'ar'): string {
  const t = (ar: string, en: string) => pick(lang, ar, en)
  const data = escapeDeep(rawData, ['bankSummary', 'kpiGroups'])
  const reportName = escapeHtml(rawReportName)
  const projectName = lang === 'ar' ? data.project.nameAr || data.project.name : data.project.name || data.project.nameAr
  const fmt = (n: number) => n?.toLocaleString('en-US', { maximumFractionDigits: 2 }) || '0'
  const fmtDate = fmtReportDate

  // Generate SVG charts (energy trend, quality pie)
  const maxEnergy = Math.max(...data.dailyData.map((d: any) => d.energy), 1)
  const chartWidth = 600
  const chartHeight = 200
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
  body { font-family: 'Tajawal', 'Cairo', Arial, sans-serif; color: #1a1a1a; margin: 0; padding: 20px; }
  .header { background: linear-gradient(135deg, #16a34a, #0891b2); color: white; padding: 25px; border-radius: 12px; margin-bottom: 25px; }
  .header h1 { margin: 0; font-size: 24px; }
  .header .subtitle { font-size: 14px; opacity: 0.9; margin-top: 5px; }
  .section { margin-bottom: 25px; page-break-inside: avoid; }
  .section h2 { color: #16a34a; border-bottom: 2px solid #16a34a; padding-bottom: 8px; font-size: 18px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 15px 0; }
  .kpi-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; text-align: center; }
  .kpi-card .label { font-size: 11px; color: #64748b; margin-bottom: 4px; }
  .kpi-card .value { font-size: 22px; font-weight: 700; color: #16a34a; }
  .kpi-card .unit { font-size: 11px; color: #64748b; }
  .kpi-card.warn .value { color: #d97706; }
  .kpi-card.danger .value { color: #dc2626; }
  .kpi-card.info .value { color: #0891b2; }
  table { width: 100%; border-collapse: collapse; margin: 15px 0; font-size: 12px; }
  th { background: #16a34a; color: white; padding: 8px; text-align: start; font-weight: 600; }
  td { padding: 8px; border-bottom: 1px solid #e2e8f0; }
  tr:nth-child(even) { background: #f8fafc; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600; }
  .badge-success { background: #dcfce7; color: #166534; }
  .badge-warn { background: #fef3c7; color: #92400e; }
  .badge-danger { background: #fee2e2; color: #991b1b; }
  .badge-info { background: #dbeafe; color: #1e40af; }
  .info-row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dotted #e2e8f0; }
  .info-row .label { color: #64748b; }
  .info-row .value { font-weight: 600; }
  .chart-container { background: #f8fafc; border-radius: 8px; padding: 15px; margin: 15px 0; text-align: center; }
  .footer { margin-top: 30px; padding-top: 15px; border-top: 2px solid #16a34a; font-size: 11px; color: #64748b; text-align: center; }
  .quality-bar { display: flex; height: 24px; border-radius: 12px; overflow: hidden; margin: 10px 0; }
  .quality-bar div { display: flex; align-items: center; justify-content: center; color: white; font-size: 10px; font-weight: 600; }
  .two-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
  @media print { .no-print { display: none; } }
</style>
</head>
<body>
  <div class="header">
    <h1>${t('تقرير الأداء الشامل -', 'Comprehensive Performance Report -')} ${projectName}</h1>
    <div class="subtitle">
      ${data.project.code} • ${data.project.city || ''} ${t('• الفترة:', '• Period:')} ${fmtDate(data.report.periodStart)} ${t('إلى', 'to')} ${fmtDate(data.report.periodEnd)}
    </div>
  </div>

  ${renderBankSummaryHtml(data.bankSummary, fmtDate, lang)}

  <div class="section">
    <h2>${t('🌍 الحسابات البيئية الشاملة (Environmental KPI Catalog)', '🌍 Comprehensive Environmental Calculations (Environmental KPI Catalog)')}</h2>
    <p style="font-size:11px;color:#64748b;margin:0 0 4px;">${t('مؤشرات هذا المشروع وهذه الفترة فقط، حسب نوع المشروع والبيانات المتوفرة. لكل مؤشر أساسه: مقيس، أو محسوب بمنهجية، أو مُسجَّل، أو تقديري.', 'Indicators for this project and this period only, according to the project type and the available data. Each indicator carries its basis: measured, calculated by methodology, recorded, or estimated.')}</p>
    ${renderKpiCatalogHtml(data.kpiGroups, lang)}
  </div>

  <div class="section">
    <h2>${t('📈 اتجاه الإنتاج اليومي', '📈 Daily production trend')}</h2>
    <div class="chart-container">
      <svg width="${chartWidth}" height="${chartHeight}" viewBox="0 0 ${chartWidth} ${chartHeight}">
        ${bars}
      </svg>
    </div>
  </div>

  <div class="section">
    <h2>${t('✅ جودة البيانات', '✅ Data quality')}</h2>
    <div class="quality-bar">
      <div style="background: #16a34a; width: ${validPct}%;">${validPct.toFixed(1)}${t('% صحيحة', '% valid')}</div>
      <div style="background: #d97706; width: ${suspectPct}%;">${suspectPct.toFixed(1)}${t('% مشبوهة', '% suspect')}</div>
      <div style="background: #dc2626; width: ${rejectedPct}%;">${rejectedPct.toFixed(1)}${t('% مرفوضة', '% rejected')}</div>
    </div>
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="label">${t('إجمالي القراءات', 'Total readings')}</div>
        <div class="value">${fmt(data.summary.totalReadings)}</div>
      </div>
      <div class="kpi-card">
        <div class="label">${t('قراءات صحيحة', 'Valid readings')}</div>
        <div class="value">${fmt(data.summary.validReadings)}</div>
      </div>
      <div class="kpi-card warn">
        <div class="label">${t('قراءات مشبوهة', 'Suspect readings')}</div>
        <div class="value">${fmt(data.summary.suspectReadings)}</div>
      </div>
      <div class="kpi-card danger">
        <div class="label">${t('قراءات مرفوضة', 'Rejected readings')}</div>
        <div class="value">${fmt(data.summary.rejectedReadings)}</div>
      </div>
    </div>
  </div>

  <div class="section">
    <h2>${t('📋 معلومات المشروع', '📋 Project information')}</h2>
    <div class="two-cols">
      <div>
        <div class="info-row"><span class="label">${t('اسم المشروع', 'Project name')}</span><span class="value">${projectName}</span></div>
        <div class="info-row"><span class="label">${t('الرمز', 'Code')}</span><span class="value">${data.project.code}</span></div>
        <div class="info-row"><span class="label">${t('الموقع', 'Location')}</span><span class="value">${data.project.city || '—'}, ${data.project.country || '—'}</span></div>
        <div class="info-row"><span class="label">${t('القدرة', 'Capacity')}</span><span class="value">${fmt(data.project.capacityKwp)} kWp</span></div>
        <div class="info-row"><span class="label">${t('تاريخ التشغيل', 'Commissioning date')}</span><span class="value">${data.project.commissionedAt ? fmtDate(data.project.commissionedAt) : '—'}</span></div>
      </div>
      <div>
        <div class="info-row"><span class="label">${t('🔌 نوع الإنفرتر', '🔌 Inverter type')}</span><span class="value">${data.project.inverterType || '—'}</span></div>
        <div class="info-row"><span class="label">${t('🔢 سيريال الإنفرتر', '🔢 Inverter serial')}</span><span class="value" style="font-family: monospace;">${data.project.inverterSerial || '—'}</span></div>
        <div class="info-row"><span class="label">${t('💰 العملة', '💰 Currency')}</span><span class="value">${data.project.currency}</span></div>
        <div class="info-row"><span class="label">${t('⚡ تعرفة البيع', '⚡ Retail tariff')}</span><span class="value">${data.project.tariffRetail || '—'} ${data.project.currency}/kWh</span></div>
        <div class="info-row"><span class="label">${t('📤 تعرفة Feed-in', '📤 Feed-in tariff')}</span><span class="value">${data.project.tariffFeedIn || '—'} ${data.project.currency}/kWh</span></div>
      </div>
    </div>
  </div>

  ${data.project.sponsorName ? `
  <div class="section">
    <h2>${t('🏦 المراقب / الممول', '🏦 Monitor / Funder')}</h2>
    <div class="info-row"><span class="label">${t('اسم الممول', 'Funder name')}</span><span class="value">${data.project.sponsorName}</span></div>
    <div class="info-row"><span class="label">${t('رقم الاتصال', 'Contact number')}</span><span class="value" style="font-family: monospace; direction: ltr;">${data.project.sponsorPhone || '—'}</span></div>
  </div>
  ` : ''}

  ${data.fundingAttribution && data.fundingAttribution.length > 0 ? `
  <div class="section">
    <h2>${t('🏦 نصيب الجهات الممولة من الأثر (PCAF Attribution)', '🏦 Funders’ Share of Impact (PCAF Attribution)')}</h2>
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
      ${t('النصيب المُسنَد لكل ممول مُشتق من إجمالي أثر المشروع أعلاه بحسب نسبة مساهمة كل جهة، وفق منهجية PCAF لتمويل المشاريع (Project Finance). رقم المشروع الكلي لا يُستبدل بهذه الأنصبة في أي مكان من هذا التقرير.', 'Each funder’s attributed share is derived from the project’s total impact above according to each party’s contribution share, following the PCAF methodology for project finance (Project Finance). The project’s overall figure is not replaced by these shares anywhere in this report.')}
    </p>
  </div>
  ` : ''}

  ${data.attestations.length > 0 ? `
  <div class="section">
    <h2>${t('🔗 التوثيقات على Hedera', '🔗 Hedera Attestations')}</h2>
    <p style="font-size:11px;color:#64748b;margin:0 0 10px;">${t('شبكة Hedera:', 'Hedera network:')} <b>${data.hederaNetwork}</b> ${t('— كل دفعة تمثّل تجزئة (hash) غير قابلة للتعديل لبيانات هذه الفترة، مسجّلة على سلسلة الكتل.', '— each batch represents an immutable hash of this period’s data, recorded on the blockchain.')}</p>
    <table>
      <thead>
        <tr><th>${t('الحالة', 'Status')}</th><th>${t('الأهلية', 'Eligibility')}</th><th>${t('عدد العناصر', 'Item count')}</th><th>Transaction ID</th><th>${t('التحقق', 'Verification')}</th></tr>
      </thead>
      <tbody>
        ${data.attestations.map((a: any) => `
          <tr>
            <td><span class="badge ${a.status === 'confirmed' ? 'badge-success' : a.status === 'failed' || a.status === 'mismatch' ? 'badge-danger' : 'badge-warn'}">${a.status}</span></td>
            <td>${a.eligibilityStatus ? `<span class="badge ${a.eligibilityStatus === 'eligible' ? 'badge-success' : a.eligibilityStatus === 'ineligible' ? 'badge-danger' : 'badge-warn'}">${a.eligibilityStatus}</span>` : '—'}</td>
            <td>${a.itemCount}</td>
            <td style="font-family: monospace; font-size: 10px;">${a.hederaTransactionId || '—'}</td>
            <td>${a.explorerUrl ? `<a href="${a.explorerUrl}" style="color:#0891b2;">${t('فتح في HashScan ↗', 'Open in HashScan ↗')}</a>` : '—'}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <div class="two-cols" style="margin-top:12px;">
      ${data.attestations.filter((a: any) => a.qrCodeDataUrl).map((a: any) => `
        <div style="text-align:center; padding:10px; background:#f8fafc; border-radius:8px;">
          <img src="${a.qrCodeDataUrl}" width="120" height="120" alt="${t('QR للتحقق من دفعة التوثيق', 'QR to verify the attestation batch')}" />
          <p style="font-size:10px;color:#64748b;margin:6px 0 0;">${t('امسح للتحقق المباشر على HashScan', 'Scan to verify directly on HashScan')}</p>
          <p style="font-size:9px;color:#94a3b8;font-family:monospace;word-break:break-all;">Batch: ${a.batchHash?.slice(0, 24)}…</p>
        </div>
      `).join('')}
    </div>
  </div>
  ` : ''}

  ${data.suspectReasons.length > 0 ? `
  <div class="section">
    <h2>${t('⚠️ القراءات المشبوهة (آخر 10)', '⚠️ Suspect readings (last 10)')}</h2>
    <table>
      <thead>
        <tr><th>${t('وقت القياس', 'Measured at')}</th><th>${t('القيمة', 'Value')}</th><th>${t('سبب الاشتباه', 'Reason for suspicion')}</th></tr>
      </thead>
      <tbody>
        ${data.suspectReasons.map((s: any) => `
          <tr>
            <td>${fmtDate(s.measuredAt)}</td>
            <td>${fmt(s.value)} kWh</td>
            <td>${s.reason || '—'}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  </div>
  ` : ''}

  <div class="footer">
    <p>${t('© 2026 Eco Ledger • منصة dMRV للمنشآت الصغيرة والمتوسطة', '© 2026 Eco Ledger • dMRV Platform for SMEs')}</p>
    <p>${t('تقرير مُولّد آليًا في', 'Report generated automatically on')} ${fmtReportDateTime(new Date())} • GHG Protocol Scope 2 • Methodology v1.2</p>
    <p>${t('معامل الانبعاث المُستخدم لهذه الفترة:', 'Emission factor used for this period:')} ${data.summary.emissionFactor} ${t('kgCO₂e/kWh (بحسب دولة المشروع وتاريخ كل قراءة)', 'kgCO₂e/kWh (by project country and each reading’s date)')}</p>
  </div>
</body>
</html>`
}
