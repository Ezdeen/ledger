'use client'

import { useEffect, useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { BankSummaryView } from '@/components/sections/bank-summary-view'
import { KpiCatalogView } from '@/components/sections/kpi-catalog-view'
import { StatusBadge } from '@/components/platform/status-badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { FileBarChart, Download, FileText, CheckCircle2, Clock, FilePlus, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useLocale } from '@/components/providers/locale-provider'

export function ReportsSection() {
  const { t, locale } = useLocale()
  const [reports, setReports] = useState<any[]>([])
  const [projects, setProjects] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newReport, setNewReport] = useState({
    projectId: '',
    title: '',
    reportType: 'comprehensive',
    periodStart: '',
    periodEnd: '',
    summary: '',
  })
  const [previewReport, setPreviewReport] = useState<any | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [cleanupMode, setCleanupMode] = useState<'archive' | 'delete'>('archive')
  const [retentionDays, setRetentionDays] = useState('90')
  const [cleaningUp, setCleaningUp] = useState(false)

  const fetchReports = useCallback(() => {
    setLoading(true)
    fetch('/api/reports')
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then((d) => { setReports(d?.reports || []) })
      .catch(() => { setReports([]) })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (cancelled) return
      fetch('/api/reports')
        .then((r) => { if (!r.ok) throw new Error(); return r.json() })
        .then((d) => {
          if (cancelled) return
          setReports(d?.reports || [])
        })
        .catch(() => {
          if (cancelled) return
          setReports([])
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    })
    return () => {
      cancelled = true
    }
  }, [])

  const handleDownload = async (report: any) => {
    setDownloadingId(report.id)
    try {
      const reportName = `${report.project?.code || 'report'}-${(report.periodStart || '').slice(0, 10)}`

      // Use the dedicated PDF API that uses Playwright to generate a real PDF
      const res = await fetch(`/api/reports/${report.id}/pdf?lang=${locale}`)
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || t('فشل توليد PDF', 'Failed to generate the PDF'))
      }
      const pdfBlob = await res.blob()
      const signature = await pdfBlob.slice(0, 5).text()
      if (res.headers.get('content-type')?.includes('application/pdf') !== true || signature !== '%PDF-') {
        throw new Error(t('استجابة الخادم ليست ملف PDF صالحًا. أعد بناء التطبيق وتشغيله، ثم حاول مجددًا.', 'The server response is not a valid PDF file. Rebuild and restart the app, then try again.'))
      }

      // Trigger download using a more robust method
      const url = URL.createObjectURL(pdfBlob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${reportName}.pdf`
      a.rel = 'noopener'
      a.target = '_self'
      a.style.display = 'none'
      document.body.appendChild(a)

      // Use programmatic click
      const clickEvent = new MouseEvent('click', {
        view: window,
        bubbles: true,
        cancelable: true,
      })
      a.dispatchEvent(clickEvent)

      // Cleanup after download starts
      setTimeout(() => {
        if (a.parentNode) {
          document.body.removeChild(a)
        }
        URL.revokeObjectURL(url)
      }, 2000)

      toast.success(t(`تم تحميل التقرير بصيغة PDF (${(pdfBlob.size / 1024).toFixed(0)} KB)`, `Report downloaded as PDF (${(pdfBlob.size / 1024).toFixed(0)} KB)`))
    } catch (e: any) {
      console.warn('Download error:', e)
      toast.error(e.message || t('فشل تحميل التقرير', 'Failed to download the report'))
    } finally {
      setDownloadingId(null)
    }
  }

  const handleDelete = async (report: any) => {
    if (!window.confirm(t('هل تريد حذف هذا التقرير نهائيًا؟', 'Do you want to permanently delete this report?'))) {
      return
    }

    setDeletingId(report.id)
    try {
      const res = await fetch(`/api/reports/${report.id}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        const error = await res.json().catch(() => ({}))
        throw new Error(error.error || t('فشل حذف التقرير', 'Failed to delete the report'))
      }
      setReports((current) => current.filter((item) => item.id !== report.id))
      toast.success(t('تم حذف التقرير بنجاح', 'Report deleted successfully'))
    } catch (e: any) {
      toast.error(e.message || t('فشل حذف التقرير', 'Failed to delete the report'))
    } finally {
      setDeletingId(null)
    }
  }

  const openCreateDialog = async () => {
    setCreateOpen(true)

    if (projects.length > 0) return

    try {
      const response = await fetch('/api/projects')
      if (!response.ok) throw new Error()
      const data = await response.json()
      setProjects(data?.projects || [])
    } catch {
      toast.error(t('تعذر تحميل قائمة المشاريع', 'Could not load the projects list'))
    }
  }

  const handleCleanupReports = async () => {
    const parsedDays = Number(retentionDays)
    if (!Number.isFinite(parsedDays) || parsedDays < 1) {
      toast.error(t('يرجى إدخال عدد أيام صالح', 'Please enter a valid number of days'))
      return
    }

    setCleaningUp(true)
    try {
      const response = await fetch('/api/reports/cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: cleanupMode, retentionDays: parsedDays, dryRun: false }),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || t('تعذر تنظيف التقارير', 'Could not clean up reports'))

      toast.success(data.message || t('تمت عملية التنظيف بنجاح', 'Cleanup completed successfully'))
      fetchReports()
    } catch (error: any) {
      toast.error(error.message || t('تعذر تنظيف التقارير', 'Could not clean up reports'))
    } finally {
      setCleaningUp(false)
    }
  }

  const handleCreateReport = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!newReport.projectId || !newReport.title.trim() || !newReport.periodStart || !newReport.periodEnd) {
      toast.error(t('يرجى إدخال المشروع والعنوان والفترة', 'Please enter the project, title and period'))
      return
    }

    if (newReport.periodStart > newReport.periodEnd) {
      toast.error(t('تاريخ البداية يجب أن يسبق تاريخ النهاية', 'The start date must be before the end date'))
      return
    }

    setCreating(true)
    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newReport,
          title: newReport.title.trim(),
          summary: newReport.summary.trim() || undefined,
          periodStart: `${newReport.periodStart}T00:00:00.000Z`,
          periodEnd: `${newReport.periodEnd}T23:59:59.999Z`,
        }),
      })

      if (!response.ok) {
        const error = await response.json().catch(() => ({}))
        throw new Error(error.error || t('تعذر إنشاء التقرير', 'Could not create the report'))
      }

      setNewReport({
        projectId: '',
        title: '',
        reportType: 'comprehensive',
        periodStart: '',
        periodEnd: '',
        summary: '',
      })
      setCreateOpen(false)
      fetchReports()
      toast.success(t('تم إنشاء التقرير كمسودة', 'Report created as a draft'))
    } catch (error: any) {
      toast.error(error.message || t('تعذر إنشاء التقرير', 'Could not create the report'))
    } finally {
      setCreating(false)
    }
  }

  if (loading) {
    return <Card className="h-96 animate-pulse bg-muted/40" />
  }

  const fmt = (n: number) => (n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
  // 'ar-SA' defaults to the Hijri (Umm al-Qura) calendar in JS's Intl — '-u-ca-gregory'
  // pins the calendar to Gregorian explicitly, matching the same fix applied to the
  // downloaded PDF reports (see lib/report-data.ts).
  const fmtDate = (d: string | Date) => new Date(d).toLocaleDateString('en-GB-u-ca-gregory', { year: 'numeric', month: '2-digit', day: '2-digit' })

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">{t('إجمالي التقارير', 'Total reports')}</p>
          <p className="text-2xl font-bold tabular-nums">{reports.length}</p>
        </Card>
        <Card className="p-4 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200">
          <p className="text-xs text-emerald-700">{t('منشور', 'Published')}</p>
          <p className="text-2xl font-bold tabular-nums text-emerald-600">{reports.filter((r) => r.status === 'published').length}</p>
        </Card>
        <Card className="p-4 bg-amber-50 dark:bg-amber-950/30 border-amber-200">
          <p className="text-xs text-amber-700">{t('قيد المراجعة', 'Under review')}</p>
          <p className="text-2xl font-bold tabular-nums text-amber-600">{reports.filter((r) => r.status === 'under_review').length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">{t('مسودة', 'Draft')}</p>
          <p className="text-2xl font-bold tabular-nums">{reports.filter((r) => r.status === 'draft').length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">{t('مؤرشف', 'Archived')}</p>
          <p className="text-2xl font-bold tabular-nums">{reports.filter((r) => r.status === 'archived').length}</p>
        </Card>
      </div>

      {/* Actions */}
      <Card>
        <CardContent className="p-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            {t('تقارير شاملة مع رسوم بيانية وألوان ومعلومات تفصيلية بصيغة PDF', 'Comprehensive reports with charts, colors and detailed information in PDF format')}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-md border bg-background px-2 py-1">
              <Label htmlFor="cleanup-mode" className="text-xs">{t('الإجراء', 'Action')}</Label>
              <Select value={cleanupMode} onValueChange={(value) => setCleanupMode(value as 'archive' | 'delete')}>
                <SelectTrigger id="cleanup-mode" className="h-8 w-[120px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="archive">{t('أرشفة', 'Archive')}</SelectItem>
                  <SelectItem value="delete">{t('حذف', 'Delete')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2 rounded-md border bg-background px-2 py-1">
              <Label htmlFor="retention-days" className="text-xs">{t('أيام', 'Days')}</Label>
              <Input id="retention-days" type="number" min="1" value={retentionDays} onChange={(event) => setRetentionDays(event.target.value)} className="h-8 w-20" />
            </div>
            <Button variant="outline" onClick={handleCleanupReports} disabled={cleaningUp}>
              {cleaningUp ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {t('تنظيف تلقائي', 'Auto cleanup')}
            </Button>
            <Button onClick={openCreateDialog}>
              <FilePlus className="h-4 w-4 me-1" />
              {t('تقرير جديد', 'New report')}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('إنشاء تقرير جديد', 'Create a new report')}</DialogTitle>
            <DialogDescription>{t('سيُنشأ التقرير كمسودة ويمكن تنزيله بعد ذلك.', 'The report will be created as a draft and can be downloaded afterwards.')}</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleCreateReport}>
            <div className="space-y-2">
              <Label htmlFor="report-project">{t('المشروع', 'Project')}</Label>
              <select
                id="report-project"
                className="border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm"
                value={newReport.projectId}
                onChange={(event) => setNewReport((current) => ({ ...current, projectId: event.target.value }))}
                required
              >
                <option value="">{t('اختر مشروعًا', 'Select a project')}</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.nameAr || project.name} ({project.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="report-title">{t('عنوان التقرير', 'Report title')}</Label>
              <Input
                id="report-title"
                value={newReport.title}
                onChange={(event) => setNewReport((current) => ({ ...current, title: event.target.value }))}
                placeholder={t('مثال: التقرير الشهري للطاقة', 'Example: Monthly energy report')}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="report-type">{t('نوع التقرير', 'Report type')}</Label>
              <select
                id="report-type"
                className="border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm"
                value={newReport.reportType}
                onChange={(event) => setNewReport((current) => ({ ...current, reportType: event.target.value }))}
              >
                <option value="comprehensive">{t('شامل', 'Comprehensive')}</option>
                <option value="energy">{t('الطاقة', 'Energy')}</option>
                <option value="carbon">{t('الكربون', 'Carbon')}</option>
                <option value="performance">{t('الأداء', 'Performance')}</option>
                <option value="quality">{t('جودة البيانات', 'Data quality')}</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="report-period-start">{t('بداية الفترة', 'Period start')}</Label>
                <Input id="report-period-start" type="date" value={newReport.periodStart} onChange={(event) => setNewReport((current) => ({ ...current, periodStart: event.target.value }))} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="report-period-end">{t('نهاية الفترة', 'Period end')}</Label>
                <Input id="report-period-end" type="date" value={newReport.periodEnd} onChange={(event) => setNewReport((current) => ({ ...current, periodEnd: event.target.value }))} required />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="report-summary">{t('ملاحظات مختصرة (اختياري)', 'Brief notes (optional)')}</Label>
              <textarea id="report-summary" className="border-input min-h-20 w-full rounded-md border bg-transparent px-3 py-2 text-sm" value={newReport.summary} onChange={(event) => setNewReport((current) => ({ ...current, summary: event.target.value }))} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>{t('إلغاء', 'Cancel')}</Button>
              <Button type="submit" disabled={creating}>
                {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                {t('إنشاء التقرير', 'Create report')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reports list */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {reports.map((r) => (
          <Card key={r.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary shrink-0">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="text-sm">{r.title}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {r.project?.nameAr || r.project?.name} ({r.project?.code})
                    </p>
                  </div>
                </div>
                <StatusBadge status={r.status} />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{r.summary}</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded-lg bg-muted/40">
                  <p className="text-muted-foreground">{t('الفترة', 'Period')}</p>
                  <p className="font-medium tabular-nums">
                    {fmtDate(r.periodStart)} → {fmtDate(r.periodEnd)}
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-muted/40">
                  <p className="text-muted-foreground">{t('النوع', 'Type')}</p>
                  <p className="font-medium">{r.reportType === 'comprehensive' ? t('شامل', 'Comprehensive') : r.reportType}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {fmtDate(r.createdAt)}
                  <Badge variant="outline" className="text-xs">v{r.version}</Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 text-xs gap-1 border-red-200 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                  onClick={() => handleDownload(r)}
                  disabled={downloadingId === r.id}
                  title={t('تحميل PDF', 'Download PDF')}
                >
                  {downloadingId === r.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <FileText className="h-3 w-3" />
                  )}
                  <span>{t('تحميل PDF', 'Download PDF')}</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs flex flex-col gap-0.5 border-red-200 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                  onClick={() => handleDelete(r)}
                  disabled={deletingId === r.id}
                  title={t('حذف التقرير', 'Delete report')}
                >
                  {deletingId === r.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3" />
                  )}
                  <span className="text-[10px]">{t('حذف', 'Delete')}</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {reports.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <FileBarChart className="h-12 w-12 text-muted-foreground/50 mb-3" />
            <p className="text-muted-foreground">{t('لا توجد تقارير', 'No reports')}</p>
          </CardContent>
        </Card>
      )}

      {/* Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileBarChart className="h-5 w-5 text-primary" />
              {t('معاينة التقرير', 'Report preview')}
            </DialogTitle>
            <DialogDescription>
              {previewReport?.title}
            </DialogDescription>
          </DialogHeader>

          {previewReport?.loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <span className="ms-2 text-sm text-muted-foreground">{t('جاري تحميل التقرير...', 'Loading the report...')}</span>
            </div>
          ) : previewReport?.error ? (
            <div className="text-center py-12 text-red-600">
              {t('فشل تحميل التقرير', 'Failed to download the report')}
            </div>
          ) : previewReport?.data ? (
            <div className="space-y-4">
              {/* Header */}
              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
                <h3 className="font-cairo text-xl font-bold">{locale === 'ar' ? previewReport.data.project.nameAr || previewReport.data.project.name : previewReport.data.project.name || previewReport.data.project.nameAr}</h3>
                <p className="text-sm opacity-90 mt-1">
                  {previewReport.data.project.code} • {previewReport.data.project.city} {t('• الفترة:', '• Period:')} {fmtDate(previewReport.data.summary.periodStart)} → {fmtDate(previewReport.data.summary.periodEnd)}
                </p>
              </div>

              {/* ملخص ضابط التمويل الأخضر — أول ما يُرى */}
              {previewReport.data.bankSummary && (
                <BankSummaryView summary={previewReport.data.bankSummary} fmtDate={fmtDate} />
              )}

              {/* Quality */}
              <Card className="p-4">
                <p className="text-sm font-semibold mb-2">{t('جودة البيانات', 'Data quality')}</p>
                <div className="flex h-6 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 flex items-center justify-center text-white text-[10px] font-bold" style={{ width: `${previewReport.data.summary.dataQualityRate}%` }}>
                    {previewReport.data.summary.dataQualityRate.toFixed(1)}{t('% صحيحة', '% valid')}
                  </div>
                  {previewReport.data.summary.suspectReadings > 0 && (
                    <div className="bg-amber-500 flex items-center justify-center text-white text-[10px] font-bold" style={{ width: `${(previewReport.data.summary.suspectReadings / previewReport.data.summary.totalReadings) * 100}%` }}>
                      {previewReport.data.summary.suspectReadings}
                    </div>
                  )}
                  {previewReport.data.summary.rejectedReadings > 0 && (
                    <div className="bg-red-500 flex items-center justify-center text-white text-[10px] font-bold" style={{ width: `${(previewReport.data.summary.rejectedReadings / previewReport.data.summary.totalReadings) * 100}%` }}>
                      {previewReport.data.summary.rejectedReadings}
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2 mt-3 text-xs">
                  <div className="text-center">
                    <p className="text-muted-foreground">{t('إجمالي', 'Total')}</p>
                    <p className="font-bold tabular-nums">{fmt(previewReport.data.summary.totalReadings)}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-muted-foreground">{t('صحيحة', 'Valid')}</p>
                    <p className="font-bold tabular-nums text-emerald-600">{fmt(previewReport.data.summary.validReadings)}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-muted-foreground">{t('مشبوهة', 'Suspect')}</p>
                    <p className="font-bold tabular-nums text-amber-600">{fmt(previewReport.data.summary.suspectReadings)}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-muted-foreground">{t('مرفوضة', 'Rejected')}</p>
                    <p className="font-bold tabular-nums text-red-600">{fmt(previewReport.data.summary.rejectedReadings)}</p>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground mt-2">
                  {t('المؤشرات أعلاه (الطاقة، CO₂، الوفر، Performance Ratio) محسوبة من القراءات المتحقَّق منها والمعتمدة فقط. القراءات المشبوهة والمرفوضة مستبعدة تمامًا من الحسابات وتظهر هنا للتوثيق فقط.', 'The indicators above (energy, CO₂, savings, Performance Ratio) are calculated only from verified and approved readings. Suspect and rejected readings are fully excluded from the calculations and appear here for documentation only.')}
                </p>
              </Card>

              {/* Equivalences */}
              <Card className="p-4">
                <p className="text-sm font-semibold mb-3">{t('المكافئات التوعوية', 'Awareness equivalents')}</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30">
                    <span className="text-2xl">🌳</span>
                    <div>
                      <p className="text-xs text-muted-foreground">{t('أشجار مكافئة', 'Tree equivalent')}</p>
                      <p className="font-bold tabular-nums">{fmt(previewReport.data.summary.treeEquivalent)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-blue-50 dark:bg-blue-950/30">
                    <span className="text-2xl">🚗</span>
                    <div>
                      <p className="text-xs text-muted-foreground">{t('كم سيارة متجنّب', 'Car km avoided')}</p>
                      <p className="font-bold tabular-nums">{fmt(previewReport.data.summary.carKmAvoided)}</p>
                    </div>
                  </div>
                </div>
              </Card>

              {/* الحسابات البيئية الشاملة — ديناميكية حسب نوع المشروع */}
              {previewReport.data.kpiGroups && <KpiCatalogView groups={previewReport.data.kpiGroups} />}

              {/* Methodology & Guardian provenance */}
              {previewReport.data.methodology && (
                <details>
                <summary className="cursor-pointer text-sm font-semibold py-2">{t('تفاصيل المنهجية والمرجعية (للمدقق)', 'Methodology & provenance details (for the auditor)')}</summary>
                <Card className="p-4 mt-2">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-semibold">{t('المنهجية والمرجعية', 'Methodology & provenance')}</p>
                    <Badge variant="outline" className="text-[10px]">{previewReport.data.methodology.label}</Badge>
                  </div>
                  <p className="text-[10px] text-muted-foreground mb-3">
                    {previewReport.data.methodology.name} {t('— صيغتها منقولة من سياسة Guardian', '— its formula is taken from the Guardian policy')} «{previewReport.data.methodology.guardian.policy}»
                    {previewReport.data.methodology.guardian.tools.length > 0 && ` ${t('(أدوات:', '(tools:')} ${previewReport.data.methodology.guardian.tools.join(t('، ', ', '))})`}.
                  </p>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {previewReport.data.methodology.claimGrades.co2Avoided && (
                      <Badge variant={previewReport.data.methodology.claimGrades.co2Avoided === 'methodology_compliant' ? 'default' : 'secondary'} className="text-[10px]">
                        {t('الكربون المُتجنَّب:', 'Avoided carbon:')} {previewReport.data.methodology.claimGrades.co2Avoided === 'methodology_compliant' ? t('مطابق للمنهجية', 'Methodology compliant') : t('تقديري', 'Indicative')}
                      </Badge>
                    )}
                    {previewReport.data.methodology.claimGrades.co2Sequestered && (
                      <Badge variant="secondary" className="text-[10px]">{t('الإزالة بالتشجير: تقديرية', 'Afforestation removal: indicative')}</Badge>
                    )}
                    {previewReport.data.methodology.staleRuns > 0 && (
                      <Badge variant="destructive" className="text-[10px]">{previewReport.data.methodology.staleRuns} {t('عملية حساب بحاجة لإعادة التشغيل', 'calculation run(s) need re-running')}</Badge>
                    )}
                  </div>
                  {previewReport.data.methodology.warnings.map((w: string, i: number) => (
                    <p key={i} className="text-[11px] text-amber-700 dark:text-amber-400 mb-1">⚠ {w}</p>
                  ))}
                  <p className="text-[9px] text-muted-foreground font-mono break-all mt-2">SHA-256: {previewReport.data.methodology.contentHash}</p>
                </Card>
                </details>
              )}

              {/* Hedera attestation / verification */}
              {previewReport.data.attestations && previewReport.data.attestations.length > 0 && (
                <Card className="p-4">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-semibold">{t('التوثيق على Hedera', 'Hedera attestation')}</p>
                    <Badge variant="outline" className="text-[10px]">{previewReport.data.hederaNetwork}</Badge>
                  </div>
                  <p className="text-[10px] text-muted-foreground mb-3">
                    {t('كل دفعة تمثّل تجزئة (hash) غير قابلة للتعديل لبيانات هذه الفترة، مسجّلة على سلسلة الكتل.', 'Each batch represents an immutable hash of this period’s data, recorded on the blockchain.')}
                  </p>
                  <div className="space-y-2">
                    {previewReport.data.attestations.map((a: any) => (
                      <div key={a.id} className="flex items-center gap-3 p-2 rounded-lg border">
                        {a.qrCodeDataUrl && (
                          <img src={a.qrCodeDataUrl} alt={t('QR للتحقق', 'Verification QR')} className="w-14 h-14 rounded shrink-0" />
                        )}
                        <div className="flex-1 min-w-0 text-xs">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge className={a.status === 'confirmed' ? 'bg-emerald-600' : a.status === 'failed' || a.status === 'mismatch' ? 'bg-red-600' : 'bg-amber-600'}>
                              {a.status}
                            </Badge>
                            {a.eligibilityStatus && (
                              <Badge variant="outline" className="text-[10px]">{a.eligibilityStatus}</Badge>
                            )}
                            <span className="text-muted-foreground">{a.itemCount} {t('عنصر', 'item(s)')}</span>
                          </div>
                          <p className="font-mono text-[10px] truncate text-muted-foreground">{a.hederaTransactionId || '—'}</p>
                          {a.explorerUrl && (
                            <a href={a.explorerUrl} target="_blank" rel="noreferrer" className="text-cyan-600 hover:underline text-[11px] inline-flex items-center gap-1 mt-1">
                              {t('فتح في HashScan ↗', 'Open in HashScan ↗')}
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Project info */}
              <Card className="p-4">
                <p className="text-sm font-semibold mb-2">{t('معلومات المشروع', 'Project information')}</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex justify-between p-1.5">
                    <span className="text-muted-foreground">{t('الموقع:', 'Location:')}</span>
                    <span className="font-medium">{previewReport.data.project.city}, {previewReport.data.project.country}</span>
                  </div>
                  <div className="flex justify-between p-1.5">
                    <span className="text-muted-foreground">{t('القدرة:', 'Capacity:')}</span>
                    <span className="font-medium">{fmt(previewReport.data.project.capacityKwp)} kWp</span>
                  </div>
                  <div className="flex justify-between p-1.5">
                    <span className="text-muted-foreground">{t('نوع الإنفرتر:', 'Inverter type:')}</span>
                    <span className="font-medium">{previewReport.data.project.inverterType || '—'}</span>
                  </div>
                  <div className="flex justify-between p-1.5">
                    <span className="text-muted-foreground">{t('العملة:', 'Currency:')}</span>
                    <span className="font-medium">{previewReport.data.project.currency}</span>
                  </div>
                  {previewReport.data.project.sponsorName && (
                    <div className="flex justify-between p-1.5 col-span-2">
                      <span className="text-muted-foreground">{t('الممول:', 'Funder:')}</span>
                      <span className="font-medium">{previewReport.data.project.sponsorName} ({previewReport.data.project.sponsorPhone})</span>
                    </div>
                  )}
                </div>
              </Card>

              <div className="pt-2 border-t">
                <Button onClick={() => handleDownload(previewReport)} className="w-full bg-red-600 hover:bg-red-700">
                  <FileText className="h-4 w-4 me-1" />
                  {t('تحميل PDF', 'Download PDF')}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
