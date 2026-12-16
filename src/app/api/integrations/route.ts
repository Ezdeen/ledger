import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAuth, projectScopeFilter } from '@/lib/authorization'
import { evaluateDeviceConnectivity } from '@/lib/device-status'
import { getLatestDeviceReadingMap } from '@/lib/device-connectivity'

// GET /api/integrations — Safe status of all integrations (no secrets exposed)
export async function GET() {
  try {
    const auth = await requireAuth()
    if (!auth.authorized) return auth.response

    // عزل المنظمات: إحصاءات التقارير والأجهزة والتوثيق كانت عامة لكل المنظمات (وتكشف عنوان
    // آخر تقرير لمنظمة أخرى). نقيّدها بمشاريع المنظمة (ومشاريع المدير فقط لدور project_manager).
    if (!auth.user.organizationId) {
      return NextResponse.json({ error: 'ليس لديك صلاحية للقيام بهذا الإجراء' }, { status: 403 })
    }
    const projectScope = { project: { organizationId: auth.user.organizationId, ...projectScopeFilter(auth.user) } }

    // === Hedera ===
    const hederaRow = await db.integrationConfig.findUnique({ where: { name: 'hedera' } })
    const hederaCfg = hederaRow?.config ? JSON.parse(hederaRow.config) : {}

    // Prefer database config; fall back to env vars for manual/advanced setups
    const hederaNetwork = hederaCfg.network || process.env.HEDERA_NETWORK || 'simulation'
    const hederaAccountId = hederaCfg.accountId || process.env.HEDERA_OPERATOR_ID || ''
    const hederaHasKey = !!(hederaRow?.encryptedSecret) || !!process.env.HEDERA_OPERATOR_KEY
    const hederaTopicId = hederaCfg.topicId || process.env.HEDERA_TOPIC_ID || ''
    const hederaIsActive = hederaRow?.isActive ?? false

    const isSimulation = hederaNetwork === 'simulation'
    const isConfigured = hederaIsActive && !!(hederaAccountId && hederaHasKey)
    const hederaMode = isSimulation ? 'simulation' : (isConfigured ? 'live' : 'needs_setup')

    // Fetch latest attestation from DB
    const lastAttestation = await db.attestationBatch.findFirst({
      where: { status: { in: ['confirmed', 'submitted'] }, ...projectScope },
      orderBy: { createdAt: 'desc' },
      select: {
        hederaTransactionId: true,
        consensusTimestamp: true,
        status: true,
        confirmedAt: true,
        itemCount: true,
      },
    })

    const attestationCount = await db.attestationBatch.count({
      where: { status: { in: ['confirmed', 'submitted'] }, ...projectScope },
    })

    // Mask account ID (show last 4 chars only)
    const maskedOperatorId = hederaAccountId
      ? `****${hederaAccountId.slice(-4)}`
      : null

    const hedera = {
      status: hederaMode === 'live' ? 'connected' : hederaMode === 'simulation' ? 'simulation' : 'needs_setup',
      network: hederaNetwork,
      mode: hederaMode,
      isProductionEvidence: hederaMode === 'live',
      topicId: hederaTopicId || null,
      maskedOperatorId,
      operatorKeyConfigured: hederaHasKey,
      lastTestedAt: hederaRow?.lastTestedAt?.toISOString() || null,
      lastTestResult: hederaRow?.lastTestResult || null,
      lastTransactionId: lastAttestation?.hederaTransactionId || null,
      lastConsensusTimestamp: lastAttestation?.consensusTimestamp || null,
      lastConfirmedAt: lastAttestation?.confirmedAt?.toISOString() || null,
      totalAttestations: attestationCount,
      warning: isSimulation
        ? 'هذا الوضع محاكاة (simulation) وليس دليلاً إنتاجيًا. أضف بيانات حساب Hedera الحقيقية من قسم التكاملات → إدارة الإعدادات، واختر شبكة testnet أو mainnet.'
        : !isConfigured
        ? 'التكامل غير مفعّل بعد. أضف Account ID والمفتاح الخاص من قسم التكاملات → إدارة الإعدادات.'
        : null,
    }

    // === Open-Meteo (Weather) ===
    const weatherSource = await db.weatherSource.findFirst({
      where: { name: 'Open-Meteo' },
      select: { name: true, apiUrl: true, isActive: true, lastSyncAt: true },
    })

    const weatherObsCount = await db.weatherObservation.count()

    const openMeteo = {
      status: 'available',
      name: 'Open-Meteo',
      description: 'يستخدم لجلب بيانات الطقس والإشعاع الشمسي وحساب الأداء المتوقع (Expected Yield) و Performance Ratio',
      apiUrl: weatherSource?.apiUrl || 'https://api.open-meteo.com/v1/forecast',
      isActive: weatherSource?.isActive ?? true,
      lastSyncAt: weatherSource?.lastSyncAt?.toISOString() || null,
      totalObservations: weatherObsCount,
      requiresApiKey: false,
    }

    // === Reports ===
    const publishedReports = await db.report.count({ where: { status: 'published', ...projectScope } })
    const approvedReports = await db.report.count({ where: { status: 'approved', ...projectScope } })
    const draftReports = await db.report.count({ where: { status: 'draft', ...projectScope } })
    const lastReport = await db.report.findFirst({
      where: { status: { in: ['published', 'approved'] }, ...projectScope },
      orderBy: { createdAt: 'desc' },
      select: { title: true, status: true, createdAt: true },
    })

    const reports = {
      status: 'active',
      formats: ['PDF', 'CSV', 'HTML'],
      pdfEnabled: true,
      csvEnabled: true,
      htmlEnabled: true,
      publishedCount: publishedReports,
      approvedCount: approvedReports,
      draftCount: draftReports,
      lastReportTitle: lastReport?.title || null,
      lastReportStatus: lastReport?.status || null,
      lastReportDate: lastReport?.createdAt?.toISOString() || null,
      description: 'تصدير الأثر البيئي والمالي والأداء بصيغ متعددة مع رسوم بيانية',
    }

    // === Devices / IoT ===
    const deviceRows = await db.device.findMany({
      where: projectScope,
      select: {
        id: true,
        status: true,
        lastSeenAt: true,
        createdAt: true,
        protocol: true,
        project: {
          select: {
            iotDataFrequency: true,
            projectType: true,
            commissionedAt: true,
          },
        },
      },
    })
    const latestReadingMap = await getLatestDeviceReadingMap(deviceRows.map((d) => d.id))
    const nowMs = Date.now()
    const deviceEvaluations = deviceRows.map((d) => ({
      rawStatus: d.status,
      eval: evaluateDeviceConnectivity({
        status: d.status,
        lastSeenAt: d.lastSeenAt,
        latestReadingAt: latestReadingMap.get(d.id) || null,
        iotDataFrequency: d.project.iotDataFrequency,
        projectType: d.project.projectType,
        createdAt: d.createdAt,
        commissionedAt: d.project.commissionedAt,
        now: nowMs,
      }),
    }))

    const totalDevices = deviceRows.length
    const connectedDevices = deviceEvaluations.filter((item) => item.eval.state === 'connected').length
    const staleDevices = deviceEvaluations.filter((item) => item.eval.state === 'stale').length
    const registeredDevices = deviceEvaluations.filter(
      (item) => item.rawStatus === 'registered' && !item.eval.hasSignal,
    ).length
    const offlineDevices = deviceEvaluations.filter((item) => item.eval.state === 'offline').length

    const devices = {
      status: totalDevices > 0 ? 'active' : 'needs_setup',
      totalDevices,
      connectedDevices,
      staleDevices,
      registeredDevices,
      offlineDevices,
      supportedProtocols: Array.from(new Set(deviceRows.map((p) => p.protocol).filter(Boolean))),
      description: 'ربط الإنفرترات والعدادات وبوابات IoT عبر بروتوكولات متعددة',
    }

    // === Notifications ===
    const notifications = {
      status: 'internal',
      channels: {
        inApp: { enabled: true, label: 'داخل التطبيق' },
        email: { enabled: false, label: 'البريد الإلكتروني' },
        sms: { enabled: false, label: 'SMS' },
        whatsapp: { enabled: false, label: 'WhatsApp' },
      },
      description: 'الإشعارات الداخلية مفعّلة. البريد و SMS و WhatsApp مستقبلية.',
    }

    // === Payments & Subscriptions ===
    const payments = {
      status: 'not_enabled',
      stripeEnabled: false,
      checkoutEnabled: false,
      description: 'مطلوب لتحويل المنصة إلى SaaS تجاري. يحتاج تكامل Stripe أو بوابة دفع.',
    }

    // === البيانات الفضائية: NASA POWER / Google Earth Engine / CAMS / CDSE ===
    const [nasaPowerCfg, geeCfg, camsCfg, cdseCfg] = await Promise.all([
      db.integrationConfig.findUnique({ where: { name: 'space_nasa_power' } }),
      db.integrationConfig.findUnique({ where: { name: 'space_gee' } }),
      db.integrationConfig.findUnique({ where: { name: 'space_cams' } }),
      db.integrationConfig.findUnique({ where: { name: 'space_cdse' } }),
    ])
    const [nasaPowerSrc, geeSrc, camsSrc, cdseSrc] = await Promise.all([
      db.spaceDataSource.findUnique({ where: { key: 'space_nasa_power' } }),
      db.spaceDataSource.findUnique({ where: { key: 'space_gee' } }),
      db.spaceDataSource.findUnique({ where: { key: 'space_cams' } }),
      db.spaceDataSource.findUnique({ where: { key: 'space_cdse' } }),
    ])
    const spaceObservationsCount = await db.spaceDataObservation.count()
    const lastSyncRun = await db.spaceDataSyncRun.findFirst({ orderBy: { startedAt: 'desc' } })

    const nasaPowerActive = nasaPowerCfg ? nasaPowerCfg.isActive : true // مجاني بدون مفتاح، مفعّل افتراضيًا
    const geeActive = !!(geeCfg?.isActive && geeCfg?.encryptedSecret)
    const camsActive = !!(camsCfg?.isActive && camsCfg?.config && JSON.parse(camsCfg.config)?.username)
    const cdseActive = !!(cdseCfg?.isActive && cdseCfg?.config && JSON.parse(cdseCfg.config)?.clientId && cdseCfg?.encryptedSecret)

    const spaceData = {
      status: (nasaPowerActive || geeActive || camsActive || cdseActive) ? 'active' : 'needs_setup',
      description: 'بيانات فضائية من NASA POWER وCAMS وCopernicus Data Space Ecosystem (وGoogle Earth Engine اختياريًا)، مرتبطة بإحداثيات كل مشروع',
      totalObservations: spaceObservationsCount,
      lastSyncAt: lastSyncRun?.startedAt?.toISOString() || null,
      lastSyncStatus: lastSyncRun?.status || null,
      schedule: ['10:55', '15:55', '17:50'],
      sources: {
        nasaPower: {
          label: 'NASA POWER',
          status: nasaPowerActive ? 'connected' : 'needs_setup',
          requiresApiKey: false,
          lastSyncAt: nasaPowerSrc?.lastSyncAt?.toISOString() || null,
        },
        gee: {
          label: 'Google Earth Engine',
          status: geeActive ? 'connected' : 'needs_setup',
          requiresApiKey: true,
          lastSyncAt: geeSrc?.lastSyncAt?.toISOString() || null,
        },
        cams: {
          label: 'CAMS (Copernicus)',
          status: camsActive ? 'connected' : 'needs_setup',
          requiresApiKey: false, // يتطلب بريدًا إلكترونيًا مسجَّلاً فقط، وليس مفتاح API
          lastSyncAt: camsSrc?.lastSyncAt?.toISOString() || null,
        },
        cdse: {
          label: 'Copernicus Data Space Ecosystem',
          status: cdseActive ? 'connected' : 'needs_setup',
          requiresApiKey: true,
          lastSyncAt: cdseSrc?.lastSyncAt?.toISOString() || null,
        },
      },
    }

    // === Summary KPIs ===
    const allIntegrations = [hedera, openMeteo, reports, devices, notifications, payments, spaceData]
    const summary = {
      total: allIntegrations.length,
      connected: allIntegrations.filter((i) => i.status === 'connected' || i.status === 'active' || i.status === 'available').length,
      needsSetup: allIntegrations.filter((i) => i.status === 'needs_setup').length,
      notEnabled: allIntegrations.filter((i) => i.status === 'not_enabled' || i.status === 'internal').length,
      simulation: allIntegrations.filter((i) => i.status === 'simulation').length,
    }

    return NextResponse.json({
      hedera,
      openMeteo,
      reports,
      devices,
      notifications,
      payments,
      spaceData,
      summary,
    })
  } catch (error) {
    console.error('Integrations API error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
