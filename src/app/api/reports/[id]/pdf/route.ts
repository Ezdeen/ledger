import { NextRequest, NextResponse } from 'next/server'
import { spawn } from 'child_process'
import { writeFile, mkdir, readFile, unlink } from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'
import { randomUUID } from 'crypto'
import { requireReportAccess } from '@/lib/authorization'
import { safeFileName, attachmentHeader } from '@/lib/html'
import { generateReportData, fmtReportDate } from '@/lib/report-data'
import { generateCustomHTMLReport } from '@/lib/report-html'
import { dirOf, localeFromRequest, pick } from '@/lib/i18n'

interface Params {
  params: Promise<{ id: string }>
}

// generateReportData lives in @/lib/report-data and generateCustomHTMLReport lives in @/lib/report-html —
// shared with the download route so PDF and HTML downloads use the exact same customized profile logic.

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

    // أمان: رمز المشروع ونوع التقرير يدخلان المسار وترويسة التنزيل، فيُحوَّلان لاسم آمن دائماً
    const reportName = safeFileName(`${data.project.code}-${data.report.reportType}-${data.report.periodStart.toISOString().slice(0, 10)}`)

    console.info('Generate PDF:', { reportId: data.report.id, reportType: data.report.reportType, project: data.project.code, readings: data.dailyData.length })

    const hasAnyContent =
      (data.summary && data.summary.totalReadings > 0) ||
      data.dailyData.length > 0 ||
      data.attestations.length > 0 ||
      data.baselineComparisons.length > 0 ||
      (data.project.projectType === 'afforestation' && (data.project.treeCount || 0) > 0)

    // If no readings/attestations/baselines exist for this period, return friendly HTML explaining empty data
    if (!hasAnyContent) {
      const msgHtml = `<!doctype html><html dir="${dirOf(lang)}" lang="${lang}"><head><meta charset="utf-8"><title>${reportName}</title></head><body><div style="font-family:Arial,Helvetica,sans-serif;padding:30px;text-align:center;"><h2>${t('لا توجد بيانات للتقرير في الفترة المحددة', 'No report data for the selected period')}</h2><p>${t('لا توجد قراءات أو توثيقات ضمن الفترة', 'There are no readings or attestations within the period')} ${fmtReportDate(data.report.periodStart)} ${t('إلى', 'to')} ${fmtReportDate(data.report.periodEnd)}.</p></div></body></html>`
      return new NextResponse(msgHtml, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Disposition': attachmentHeader(reportName, 'html'),
        },
      })
    }

    const html = generateCustomHTMLReport(data, reportName, lang)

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
