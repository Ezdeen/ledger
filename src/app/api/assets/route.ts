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
    if (status) where.status = status

    const assets = await db.asset.findMany({
      where,
      include: {
        solarProfile: true,
        site: { select: { name: true, nameAr: true, city: true } },
        project: {
          select: {
            name: true,
            nameAr: true,
            code: true,
            inverterType: true,
            iotDataFrequency: true,
            projectType: true,
            commissionedAt: true,
          },
        },
        devices: { select: { id: true, name: true, status: true, lastSeenAt: true, createdAt: true, serialNumber: true } },
        _count: { select: { readings: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    const allDeviceIds = assets.flatMap((a) => a.devices.map((d) => d.id))
    const latestReadingMap = await getLatestDeviceReadingMap(allDeviceIds)
    const now = Date.now()

    return NextResponse.json({
      assets: assets.map((a) => ({
        id: a.id,
        name: a.name,
        assetType: a.assetType,
        status: a.status,
        project: a.project,
        site: a.site,
        solarProfile: a.solarProfile,
        devices: a.devices.map((d) => {
          const connectivity = evaluateDeviceConnectivity({
            status: d.status,
            lastSeenAt: d.lastSeenAt,
            latestReadingAt: latestReadingMap.get(d.id) || null,
            iotDataFrequency: a.project.iotDataFrequency,
            projectType: a.project.projectType,
            createdAt: d.createdAt,
            commissionedAt: a.project.commissionedAt,
            now,
          })
          return {
            id: d.id,
            name: d.name,
            status: connectivity.state,
            lastSeenAt: connectivity.lastSignalAt,
            serialNumber: d.serialNumber,
          }
        }),
        readingsCount: a._count.readings,
        createdAt: a.createdAt,
        capacityKwp: a.solarProfile?.capacityKwp,
        technology: a.solarProfile?.technology,
        moduleEfficiency: a.solarProfile?.moduleEfficiency,
        tiltDegrees: a.solarProfile?.tiltDegrees,
        azimuthDegrees: a.solarProfile?.azimuthDegrees,
      })),
      total: assets.length,
    })
  } catch (error) {
    console.error('Assets API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
