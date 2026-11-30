'use client'

import { useEffect, useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Zap, Loader2, CheckCircle2, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { useLocale } from '@/components/providers/locale-provider'

interface Snapshot {
  id: string
  projectId: string
  projectName: string
  triggerReadingId: string | null
  triggerMeasuredAt: string | null
  fetchedAt: string
  observedAt: string | null
  status: string
  errorMessage: string | null
  temperatureC: number | null
  humidityPct: number | null
  cloudCoverPct: number | null
  precipitationMm: number | null
  windSpeedMs: number | null
  ghiWm2: number | null
  dniWm2: number | null
  difWm2: number | null
}

interface Props {
  // تتبع فلاتر الصفحة الرئيسية (المشروع + التاريخ)
  projectId: string // 'all' أو معرّف مشروع
  dateFrom: string
  dateTo: string
}

const fmt = (v: number | null, digits = 1) => (v === null || v === undefined ? '—' : v.toFixed(digits))

export function InverterWeatherSnapshotsCard({ projectId, dateFrom, dateTo }: Props) {
  const { t, intl } = useLocale()
  const [rows, setRows] = useState<Snapshot[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [summary, setSummary] = useState({ total: 0, success: 0, failed: 0 })
  const [status, setStatus] = useState<'all' | 'success' | 'failed'>('all')

  // عند تغيّر فلاتر الصفحة الرئيسية نعود للصفحة الأولى
  useEffect(() => { setPage(1) }, [projectId, dateFrom, dateTo, status])

  const load = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), pageSize: '15' })
    if (projectId !== 'all') params.set('projectId', projectId)
    if (dateFrom) params.set('dateFrom', dateFrom)
    if (dateTo) params.set('dateTo', dateTo)
    if (status !== 'all') params.set('status', status)

    fetch(`/api/space-data/inverter-snapshots?${params.toString()}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then((d) => {
        setRows(d.data || [])
        setSummary(d.summary || { total: 0, success: 0, failed: 0 })
        setTotalPages(d.pagination?.totalPages || 1)
      })
      .catch(() => toast.error(t('تعذر تحميل لقطات الطقس المرتبطة بقراءات الإنفرتر', 'Could not load the weather snapshots linked to inverter readings')))
      .finally(() => setLoading(false))
  }, [projectId, dateFrom, dateTo, status, page, t])

  useEffect(() => { load() }, [load])

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-sm flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-500" />
              {t('لقطات الطقس عند قراءات الإنفرتر', 'Weather snapshots at inverter readings')} ({summary.total.toLocaleString(intl)})
            </CardTitle>
            <CardDescription className="text-xs">
              {t('تُسحب تلقائيًا من Open-Meteo عند وصول كل قراءة إنفرتر جديدة، وتُحفظ بوقت السحب.', 'Fetched automatically from Open-Meteo whenever a new inverter reading arrives, and stored with the fetch time.')}
              {summary.failed > 0 && ` · ${summary.failed} ${t('عملية فاشلة', 'failed')}`}
            </CardDescription>
          </div>
          <div className="w-full sm:w-40">
            <Select value={status} onValueChange={(v) => setStatus(v as 'all' | 'success' | 'failed')}>
              <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('كل الحالات', 'All statuses')}</SelectItem>
                <SelectItem value="success">{t('الناجحة فقط', 'Successful only')}</SelectItem>
                <SelectItem value="failed">{t('الفاشلة فقط', 'Failed only')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" /> {t('جاري التحميل...', 'Loading...')}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            <Zap className="h-10 w-10 mx-auto mb-2 opacity-30" />
            {t('لا توجد لقطات بعد. ستظهر هنا مع وصول قراءات الإنفرتر الجديدة.', 'No snapshots yet. They will appear here as new inverter readings arrive.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('المشروع', 'Project')}</TableHead>
                  <TableHead>{t('وقت السحب', 'Fetched at')}</TableHead>
                  <TableHead>{t('الحالة', 'Status')}</TableHead>
                  <TableHead>{t('حرارة °C', 'Temp °C')}</TableHead>
                  <TableHead>GHI W/m²</TableHead>
                  <TableHead>DNI W/m²</TableHead>
                  <TableHead>{t('منتشر W/m²', 'Diffuse W/m²')}</TableHead>
                  <TableHead>{t('رطوبة % / غيوم %', 'Humidity % / Cloud %')}</TableHead>
                  <TableHead>{t('رياح m/s', 'Wind m/s')}</TableHead>
                  <TableHead>{t('أمطار mm', 'Rain mm')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs font-medium max-w-[140px] truncate">{r.projectName}</TableCell>
                    <TableCell className="text-xs whitespace-nowrap">
                      {new Date(r.fetchedAt).toLocaleString(intl)}
                      {r.observedAt && (
                        <div className="text-[10px] text-muted-foreground mt-0.5">
                          {t('قيمة Open-Meteo', 'Open-Meteo value')}: {new Date(r.observedAt).toLocaleTimeString(intl, { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      {r.status === 'success' ? (
                        <Badge variant="outline" className="text-[10px] gap-1 text-emerald-700 border-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> {t('ناجح', 'Success')}
                        </Badge>
                      ) : (
                        <div>
                          <Badge variant="outline" className="text-[10px] gap-1 text-red-700 border-red-300">
                            <XCircle className="h-3 w-3" /> {t('فشل', 'Failed')}
                          </Badge>
                          {r.errorMessage && (
                            <div className="text-[10px] text-red-700 mt-0.5 max-w-[160px]">{r.errorMessage}</div>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">{fmt(r.temperatureC)}</TableCell>
                    <TableCell className="text-xs tabular-nums">{fmt(r.ghiWm2)}</TableCell>
                    <TableCell className="text-xs tabular-nums">{fmt(r.dniWm2)}</TableCell>
                    <TableCell className="text-xs tabular-nums">{fmt(r.difWm2)}</TableCell>
                    <TableCell className="text-xs tabular-nums">{fmt(r.humidityPct, 0)} / {fmt(r.cloudCoverPct, 0)}</TableCell>
                    <TableCell className="text-xs tabular-nums">{fmt(r.windSpeedMs)}</TableCell>
                    <TableCell className="text-xs tabular-nums">{fmt(r.precipitationMm)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
      {totalPages > 1 && (
        <div className="flex items-center justify-between p-3 border-t">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>{t('السابق', 'Previous')}</Button>
          <span className="text-xs text-muted-foreground">{t(`صفحة ${page} من ${totalPages}`, `Page ${page} of ${totalPages}`)}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>{t('التالي', 'Next')}</Button>
        </div>
      )}
    </Card>
  )
}
