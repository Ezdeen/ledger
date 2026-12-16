import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requirePermission, projectScopeFilter } from '@/lib/authorization'
import {
  normalizeReportType,
  parseReportCustomConfig,
  sanitizeReportCustomConfig,
} from '@/lib/report-profiles'

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission('project:read')
    if (!auth.authorized) return auth.response

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get('projectId')
    const status = searchParams.get('status')

    // عزل المنظمات: كان الاستعلام بلا أي تقييد فيعيد تقارير كل المنظمات.
    // يُدمج الفلتر دائماً مع شرط المنظمة (ومع مشاريع المدير فقط لدور project_manager).
    if (!auth.user.organizationId) {
      return NextResponse.json({ error: 'ليس لديك صلاحية للقيام بهذا الإجراء' }, { status: 403 })
    }
    const where: any = {
      project: { organizationId: auth.user.organizationId, ...projectScopeFilter(auth.user) },
    }
    if (projectId) where.projectId = projectId
    if (status) where.status = status

    const rows = await db.report.findMany({
      where,
      include: { project: { select: { name: true, nameAr: true, code: true } } },
      orderBy: { createdAt: 'desc' },
    })

    const reports = rows.map((r) => ({
      ...r,
      customConfig: parseReportCustomConfig(r.reportType, r.data),
    }))

    return NextResponse.json({ reports, total: reports.length })
  } catch (error) {
    console.error('Reports API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePermission('report:create')
    if (!auth.authorized) return auth.response

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'بيانات التقرير غير صالحة' }, { status: 400 })
    }

    const { projectId, title, reportType, periodStart, periodEnd, summary, customConfig } = body

    if (
      typeof projectId !== 'string' ||
      typeof title !== 'string' ||
      !title.trim() ||
      typeof periodStart !== 'string' ||
      typeof periodEnd !== 'string'
    ) {
      return NextResponse.json({ error: 'المشروع والعنوان والفترة مطلوبة' }, { status: 400 })
    }

    const start = new Date(periodStart)
    const end = new Date(periodEnd)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
      return NextResponse.json({ error: 'الفترة الزمنية غير صالحة' }, { status: 400 })
    }

    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { organizationId: true },
    })

    if (!project) {
      return NextResponse.json({ error: 'المشروع غير موجود' }, { status: 404 })
    }
    if (project.organizationId !== auth.user.organizationId) {
      return NextResponse.json({ error: 'لا يمكنك إنشاء تقرير لهذا المشروع' }, { status: 403 })
    }

    const normalizedType = normalizeReportType(typeof reportType === 'string' ? reportType : 'comprehensive')
    const sanitizedConfig = sanitizeReportCustomConfig(normalizedType, customConfig)

    const report = await db.report.create({
      data: {
        projectId,
        title: title.trim(),
        reportType: normalizedType,
        status: 'draft',
        periodStart: start,
        periodEnd: end,
        summary: typeof summary === 'string' && summary.trim() ? summary.trim() : null,
        data: JSON.stringify(sanitizedConfig),
        version: 1,
      },
      include: { project: { select: { name: true, nameAr: true, code: true } } },
    })

    return NextResponse.json(
      { ...report, customConfig: parseReportCustomConfig(report.reportType, report.data) },
      { status: 201 },
    )
  } catch (error) {
    console.error('Create report error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
