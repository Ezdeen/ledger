import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission } from '@/lib/authorization'
import { localeFromRequest, pick } from '@/lib/i18n'

// GET /api/space-data/inverter-snapshots
// لقطات Open-Meteo (طقس + إشعاع) التي سُحبت تلقائيًا عند وصول قراءات الإنفرتر.
// Query params:
//   projectId           — تصفية حسب مشروع
//   dateFrom / dateTo   — نطاق تاريخ السحب fetchedAt (ISO date)
//   status              — success | failed (افتراضي: الكل)
//   page, pageSize
export async function GET(request: NextRequest) {
  const lang = localeFromRequest(request)
  try {
    const auth = await requirePermission('reading:read')
    if (!auth.authorized) return auth.response
    const user = auth.user

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get('projectId') || undefined
    const dateFrom = searchParams.get('dateFrom')
    const dateTo = searchParams.get('dateTo')
    const status = searchParams.get('status')
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '15', 10) || 15))

    // عزل البيانات: ضمن مؤسسة المستخدم، وproject_manager محصور بمشاريعه (نفس نمط /api/space-data)
    const projectScope: any = { organizationId: user.organizationId }
    if (user.role === 'project_manager') projectScope.managerId = user.userId

    const where: any = {
      project: projectScope,
      ...(projectId ? { projectId } : {}),
      ...(status === 'success' || status === 'failed' ? { status } : {}),
      ...(dateFrom || dateTo
        ? {
            fetchedAt: {
              ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
              ...(dateTo ? { lte: new Date(dateTo + 'T23:59:59.999Z') } : {}),
            },
          }
        : {}),
    }

    const [total, rows, failedCount] = await Promise.all([
      db.inverterWeatherSnapshot.count({ where }),
      db.inverterWeatherSnapshot.findMany({
        where,
        orderBy: { fetchedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          projectId: true,
          projectName: true,
          triggerReadingId: true,
          triggerMeasuredAt: true,
          fetchedAt: true,
          observedAt: true,
          status: true,
          errorMessage: true,
          temperatureC: true,
          humidityPct: true,
          cloudCoverPct: true,
          precipitationMm: true,
          windSpeedMs: true,
          ghiWm2: true,
          dniWm2: true,
          difWm2: true,
        },
      }),
      db.inverterWeatherSnapshot.count({ where: { ...where, status: 'failed' } }),
    ])

    return NextResponse.json({
      data: rows,
      summary: { total, failed: failedCount, success: total - failedCount },
      pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    })
  } catch (error: any) {
    console.error('Inverter snapshots GET error:', error)
    return NextResponse.json({ error: pick(lang, 'تعذر تحميل لقطات الطقس', 'Could not load the weather snapshots') }, { status: 500 })
  }
}
