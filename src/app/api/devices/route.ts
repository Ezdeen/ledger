import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { projectScopeFilter, requirePermission } from '@/lib/authorization'
import { evaluateDeviceConnectivity } from '@/lib/device-status'
import { getLatestDeviceReadingMap } from '@/lib/device-connectivity'

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission('project:read')
    if (!auth.authorized) return auth.response

    if (!auth.user.organizationId) {
      return NextResponse.json({ error: 'ليس لديك صلاحية للقيام بهذا الإجراء' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get('projectId')
    const status = searchParams.get('status')

    const where: Record<string, unknown> = {
      project: {
        organizationId: auth.user.organizationId,
        ...projectScopeFilter(auth.user),
      },
    }
    if (projectId) where.projectId = projectId

    const devices = await db.device.findMany({
      where,
      include: {
        project: {
          select: {
            name: true,
            nameAr: true,
            code: true,
            iotDataFrequency: true,
            projectType: true,
            commissionedAt: true,
          },
        },
        site: { select: { name: true, nameAr: true, city: true } },
        asset: { select: { name: true } },
        _count: { select: { readings: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    const latestReadingMap = await getLatestDeviceReadingMap(devices.map((d) => d.id))
    const now = Date.now()
    const mapped = devices.map((d) => {
      const connectivity = evaluateDeviceConnectivity({
        status: d.status,
        lastSeenAt: d.lastSeenAt,
        latestReadingAt: latestReadingMap.get(d.id) || null,
        iotDataFrequency: d.project.iotDataFrequency,
        projectType: d.project.projectType,
        createdAt: d.createdAt,
        commissionedAt: d.project.commissionedAt,
        now,
      })
      const lastSeenMs = connectivity.lastSignalAt ? connectivity.lastSignalAt.getTime() : 0
      return {
        id: d.id,
        name: d.name,
        manufacturer: d.manufacturer,
        model: d.model,
        serialNumber: d.serialNumber,
        protocol: d.protocol,
        status: connectivity.state,
        rawStatus: d.status,
        lastSeenAt: connectivity.lastSignalAt,
        firmwareVersion: d.firmwareVersion,
        project: {
          name: d.project.name,
          nameAr: d.project.nameAr,
          code: d.project.code,
          iotDataFrequency: d.project.iotDataFrequency,
          projectType: d.project.projectType,
        },
        site: d.site,
        asset: d.asset,
        readingsCount: d._count.readings,
        minutesSinceLastSeen: connectivity.lastSignalAt ? Math.floor((now - lastSeenMs) / 60000) : null,
      }
    })

    const normalizedFilter = (status || '').trim().toLowerCase()
    const result = normalizedFilter
      ? mapped.filter((d) => d.status === normalizedFilter || d.rawStatus.toLowerCase() === normalizedFilter)
      : mapped

    return NextResponse.json({ devices: result, total: result.length })
  } catch (error) {
    console.error('Devices API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
