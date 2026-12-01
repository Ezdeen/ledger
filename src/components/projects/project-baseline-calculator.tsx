'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Calculator, Zap, Droplet, Loader2, Leaf, History } from 'lucide-react'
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

interface BaselineRecord {
  id: string
  category: 'RENEWABLE_ENERGY' | 'WATER_SUSTAINABILITY'
  status: string
  baselinePeriodMonths: number
  totalEnergyKwh: number | null
  totalWaterLiters: number | null
  baselineCo2eTons: number
  waterIntensityPerSqm: number | null
  emissionFactorSource: string | null
  createdAt: string
}

interface FormState {
  category: 'RENEWABLE_ENERGY' | 'WATER_SUSTAINABILITY'
  baselinePeriodMonths: string
  gridRegionOrCountry: string
  // energy
  monthlyElectricityBill: string
  electricityRate: string
  // water
  waterBill: string
  waterRatePerLiter: string
  pumpOperatingHoursPerDay: string
  pumpPowerCapacityKw: string
  pumpEnergyKwhPerM3: string
  landAreaValue: string
  landAreaUnit: 'sqm' | 'hectares'
  cropType: string
}

const EMPTY_FORM: FormState = {
  category: 'RENEWABLE_ENERGY',
  baselinePeriodMonths: '12',
  gridRegionOrCountry: 'SA',
  monthlyElectricityBill: '',
  electricityRate: '',
  waterBill: '',
  waterRatePerLiter: '',
  pumpOperatingHoursPerDay: '',
  pumpPowerCapacityKw: '',
  pumpEnergyKwhPerM3: '',
  landAreaValue: '',
  landAreaUnit: 'sqm',
  cropType: '',
}

/**
 * حاسبة خط الأساس البيئي (dMRV Baseline Impact Calculator) لمشروع قائم مسبقًا (Legacy)
 * ينتقل إلى حل أخضر. تُدخِل المنشأة بياناتها التاريخية الموجودة أصلاً (فاتورة كهرباء/مياه)
 * دون أي كلفة إضافية، فتُحسب "الحالة قبل" التي تُقارَن بها كل قراءات ما بعد التركيب
 * الفعلية (Before vs. After) في التقارير والتحقق من خفض الكربون.
 */
export function ProjectBaselineCalculator({ projectId, projectType }: { projectId: string; projectType?: string }) {
  const { t, intl } = useLocale()
  const [current, setCurrent] = useState<BaselineRecord | null>(null)
  const [history, setHistory] = useState<BaselineRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [showHistory, setShowHistory] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)

  const fetchBaseline = () => {
    setLoading(true)
    fetch(`/api/projects/${projectId}/baseline`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then((d) => {
        setCurrent(d.current || null)
        setHistory(d.history || [])
      })
      .catch(() => toast.error(t('تعذّر جلب خط الأساس البيئي', 'Could not load the environmental baseline')))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (projectId) fetchBaseline()
    // اختيار فئة افتراضية منطقية بحسب نوع المشروع
    if (projectType === 'smart_irrigation') {
      setForm((f) => ({ ...f, category: 'WATER_SUSTAINABILITY' }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, projectType])

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
  }

  const handleCalculate = async () => {
    const body: Record<string, unknown> = {
      category: form.category,
      baselinePeriodMonths: Number(form.baselinePeriodMonths) || undefined,
      gridRegionOrCountry: form.gridRegionOrCountry,
    }

    if (form.category === 'RENEWABLE_ENERGY') {
      if (!form.monthlyElectricityBill || !form.electricityRate) {
        toast.error(t('أدخل فاتورة الكهرباء الشهرية وتعرفة الكيلوواط/ساعة', 'Enter the monthly electricity bill and the per-kWh tariff'))
        return
      }
      body.monthlyElectricityBill = Number(form.monthlyElectricityBill)
      body.electricityRate = Number(form.electricityRate)
    } else {
      const hasWaterBill = form.waterBill && form.waterRatePerLiter
      const hasPumpData = form.pumpPowerCapacityKw && form.pumpOperatingHoursPerDay
      if (!hasWaterBill && !hasPumpData) {
        toast.error(t('أدخل إما فاتورة المياه وتعرفة اللتر، أو قدرة المضخة وساعات التشغيل اليومية', 'Enter either the water bill and per-liter rate, or the pump capacity and daily operating hours'))
        return
      }
      if (!form.landAreaValue) {
        toast.error(t('أدخل مساحة الأرض المروية', 'Enter the irrigated land area'))
        return
      }
      if (hasWaterBill) {
        body.waterBill = Number(form.waterBill)
        body.waterRatePerLiter = Number(form.waterRatePerLiter)
      }
      if (hasPumpData) {
        body.pumpPowerCapacityKw = Number(form.pumpPowerCapacityKw)
        body.pumpOperatingHoursPerDay = Number(form.pumpOperatingHoursPerDay)
        if (form.pumpEnergyKwhPerM3) body.pumpEnergyKwhPerM3 = Number(form.pumpEnergyKwhPerM3)
      }
      body.landAreaValue = Number(form.landAreaValue)
      body.landAreaUnit = form.landAreaUnit
      if (form.cropType) body.cropType = form.cropType
    }

    setSaving(true)
    try {
      const res = await fetch(`/api/projects/${projectId}/baseline`, {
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
      setShowForm(false)
      fetchBaseline()
    } catch {
      toast.error(t('خطأ في الاتصال', 'Connection error'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Calculator className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold">{t('خط الأساس البيئي (Before State)', 'Environmental baseline (Before State)')}</h3>
        <Badge variant="outline" className="text-[10px]">dMRV Baseline</Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        {t(
          'احتسب الأثر البيئي "قبل" اعتماد الحل الأخضر من بيانات تاريخية موجودة لديك أصلاً (فاتورة كهرباء أو مياه) دون أي كلفة إضافية — ليصبح مرجع المقارنة الرسمي مع قراءات العدادات الفعلية بعد التركيب (Before vs. After) في تقارير ESG والتحقق من خفض الكربون.',
          'Calculate the environmental impact "before" adopting the green solution from historical data you already have (an electricity or water bill) at no extra cost — it becomes the official comparison reference against the actual meter readings after installation (Before vs. After) in ESG reports and carbon-reduction verification.',
        )}
      </p>

      {loading ? (
        <div className="flex items-center justify-center py-6 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin me-2" /> {t('جاري التحميل...', 'Loading...')}
        </div>
      ) : current ? (
        <div className="rounded-lg border p-3 space-y-2 bg-muted/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium">
              {current.category === 'RENEWABLE_ENERGY' ? (
                <Zap className="h-3.5 w-3.5 text-amber-500" />
              ) : (
                <Droplet className="h-3.5 w-3.5 text-sky-500" />
              )}
              {current.category === 'RENEWABLE_ENERGY' ? t('أساس الطاقة المتجددة', 'Renewable energy baseline') : t('أساس استدامة المياه', 'Water sustainability baseline')}
            </div>
            <Badge variant="outline" className="text-[10px]">
              {t(`فترة الرصد: ${current.baselinePeriodMonths} شهرًا`, `Monitoring period: ${current.baselinePeriodMonths} months`)}
            </Badge>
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
          <p className="text-[10px] text-muted-foreground">
            {t('معامل الانبعاثات:', 'Emission factor:')} {current.emissionFactorSource || '—'}
          </p>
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
          {showHistory ? t('إخفاء السجل السابق', 'Hide previous history') : t(`عرض السجل السابق (${history.length - 1})`, `Show previous history (${history.length - 1})`)}
        </button>
      )}
      {showHistory && (
        <div className="space-y-1.5">
          {history.filter((h) => h.id !== current?.id).map((h) => (
            <div key={h.id} className="flex items-center justify-between rounded border p-2 text-[11px] text-muted-foreground">
              <span>{new Date(h.createdAt).toLocaleDateString(intl)} — {h.category === 'RENEWABLE_ENERGY' ? t('طاقة', 'Energy') : t('مياه', 'Water')}</span>
              <span className="tabular-nums">{h.baselineCo2eTons.toLocaleString(intl)} tCO2e</span>
            </div>
          ))}
        </div>
      )}

      {showForm ? (
        <div className="rounded-lg border p-3 space-y-3 bg-muted/30">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{t('فئة خط الأساس', 'Baseline category')}</Label>
              <Select value={form.category} onValueChange={(v: FormState['category']) => updateField('category', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="RENEWABLE_ENERGY">{t('طاقة متجددة / كفاءة طاقة (تحويل شمسي)', 'Renewable energy / energy efficiency (solar conversion)')}</SelectItem>
                  <SelectItem value="WATER_SUSTAINABILITY">{t('استدامة المياه / الري الذكي', 'Water sustainability / smart irrigation')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t('عدد أشهر البيانات التاريخية المتوفرة', 'Months of historical data available')}</Label>
              <Input
                type="number" min="1" max="60" dir="ltr"
                value={form.baselinePeriodMonths}
                onChange={(e) => updateField('baselinePeriodMonths', e.target.value)}
                placeholder="12"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t('الدولة/المنطقة (لتحديد معامل انبعاثات الشبكة)', 'Country/region (to determine the grid emission factor)')}</Label>
            <Select value={form.gridRegionOrCountry} onValueChange={(v) => updateField('gridRegionOrCountry', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {COUNTRIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>{t(c.name, c.nameEn)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {form.category === 'RENEWABLE_ENERGY' ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">{t('متوسط فاتورة الكهرباء الشهرية', 'Average monthly electricity bill')}</Label>
                <Input
                  type="number" min="0" dir="ltr"
                  value={form.monthlyElectricityBill}
                  onChange={(e) => updateField('monthlyElectricityBill', e.target.value)}
                  placeholder="1500"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t('تعرفة الكهرباء لكل kWh', 'Electricity tariff per kWh')}</Label>
                <Input
                  type="number" min="0" step="0.01" dir="ltr"
                  value={form.electricityRate}
                  onChange={(e) => updateField('electricityRate', e.target.value)}
                  placeholder="0.18"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[11px] text-muted-foreground">
                {t('أدخل إما فاتورة المياه (الأبسط)، أو قدرة المضخة وساعات تشغيلها اليومية إن لم تتوفر فاتورة منفصلة.', 'Enter either the water bill (simplest), or the pump capacity and its daily operating hours if no separate bill is available.')}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('متوسط فاتورة المياه الشهرية', 'Average monthly water bill')}</Label>
                  <Input
                    type="number" min="0" dir="ltr"
                    value={form.waterBill}
                    onChange={(e) => updateField('waterBill', e.target.value)}
                    placeholder="800"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('تعرفة المياه لكل لتر', 'Water tariff per liter')}</Label>
                  <Input
                    type="number" min="0" step="0.0001" dir="ltr"
                    value={form.waterRatePerLiter}
                    onChange={(e) => updateField('waterRatePerLiter', e.target.value)}
                    placeholder="0.002"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('قدرة المضخة (kW)', 'Pump capacity (kW)')}</Label>
                  <Input
                    type="number" min="0" dir="ltr"
                    value={form.pumpPowerCapacityKw}
                    onChange={(e) => updateField('pumpPowerCapacityKw', e.target.value)}
                    placeholder="7.5"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('ساعات تشغيل المضخة يوميًا', 'Pump operating hours per day')}</Label>
                  <Input
                    type="number" min="0" max="24" dir="ltr"
                    value={form.pumpOperatingHoursPerDay}
                    onChange={(e) => updateField('pumpOperatingHoursPerDay', e.target.value)}
                    placeholder="4"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t('كثافة طاقة الضخ (kWh لكل م³) — اختياري، لاشتقاق حجم المياه من قدرة المضخة', 'Pumping energy intensity (kWh per m³) — optional, to derive water volume from pump capacity')}</Label>
                <Input
                  type="number" min="0" step="0.01" dir="ltr"
                  value={form.pumpEnergyKwhPerM3}
                  onChange={(e) => updateField('pumpEnergyKwhPerM3', e.target.value)}
                  placeholder="0.35"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('مساحة الأرض المروية', 'Irrigated land area')}</Label>
                  <Input
                    type="number" min="0" dir="ltr"
                    value={form.landAreaValue}
                    onChange={(e) => updateField('landAreaValue', e.target.value)}
                    placeholder="5000"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t('وحدة المساحة', 'Area unit')}</Label>
                  <Select value={form.landAreaUnit} onValueChange={(v: 'sqm' | 'hectares') => updateField('landAreaUnit', v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sqm">{t('متر مربع (م²)', 'Square meter (m²)')}</SelectItem>
                      <SelectItem value="hectares">{t('هكتار', 'Hectare')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <Button type="button" size="sm" onClick={handleCalculate} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin me-1" /> : <Calculator className="h-3.5 w-3.5 me-1" />}
              {t('احتساب وحفظ خط الأساس', 'Calculate and save baseline')}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setShowForm(false)} disabled={saving}>
              {t('إلغاء', 'Cancel')}
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(true)}>
          <Calculator className="h-3.5 w-3.5 me-1" />
          {current ? t('إعادة احتساب خط الأساس', 'Recalculate baseline') : t('احتساب خط الأساس', 'Calculate baseline')}
        </Button>
      )}
    </div>
  )
}
