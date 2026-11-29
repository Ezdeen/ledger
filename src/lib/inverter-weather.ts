// سحب بيانات الطقس/الإشعاع من Open-Meteo تلقائيًا عند وصول قراءة إنفرتر جديدة،
// وتخزين لقطة (InverterWeatherSnapshot) لكل عملية سحب مع تاريخ ووقت السحب الفعلي.
//
// ملاحظات تصميمية:
// - جدول مستقل عن WeatherObservation عمدًا: هناك irradianceWm2 قيمة يومية مجمّعة
//   (MJ/m²/day) تعتمد عليها مقارنة الأرض-الفضاء، أما هنا فالقيم لحظية (W/m²).
// - هذه الدالة لا ترمي أخطاء أبدًا: فشل Open-Meteo لا يجوز أن يؤثر على استيعاب القراءة.
//   الفشل يُسجَّل كلقطة بحالة failed للتدقيق.

import { db } from '@/lib/db'

const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast'
const REQUEST_TIMEOUT_MS = 8000

// أقل فاصل (بالدقائق) بين سحبتين ناجحتين لنفس المشروع. القيمة 0 (الافتراضية) = سحب مع كل قراءة جديدة.
// ارفعها (مثلاً 15) إن كثُرت المشاريع/القراءات وبدأت تقترب من حدود Open-Meteo المجانية.
const MIN_INTERVAL_MINUTES = Number(process.env.OPEN_METEO_MIN_INTERVAL_MINUTES ?? 0)

const CURRENT_VARIABLES = [
  'temperature_2m',
  'relative_humidity_2m',
  'cloud_cover',
  'precipitation',
  'wind_speed_10m',
  'shortwave_radiation', // GHI
  'direct_normal_irradiance', // DNI
  'diffuse_radiation',
  'direct_radiation',
  'is_day',
  'weather_code',
].join(',')

export interface WeatherCaptureTrigger {
  projectId: string
  projectName: string
  latitude: number | null
  longitude: number | null
  readingId: string
  deviceId: string | null
  measuredAt: Date
}

export type WeatherCaptureResult =
  | { status: 'success'; snapshotId: string }
  | { status: 'failed'; snapshotId?: string; error: string }
  | { status: 'skipped'; reason: string }

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

export async function captureWeatherForReading(trigger: WeatherCaptureTrigger): Promise<WeatherCaptureResult> {
  const base = {
    projectId: trigger.projectId,
    projectName: trigger.projectName,
    latitude: trigger.latitude,
    longitude: trigger.longitude,
    triggerReadingId: trigger.readingId,
    triggerDeviceId: trigger.deviceId,
    triggerMeasuredAt: trigger.measuredAt,
  }

  const recordFailure = async (error: string): Promise<WeatherCaptureResult> => {
    try {
      const row = await db.inverterWeatherSnapshot.create({
        data: { ...base, status: 'failed', errorMessage: error.slice(0, 500) },
        select: { id: true },
      })
      return { status: 'failed', snapshotId: row.id, error }
    } catch (dbErr) {
      console.error('[InverterWeather] failed to record failure snapshot:', dbErr)
      return { status: 'failed', error }
    }
  }

  try {
    if (MIN_INTERVAL_MINUTES > 0) {
      const since = new Date(Date.now() - MIN_INTERVAL_MINUTES * 60_000)
      const recent = await db.inverterWeatherSnapshot.findFirst({
        where: { projectId: trigger.projectId, status: 'success', fetchedAt: { gte: since } },
        select: { id: true },
      })
      if (recent) return { status: 'skipped', reason: `يوجد سحب ناجح خلال آخر ${MIN_INTERVAL_MINUTES} دقيقة` }
    }

    const { latitude, longitude } = trigger
    if (
      latitude === null || longitude === null ||
      !Number.isFinite(latitude) || !Number.isFinite(longitude)
    ) {
      return await recordFailure('إحداثيات المشروع غير مسجّلة')
    }

    const params = new URLSearchParams({
      latitude: latitude.toString(),
      longitude: longitude.toString(),
      current: CURRENT_VARIABLES,
      wind_speed_unit: 'ms', // m/s
      timeformat: 'unixtime', // وقت غير ملتبس (UTC) بدل نص بلا منطقة زمنية
      timezone: 'GMT',
    })

    const response = await fetch(`${OPEN_METEO_URL}?${params}`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!response.ok) {
      return await recordFailure(`Open-Meteo HTTP ${response.status}`)
    }

    const data = await response.json()
    const cur = data?.current
    if (!cur || typeof cur !== 'object') {
      return await recordFailure('استجابة Open-Meteo لا تحتوي على بيانات current')
    }

    const observedSeconds = num(cur.time)
    const snapshot = await db.inverterWeatherSnapshot.create({
      data: {
        ...base,
        status: 'success',
        observedAt: observedSeconds !== null ? new Date(observedSeconds * 1000) : null,
        temperatureC: num(cur.temperature_2m),
        humidityPct: num(cur.relative_humidity_2m),
        cloudCoverPct: num(cur.cloud_cover),
        precipitationMm: num(cur.precipitation),
        windSpeedMs: num(cur.wind_speed_10m),
        ghiWm2: num(cur.shortwave_radiation),
        dniWm2: num(cur.direct_normal_irradiance),
        difWm2: num(cur.diffuse_radiation),
        directRadiationWm2: num(cur.direct_radiation),
        isDay: num(cur.is_day) === null ? null : cur.is_day === 1,
        weatherCode: num(cur.weather_code),
        elevationM: num(data.elevation),
        apiLatitude: num(data.latitude),
        apiLongitude: num(data.longitude),
        rawPayload: JSON.stringify(data),
      },
      select: { id: true },
    })
    return { status: 'success', snapshotId: snapshot.id }
  } catch (error: any) {
    console.error('[InverterWeather] capture failed:', error)
    return await recordFailure(error?.message || 'خطأ غير معروف أثناء سحب Open-Meteo')
  }
}
