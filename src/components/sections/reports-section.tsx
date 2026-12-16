'use client'

import { useEffect, useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import {
  FileBarChart,
  FileText,
  FileSpreadsheet,
  Eye,
  Trash2,
  Clock,
  FilePlus,
  Loader2,
  SlidersHorizontal,
  RotateCcw,
  CheckSquare,
  Trees,
  Car,
  ShieldCheck,
  Database,
  Pencil,
  BookOpen,
  Scale,
  Calculator,
} from 'lucide-react'
import { toast } from 'sonner'
import { useLocale } from '@/components/providers/locale-provider'
import {
  REPORT_TYPE_PRESETS,
  REPORT_ACCENT_PALETTE,
  READINGS_SCOPE_OPTIONS,
  ALL_REPORT_SECTIONS,
  ALL_KPI_GROUPS,
  defaultConfigForType,
  getPresetForReportType,
  getReportTypeLabel,
  getReadingsScopeLabel,
  parseReportCustomConfig,
  type ReportTypeId,
  type ReportSectionKey,
  type KpiGroupKey,
  type ReadingsScope,
  type ReportCustomConfig,
} from '@/lib/report-profiles'

const REPORT_TYPE_LIST = Object.values(REPORT_TYPE_PRESETS)
const ALL_SUGGESTED_TITLES = new Set(
  REPORT_TYPE_LIST.flatMap((p) => [p.suggestedTitleAr, p.suggestedTitleEn]),
)

export function ReportsSection() {
  const { t, locale } = useLocale()
  const [reports, setReports] = useState<any[]>([])
  const [projects, setProjects] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [editingReportId, setEditingReportId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [showSectionMatrix, setShowSectionMatrix] = useState(true)
  const [newReport, setNewReport] = useState<{
    projectId: string
    title: string
    reportType: ReportTypeId
    periodStart: string
    periodEnd: string
    summary: string
  }>({
    projectId: '',
    title: '',
    reportType: 'comprehensive',
    periodStart: '',
    periodEnd: '',
    summary: '',
  })
  const [customConfig, setCustomConfig] = useState<ReportCustomConfig>(() =>
    defaultConfigForType('comprehensive'),
  )
  const [previewReport, setPreviewReport] = useState<any | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [cleanupMode, setCleanupMode] = useState<'archive' | 'delete'>('archive')
  const [retentionDays, setRetentionDays] = useState('90')
  const [cleaningUp, setCleaningUp] = useState(false)
  const [filterType, setFilterType] = useState<'all' | ReportTypeId>('all')

  const fetchReports = useCallback(() => {
    setLoading(true)
    fetch('/api/reports')
      .then((r) => {
        if (!r.ok) throw new Error()
        return r.json()
      })
      .then((d) => {
        setReports(d?.reports || [])
      })
      .catch(() => {
        setReports([])
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (cancelled) return
      fetch('/api/reports')
        .then((r) => {
          if (!r.ok) throw new Error()
          return r.json()
        })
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

  const ensureProjectsLoaded = async () => {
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

  const triggerBlobDownload = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.rel = 'noopener'
    a.target = '_self'
    a.style.display = 'none'
    document.body.appendChild(a)

    const clickEvent = new MouseEvent('click', {
      view: window,
      bubbles: true,
      cancelable: true,
    })
    a.dispatchEvent(clickEvent)

    setTimeout(() => {
      if (a.parentNode) {
        document.body.removeChild(a)
      }
      URL.revokeObjectURL(url)
    }, 2000)
  }

  const handleDownload = async (report: any, format: 'pdf' | 'csv' | 'html' = 'pdf') => {
    const opKey = `${report.id}:${format}`
    setDownloadingKey(opKey)
    try {
      const reportName = `${report.project?.code || 'report'}-${report.reportType || 'comprehensive'}-${(report.periodStart || '').slice(0, 10)}`

      if (format === 'pdf') {
        const res = await fetch(`/api/reports/${report.id}/pdf?lang=${locale}`)
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error(err.error || t('فشل توليد PDF', 'Failed to generate the PDF'))
        }
        const pdfBlob = await res.blob()
        const signature = await pdfBlob.slice(0, 5).text()
        if (
          res.headers.get('content-type')?.includes('application/pdf') !== true ||
          signature !== '%PDF-'
        ) {
          throw new Error(
            t(
              'استجابة الخادم ليست ملف PDF صالحًا أو لا توجد بيانات كافية في الفترة المحددة.',
              'The server response is not a valid PDF file or there is insufficient data in the selected period.',
            ),
          )
        }

        triggerBlobDownload(pdfBlob, `${reportName}.pdf`)
        toast.success(
          t(
            `تم تحميل التقرير بصيغة PDF (${(pdfBlob.size / 1024).toFixed(0)} KB)`,
            `Report downloaded as PDF (${(pdfBlob.size / 1024).toFixed(0)} KB)`,
          ),
        )
      } else {
        const res = await fetch(`/api/reports/${report.id}/download?format=${format}&lang=${locale}`)
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error(err.error || t('فشل تحميل التقرير', 'Failed to download the report'))
        }
        const blob = await res.blob()
        triggerBlobDownload(blob, `${reportName}.${format}`)
        toast.success(
          t(
            `تم تحميل التقرير بصيغة ${format.toUpperCase()}`,
            `Report downloaded as ${format.toUpperCase()}`,
          ),
        )
      }
    } catch (e: any) {
      console.warn('Download error:', e)
      toast.error(e.message || t('فشل تحميل التقرير', 'Failed to download the report'))
    } finally {
      setDownloadingKey(null)
    }
  }

  const handlePreview = async (report: any) => {
    setPreviewReport({ ...report, loading: true, error: false, data: null })
    setPreviewOpen(true)
    try {
      const res = await fetch(`/api/reports/${report.id}/download?format=json&lang=${locale}`)
      if (!res.ok) throw new Error()
      const data = await res.json()
      setPreviewReport({ ...report, loading: false, error: false, data })
    } catch {
      setPreviewReport({ ...report, loading: false, error: true, data: null })
    }
  }

  const handleDelete = async (report: any) => {
    if (
      !window.confirm(
        t('هل تريد حذف هذا التقرير نهائيًا؟', 'Do you want to permanently delete this report?'),
      )
    ) {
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
    setEditingReportId(null)
    const today = new Date()
    const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000)
    const preset = getPresetForReportType('comprehensive')
    setNewReport({
      projectId: '',
      title: locale === 'ar' ? preset.suggestedTitleAr : preset.suggestedTitleEn,
      reportType: 'comprehensive',
      periodStart: monthAgo.toISOString().slice(0, 10),
      periodEnd: today.toISOString().slice(0, 10),
      summary: '',
    })
    setCustomConfig(defaultConfigForType('comprehensive'))
    setShowSectionMatrix(true)
    setCreateOpen(true)
    await ensureProjectsLoaded()
  }

  const openEditDialog = async (report: any) => {
    const preset = getPresetForReportType(report.reportType)
    const existingConfig = report.customConfig || parseReportCustomConfig(report.reportType, report.data)
    setEditingReportId(report.id)
    setNewReport({
      projectId: report.projectId,
      title: report.title || '',
      reportType: preset.id,
      periodStart: (report.periodStart || '').slice(0, 10),
      periodEnd: (report.periodEnd || '').slice(0, 10),
      summary: report.summary || '',
    })
    setCustomConfig({
      ...defaultConfigForType(preset.id),
      ...existingConfig,
    })
    setShowSectionMatrix(true)
    setCreateOpen(true)
    await ensureProjectsLoaded()
  }

  const handleReportTypeChange = (nextType: ReportTypeId) => {
    const nextPreset = getPresetForReportType(nextType)
    setNewReport((current) => {
      const trimmed = current.title.trim()
      const shouldAutoTitle = !trimmed || ALL_SUGGESTED_TITLES.has(trimmed)
      return {
        ...current,
        reportType: nextType,
        title: shouldAutoTitle
          ? locale === 'ar'
            ? nextPreset.suggestedTitleAr
            : nextPreset.suggestedTitleEn
          : current.title,
      }
    })
    setCustomConfig((prev) => ({
      ...defaultConfigForType(nextType),
      audienceLabel: prev.audienceLabel || '',
      focusNotes: prev.focusNotes || '',
      customTypeName: nextType === 'custom' ? prev.customTypeName || '' : '',
    }))
    setShowSectionMatrix(true)
  }

  const toggleSection = (key: ReportSectionKey) => {
    setCustomConfig((prev) => {
      const exists = prev.sections.includes(key)
      if (exists && prev.sections.length <= 1) {
        toast.warning(
          t('يجب إبقاء قسم واحد على الأقل داخل التقرير', 'At least one section must remain selected'),
        )
        return prev
      }
      const nextSections = exists
        ? prev.sections.filter((s) => s !== key)
        : [...prev.sections, key]
      return { ...prev, sections: nextSections }
    })
  }

  const toggleKpiGroup = (key: KpiGroupKey) => {
    setCustomConfig((prev) => {
      const exists = prev.kpiGroups.includes(key)
      if (exists && prev.kpiGroups.length <= 1) {
        toast.warning(
          t(
            'يجب اختيار مجموعة مؤشرات واحدة على الأقل',
            'At least one KPI group must remain selected',
          ),
        )
        return prev
      }
      const nextGroups = exists
        ? prev.kpiGroups.filter((g) => g !== key)
        : [...prev.kpiGroups, key]
      return { ...prev, kpiGroups: nextGroups }
    })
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
      if (!response.ok)
        throw new Error(data.error || t('تعذر تنظيف التقارير', 'Could not clean up reports'))

      toast.success(
        data.message || t('تمت عملية التنظيف بنجاح', 'Cleanup completed successfully'),
      )
      fetchReports()
    } catch (error: any) {
      toast.error(error.message || t('تعذر تنظيف التقارير', 'Could not clean up reports'))
    } finally {
      setCleaningUp(false)
    }
  }

  const handleSubmitReport = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (
      !newReport.projectId ||
      !newReport.title.trim() ||
      !newReport.periodStart ||
      !newReport.periodEnd
    ) {
      toast.error(
        t('يرجى إدخال المشروع والعنوان والفترة', 'Please enter the project, title and period'),
      )
      return
    }

    if (newReport.periodStart > newReport.periodEnd) {
      toast.error(
        t('تاريخ البداية يجب أن يسبق تاريخ النهاية', 'The start date must be before the end date'),
      )
      return
    }

    if (newReport.reportType === 'custom' && !customConfig.customTypeName?.trim()) {
      toast.error(
        t(
          'يرجى إدخال اسم النوع المخصص للتقرير',
          'Please enter a name for the custom report type',
        ),
      )
      return
    }

    setCreating(true)
    try {
      const isEditing = !!editingReportId
      const endpoint = isEditing ? `/api/reports/${editingReportId}` : '/api/reports'
      const method = isEditing ? 'PATCH' : 'POST'
      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isEditing ? {} : { projectId: newReport.projectId }),
          title: newReport.title.trim(),
          reportType: newReport.reportType,
          summary: newReport.summary.trim() || null,
          periodStart: `${newReport.periodStart}T00:00:00.000Z`,
          periodEnd: `${newReport.periodEnd}T23:59:59.999Z`,
          customConfig,
        }),
      })

      if (!response.ok) {
        const error = await response.json().catch(() => ({}))
        throw new Error(
          error.error ||
            (isEditing
              ? t('تعذر تحديث تخصيص التقرير', 'Could not update report customization')
              : t('تعذر إنشاء التقرير', 'Could not create the report')),
        )
      }

      setEditingReportId(null)
      setCreateOpen(false)
      fetchReports()
      toast.success(
        isEditing
          ? t('تم تحديث نوع التقرير وتخصيصه بنجاح', 'Report type & customization updated')
          : t('تم إنشاء التقرير المخصص بنجاح', 'Customized report created successfully'),
      )
    } catch (error: any) {
      toast.error(error.message || t('تعذر حفظ التقرير', 'Could not save the report'))
    } finally {
      setCreating(false)
    }
  }

  if (loading) {
    return <Card className="h-96 animate-pulse bg-muted/40" />
  }

  const fmt = (n: number) => (n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
  const fmtDate = (d: string | Date) =>
    new Date(d).toLocaleDateString('en-GB-u-ca-gregory', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })

  const activePreset = getPresetForReportType(newReport.reportType)
  const visibleReports =
    filterType === 'all'
      ? reports
      : reports.filter((r) => getPresetForReportType(r.reportType).id === filterType)

  const previewSectionsSet = new Set<ReportSectionKey>(
    previewReport?.data?.reportProfile?.sections || [],
  )
  const showPreviewSection = (key: ReportSectionKey) => previewSectionsSet.has(key)
  const previewProfile = previewReport?.data?.reportProfile
  const previewShowCalculations =
    (previewProfile?.typeId === 'performance' || previewProfile?.includeCalculations) &&
    previewReport?.data?.calculations?.length > 0

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <Card className="p-4 rounded-[20px]">
          <p className="text-xs text-muted-foreground">{t('إجمالي التقارير', 'Total reports')}</p>
          <p className="text-2xl font-bold tabular-nums">{reports.length}</p>
        </Card>
        <Card className="p-4 rounded-[20px] bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900">
          <p className="text-xs text-emerald-700 dark:text-emerald-300">{t('منشور', 'Published')}</p>
          <p className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {reports.filter((r) => r.status === 'published').length}
          </p>
        </Card>
        <Card className="p-4 rounded-[20px] bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900">
          <p className="text-xs text-amber-700 dark:text-amber-300">
            {t('قيد المراجعة', 'Under review')}
          </p>
          <p className="text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {reports.filter((r) => r.status === 'under_review').length}
          </p>
        </Card>
        <Card className="p-4 rounded-[20px]">
          <p className="text-xs text-muted-foreground">{t('مسودة', 'Draft')}</p>
          <p className="text-2xl font-bold tabular-nums">
            {reports.filter((r) => r.status === 'draft').length}
          </p>
        </Card>
        <Card className="p-4 rounded-[20px]">
          <p className="text-xs text-muted-foreground">{t('مؤرشف', 'Archived')}</p>
          <p className="text-2xl font-bold tabular-nums">
            {reports.filter((r) => r.status === 'archived').length}
          </p>
        </Card>
      </div>

      {/* Actions & Type Filter */}
      <Card className="rounded-[20px]">
        <CardContent className="p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {t(
                'تقارير dMRV مخصّصة حسب النوع والمدخلات، مع تحكم كامل في الأقسام والمؤشرات ونطاق القراءات قبل المعاينة أو التصدير',
                'Customized dMRV reports driven by report type & user inputs, with full control over sections, KPIs, and readings filters',
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 rounded-lg border bg-background px-2 py-1">
                <Label htmlFor="cleanup-mode" className="text-xs">
                  {t('الإجراء', 'Action')}
                </Label>
                <Select
                  value={cleanupMode}
                  onValueChange={(value) => setCleanupMode(value as 'archive' | 'delete')}
                >
                  <SelectTrigger id="cleanup-mode" className="h-8 w-[110px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="archive">{t('أرشفة', 'Archive')}</SelectItem>
                    <SelectItem value="delete">{t('حذف', 'Delete')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2 rounded-lg border bg-background px-2 py-1">
                <Label htmlFor="retention-days" className="text-xs">
                  {t('أيام', 'Days')}
                </Label>
                <Input
                  id="retention-days"
                  type="number"
                  min="1"
                  value={retentionDays}
                  onChange={(event) => setRetentionDays(event.target.value)}
                  className="h-8 w-20"
                />
              </div>
              <Button
                variant="outline"
                onClick={handleCleanupReports}
                disabled={cleaningUp}
                className="whitespace-nowrap shrink-0 rounded-xl"
              >
                {cleaningUp ? <Loader2 className="h-4 w-4 animate-spin me-1" /> : null}
                {t('تنظيف تلقائي', 'Auto cleanup')}
              </Button>
              <Button onClick={openCreateDialog} className="whitespace-nowrap shrink-0 rounded-xl">
                <FilePlus className="h-4 w-4 me-1" />
                {t('تقرير جديد', 'New report')}
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t">
            <span className="text-xs text-muted-foreground me-1">
              {t('تصفية حسب النوع:', 'Filter by type:')}
            </span>
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filterType === 'all'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-muted/60 text-muted-foreground hover:text-foreground'
              }`}
            >
              {t('الكل', 'All')} ({reports.length})
            </button>
            {REPORT_TYPE_LIST.map((preset) => {
              const count = reports.filter(
                (r) => getPresetForReportType(r.reportType).id === preset.id,
              ).length
              const active = filterType === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setFilterType(preset.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'bg-muted/60 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-sm shrink-0"
                    style={{ backgroundColor: active ? '#ffffff' : preset.accentColor }}
                  />
                  <span>
                    {locale === 'ar' ? preset.labelAr : preset.labelEn} ({count})
                  </span>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Create / Customize Report Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingReportId
                ? t('تخصيص نوع التقرير ومحتواه', 'Customize report type & configuration')
                : t('إنشاء تقرير مخصص جديد', 'Create a new customized report')}
            </DialogTitle>
            <DialogDescription>
              {t(
                'اختر نوع التقرير وحدد الجهة المستفيدة ونطاق القراءات والأقسام والمؤشرات لتوليد تقرير مخصّص وفق مدخلاتك.',
                'Select a report type and configure target audience, readings scope, sections, and KPI groups to generate a tailored report.',
              )}
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleSubmitReport}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="report-project">{t('المشروع', 'Project')}</Label>
                <select
                  id="report-project"
                  className="border-input h-9 w-full rounded-md border bg-background px-3 text-sm disabled:opacity-60"
                  value={newReport.projectId}
                  onChange={(event) =>
                    setNewReport((current) => ({ ...current, projectId: event.target.value }))
                  }
                  disabled={!!editingReportId}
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
                  onChange={(event) =>
                    setNewReport((current) => ({ ...current, title: event.target.value }))
                  }
                  placeholder={t('مثال: تقرير الكربون للربع الأول', 'Example: Q1 Carbon Audit Report')}
                  required
                />
              </div>
            </div>

            {/* Report Type Cards */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="report-type">{t('نوع التقرير', 'Report type')}</Label>
                <span className="text-[11px] text-muted-foreground">
                  {customConfig.sections.length} {t('أقسام', 'sections')} ·{' '}
                  {customConfig.kpiGroups.length} {t('فئات مؤشرات', 'KPI groups')} ·{' '}
                  {getReadingsScopeLabel(customConfig.readingsScope, locale)}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {REPORT_TYPE_LIST.map((preset) => {
                  const selected = newReport.reportType === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleReportTypeChange(preset.id)}
                      className={`text-start p-2.5 rounded-xl border transition-all ${
                        selected
                          ? 'border-primary bg-primary/8 ring-1 ring-primary/40'
                          : 'border-border bg-background hover:bg-muted/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: preset.accentColor }}
                          />
                          <span className="text-xs font-semibold truncate">
                            {locale === 'ar' ? preset.labelAr : preset.labelEn}
                          </span>
                        </div>
                        <span className="text-[10px] text-muted-foreground tabular-nums shrink-0">
                          {preset.defaultSections.length} {t('أقسام', 'sec')}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2 leading-snug">
                        {locale === 'ar' ? preset.descriptionAr : preset.descriptionEn}
                      </p>
                    </button>
                  )
                })}
              </div>
              <p className="text-[11px] text-muted-foreground px-1">
                {t('الغرض الموصى به:', 'Intended focus:')}{' '}
                <span className="text-foreground font-medium">
                  {locale === 'ar' ? activePreset.classificationAr : activePreset.classificationEn}
                </span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="report-period-start">{t('بداية الفترة', 'Period start')}</Label>
                <Input
                  id="report-period-start"
                  type="date"
                  value={newReport.periodStart}
                  onChange={(event) =>
                    setNewReport((current) => ({ ...current, periodStart: event.target.value }))
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="report-period-end">{t('نهاية الفترة', 'Period end')}</Label>
                <Input
                  id="report-period-end"
                  type="date"
                  value={newReport.periodEnd}
                  onChange={(event) =>
                    setNewReport((current) => ({ ...current, periodEnd: event.target.value }))
                  }
                  required
                />
              </div>
            </div>

            {/* Always-visible Type Input & Customization Builder */}
            <div className="rounded-xl border bg-muted/20 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-primary" />
                  <span className="text-xs font-semibold">
                    {t(
                      'مدخلات وتخصيص التقرير',
                      'Tailored Report Inputs & Content Scope',
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-[11px]"
                    onClick={() =>
                      setCustomConfig((prev) => ({
                        ...defaultConfigForType(newReport.reportType),
                        customTypeName: prev.customTypeName,
                        audienceLabel: prev.audienceLabel,
                        focusNotes: prev.focusNotes,
                      }))
                    }
                  >
                    <RotateCcw className="h-3 w-3 me-1" />
                    {t('افتراضي النوع', 'Reset preset')}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setShowSectionMatrix((v) => !v)}
                  >
                    {showSectionMatrix
                      ? t('إخفاء مصفوفة الأقسام', 'Hide sections matrix')
                      : t('عرض مصفوفة الأقسام', 'Show sections matrix')}
                  </Button>
                </div>
              </div>

              {/* Input controls tailored per type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <Label htmlFor="custom-type-name" className="text-xs">
                    {newReport.reportType === 'custom'
                      ? t('اسم النوع المخصص *', 'Custom type name *')
                      : t('تسمية مخصصة للنوع (اختياري)', 'Custom type label (optional)')}
                  </Label>
                  <Input
                    id="custom-type-name"
                    value={customConfig.customTypeName || ''}
                    onChange={(e) =>
                      setCustomConfig((prev) => ({ ...prev, customTypeName: e.target.value }))
                    }
                    placeholder={
                      locale === 'ar'
                        ? activePreset.labelAr
                        : activePreset.labelEn
                    }
                    required={newReport.reportType === 'custom'}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="custom-audience" className="text-xs">
                    {t('الجهة المستفيدة / الموجّه إليها التقرير', 'Target stakeholder / audience')}
                  </Label>
                  <Input
                    id="custom-audience"
                    value={customConfig.audienceLabel || ''}
                    onChange={(e) =>
                      setCustomConfig((prev) => ({ ...prev, audienceLabel: e.target.value }))
                    }
                    placeholder={
                      locale === 'ar'
                        ? activePreset.defaultAudienceAr
                        : activePreset.defaultAudienceEn
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="readings-scope" className="text-xs">
                    {t('نطاق القراءات المُدرجة في السجل', 'Readings scope filter')}
                  </Label>
                  <select
                    id="readings-scope"
                    className="border-input h-9 w-full rounded-md border bg-background px-3 text-sm"
                    value={customConfig.readingsScope}
                    onChange={(e) =>
                      setCustomConfig((prev) => ({
                        ...prev,
                        readingsScope: e.target.value as ReadingsScope,
                      }))
                    }
                  >
                    {READINGS_SCOPE_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {locale === 'ar' ? opt.labelAr : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="readings-limit" className="text-xs">
                    {t('حد صفوف سجل القراءات (PDF/HTML)', 'Readings log row limit (PDF/HTML)')}
                  </Label>
                  <select
                    id="readings-limit"
                    className="border-input h-9 w-full rounded-md border bg-background px-3 text-sm"
                    value={customConfig.readingsLimit}
                    onChange={(e) =>
                      setCustomConfig((prev) => ({
                        ...prev,
                        readingsLimit: Number(e.target.value) || 60,
                      }))
                    }
                  >
                    <option value={30}>{t('30 قراءة (مختصر)', '30 readings (compact)')}</option>
                    <option value={60}>{t('60 قراءة (متوسط)', '60 readings (standard)')}</option>
                    <option value={120}>
                      {t('120 قراءة (موسّع للتدقيق)', '120 readings (extended audit)')}
                    </option>
                    <option value={200}>
                      {t('200 قراءة (تفصيلي كامل)', '200 readings (deep audit)')}
                    </option>
                  </select>
                </div>
              </div>

              {/* Theme accent swatches */}
              <div className="space-y-1.5">
                <span className="text-xs font-medium block">
                  {t('لون الهوية البصرية للتقرير', 'Report theme color')}
                </span>
                <div className="flex flex-wrap gap-2">
                  {REPORT_ACCENT_PALETTE.map((swatch) => {
                    const isSelected =
                      (customConfig.accentColor || activePreset.accentColor).toLowerCase() ===
                      swatch.hex.toLowerCase()
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() =>
                          setCustomConfig((prev) => ({ ...prev, accentColor: swatch.hex }))
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] transition-all ${
                          isSelected
                            ? 'border-foreground bg-background font-semibold shadow-sm'
                            : 'border-border bg-background/60 text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-sm shrink-0"
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span>{locale === 'ar' ? swatch.labelAr : swatch.labelEn}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="custom-focus-notes" className="text-xs">
                  {t(
                    'محور التقرير / تعليمات التخصيص الظاهرة في الترويسة',
                    'Report focus / customization notes shown in header',
                  )}
                </Label>
                <Input
                  id="custom-focus-notes"
                  value={customConfig.focusNotes || ''}
                  onChange={(e) =>
                    setCustomConfig((prev) => ({ ...prev, focusNotes: e.target.value }))
                  }
                  placeholder={t(
                    'مثال: التركيز على كفاءة المحولات وتوثيقات Hedera خلال ذروة الصيف',
                    'Example: Focus on inverter efficiency and Hedera batches during peak summer',
                  )}
                />
              </div>

              {/* Quick Behavior Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs cursor-pointer rounded-lg border bg-background px-2.5 py-2">
                  <input
                    type="checkbox"
                    checked={customConfig.includeDailyTable}
                    onChange={(e) =>
                      setCustomConfig((prev) => ({
                        ...prev,
                        includeDailyTable: e.target.checked,
                      }))
                    }
                    className="accent-emerald-600 h-3.5 w-3.5 rounded"
                  />
                  <span>{t('جدول القيم اليومية', 'Daily values table')}</span>
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer rounded-lg border bg-background px-2.5 py-2">
                  <input
                    type="checkbox"
                    checked={customConfig.includeCalculations}
                    onChange={(e) =>
                      setCustomConfig((prev) => ({
                        ...prev,
                        includeCalculations: e.target.checked,
                      }))
                    }
                    className="accent-emerald-600 h-3.5 w-3.5 rounded"
                  />
                  <span>{t('جدول عمليات الحساب (PR)', 'Calculation runs (PR)')}</span>
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer rounded-lg border bg-background px-2.5 py-2">
                  <input
                    type="checkbox"
                    checked={customConfig.includeEquivalents}
                    onChange={(e) =>
                      setCustomConfig((prev) => ({
                        ...prev,
                        includeEquivalents: e.target.checked,
                      }))
                    }
                    className="accent-emerald-600 h-3.5 w-3.5 rounded"
                  />
                  <span>{t('المكافئات التوعوية (أشجار/سيارات)', 'Awareness equivalents')}</span>
                </label>
              </div>

              {showSectionMatrix && (
                <div className="space-y-3 pt-2 border-t">
                  {/* Sections Checklist */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium">
                        {t('الأقسام المضمّنة', 'Included sections')} ({customConfig.sections.length}/
                        {ALL_REPORT_SECTIONS.length})
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 px-2 text-[11px]"
                        onClick={() =>
                          setCustomConfig((prev) => ({
                            ...prev,
                            sections: ALL_REPORT_SECTIONS.map((s) => s.key),
                          }))
                        }
                      >
                        <CheckSquare className="h-3 w-3 me-1" />
                        {t('اختيار الكل', 'Select all')}
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {ALL_REPORT_SECTIONS.map((section) => {
                        const checked = customConfig.sections.includes(section.key)
                        return (
                          <label
                            key={section.key}
                            className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'border-primary/50 bg-primary/10 text-foreground font-medium'
                                : 'border-border bg-background text-muted-foreground hover:bg-muted/40'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSection(section.key)}
                              className="accent-emerald-600 h-3.5 w-3.5 rounded"
                            />
                            <span>{locale === 'ar' ? section.labelAr : section.labelEn}</span>
                          </label>
                        )
                      })}
                    </div>
                  </div>

                  {/* KPI Groups Checklist */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium block">
                      {t('مجموعات المؤشرات البيئية (KPIs)', 'Environmental KPI groups')} (
                      {customConfig.kpiGroups.length}/{ALL_KPI_GROUPS.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_KPI_GROUPS.map((group) => {
                        const active = customConfig.kpiGroups.includes(group.key)
                        return (
                          <button
                            key={group.key}
                            type="button"
                            onClick={() => toggleKpiGroup(group.key)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                              active
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border bg-background text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            {locale === 'ar' ? group.labelAr : group.labelEn}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="report-summary">
                {t('ملاحظات مختصرة (اختياري)', 'Brief notes (optional)')}
              </Label>
              <textarea
                id="report-summary"
                className="border-input min-h-16 w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                value={newReport.summary}
                onChange={(event) =>
                  setNewReport((current) => ({ ...current, summary: event.target.value }))
                }
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={creating}
              >
                {t('إلغاء', 'Cancel')}
              </Button>
              <Button type="submit" disabled={creating}>
                {creating && <Loader2 className="h-4 w-4 animate-spin me-1" />}
                {editingReportId
                  ? t('حفظ التخصيص', 'Save customization')
                  : t('إنشاء التقرير', 'Create report')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reports list */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleReports.map((r) => {
          const config = r.customConfig || parseReportCustomConfig(r.reportType, r.data)
          const preset = getPresetForReportType(r.reportType)
          const accent = config.accentColor || preset.accentColor
          const typeLabel = getReportTypeLabel(r.reportType, locale, config.customTypeName)
          const pdfLoading = downloadingKey === `${r.id}:pdf`
          const csvLoading = downloadingKey === `${r.id}:csv`

          return (
            <Card key={r.id} className="rounded-[20px] hover:shadow-md transition-shadow overflow-hidden">
              <div className="h-1 w-full" style={{ backgroundColor: accent }} />
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl shrink-0"
                      style={{ backgroundColor: `${accent}1A`, color: accent }}
                    >
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="text-sm">{r.title}</CardTitle>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {locale === 'ar'
                          ? r.project?.nameAr || r.project?.name
                          : r.project?.name || r.project?.nameAr}{' '}
                        ({r.project?.code})
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {(r.summary || config.focusNotes) && (
                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                    {config.focusNotes || r.summary}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-muted/40">
                    <p className="text-muted-foreground">{t('الفترة', 'Period')}</p>
                    <p className="font-medium tabular-nums">
                      {fmtDate(r.periodStart)} → {fmtDate(r.periodEnd)}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/40">
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-muted-foreground">{t('النوع', 'Type')}</p>
                      {config.isCustomized && (
                        <Badge variant="secondary" className="text-[9px] px-1.5 py-0 rounded-md">
                          {t('مخصّص', 'Custom')}
                        </Badge>
                      )}
                    </div>
                    <p className="font-medium truncate">{typeLabel}</p>
                  </div>
                </div>

                {(config.audienceLabel || config.readingsScope !== 'all') && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {config.audienceLabel && (
                      <span className="px-2 py-0.5 rounded-md bg-muted text-muted-foreground">
                        {config.audienceLabel}
                      </span>
                    )}
                    {config.readingsScope && config.readingsScope !== 'all' && (
                      <span className="px-2 py-0.5 rounded-md bg-muted text-muted-foreground">
                        {getReadingsScopeLabel(config.readingsScope, locale)}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Clock className="h-3 w-3" />
                    <span>{fmtDate(r.createdAt)}</span>
                    <Badge variant="outline" className="text-xs rounded-md">
                      v{r.version}
                    </Badge>
                  </div>
                  <span className="tabular-nums">
                    {config.sections.length} {t('أقسام', 'sections')} · {config.kpiGroups.length}{' '}
                    {t('مؤشرات', 'KPIs')}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 text-xs gap-1 whitespace-nowrap rounded-xl"
                    onClick={() => handlePreview(r)}
                    title={t('معاينة التقرير', 'Preview report')}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{t('معاينة', 'Preview')}</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 text-xs gap-1 whitespace-nowrap rounded-xl"
                    onClick={() => openEditDialog(r)}
                    title={t('تخصيص النوع والأقسام', 'Customize type & sections')}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>{t('تخصيص', 'Edit')}</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 text-xs gap-1 border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-400 dark:hover:bg-emerald-950/30 whitespace-nowrap rounded-xl"
                    onClick={() => handleDownload(r, 'pdf')}
                    disabled={pdfLoading}
                    title={t('تحميل PDF', 'Download PDF')}
                  >
                    {pdfLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileText className="h-3.5 w-3.5" />
                    )}
                    <span>PDF</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 text-xs gap-1 whitespace-nowrap rounded-xl"
                    onClick={() => handleDownload(r, 'csv')}
                    disabled={csvLoading}
                    title={t('تصدير CSV', 'Export CSV')}
                  >
                    {csvLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                    )}
                    <span>CSV</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 text-xs gap-1 border-red-200 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/30 whitespace-nowrap rounded-xl col-span-2 sm:col-span-1"
                    onClick={() => handleDelete(r)}
                    disabled={deletingId === r.id}
                    title={t('حذف التقرير', 'Delete report')}
                  >
                    {deletingId === r.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>{t('حذف', 'Delete')}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {visibleReports.length === 0 && (
        <Card className="rounded-[20px]">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <FileBarChart className="h-12 w-12 text-muted-foreground/50 mb-3" />
            <p className="text-muted-foreground">{t('لا توجد تقارير مطابقة', 'No matching reports')}</p>
          </CardContent>
        </Card>
      )}

      {/* Preview Dialog (Full 1:1 parity with PDF/HTML output) */}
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
              <span className="ms-2 text-sm text-muted-foreground">
                {t('جاري تحميل التقرير...', 'Loading the report...')}
              </span>
            </div>
          ) : previewReport?.error ? (
            <div className="text-center py-12 text-red-600">
              {t('فشل تحميل بيانات التقرير', 'Failed to load the report data')}
            </div>
          ) : previewReport?.data ? (
            <div className="space-y-4">
              {/* Header */}
              <div
                className="p-4 rounded-xl text-white"
                style={{
                  background:
                    previewProfile?.headerGradient ||
                    'linear-gradient(135deg, #15803d, #0f766e)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <Badge className="bg-white/20 text-white border-white/30 rounded-md">
                    {previewProfile?.typeLabel}
                    {previewProfile?.isCustomized
                      ? ` • ${t('مخصّص', 'Customized')}`
                      : ''}
                  </Badge>
                  <span className="text-xs opacity-90 tabular-nums">
                    {previewProfile?.sections?.length || 0}{' '}
                    {t('أقسام مضمّنة', 'included sections')}
                  </span>
                </div>
                <h3 className="font-cairo text-xl font-bold">
                  {previewReport.data.report?.title ||
                    (locale === 'ar'
                      ? previewReport.data.project.nameAr || previewReport.data.project.name
                      : previewReport.data.project.name || previewReport.data.project.nameAr)}
                </h3>
                <p className="text-sm opacity-90 mt-1">
                  {locale === 'ar'
                    ? previewReport.data.project.nameAr || previewReport.data.project.name
                    : previewReport.data.project.name || previewReport.data.project.nameAr}{' '}
                  ({previewReport.data.project.code}){' '}
                  {previewReport.data.project.city ? `• ${previewReport.data.project.city}` : ''}{' '}
                  {t('• الفترة:', '• Period:')}{' '}
                  {fmtDate(previewReport.data.summary.periodStart)} →{' '}
                  {fmtDate(previewReport.data.summary.periodEnd)}
                </p>
                <div className="flex flex-wrap gap-3 text-xs opacity-90 mt-2">
                  {previewProfile?.audienceLabel && (
                    <span>
                      <b>{t('الجهة المستفيدة:', 'Audience:')}</b> {previewProfile.audienceLabel}
                    </span>
                  )}
                  {previewProfile?.readingsScopeLabel && (
                    <span>
                      <b>{t('نطاق القراءات:', 'Readings scope:')}</b>{' '}
                      {previewProfile.readingsScopeLabel}
                    </span>
                  )}
                </div>
                {previewProfile?.classification && (
                  <p className="text-xs opacity-85 mt-1.5">
                    {previewProfile.classification}
                  </p>
                )}
              </div>

              {/* Focus Notes / Summary */}
              {(previewReport.data.report?.summary || previewProfile?.focusNotes) && (
                <Card className="p-3.5 bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900 text-xs space-y-1">
                  {previewReport.data.report?.summary && (
                    <p>
                      <span className="font-semibold">{t('ملخص التقرير:', 'Summary:')}</span>{' '}
                      {previewReport.data.report.summary}
                    </p>
                  )}
                  {previewProfile?.focusNotes && (
                    <p>
                      <span className="font-semibold">
                        {t('نطاق التخصيص:', 'Customization focus:')}
                      </span>{' '}
                      {previewProfile.focusNotes}
                    </p>
                  )}
                </Card>
              )}

              {/* Type-Specific Executive Spotlight */}
              {previewReport.data.typeSpotlight?.items?.length > 0 && (
                <Card
                  className="p-4 border-s-4"
                  style={{ borderInlineStartColor: previewProfile?.accentColor || '#15803d' }}
                >
                  <p
                    className="text-sm font-bold"
                    style={{ color: previewProfile?.accentColor || '#15803d' }}
                  >
                    {previewReport.data.typeSpotlight.title}
                  </p>
                  <p className="text-xs text-muted-foreground mb-3">
                    {previewReport.data.typeSpotlight.subtitle}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {previewReport.data.typeSpotlight.items.map((item: any, idx: number) => (
                      <div key={idx} className="rounded-lg border bg-muted/30 p-2.5 text-center">
                        <p className="text-[11px] text-muted-foreground">{item.label}</p>
                        <p
                          className="text-lg font-bold tabular-nums mt-0.5"
                          style={{
                            color:
                              item.tone === 'danger'
                                ? '#dc2626'
                                : item.tone === 'warn'
                                  ? '#d97706'
                                  : item.tone === 'info'
                                    ? '#0891b2'
                                    : previewProfile?.accentColor || '#15803d',
                          }}
                        >
                          {item.value}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{item.unit}</p>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Green Finance Summary */}
              {showPreviewSection('bankSummary') && previewReport.data.bankSummary && (
                <BankSummaryView summary={previewReport.data.bankSummary} fmtDate={fmtDate} />
              )}

              {/* Awareness Equivalents when bankSummary + includeEquivalents enabled */}
              {showPreviewSection('bankSummary') &&
                (previewProfile?.includeEquivalents ?? true) &&
                previewReport.data.impactSummary?.equivalents && (
                  <Card className="p-4">
                    <p className="text-sm font-semibold mb-3">
                      {t('المكافئات التوعوية', 'Awareness equivalents')}
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex items-center gap-3 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30">
                        <Trees className="h-6 w-6 text-emerald-600 shrink-0" />
                        <div>
                          <p className="text-xs text-muted-foreground">
                            {t('أشجار مكافئة', 'Tree equivalent')}
                          </p>
                          <p className="font-bold tabular-nums">
                            {fmt(previewReport.data.summary.treeEquivalent)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/30">
                        <Car className="h-6 w-6 text-blue-600 shrink-0" />
                        <div>
                          <p className="text-xs text-muted-foreground">
                            {t('كم سيارة متجنّب', 'Car km avoided')}
                          </p>
                          <p className="font-bold tabular-nums">
                            {fmt(previewReport.data.summary.carKmAvoided)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </Card>
                )}

              {/* Scope & Boundaries */}
              {showPreviewSection('boundaries') && (
                <Card className="p-4 space-y-2">
                  <p className="text-sm font-semibold">
                    {t('نطاق التقرير وحدوده (Scope & Boundaries)', 'Report Scope & Boundaries')}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="flex justify-between p-1.5 border-b">
                      <span className="text-muted-foreground">{t('الحد التنظيمي:', 'Organizational:')}</span>
                      <span className="font-medium">{previewReport.data.project.code}</span>
                    </div>
                    <div className="flex justify-between p-1.5 border-b">
                      <span className="text-muted-foreground">{t('المنهجية:', 'Methodology:')}</span>
                      <span className="font-medium">
                        {previewReport.data.methodology?.label || previewReport.data.project.methodology}
                      </span>
                    </div>
                    <div className="flex justify-between p-1.5 border-b">
                      <span className="text-muted-foreground">{t('فلتر القراءات:', 'Readings filter:')}</span>
                      <span className="font-medium">
                        {previewProfile?.readingsScopeLabel} ({fmt(previewReport.data.readingsFilterMeta?.matchedCount ?? 0)})
                      </span>
                    </div>
                    <div className="flex justify-between p-1.5 border-b">
                      <span className="text-muted-foreground">{t('الأقسام المضمّنة:', 'Sections:')}</span>
                      <span className="font-medium">
                        {previewProfile?.sections?.length || 0} {t('أقسام', 'sections')}
                      </span>
                    </div>
                  </div>
                </Card>
              )}

              {/* Customized Environmental KPI Catalog */}
              {showPreviewSection('kpiCatalog') && (
                previewReport.data.kpiGroups?.length > 0 ? (
                  <KpiCatalogView groups={previewReport.data.kpiGroups} />
                ) : (
                  <Card className="p-4 text-xs text-amber-700 bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900">
                    {t(
                      'لا توجد مؤشرات مطابقة لمجموعات الـ KPI المختارة ضمن نوع هذا المشروع.',
                      'No metrics match the selected KPI groups for this project type.',
                    )}
                  </Card>
                )
              )}

              {/* Daily Trend Preview */}
              {showPreviewSection('dailyChart') && (
                previewReport.data.dailyData?.length > 0 ? (
                  <Card className="p-4">
                    <p className="text-sm font-semibold mb-2">
                      {t('اتجاه الإنتاج اليومي', 'Daily production trend')} (
                      {previewReport.data.dailyData.length} {t('يوم', 'days')})
                    </p>
                    <div className="max-h-48 overflow-y-auto border rounded-lg">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/60 sticky top-0">
                          <tr>
                            <th className="p-2 text-start">{t('التاريخ', 'Date')}</th>
                            <th className="p-2 text-start">{t('الطاقة (kWh)', 'Energy (kWh)')}</th>
                            <th className="p-2 text-start">CO₂e (kg)</th>
                            <th className="p-2 text-start">{t('الوفر', 'Savings')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {previewReport.data.dailyData.slice(0, 20).map((d: any) => (
                            <tr key={d.date} className="border-t">
                              <td className="p-2 font-mono">{d.date}</td>
                              <td className="p-2 tabular-nums">{fmt(d.energy)}</td>
                              <td className="p-2 tabular-nums">{fmt(d.co2)}</td>
                              <td className="p-2 tabular-nums">{fmt(d.savings)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                ) : (
                  <Card className="p-4 text-xs text-muted-foreground">
                    {t(
                      'لا توجد قراءات طاقة يومية مسجلة في هذه الفترة.',
                      'No daily energy readings recorded within this period.',
                    )}
                  </Card>
                )
              )}

              {/* Data Quality */}
              {showPreviewSection('dataQuality') && (
                <Card className="p-4">
                  <p className="text-sm font-semibold mb-2">{t('جودة البيانات', 'Data quality')}</p>
                  <div className="flex h-6 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-500 flex items-center justify-center text-white text-[10px] font-bold"
                      style={{ width: `${previewReport.data.summary.dataQualityRate}%` }}
                    >
                      {previewReport.data.summary.dataQualityRate.toFixed(1)}
                      {t('% صحيحة', '% valid')}
                    </div>
                    {previewReport.data.summary.suspectReadings > 0 && (
                      <div
                        className="bg-amber-500 flex items-center justify-center text-white text-[10px] font-bold"
                        style={{
                          width: `${
                            (previewReport.data.summary.suspectReadings /
                              previewReport.data.summary.totalReadings) *
                            100
                          }%`,
                        }}
                      >
                        {previewReport.data.summary.suspectReadings}
                      </div>
                    )}
                    {previewReport.data.summary.rejectedReadings > 0 && (
                      <div
                        className="bg-red-500 flex items-center justify-center text-white text-[10px] font-bold"
                        style={{
                          width: `${
                            (previewReport.data.summary.rejectedReadings /
                              previewReport.data.summary.totalReadings) *
                            100
                          }%`,
                        }}
                      >
                        {previewReport.data.summary.rejectedReadings}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-2 mt-3 text-xs">
                    <div className="text-center">
                      <p className="text-muted-foreground">{t('إجمالي', 'Total')}</p>
                      <p className="font-bold tabular-nums">
                        {fmt(previewReport.data.summary.totalReadings)}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-muted-foreground">{t('صحيحة', 'Valid')}</p>
                      <p className="font-bold tabular-nums text-emerald-600">
                        {fmt(previewReport.data.summary.validReadings)}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-muted-foreground">{t('مشبوهة', 'Suspect')}</p>
                      <p className="font-bold tabular-nums text-amber-600">
                        {fmt(previewReport.data.summary.suspectReadings)}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-muted-foreground">{t('مرفوضة', 'Rejected')}</p>
                      <p className="font-bold tabular-nums text-red-600">
                        {fmt(previewReport.data.summary.rejectedReadings)}
                      </p>
                    </div>
                  </div>
                </Card>
              )}

              {/* Baseline Comparisons */}
              {showPreviewSection('baselineComparison') && (
                previewReport.data.baselineComparisons?.length > 0 ? (
                  <Card className="p-4 space-y-2">
                    <p className="text-sm font-semibold">
                      {t('مقارنة خط الأساس (قبل / بعد)', 'Baseline Comparison (Before vs. After)')}
                    </p>
                    {previewReport.data.baselineComparisons.map((b: any, idx: number) => (
                      <div key={idx} className="p-2.5 rounded-lg border text-xs space-y-1">
                        <p className="font-semibold">{b.categoryLabel}</p>
                        <div className="grid grid-cols-3 gap-2 tabular-nums">
                          <span>
                            {t('قبل:', 'Before:')} {fmt(b.baselineCo2eTonsProRated)} tCO₂e
                          </span>
                          <span>
                            {t('بعد:', 'After:')} {fmt(b.afterCo2eTons)} tCO₂e
                          </span>
                          <span className="text-emerald-600 font-semibold">
                            {t('الخفض:', 'Reduction:')} {fmt(b.reductionTons)} tCO₂e
                          </span>
                        </div>
                      </div>
                    ))}
                  </Card>
                ) : (
                  <Card className="p-4 text-xs text-muted-foreground">
                    {t(
                      'لم يُسجَّل خط أساس (Before-State) مؤكَّد لهذا المشروع بعد.',
                      'No confirmed baseline (Before-State) has been recorded for this project yet.',
                    )}
                  </Card>
                )
              )}

              {/* Data Provenance */}
              {showPreviewSection('dataProvenance') && previewReport.data.dataProvenance && (
                <Card className="p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-primary" />
                    <p className="text-sm font-semibold">
                      {t('سلسلة تتبع البيانات والأجهزة', 'Data Provenance & Devices')}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="p-2 rounded-lg bg-muted/40">
                      <p className="text-muted-foreground">{t('إجمالي القراءات', 'Total')}</p>
                      <p className="font-bold tabular-nums">
                        {fmt(previewReport.data.dataProvenance.totalReadings)}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-muted/40">
                      <p className="text-muted-foreground">{t('موثّقة Hedera', 'Hedera Tx')}</p>
                      <p className="font-bold tabular-nums">
                        {fmt(previewReport.data.dataProvenance.readingsWithHederaTx)}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-muted/40">
                      <p className="text-muted-foreground">{t('تطابق Hash', 'Hash Match')}</p>
                      <p className="font-bold tabular-nums text-emerald-600">
                        {fmt(previewReport.data.dataProvenance.readingsHashMatched)}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-muted/40">
                      <p className="text-muted-foreground">{t('تعارض Hash', 'Mismatch')}</p>
                      <p className="font-bold tabular-nums">
                        {fmt(previewReport.data.dataProvenance.readingsHashMismatched)}
                      </p>
                    </div>
                  </div>
                </Card>
              )}

              {/* Funding Attribution */}
              {showPreviewSection('fundingAttribution') &&
                previewReport.data.fundingAttribution?.length > 0 && (
                  <Card className="p-4">
                    <p className="text-sm font-semibold mb-2">
                      {t('نصيب الجهات الممولة (PCAF)', 'Funders’ Share of Impact (PCAF)')}
                    </p>
                    <div className="space-y-1.5 text-xs">
                      {previewReport.data.fundingAttribution.map((f: any, idx: number) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2 rounded-lg border"
                        >
                          <span>
                            {locale === 'ar'
                              ? f.funderNameAr || f.funderName
                              : f.funderName || f.funderNameAr}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {f.attributionSharePct}% · {fmt(f.attributableCo2AvoidedTons)} tCO₂e
                          </span>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}

              {/* Hedera Attestations */}
              {showPreviewSection('attestations') && previewReport.data.attestations && (
                <Card className="p-4">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-semibold">
                      {t('التوثيق على Hedera', 'Hedera attestation')}
                    </p>
                    <Badge variant="outline" className="text-[10px] rounded-md">
                      {previewReport.data.hederaNetwork}
                    </Badge>
                  </div>
                  {previewReport.data.attestations.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {t(
                        'لا توجد دفعات توثيق مسجلة في هذه الفترة.',
                        'No attestation batches recorded within this period.',
                      )}
                    </p>
                  ) : (
                    <div className="space-y-2 mt-2">
                      {previewReport.data.attestations.map((a: any) => (
                        <div key={a.id} className="flex items-center gap-3 p-2 rounded-lg border">
                          {a.qrCodeDataUrl && (
                            <img
                              src={a.qrCodeDataUrl}
                              alt={t('QR للتحقق', 'Verification QR')}
                              className="w-14 h-14 rounded shrink-0"
                            />
                          )}
                          <div className="flex-1 min-w-0 text-xs">
                            <div className="flex items-center gap-2 mb-1">
                              <Badge
                                className={
                                  a.status === 'confirmed'
                                    ? 'bg-emerald-600'
                                    : a.status === 'failed' || a.status === 'mismatch'
                                      ? 'bg-red-600'
                                      : 'bg-amber-600'
                                }
                              >
                                {a.status}
                              </Badge>
                              {a.eligibilityStatus && (
                                <Badge variant="outline" className="text-[10px]">
                                  {a.eligibilityStatus}
                                </Badge>
                              )}
                              <span className="text-muted-foreground">
                                {a.itemCount} {t('عنصر', 'item(s)')}
                              </span>
                            </div>
                            <p className="font-mono text-[10px] truncate text-muted-foreground">
                              {a.hederaTransactionId || '—'}
                            </p>
                            {a.explorerUrl && (
                              <a
                                href={a.explorerUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-cyan-600 hover:underline text-[11px] inline-flex items-center gap-1 mt-1"
                              >
                                {t('فتح في HashScan ↗', 'Open in HashScan ↗')}
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}

              {/* Suspect Readings */}
              {showPreviewSection('suspectReadings') &&
                previewReport.data.suspectReasons?.length > 0 && (
                  <Card className="p-4">
                    <p className="text-sm font-semibold mb-2">
                      {t('القراءات المشبوهة (آخر 10)', 'Suspect readings (last 10)')}
                    </p>
                    <div className="space-y-1 text-xs">
                      {previewReport.data.suspectReasons.map((s: any, idx: number) => (
                        <div key={idx} className="flex justify-between p-1.5 border-b last:border-0">
                          <span>
                            {fmtDate(s.measuredAt)} — {fmt(s.value)}
                          </span>
                          <span className="text-amber-600">{s.reason || '—'}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}

              {/* Methodology & Guardian provenance */}
              {showPreviewSection('methodology') && previewReport.data.methodology && (
                <Card className="p-4">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-semibold">
                      {t('المنهجية والمرجعية', 'Methodology & provenance')}
                    </p>
                    <Badge variant="outline" className="text-[10px]">
                      {previewReport.data.methodology.label}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground mb-2">
                    {previewReport.data.methodology.name} —{' '}
                    {previewReport.data.methodology.guardian.policy}
                  </p>
                  {previewReport.data.methodology.warnings?.map((w: string, i: number) => (
                    <p key={i} className="text-[11px] text-amber-700 dark:text-amber-400 mb-1">
                      • {w}
                    </p>
                  ))}
                  <p className="text-[9px] text-muted-foreground font-mono break-all mt-2">
                    SHA-256: {previewReport.data.methodology.contentHash}
                  </p>
                </Card>
              )}

              {/* Calculation Runs Table (performance / includeCalculations) */}
              {previewShowCalculations && (
                <Card className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Calculator className="h-4 w-4 text-primary" />
                    <p className="text-sm font-semibold">
                      {t('سجل عمليات الحساب ومعامل الأداء (PR)', 'Calculation Runs & Performance Ratio')}
                    </p>
                  </div>
                  <div className="overflow-x-auto border rounded-lg">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/60">
                        <tr>
                          <th className="p-2 text-start">{t('النوع', 'Type')}</th>
                          <th className="p-2 text-start">{t('الحالة', 'Status')}</th>
                          <th className="p-2 text-start">{t('الطاقة (kWh)', 'Energy')}</th>
                          <th className="p-2 text-start">PR</th>
                          <th className="p-2 text-start">{t('الإصدار', 'Version')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewReport.data.calculations.slice(0, 10).map((c: any) => (
                          <tr key={c.id} className="border-t">
                            <td className="p-2">{c.type}</td>
                            <td className="p-2">{c.status}</td>
                            <td className="p-2 tabular-nums">
                              {c.totalEnergyKwh != null ? fmt(c.totalEnergyKwh) : '—'}
                            </td>
                            <td className="p-2 tabular-nums">
                              {c.performanceRatio != null ? c.performanceRatio.toFixed(2) : '—'}
                            </td>
                            <td className="p-2 font-mono">{c.methodologyVersion || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {/* Project info */}
              {showPreviewSection('projectInfo') && (
                <Card className="p-4">
                  <p className="text-sm font-semibold mb-2">
                    {t('معلومات المشروع', 'Project information')}
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="flex justify-between p-1.5">
                      <span className="text-muted-foreground">{t('الموقع:', 'Location:')}</span>
                      <span className="font-medium">
                        {previewReport.data.project.city}, {previewReport.data.project.country}
                      </span>
                    </div>
                    <div className="flex justify-between p-1.5">
                      <span className="text-muted-foreground">{t('القدرة:', 'Capacity:')}</span>
                      <span className="font-medium">
                        {fmt(previewReport.data.project.capacityKwp)} kWp
                      </span>
                    </div>
                    <div className="flex justify-between p-1.5">
                      <span className="text-muted-foreground">
                        {t('نوع الإنفرتر:', 'Inverter type:')}
                      </span>
                      <span className="font-medium">
                        {previewReport.data.project.inverterType || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between p-1.5">
                      <span className="text-muted-foreground">{t('العملة:', 'Currency:')}</span>
                      <span className="font-medium">{previewReport.data.project.currency}</span>
                    </div>
                  </div>
                </Card>
              )}

              {/* Standards Matrix */}
              {showPreviewSection('standardsMatrix') && previewReport.data.standardsMatrix?.length > 0 && (
                <Card className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Scale className="h-4 w-4 text-primary" />
                    <p className="text-sm font-semibold">
                      {t('التوافق مع معايير ESG والتمويل الأخضر', 'ESG & Green Finance Standards Matrix')}
                    </p>
                  </div>
                  <div className="space-y-2 text-xs">
                    {previewReport.data.standardsMatrix.map((row: any, idx: number) => (
                      <div key={idx} className="p-2 rounded-lg border space-y-1">
                        <p className="font-semibold">{row.section}</p>
                        <div className="flex flex-wrap gap-1">
                          {row.frameworks.map((fw: string, fIdx: number) => (
                            <span
                              key={fIdx}
                              className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 text-[10px]"
                            >
                              {fw}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Appendix: Formulas */}
              {showPreviewSection('appendixFormulas') && (
                <Card className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <BookOpen className="h-4 w-4 text-primary" />
                    <p className="text-sm font-semibold">
                      {t('ملحق أ: الصيغ الرياضية المعتمدة', 'Appendix A: Calculation Formulas')}
                    </p>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between gap-3 p-1.5 border-b">
                      <span className="font-medium">{t('الكربون المتجنّب', 'Avoided CO₂e')}</span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        kWh × Grid Factor (kgCO₂/kWh)
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 p-1.5 border-b">
                      <span className="font-medium">Specific Yield</span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        Total kWh ÷ kWp
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 p-1.5">
                      <span className="font-medium">{t('نصيب الممول (PCAF)', 'PCAF Attribution')}</span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        Funding Amount ÷ Project Value
                      </span>
                    </div>
                  </div>
                </Card>
              )}

              {/* Appendix: Emission Factors */}
              {showPreviewSection('appendixFactors') &&
                previewReport.data.summary.emissionFactorsUsed?.length > 0 && (
                  <Card className="p-4">
                    <p className="text-sm font-semibold mb-2">
                      {t('ملحق ب: معاملات الانبعاث المستخدمة', 'Appendix B: Emission Factors Used')}
                    </p>
                    <div className="space-y-1.5 text-xs">
                      {previewReport.data.summary.emissionFactorsUsed.map((ef: any, idx: number) => (
                        <div key={idx} className="flex items-center justify-between p-2 rounded-lg border">
                          <span>
                            <b>{ef.factor}</b> kgCO₂e/kWh · {ef.source} ({ef.version})
                          </span>
                          <Badge variant={ef.fromDb ? 'secondary' : 'outline'} className="text-[10px]">
                            {ef.fromDb ? t('قاعدة بيانات معتمدة', 'Approved DB') : t('افتراضي', 'Fallback')}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}

              {/* Readings Log Sample */}
              {showPreviewSection('readingsLog') && (
                <Card className="p-4">
                  <p className="text-sm font-semibold mb-1">
                    {t('سجل القراءات التفصيلي', 'Detailed Readings Log')} (
                    {previewReport.data.readingsLog?.length || 0} /{' '}
                    {previewReport.data.readingsFilterMeta?.matchedCount ?? previewReport.data.summary.totalReadings})
                  </p>
                  <p className="text-[11px] text-muted-foreground mb-2">
                    {t('الفلتر المطبّق:', 'Active filter:')}{' '}
                    {previewProfile?.readingsScopeLabel}
                  </p>
                  {previewReport.data.readingsLog?.length > 0 ? (
                    <div className="max-h-48 overflow-y-auto border rounded-lg">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/60 sticky top-0">
                          <tr>
                            <th className="p-2 text-start">{t('الوقت', 'Measured at')}</th>
                            <th className="p-2 text-start">{t('القيمة', 'Value')}</th>
                            <th className="p-2 text-start">{t('الجودة', 'Quality')}</th>
                            <th className="p-2 text-start">Hash</th>
                          </tr>
                        </thead>
                        <tbody>
                          {previewReport.data.readingsLog.slice(0, 15).map((row: any, i: number) => (
                            <tr key={i} className="border-t">
                              <td className="p-2 font-mono">{fmtDate(row.measuredAt)}</td>
                              <td className="p-2 tabular-nums">
                                {fmt(row.value)} {row.unit}
                              </td>
                              <td className="p-2">{row.qualityStatus}</td>
                              <td className="p-2">{row.hashMatchStatus || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {t(
                        'لا توجد قراءات تطابق فلتر السجل المحدد في هذه الفترة.',
                        'No readings match the selected log filter within this period.',
                      )}
                    </p>
                  )}
                </Card>
              )}

              {/* Assurance */}
              {showPreviewSection('assurance') && previewReport.data.bankSummary && (
                <Card className="p-3.5 text-xs flex items-start gap-2 bg-muted/30">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <p className="text-muted-foreground">
                    {t(
                      `نسبة اكتمال القراءات ${previewReport.data.bankSummary.confidence.validPct.toFixed(1)}% ونسبة التوثيق على Hedera ${previewReport.data.bankSummary.confidence.onChainVerifiedPct.toFixed(1)}%.`,
                      `Data completeness ${previewReport.data.bankSummary.confidence.validPct.toFixed(1)}% and Hedera on-chain attestation ${previewReport.data.bankSummary.confidence.onChainVerifiedPct.toFixed(1)}%.`,
                    )}
                  </p>
                </Card>
              )}

              <div className="grid grid-cols-3 gap-2 pt-2 border-t">
                <Button
                  onClick={() => handleDownload(previewReport, 'pdf')}
                  disabled={downloadingKey === `${previewReport.id}:pdf`}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <FileText className="h-4 w-4 me-1" />
                  PDF
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleDownload(previewReport, 'csv')}
                  disabled={downloadingKey === `${previewReport.id}:csv`}
                >
                  <FileSpreadsheet className="h-4 w-4 me-1" />
                  CSV
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleDownload(previewReport, 'html')}
                  disabled={downloadingKey === `${previewReport.id}:html`}
                >
                  <FileBarChart className="h-4 w-4 me-1" />
                  HTML
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
