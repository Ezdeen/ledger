import { NextRequest, NextResponse } from 'next/server'
import { requireReportAccess } from '@/lib/authorization'
import { safeFileName, attachmentHeader } from '@/lib/html'
import { generateReportData, fmtReportDate, fmtReportDateTime } from '@/lib/report-data'
import { generateCustomHTMLReport } from '@/lib/report-html'
import { kpiGroupsToCsvRows } from '@/lib/report-kpi-catalog'
import type { ReportSectionKey } from '@/lib/report-profiles'
import { localeFromRequest, pick } from '@/lib/i18n'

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
    const reportName = safeFileName(`${data.project.code}-${data.report.reportType}-${data.report.periodStart.toISOString().slice(0, 10)}`)
    const enabled = new Set<ReportSectionKey>(data.reportProfile.sections)
    const hasSection = (key: ReportSectionKey) => enabled.has(key)

    if (format === 'csv') {
      // Generate customized CSV matching the report's profile and selected sections
      const rows: string[] = []
      rows.push(`# ${data.report.title || data.reportProfile.heading}`)
      rows.push(`${t('# نوع التقرير,', '# Report type,')}${data.reportProfile.typeLabel} (${data.reportProfile.typeId})`)
      rows.push(`${t('# الجهة المستفيدة,', '# Target audience,')}"${data.reportProfile.audienceLabel.replace(/"/g, '""')}"`)
      rows.push(`${t('# نطاق القراءات,', '# Readings filter,')}"${data.reportProfile.readingsScopeLabel.replace(/"/g, '""')}"`)
      rows.push(`${t('# المشروع,', '# Project,')}${projectLabel(data.project)}`)
      rows.push(`${t('# الرمز,', '# Code,')}${data.project.code}`)
      rows.push(`${t('# الفترة,', '# Period,')}${fmtReportDate(data.report.periodStart)} ${t('إلى', 'to')} ${fmtReportDate(data.report.periodEnd)}`)
      if (data.reportProfile.focusNotes) {
        rows.push(`${t('# ملاحظات التخصيص,', '# Customization focus,')}"${data.reportProfile.focusNotes.replace(/"/g, '""')}"`)
      }

      if (data.typeSpotlight && data.typeSpotlight.items.length > 0) {
        rows.push('')
        rows.push(`# ${data.typeSpotlight.title}`)
        rows.push(t('المؤشر,القيمة,الوحدة', 'Indicator,Value,Unit'))
        for (const item of data.typeSpotlight.items) {
          rows.push(`"${item.label.replace(/"/g, '""')}","${item.value.replace(/"/g, '""')}","${item.unit.replace(/"/g, '""')}"`)
        }
      }

      if (hasSection('bankSummary')) {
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
        if (data.reportProfile.includeEquivalents) {
          rows.push(`${t('أشجار مكافئة,', 'Tree equivalent,')}${data.summary.treeEquivalent}${t(',شجرة', ',trees')}`)
          rows.push(`${t('كم سيارة متجنّب,', 'Car km avoided,')}${data.summary.carKmAvoided},km`)
        }
      }

      if (hasSection('kpiCatalog') && data.kpiGroups.length > 0) {
        rows.push('')
        rows.push(t('# الحسابات البيئية المخصّصة (Environmental KPI Catalog)', '# Customized Environmental Calculations (Environmental KPI Catalog)'))
        rows.push(...kpiGroupsToCsvRows(data.kpiGroups, lang))
      }

      if ((data.reportProfile.typeId === 'performance' || data.reportProfile.includeCalculations) && data.calculations.length > 0) {
        rows.push('')
        rows.push(t('# سجل عمليات الحساب ومعامل الأداء (Calculation Runs)', '# Calculation Runs & Performance Ratio'))
        rows.push(t('النوع,الحالة,الطاقة (kWh),الكربون (kgCO2e),معامل الأداء (PR),نسخة المنهجية', 'Type,Status,Energy (kWh),CO2e (kg),Performance Ratio,Methodology Version'))
        for (const c of data.calculations) {
          rows.push(`${c.type},${c.status},${c.totalEnergyKwh ?? ''},${c.totalCo2AvoidedKg ?? ''},${c.performanceRatio ?? ''},${c.methodologyVersion || '—'}`)
        }
      }

      if (hasSection('dailyChart')) {
        rows.push('')
        rows.push(t('# البيانات اليومية', '# Daily data'))
        rows.push(t('التاريخ,الطاقة (kWh),CO2 (kg),الوفر', 'Date,Energy (kWh),CO2 (kg),Savings'))
        for (const d of data.dailyData) {
          rows.push(`${d.date},${d.energy},${d.co2},${d.savings}`)
        }
      }

      if (hasSection('dataQuality')) {
        rows.push('')
        rows.push(t('# جودة وسلامة البيانات', '# Data Quality'))
        rows.push(t('المؤشر,القيمة,الوحدة', 'Indicator,Value,Unit'))
        rows.push(`${t('إجمالي القراءات,', 'Total readings,')}${data.summary.totalReadings}${t(',قراءة', ',readings')}`)
        rows.push(`${t('القراءات الصحيحة,', 'Valid readings,')}${data.summary.validReadings}${t(',قراءة', ',readings')}`)
        rows.push(`${t('القراءات المشبوهة,', 'Suspect readings,')}${data.summary.suspectReadings}${t(',قراءة', ',readings')}`)
        rows.push(`${t('القراءات المرفوضة,', 'Rejected readings,')}${data.summary.rejectedReadings}${t(',قراءة', ',readings')}`)
        rows.push(`${t('نسبة جودة البيانات,', 'Data quality rate,')}${data.summary.dataQualityRate.toFixed(2)},%`)
      }

      if (hasSection('suspectReadings') && data.suspectReasons.length > 0) {
        rows.push('')
        rows.push(t('# القراءات المشبوهة', '# Suspect readings'))
        rows.push(t('وقت القياس,القيمة,سبب الاشتباه', 'Measured at,Value,Reason'))
        for (const s of data.suspectReasons) {
          rows.push(`${fmtReportDate(s.measuredAt)},${s.value},"${(s.reason || '—').replace(/"/g, '""')}"`)
        }
      }

      if (hasSection('attestations')) {
        rows.push('')
        rows.push(t('# التوثيقات على Hedera', '# Hedera attestations'))
        rows.push(t('الحالة,الأهلية,عدد العناصر,Transaction ID,Consensus Timestamp,رابط التحقق', 'Status,Eligibility,Item count,Transaction ID,Consensus Timestamp,Verification link'))
        for (const a of data.attestations) {
          rows.push(`${a.status},${a.eligibilityStatus || '—'},${a.itemCount},${a.hederaTransactionId || '—'},${a.consensusTimestamp || '—'},${a.explorerUrl || '—'}`)
        }
      }

      if (hasSection('fundingAttribution') && data.fundingAttribution && data.fundingAttribution.length > 0) {
        rows.push('')
        rows.push(t('# نصيب الجهات الممولة من الأثر (PCAF Attribution)', '# Funders’ share of impact (PCAF Attribution)'))
        rows.push(`${t('# إجمالي المشروع (100%),', '# Project total (100%),')}${data.summary.totalCo2AvoidedTons},tCO2e`)
        rows.push(t('الجهة الممولة,نسبة الإسناد (%),طريقة الاحتساب,النصيب المُسنَد (tCO2e),النصيب المُسنَد (kgCO2e)', 'Funder,Attribution share (%),Calculation method,Attributed share (tCO2e),Attributed share (kgCO2e)'))
        for (const f of data.fundingAttribution) {
          const method = f.attributionMethod === 'capital_share' ? t('نسبة رأس المال (PCAF)', 'Capital share (PCAF)') : t('إدخال يدوي', 'Manual entry')
          rows.push(`${funderLabel(f)},${f.attributionSharePct},${method},${f.attributableCo2AvoidedTons},${f.attributableCo2AvoidedKg}`)
        }
      }

      if (hasSection('baselineComparison') && data.baselineComparisons && data.baselineComparisons.length > 0) {
        rows.push('')
        rows.push(t('# مقارنة ما قبل/ما بعد اعتماد الحل الأخضر (Baseline)', '# Before/After adopting the green solution (Baseline)'))
        rows.push(t('الفئة,قبل (tCO2e مُسقَطة لنفس الفترة),بعد (tCO2e فعلي),صافي الخفض (tCO2e),نسبة الخفض (%),فترة خط الأساس (أشهر),مصدر معامل الانبعاث', 'Category,Before (tCO2e pro-rated to the same period),After (tCO2e actual),Net reduction (tCO2e),Reduction (%),Baseline period (months),Emission factor source'))
        for (const b of data.baselineComparisons) {
          rows.push(`${b.categoryLabel},${b.baselineCo2eTonsProRated},${b.afterCo2eTons},${b.reductionTons},${b.reductionPct ?? ''},${b.baselinePeriodMonths},${b.emissionFactorSource || ''}`)
        }
      }

      if (hasSection('dataProvenance')) {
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
      }

      if (hasSection('standardsMatrix')) {
        rows.push('')
        rows.push(t('# الحوكمة والتوافق مع أطر ESG والتمويل الأخضر', '# Governance & alignment with ESG and green finance frameworks'))
        rows.push(t('قسم التقرير,المعايير والأطر ذات الصلة', 'Report section,Relevant standards & frameworks'))
        for (const s of data.standardsMatrix) {
          rows.push(`${s.section},"${s.frameworks.join('; ')}"`)
        }
      }

      if (hasSection('readingsLog')) {
        rows.push('')
        rows.push(`${t('# سجل القراءات (', '# Readings log (')}${data.readingsFull.length} ${t('قراءة مطابقة للفلتر:', 'readings matching filter:')} ${data.reportProfile.readingsScopeLabel})`)
        rows.push(t('وقت القياس,القيمة,الوحدة,النوع,حالة الجودة,حالة التحقق,تطابق Hash,Hedera Transaction ID', 'Measured at,Value,Unit,Type,Quality status,Validation status,Hash match,Hedera Transaction ID'))
        for (const r of data.readingsFull) {
          rows.push(`${fmtReportDateTime(r.measuredAt)},${r.value},${r.unit},${r.metricType},${r.qualityStatus},${r.validationStatus},${r.hashMatchStatus || '—'},${r.hederaTransactionId || '—'}`)
        }
      }

      if (hasSection('assurance')) {
        rows.push('')
        rows.push(t('# بيان التوكيد', '# Assurance Statement'))
        rows.push(`${t('نسبة القراءات الصالحة,', 'Valid readings pct,')}${data.bankSummary.confidence.validPct.toFixed(1)},%`)
        rows.push(`${t('نسبة التوثيق على Hedera,', 'On-chain attestation pct,')}${data.bankSummary.confidence.onChainVerifiedPct.toFixed(1)},%`)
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
      // Generate customized HTML report
      const html = generateCustomHTMLReport(data, reportName, lang)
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


