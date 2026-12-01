'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, Zap, Droplet, Loader2, Leaf, History, Info, Pencil, Trash2, X, Check, Receipt } from 'lucide-react'
import { toast } from 'sonner'
import { useLocale } from '@/components/providers/locale-provider'

const COUNTRIES = [
  { code: 'SA', name: 'السعودية', nameEn: 'Saudi Arabia' },
  { code: 'AE', name: 'الإمارات', nameEn: 'United Arab Emirates' },
  { code: 'QA', name: 'قطر', nameEn: 'Qatar' },
  { code: 'KW', name: 'الكويت', nameEn: 'Kuwait' },
  { code: 'BH', name: 'البحرين', nameEn: 'Bahrain' },
  { code: 'OM', name: 'عُمان', nameEn: 'Oman' },
  { code: 'EG', name: 'مصر', nameEn: 'Egypt' },
  { code: 'JO', name: 'الأردن', nameEn: 'Jordan' },
  { code: 'PS', name: 'فلسطين', nameEn: 'Palestine' },
]

const MONTHS = [
  { ar: 'يناير', en: 'January' }, { ar: 'فبراير', en: 'February' }, { ar: 'مارس', en: 'March' },
  { ar: 'أبريل', en: 'April' }, { ar: 'مايو', en: 'May' }, { ar: 'يونيو', en: 'June' },
  { ar: 'يوليو', en: 'July' }, { ar: 'أغسطس', en: 'August' }, { ar: 'سبتمبر', en: 'September' },
  { ar: 'أكتوبر', en: 'October' }, { ar: 'نوفمبر', en: 'November' }, { ar: 'ديسمبر', en: 'December' },
]

const MAX_INVOICES = 24

type BaselineCategory = 'RENEWABLE_ENERGY' | 'WATER_SUSTAINABILITY'

// نوع المشروع يحدّد فئة خط الأساس تلقائيًا - لا يختارها المستخدم يدويًا
function categoryForProjectType(projectType: string): BaselineCategory | null {
  if (projectType === 'smart_irrigation') return 'WATER_SUSTAINABILITY'
  if (['grid_tied', 'hybrid', 'off_grid'].includes(projectType)) return 'RENEWABLE_ENERGY'
  return null
}

export interface BaselineProject {
  id: string
  name: string
  nameAr?: string | null
  code: string
  projectType: string
  country?: string | null
}

interface BaselineRecord {
  id: string
  category: BaselineCategory
  status: string
  baselinePeriodMonths: number
  totalEnergyKwh: number | null
  totalWaterLiters: number | null
  baselineCo2eTons: number
  waterIntensityPerSqm: number | null
  emissionFactorSource: string | null
  createdAt: string
}

interface Invoice {
  id: string
  category: BaselineCategory
  month: number
  year: number
  amount: number
}

interface InvoiceFormState {
  month: string
  year: string
  amount: string
}

const emptyInvoiceForm = (): InvoiceFormState => ({
  month: String(new Date().getMonth() + 1),
  year: String(new Date().getFullYear()),
  amount: '',
})

interface RateFormState {
  gridRegionOrCountry: string
  electricityRate: string
  waterRatePerLiter: string
  pumpOperatingHoursPerDay: string
  pumpPowerCapacityKw: string
  pumpEnergyKwhPerM3: string
  landAreaValue: string
  landAreaUnit: 'sqm' | 'hectares'
  cropType: string
  baselinePeriodMonths: string // يُستخدم فقط لمسار قدرة المضخة (بلا فواتير)
}

const emptyRateForm = (defaultCountry: string): RateFormState => ({
  gridRegionOrCountry: defaultCountry || 'SA',
  electricityRate: '',
  waterRatePerLiter: '',
  pumpOperatingHoursPerDay: '',
  pumpPowerCapacityKw: '',
  pumpEnergyKwhPerM3: '',
  landAreaValue: '',
  landAreaUnit: 'sqm',
  cropType: '',
  baselinePeriodMonths: '12',
})

/**
 * إدارة خط الأساس البيئي (dMRV Baseline) لمشروع مُختار مسبقًا. تُستخدم داخل قسم
 * "خط الأساس" المستقل (src/components/sections/baseline-section.tsx).
 *
 * آلية إدخال البيانات التاريخية: جدول فواتير فعلية (الشهر، السنة، المبلغ) بإضافة/تعديل/
 * حذف - حتى 24 فاتورة تقريبًا لكل مشروع - بدل متوسط شهري تقديري، ثم يُحتسَب خط الأساس
 * من مجموع هذه الفواتير وتعرفة الكهرباء/المياه، بنفس المعادلات المبرمجة مسبقًا
 * (src/lib/baseline.ts). فئة خط الأساس (طاقة/مياه) تُحدَّد تلقائيًا من نوع المشروع.
 */
export function ProjectBaselineManager({ project }: { project: BaselineProject }) {
  const { t, intl } = useLocale()
  const category = categoryForProjectType(project.projectType)

  const [current, setCurrent] = useState<BaselineRecord | null>(null)
  const [history, setHistory] = useState<BaselineRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [showHistory, setShowHistory] = useState(false)

  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [invoicesLoading, setInvoicesLoading] = useState(true)
  const [showInvoiceForm, setShowInvoiceForm] = useState(false)
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null)
  const [invoiceForm, setInvoiceForm] = useState<InvoiceFormState>(emptyInvoiceForm())
  const [savingInvoice, setSavingInvoice] = useState(false)

  const [rateForm, setRateForm] = useState<RateFormState>(emptyRateForm(project.country || 'SA'))
  const [calculating, setCalculating] = useState(false)

  const fetchBaseline = () => {
    setLoading(true)
    fetch(`/api/projects/${project.id}/baseline`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then((d) => {
        setCurrent(d.current || null)
        setHistory(d.history || [])
      })
      .catch(() => toast.error(t('تعذّر جلب خط الأساس البيئي', 'Could not load the environmental baseline')))
      .finally(() => setLoading(false))
  }

  const fetchInvoices = () => {
    if (!category) return
    setInvoicesLoading(true)
    fetch(`/api/projects/${project.id}/baseline/invoices?category=${category}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then((d) => setInvoices(d.invoices || []))
      .catch(() => toast.error(t('تعذّر جلب الفواتير التاريخية', 'Could not load historical invoices')))
      .finally(() => setInvoicesLoading(false))
  }

  useEffect(() => {
    setRateForm(emptyRateForm(project.country || 'SA'))
    setShowHistory(false)
    setShowInvoiceForm(false)
    setEditingInvoiceId(null)
    if (project.id) {
      fetchBaseline()
      fetchInvoices()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id])

  if (!category) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          {t(
            'حاسبة خط الأساس البيئي تدعم حاليًا مشاريع الطاقة الشمسية (Grid-Tied / Hybrid / Off-Grid) ومشاريع الري الذكي فقط. مشاريع التشجير لها منهجية أثر خاصة بها (عدد الأشجار × معامل امتصاص CO₂) لا تحتاج خط أساس تاريخيًا بنفس هذا الأسلوب.',
            'The environmental baseline calculator currently supports solar projects (Grid-Tied / Hybrid / Off-Grid) and smart irrigation projects only. Afforestation projects have their own impact methodology (number of trees × CO₂ absorption factor) and do not need a historical baseline in this way.',
          )}
        </span>
      </div>
    )
  }

  // ---- إدارة جدول الفواتير (إضافة / تعديل / حذف) ----

  const openAddInvoice = () => {
    setEditingInvoiceId(null)
    setInvoiceForm(emptyInvoiceForm())
    setShowInvoiceForm(true)
  }

  const openEditInvoice = (inv: Invoice) => {
    setEditingInvoiceId(inv.id)
    setInvoiceForm({ month: String(inv.month), year: String(inv.year), amount: String(inv.amount) })
    setShowInvoiceForm(true)
  }

  const closeInvoiceForm = () => {
    setShowInvoiceForm(false)
    setEditingInvoiceId(null)
    setInvoiceForm(emptyInvoiceForm())
  }

  const handleSaveInvoice = async () => {
    const month = Number(invoiceForm.month)
    const year = Number(invoiceForm.year)
    const amount = Number(invoiceForm.amount)
    if (!month || month < 1 || month > 12) {
      toast.error(t('اختر شهرًا صحيحًا', 'Select a valid month'))
      return
    }
    if (!year || year < 2000 || year > 2100) {
      toast.error(t('أدخل سنة صحيحة', 'Enter a valid year'))
      return
    }
    if (!amount || amount <= 0) {
      toast.error(t('أدخل مبلغ الفاتورة (أكبر من صفر)', 'Enter the invoice amount (greater than zero)'))
      return
    }

    setSavingInvoice(true)
    try {
      const url = editingInvoiceId
        ? `/api/projects/${project.id}/baseline/invoices/${editingInvoiceId}`
        : `/api/projects/${project.id}/baseline/invoices`
      const res = await fetch(url, {
        method: editingInvoiceId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingInvoiceId ? { month, year, amount } : { category, month, year, amount }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || t('فشل حفظ الفاتورة', 'Failed to save the invoice'))
        return
      }
      toast.success(editingInvoiceId ? t('تم تعديل الفاتورة', 'Invoice updated') : t('تمت إضافة الفاتورة', 'Invoice added'))
      closeInvoiceForm()
      fetchInvoices()
    } catch {
      toast.error(t('خطأ في الاتصال', 'Connection error'))
    } finally {
      setSavingInvoice(false)
    }
  }

  const handleDeleteInvoice = async (invoiceId: string) => {
    if (!confirm(t('حذف هذه الفاتورة من خط الأساس التاريخي؟', 'Delete this invoice from the historical baseline?'))) return
    try {
      const res = await fetch(`/api/projects/${project.id}/baseline/invoices/${invoiceId}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      toast.success(t('تم حذف الفاتورة', 'Invoice deleted'))
      fetchInvoices()
    } catch {
      toast.error(t('فشل حذف الفاتورة', 'Failed to delete the invoice'))
    }
  }

  // ---- احتساب خط الأساس من مجموع الفواتير + التعرفة/البيانات الفنية ----

  const handleCalculate = async () => {
    const body: Record<string, unknown> = {
      category,
      gridRegionOrCountry: rateForm.gridRegionOrCountry,
    }

    if (category === 'RENEWABLE_ENERGY') {
      if (invoices.length === 0) {
        toast.error(t('أضف فاتورة كهرباء واحدة على الأقل من الجدول أولاً', 'Add at least one electricity invoice to the table first'))
        return
      }
      if (!rateForm.electricityRate) {
        toast.error(t('أدخل تعرفة الكهرباء لكل kWh', 'Enter the electricity tariff per kWh'))
        return
      }
      body.electricityRate = Number(rateForm.electricityRate)
    } else {
      const hasPumpData = rateForm.pumpPowerCapacityKw && rateForm.pumpOperatingHoursPerDay
      if (invoices.length === 0 && !hasPumpData) {
        toast.error(t('أضف فاتورة مياه واحدة على الأقل من الجدول، أو أدخل قدرة المضخة وساعات التشغيل', 'Add at least one water invoice to the table, or enter the pump capacity and operating hours'))
        return
      }
      if (invoices.length > 0 && !rateForm.waterRatePerLiter) {
        toast.error(t('أدخل تعرفة المياه لكل لتر لاستخدام الفواتير المُدخلة', 'Enter the water tariff per liter to use the entered invoices'))
        return
      }
      if (!rateForm.landAreaValue) {
        toast.error(t('أدخل مساحة الأرض المروية', 'Enter the irrigated land area'))
        return
      }
      if (rateForm.waterRatePerLiter) body.waterRatePerLiter = Number(rateForm.waterRatePerLiter)
      if (hasPumpData) {
        body.pumpPowerCapacityKw = Number(rateForm.pumpPowerCapacityKw)
        body.pumpOperatingHoursPerDay = Number(rateForm.pumpOperatingHoursPerDay)
        if (rateForm.pumpEnergyKwhPerM3) body.pumpEnergyKwhPerM3 = Number(rateForm.pumpEnergyKwhPerM3)
        if (invoices.length === 0) body.baselinePeriodMonths = Number(rateForm.baselinePeriodMonths) || undefined
      }
      body.landAreaValue = Number(rateForm.landAreaValue)
      body.landAreaUnit = rateForm.landAreaUnit
      if (rateForm.cropType) body.cropType = rateForm.cropType
    }

    setCalculating(true)
    try {
      const res = await fetch(`/api/projects/${project.id}/baseline`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || t('فشل احتساب خط الأساس', 'Failed to calculate the baseline'))
        return
      }
      toast.success(t('تم احتساب خط الأساس البيئي وحفظه', 'Environmental baseline calculated and saved'))
      if (data.warnings?.length) {
        data.warnings.forEach((w: string) => toast.warning(w))
      }
      fetchBaseline()
    } catch {
      toast.error(t('خطأ في الاتصال', 'Connection error'))
    } finally {
      setCalculating(false)
    }
  }

  const totalInvoicesAmount = invoices.reduce((sum, inv) => sum + inv.amount, 0)

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        {category === 'RENEWABLE_ENERGY' ? (
          <Zap className="h-4 w-4 text-amber-500" />
        ) : (
          <Droplet className="h-4 w-4 text-sky-500" />
        )}
        <h3 className="text-sm font-semibold">
          {category === 'RENEWABLE_ENERGY' ? t('خط أساس الطاقة المتجددة', 'Renewable energy baseline') : t('خط أساس استدامة المياه', 'Water sustainability baseline')}
        </h3>
        <Badge variant="outline" className="text-[10px]">{t('يُحدَّد تلقائيًا حسب نوع المشروع', 'Set automatically by project type')}</Badge>
      </div>

      {/* بطاقة خط الأساس المعتمد حاليًا */}
      {loading ? (
        <div className="flex items-center justify-center py-6 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin me-2" /> {t('جاري التحميل...', 'Loading...')}
        </div>
      ) : current ? (
        <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium">{t('خط الأساس المعتمد حاليًا', 'Current approved baseline')}</span>
            <Badge variant="outline" className="text-[10px]">{t('فترة الرصد:', 'Monitoring period:')} {current.baselinePeriodMonths} {t('شهرًا', 'months')}</Badge>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
            {current.totalEnergyKwh != null && (
              <div className="rounded border bg-background p-2">
                <p className="text-[10px] text-muted-foreground">{t('الطاقة المستهلكة', 'Energy consumed')}</p>
                <p className="font-bold tabular-nums">{current.totalEnergyKwh.toLocaleString(intl)} kWh</p>
              </div>
            )}
            {current.totalWaterLiters != null && (
              <div className="rounded border bg-background p-2">
                <p className="text-[10px] text-muted-foreground">{t('حجم المياه', 'Water volume')}</p>
                <p className="font-bold tabular-nums">{current.totalWaterLiters.toLocaleString(intl)} {t('لتر', 'L')}</p>
              </div>
            )}
            <div className="rounded border bg-background p-2">
              <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                <Leaf className="h-3 w-3 text-green-600" /> {t('الأثر الكربوني', 'Carbon footprint')}
              </p>
              <p className="font-bold tabular-nums">{current.baselineCo2eTons.toLocaleString(intl)} tCO2e</p>
            </div>
            {current.waterIntensityPerSqm != null && (
              <div className="rounded border bg-background p-2">
                <p className="text-[10px] text-muted-foreground">{t('كثافة المياه', 'Water intensity')}</p>
                <p className="font-bold tabular-nums">{current.waterIntensityPerSqm.toLocaleString(intl)} {t('لتر/م²', 'L/m²')}</p>
              </div>
            )}
          </div>
          <p className="text-[10px] text-muted-foreground">{t('معامل الانبعاثات:', 'Emission factor:')} {current.emissionFactorSource || '—'}</p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground py-2">{t('لم يُحتسَب خط أساس بعد لهذا المشروع.', 'No baseline has been calculated for this project yet.')}</p>
      )}

      {history.length > 1 && (
        <button
          type="button"
          onClick={() => setShowHistory((s) => !s)}
          className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
        >
          <History className="h-3 w-3" />
          {showHistory ? t('إخفاء السجل السابق', 'Hide previous records') : t(`عرض السجل السابق (${history.length - 1})`, `Show previous records (${history.length - 1})`)}
        </button>
      )}
      {showHistory && (
        <div className="space-y-1.5">
          {history.filter((h) => h.id !== current?.id).map((h) => (
            <div key={h.id} className="flex items-center justify-between rounded border p-2 text-[11px] text-muted-foreground">
              <span>{new Date(h.createdAt).toLocaleDateString(intl)}</span>
              <span className="tabular-nums">{h.baselineCo2eTons.toLocaleString(intl)} tCO2e</span>
            </div>
          ))}
        </div>
      )}

      {/* جدول الفواتير التاريخية */}
      <div className="space-y-2 border-t pt-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-muted-foreground" />
            <h4 className="text-xs font-semibold">
              {category === 'RENEWABLE_ENERGY' ? t('فواتير الكهرباء التاريخية', 'Historical electricity invoices') : t('فواتير المياه التاريخية', 'Historical water invoices')}
            </h4>
            <Badge variant="outline" className="text-[10px] tabular-nums">{invoices.length}/{MAX_INVOICES}</Badge>
          </div>
          {!showInvoiceForm && invoices.length < MAX_INVOICES && (
            <Button type="button" variant="outline" size="sm" onClick={openAddInvoice}>
              <Plus className="h-3.5 w-3.5 me-1" />
              {t('إضافة فاتورة', 'Add invoice')}
            </Button>
          )}
        </div>

        {showInvoiceForm && (
          <div className="rounded-lg border p-3 bg-muted/30">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">{t('الشهر', 'Month')}</Label>
                <Select value={invoiceForm.month} onValueChange={(v) => setInvoiceForm((f) => ({ ...f, month: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((m, idx) => (
                      <SelectItem key={idx + 1} value={String(idx + 1)}>{t(m.ar, m.en)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t('السنة', 'Year')}</Label>
                <Input
                  type="number" min="2000" max="2100" dir="ltr"
                  value={invoiceForm.year}
                  onChange={(e) => setInvoiceForm((f) => ({ ...f, year: e.target.value }))}
                  placeholder="2025"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t('المبلغ', 'Amount')}</Label>
                <Input
                  type="number" min="0" step="0.01" dir="ltr"
                  value={invoiceForm.amount}
                  onChange={(e) => setInvoiceForm((f) => ({ ...f, amount: e.target.value }))}
                  placeholder="1450"
                />
              </div>
            </div>
            <div className="flex items-center gap-2 pt-3">
              <Button type="button" size="sm" onClick={handleSaveInvoice} disabled={savingInvoice}>
                {savingInvoice ? <Loader2 className="h-3.5 w-3.5 animate-spin me-1" /> : <Check className="h-3.5 w-3.5 me-1" />}
                {editingInvoiceId ? t('حفظ التعديل', 'Save changes') : t('حفظ الفاتورة', 'Save invoice')}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={closeInvoiceForm} disabled={savingInvoice}>
                <X className="h-3.5 w-3.5 me-1" />
                {t('إلغاء', 'Cancel')}
              </Button>
            </div>
          </div>
        )}

        {invoicesLoading ? (
          <div className="flex items-center justify-center py-4 text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin me-2" /> {t('جاري تحميل الفواتير...', 'Loading invoices...')}
          </div>
        ) : invoices.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2">{t('لا توجد فواتير مُسجَّلة بعد. أضف فاتورة واحدة على الأقل للبدء.', 'No invoices recorded yet. Add at least one invoice to get started.')}</p>
        ) : (
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">{t('الشهر', 'Month')}</TableHead>
                  <TableHead className="text-xs">{t('السنة', 'Year')}</TableHead>
                  <TableHead className="text-xs">{t('المبلغ', 'Amount')}</TableHead>
                  <TableHead className="text-xs w-20">{t('إجراءات', 'Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="text-xs">{t(MONTHS[inv.month - 1].ar, MONTHS[inv.month - 1].en)}</TableCell>
                    <TableCell className="text-xs tabular-nums">{inv.year}</TableCell>
                    <TableCell className="text-xs tabular-nums font-medium">{inv.amount.toLocaleString(intl)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => openEditInvoice(inv)}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button
                          type="button" variant="ghost" size="icon"
                          className="h-6 w-6 text-red-500 hover:text-red-600"
                          onClick={() => handleDeleteInvoice(inv.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex items-center justify-between border-t bg-muted/30 px-3 py-1.5 text-[11px] text-muted-foreground">
              <span>{t(`الإجمالي (${invoices.length} فاتورة)`, `Total (${invoices.length} ${invoices.length === 1 ? 'invoice' : 'invoices'})`)}</span>
              <span className="font-bold tabular-nums">{totalInvoicesAmount.toLocaleString(intl)}</span>
            </div>
          </div>
        )}
      </div>

      {/* التعرفة والبيانات الفنية المصاحبة (كما تم برمجتها سابقًا) */}
      <div className="space-y-3 border-t pt-3">
        <h4 className="text-xs font-semibold">{t('التعرفة والبيانات الفنية', 'Tariff and technical data')}</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">{t('الدولة/المنطقة (لتحديد معامل انبعاثات الشبكة)', 'Country/region (to determine the grid emission factor)')}</Label>
            <Select value={rateForm.gridRegionOrCountry} onValueChange={(v) => setRateForm((f) => ({ ...f, gridRegionOrCountry: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {COUNTRIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>{t(c.name, c.nameEn)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {category === 'RENEWABLE_ENERGY' ? (
            <div className="space-y-1.5">
              <Label className="text-xs">{t('تعرفة الكهرباء لكل kWh', 'Electricity tariff per kWh')}</Label>
              <Input
                type="number" min="0" step="0.01" dir="ltr"
                value={rateForm.electricityRate}
                onChange={(e) => setRateForm((f) => ({ ...f, electricityRate: e.target.value }))}
                placeholder="0.18"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label className="text-xs">{t('تعرفة المياه لكل لتر (لاستخدام الفواتير أعلاه)', 'Water tariff per liter (to use the invoices above)')}</Label>
              <Input
                type="number" min="0" step="0.0001" dir="ltr"
                value={rateForm.waterRatePerLiter}
                onChange={(e) => setRateForm((f) => ({ ...f, waterRatePerLiter: e.target.value }))}
                placeholder="0.002"
              />
            </div>
          )}
        </div>

        {category === 'WATER_SUSTAINABILITY' && (
          <>
            <p className="text-[11px] text-muted-foreground">
              {t(
                'بديل عن فواتير المياه: إن لم تتوفر فواتير، يمكن الاحتساب من قدرة المضخة وساعات تشغيلها (تُستخدم فقط عند عدم وجود أي فاتورة في الجدول أعلاه).',
                'Alternative to water invoices: if no invoices are available, the baseline can be calculated from the pump capacity and operating hours (used only when the table above has no invoices).',
              )}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">{t('قدرة المضخة (kW)', 'Pump capacity (kW)')}</Label>
                <Input
                  type="number" min="0" dir="ltr"
                  value={rateForm.pumpPowerCapacityKw}
                  onChange={(e) => setRateForm((f) => ({ ...f, pumpPowerCapacityKw: e.target.value }))}
                  placeholder="7.5"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t('ساعات تشغيل المضخة يوميًا', 'Pump operating hours per day')}</Label>
                <Input
                  type="number" min="0" max="24" dir="ltr"
                  value={rateForm.pumpOperatingHoursPerDay}
                  onChange={(e) => setRateForm((f) => ({ ...f, pumpOperatingHoursPerDay: e.target.value }))}
                  placeholder="4"
                />
              </div>
            </div>
            {invoices.length === 0 && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('عدد الأشهر (لمسار قدرة المضخة فقط)', 'Number of months (pump capacity method only)')}</Label>
                  <Input
                    type="number" min="1" max="60" dir="ltr"
                    value={rateForm.baselinePeriodMonths}
                    onChange={(e) => setRateForm((f) => ({ ...f, baselinePeriodMonths: e.target.value }))}
                    placeholder="12"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('كثافة طاقة الضخ (kWh لكل م³) — اختياري', 'Pumping energy intensity (kWh per m³) — optional')}</Label>
                  <Input
                    type="number" min="0" step="0.01" dir="ltr"
                    value={rateForm.pumpEnergyKwhPerM3}
                    onChange={(e) => setRateForm((f) => ({ ...f, pumpEnergyKwhPerM3: e.target.value }))}
                    placeholder="0.35"
                  />
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">{t('مساحة الأرض المروية', 'Irrigated land area')}</Label>
                <Input
                  type="number" min="0" dir="ltr"
                  value={rateForm.landAreaValue}
                  onChange={(e) => setRateForm((f) => ({ ...f, landAreaValue: e.target.value }))}
                  placeholder="5000"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t('وحدة المساحة', 'Area unit')}</Label>
                <Select value={rateForm.landAreaUnit} onValueChange={(v: 'sqm' | 'hectares') => setRateForm((f) => ({ ...f, landAreaUnit: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sqm">{t('متر مربع (م²)', 'Square meter (m²)')}</SelectItem>
                    <SelectItem value="hectares">{t('هكتار', 'Hectare')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t('نوع المحصول (اختياري - لأغراض التوثيق)', 'Crop type (optional — for documentation)')}</Label>
              <Input
                value={rateForm.cropType}
                onChange={(e) => setRateForm((f) => ({ ...f, cropType: e.target.value }))}
                placeholder={t('نخيل / قمح / خضروات...', 'Palm / wheat / vegetables...')}
              />
            </div>
          </>
        )}

        <Button type="button" size="sm" onClick={handleCalculate} disabled={calculating}>
          {calculating ? <Loader2 className="h-3.5 w-3.5 animate-spin me-1" /> : <Plus className="h-3.5 w-3.5 me-1" />}
          {t('احتساب وحفظ خط الأساس', 'Calculate and save baseline')}
        </Button>
      </div>
    </div>
  )
}
