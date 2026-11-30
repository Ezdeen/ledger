'use client'

import { useEffect, useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/platform/status-badge'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Database, Search, Download, RefreshCw, CheckCircle2, AlertTriangle, XCircle, Filter, FileSearch, Copy, Check } from 'lucide-react'
import { ReadingAuditDialog } from '@/components/readings/reading-audit-dialog'
import { toast } from 'sonner'
import type { Locale } from '@/lib/i18n'
import { useLocale } from '@/components/providers/locale-provider'

// Reusable Hash copy button
function HashCopyButton({ hash }: { hash: string }) {
  const { t } = useLocale()
  const [copied, setCopied] = useState(false)

  const copyToClipboard = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(hash)
      setCopied(true)
      toast.success(t('تم نسخ الـ Hash', 'Hash copied'))
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback
      const textarea = document.createElement('textarea')
      textarea.value = hash
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      try {
        document.execCommand('copy')
        setCopied(true)
        toast.success(t('تم نسخ الـ Hash', 'Hash copied'))
        setTimeout(() => setCopied(false), 2000)
      } catch {
        toast.error(t('فشل نسخ الـ Hash', 'Failed to copy the hash'))
      }
      document.body.removeChild(textarea)
    }
  }

  if (!hash) return <span className="text-[10px] text-muted-foreground">—</span>

  return (
    <div className="flex items-center gap-1">
      <code className="text-[10px] font-mono text-muted-foreground truncate max-w-[70px] block">{hash.slice(0, 12)}...</code>
      <button
        onClick={copyToClipboard}
        title={`${t('نسخ', 'Copy')}: ${hash}`}
        className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors shrink-0"
      >
        {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
      </button>
    </div>
  )
}

interface Reading {
  id: string
  metricType: string
  measuredAt: string
  receivedAt: string
  intervalStart: string
  intervalEnd?: string
  value: number | null | undefined
  unit: string
  cumulativeValue?: number | null
  qualityStatus: string
  validationStatus: string
  canonicalPayloadHash?: string
  suspectReason?: string | null
  suspectRuleCode?: string | null
  suspectSeverity?: string | null
  auditedAt?: string | null
  auditedBy?: string | null
  auditAction?: string | null
  auditNote?: string | null
  project: { name: string; nameAr?: string; code: string; timezone?: string }
  device?: { name: string; serialNumber: string }
  asset?: { name: string }
}

const METRIC_LABELS: Record<Locale, Record<string, string>> = {
  ar: {
    energy_export_kwh: 'طاقة مُصدَّرة',
    energy_import_kwh: 'طاقة مستوردة',
    power_kw: 'قدرة لحظية',
    irradiance_wm2: 'إشعاع شمسي',
    temperature_c: 'درجة الحرارة',
    water_meter_m3: 'عداد المياه',
    water_flow_m3h: 'تدفق المياه',
    soil_moisture_pct: 'رطوبة التربة',
  },
  en: {
    energy_export_kwh: 'Energy exported',
    energy_import_kwh: 'Energy imported',
    power_kw: 'Instantaneous power',
    irradiance_wm2: 'Solar irradiance',
    temperature_c: 'Temperature',
    water_meter_m3: 'Water meter',
    water_flow_m3h: 'Water flow',
    soil_moisture_pct: 'Soil moisture',
  },
}

export function DataCenterSection() {
  const { t, locale, intl } = useLocale()
  const projectName = (p: { name: string; nameAr?: string }) => (locale === 'ar' ? p.nameAr || p.name : p.name || p.nameAr || '')
  const [readings, setReadings] = useState<Reading[]>([])
  const [quality, setQuality] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [projectId, setProjectId] = useState<string>('all')
  const [qualityFilter, setQualityFilter] = useState<string>('all')
  const [daysFilter, setDaysFilter] = useState<string>('7')
  const [search, setSearch] = useState('')
  const [projects, setProjects] = useState<{ id: string; name: string; nameAr?: string; code: string }[]>([])
  const [auditOpen, setAuditOpen] = useState(false)
  const [auditReadingId, setAuditReadingId] = useState<string | null>(null)

  const fetchData = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (projectId !== 'all') params.set('projectId', projectId)
    if (qualityFilter !== 'all') params.set('qualityStatus', qualityFilter)
    params.set('limit', '200')
    // '0' means "all time" — the API treats days<=0 as no date filter
    params.set('days', daysFilter)

    fetch(`/api/readings?${params}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then((d) => {
        setReadings(d?.readings || [])
        setQuality(d?.qualitySummary || null)
      })
      .catch(() => {
        setReadings([])
        setQuality(null)
      })
      .finally(() => setLoading(false))
  }, [projectId, qualityFilter, daysFilter])

  useEffect(() => {
    let cancelled = false
    fetch('/api/projects')
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then((d) => {
        if (!cancelled) setProjects(d?.projects || [])
      })
      .catch(() => {
        if (!cancelled) setProjects([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams()
    if (projectId !== 'all') params.set('projectId', projectId)
    if (qualityFilter !== 'all') params.set('qualityStatus', qualityFilter)
    params.set('limit', '200')
    // '0' means "all time" — the API treats days<=0 as no date filter
    params.set('days', daysFilter)

    Promise.resolve().then(() => {
      if (!cancelled) setLoading(true)
    })

    fetch(`/api/readings?${params}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then((d) => {
        if (cancelled) return
        setReadings(d?.readings || [])
        setQuality(d?.qualitySummary || null)
      })
      .catch(() => {
        if (cancelled) return
        setReadings([])
        setQuality(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [projectId, qualityFilter, daysFilter])

  const filtered = readings.filter(
    (r) =>
      search === '' ||
      r.project.code.toLowerCase().includes(search.toLowerCase()) ||
      (r.device?.serialNumber || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.canonicalPayloadHash || '').toLowerCase().includes(search.toLowerCase()) ||
      (r.suspectReason || '').toLowerCase().includes(search.toLowerCase()),
  )

  const openAudit = (readingId: string) => {
    setAuditReadingId(readingId)
    setAuditOpen(true)
  }

  const handleAudited = () => {
    fetchData()
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Card className="h-32 animate-pulse bg-muted/40" />
        <Card className="h-96 animate-pulse bg-muted/40" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Quality summary cards */}
      {quality && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          <Card className="p-3">
            <p className="text-xs text-muted-foreground">{t('إجمالي القراءات', 'Total readings')}</p>
            <p className="text-xl font-bold tabular-nums">{(quality.total ?? 0).toLocaleString(intl)}</p>
          </Card>
          <Card className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200">
            <div className="flex items-center gap-1 text-xs text-emerald-700"><CheckCircle2 className="h-3 w-3" /> {t('متحقّق', 'Validated')}</div>
            <p className="text-xl font-bold tabular-nums text-emerald-600">{(quality.validated ?? 0).toLocaleString(intl)}</p>
          </Card>
          <Card className="p-3 bg-amber-50 dark:bg-amber-950/30 border-amber-200">
            <div className="flex items-center gap-1 text-xs text-amber-700"><AlertTriangle className="h-3 w-3" /> {t('مشبوه', 'Suspect')}</div>
            <p className="text-xl font-bold tabular-nums text-amber-600">{(quality.suspect ?? 0).toLocaleString(intl)}</p>
          </Card>
          <Card className="p-3 bg-red-50 dark:bg-red-950/30 border-red-200">
            <div className="flex items-center gap-1 text-xs text-red-700"><XCircle className="h-3 w-3" /> {t('مرفوض', 'Rejected')}</div>
            <p className="text-xl font-bold tabular-nums text-red-600">{(quality.rejected ?? 0).toLocaleString(intl)}</p>
          </Card>
          <Card className="p-3 bg-blue-50 dark:bg-blue-950/30 border-blue-200">
            <div className="flex items-center gap-1 text-xs text-blue-700"><RefreshCw className="h-3 w-3" /> {t('مصحّح', 'Corrected')}</div>
            <p className="text-xl font-bold tabular-nums text-blue-600">{(quality.corrected ?? 0).toLocaleString(intl)}</p>
          </Card>
          <Card className="p-3">
            <p className="text-xs text-muted-foreground">{t('معتمد', 'Approved')}</p>
            <p className="text-xl font-bold tabular-nums">{(quality.approved ?? 0).toLocaleString(intl)}</p>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('بحث بالرمز أو الرقم التسلسلي أو الـ Hash...', 'Search by code, serial number or hash...')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="ps-9"
              />
            </div>
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder={t('كل المشاريع', 'All projects')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('كل المشاريع', 'All projects')}</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {projectName(p)} ({p.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={qualityFilter} onValueChange={setQualityFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder={t('جودة', 'Quality')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('كل الحالات', 'All statuses')}</SelectItem>
                <SelectItem value="validated">{t('متحقّق', 'Validated')}</SelectItem>
                <SelectItem value="suspect">{t('مشبوه', 'Suspect')}</SelectItem>
                <SelectItem value="rejected">{t('مرفوض', 'Rejected')}</SelectItem>
                <SelectItem value="corrected">{t('مصحّح', 'Corrected')}</SelectItem>
                <SelectItem value="approved">{t('معتمد', 'Approved')}</SelectItem>
              </SelectContent>
            </Select>
            <Select value={daysFilter} onValueChange={setDaysFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder={t('المدى الزمني', 'Time range')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">{t('آخر 7 أيام', 'Last 7 days')}</SelectItem>
                <SelectItem value="30">{t('آخر 30 يومًا', 'Last 30 days')}</SelectItem>
                <SelectItem value="90">{t('آخر 90 يومًا', 'Last 90 days')}</SelectItem>
                <SelectItem value="365">{t('آخر سنة', 'Last year')}</SelectItem>
                <SelectItem value="0">{t('كل الفترات', 'All time')}</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={fetchData}>
              <RefreshCw className="h-4 w-4 me-1" /> {t('تحديث', 'Refresh')}
            </Button>
            <Button variant="outline">
              <Download className="h-4 w-4 me-1" /> {t('تصدير', 'Export')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Readings table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Database className="h-4 w-4" />
            {t('القراءات الخام والمطبّعة', 'Raw and processed readings')}
          </CardTitle>
          <CardDescription className="text-xs">
            {t(
              `عرض ${filtered.length} من ${readings.length} قراءة - لا تُعدّل السجل الخام، أنشئ Adjustment بدلاً من ذلك`,
              `Showing ${filtered.length} of ${readings.length} readings. Do not edit the raw record; create an Adjustment instead`,
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10">
                <TableRow>
                  <TableHead>{t('المشروع', 'Project')}</TableHead>
                  <TableHead>{t('الجهاز', 'Device')}</TableHead>
                  <TableHead>{t('المقياس', 'Metric')}</TableHead>
                  <TableHead>{t('وقت القياس', 'Measured at')}</TableHead>
                  <TableHead>{t('القيمة', 'Value')}</TableHead>
                  <TableHead>{t('التراكمي', 'Cumulative')}</TableHead>
                  <TableHead>Hash</TableHead>
                  <TableHead>{t('الجودة', 'Quality')}</TableHead>
                  <TableHead>{t('التحقق', 'Validation')}</TableHead>
                  <TableHead>{t('إجراء', 'Action')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => {
                  const isSuspectOrRejected = r.qualityStatus === 'suspect' || r.qualityStatus === 'rejected'
                  return (
                    <TableRow key={r.id} className={isSuspectOrRejected ? 'bg-amber-50/30 dark:bg-amber-950/10' : 'hover:bg-muted/40'}>
                      <TableCell>
                        <p className="text-xs font-medium">{r.project.code}</p>
                        <p className="text-[10px] text-muted-foreground truncate max-w-[100px]">{locale === 'ar' ? r.project.nameAr || r.project.name : r.project.name || r.project.nameAr}</p>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-mono">{r.device?.serialNumber || '—'}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px]">
                          {METRIC_LABELS[locale][r.metricType] || r.metricType}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs tabular-nums">
                          {new Date(r.measuredAt).toLocaleString(intl, {
                            month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
                            timeZone: r.project.timezone || 'Asia/Riyadh',
                          })}
                        </p>
                        <p className="text-[9px] text-muted-foreground">
                          {(r.project.timezone || 'Asia/Riyadh').replace('_', ' ')}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className={`text-sm font-semibold tabular-nums ${isSuspectOrRejected ? 'text-amber-700 dark:text-amber-400' : ''}`}>
                          {r.value != null ? r.value.toLocaleString(intl) : '—'}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{r.unit}</p>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs tabular-nums text-muted-foreground">
                          {r.cumulativeValue?.toLocaleString(intl) || '—'}
                        </p>
                      </TableCell>
                      <TableCell>
                        <HashCopyButton hash={r.canonicalPayloadHash || ''} />
                      </TableCell>
                      <TableCell><StatusBadge status={r.qualityStatus} /></TableCell>
                      <TableCell><StatusBadge status={r.validationStatus} /></TableCell>
                      <TableCell>
                        {isSuspectOrRejected ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs gap-1 border-amber-300 text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/30"
                            onClick={() => openAudit(r.id)}
                          >
                            <FileSearch className="h-3 w-3" />
                            {r.auditedAt ? t('عرض', 'View') : t('تدقيق', 'Audit')}
                          </Button>
                        ) : r.auditedAt ? (
                          <Badge variant="outline" className="text-xs bg-emerald-50 dark:bg-emerald-950/30">
                            {t('مدقّق', 'Audited')}
                          </Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs gap-1"
                            onClick={() => openAudit(r.id)}
                          >
                            <FileSearch className="h-3 w-3" />
                            {t('عرض', 'View')}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <ReadingAuditDialog
        open={auditOpen}
        onOpenChange={setAuditOpen}
        readingId={auditReadingId}
        onAudited={handleAudited}
      />
    </div>
  )
}
