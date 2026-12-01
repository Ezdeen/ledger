import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireProjectAccess } from '@/lib/authorization'
import { fetchLiveWeather } from '@/lib/weather'
import { localeFromRequest, pick } from '@/lib/i18n'

interface Params {
  params: Promise<{ id: string }>
}

/**
 * GET /api/projects/[id]/live-weather
 *
 * Returns current (live) weather and solar irradiance for a single project,
 * based on the project's own latitude/longitude. Uses Open-Meteo's free,
 * unauthenticated current-weather endpoint — no API key is configured or
 * required for this provider (see src/lib/weather.ts). This is intentionally
 * a live pass-through (not stored), distinct from the historical
 * WeatherObservation rows used for expected-yield calculations.
 */
export async function GET(request: NextRequest, { params }: Params) {
  const lang = localeFromRequest(request)
  try {
    const { id } = await params
    const auth = await requireProjectAccess(id, 'project:read')
    if (!auth.authorized) return auth.response

    const project = await db.project.findUnique({
      where: { id },
      select: { id: true, name: true, nameAr: true, code: true, latitude: true, longitude: true, city: true, country: true },
    })

    if (!project) {
      return NextResponse.json({ error: pick(lang, 'المشروع غير موجود', 'Project not found') }, { status: 404 })
    }

    if (project.latitude === null || project.longitude === null) {
      return NextResponse.json(
        {
          error: pick(lang, 'لا تتوفر إحداثيات (خط العرض/الطول) لهذا المشروع', 'No coordinates (latitude/longitude) are available for this project'),
          projectId: project.id,
        },
        { status: 422 },
      )
    }

    const weather = await fetchLiveWeather(project.latitude, project.longitude)

    if (!weather) {
      return NextResponse.json(
        {
          error: pick(lang, 'تعذّر جلب بيانات الطقس المباشرة حاليًا', 'Live weather data could not be fetched right now'),
          projectId: project.id,
        },
        { status: 502 },
      )
    }

    return NextResponse.json({
      projectId: project.id,
      projectCode: project.code,
      coordinates: { latitude: project.latitude, longitude: project.longitude },
      weather,
    })
  } catch (error) {
    console.error('Live weather API error:', error)
    return NextResponse.json({ error: pick(lang, 'حدث خطأ أثناء جلب بيانات الطقس', 'An error occurred while fetching weather data') }, { status: 500 })
  }
}
