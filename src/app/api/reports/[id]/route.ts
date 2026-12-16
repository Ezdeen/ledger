import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireReportAccess } from '@/lib/authorization'
import {
  normalizeReportType,
  parseReportCustomConfig,
  sanitizeReportCustomConfig,
} from '@/lib/report-profiles'

interface Params {
  params: Promise<{ id: string }>
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const auth = await requireReportAccess(id, 'report:create')
    if (!auth.authorized) return auth.response

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'بيانات التحديث غير صالحة' }, { status: 400 })
    }

    const existing = await db.report.findUnique({
      where: { id },
      select: {
        id: true,
        projectId: true,
        title: true,
        reportType: true,
        periodStart: true,
        periodEnd: true,
        summary: true,
        data: true,
        version: true,
      },
    })

    if (!existing) {
      return NextResponse.json({ error: 'التقرير غير موجود' }, { status: 404 })
    }

    const nextType =
      typeof body.reportType === 'string'
        ? normalizeReportType(body.reportType)
        : normalizeReportType(existing.reportType)

    const nextTitle =
      typeof body.title === 'string' && body.title.trim() ? body.title.trim() : existing.title

    const nextStart =
      typeof body.periodStart === 'string' ? new Date(body.periodStart) : existing.periodStart
    const nextEnd =
      typeof body.periodEnd === 'string' ? new Date(body.periodEnd) : existing.periodEnd

    if (Number.isNaN(nextStart.getTime()) || Number.isNaN(nextEnd.getTime()) || nextStart > nextEnd) {
      return NextResponse.json({ error: 'الفترة الزمنية غير صالحة' }, { status: 400 })
    }

    const nextSummary =
      body.summary === null
        ? null
        : typeof body.summary === 'string'
          ? body.summary.trim() || null
          : existing.summary

    let nextConfigRaw = body.customConfig
    if (nextConfigRaw === undefined && existing.data) {
      try {
        nextConfigRaw = JSON.parse(existing.data)
      } catch {
        nextConfigRaw = undefined
      }
    }
    const sanitizedConfig = sanitizeReportCustomConfig(nextType, nextConfigRaw)

    const updated = await db.report.update({
      where: { id },
      data: {
        title: nextTitle,
        reportType: nextType,
        periodStart: nextStart,
        periodEnd: nextEnd,
        summary: nextSummary,
        data: JSON.stringify(sanitizedConfig),
        version: (existing.version || 1) + 1,
      },
      include: { project: { select: { name: true, nameAr: true, code: true } } },
    })

    return NextResponse.json({
      ...updated,
      customConfig: parseReportCustomConfig(updated.reportType, updated.data),
    })
  } catch (error) {
    console.error('Failed to update report:', error)
    return NextResponse.json({ error: 'حدث خطأ أثناء تحديث التقرير' }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const auth = await requireReportAccess(id, 'report:delete')
    if (!auth.authorized) return auth.response

    await db.report.delete({ where: { id } })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete report:', error)
    return NextResponse.json({ error: 'حدث خطأ أثناء حذف التقرير' }, { status: 500 })
  }
}
