const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

const STALE_AFTER_MS = 6 * HOUR_MS
const SOLAR_PROJECT_TYPES = new Set(['grid_tied', 'hybrid', 'off_grid'])
const INACTIVE_STATUSES = new Set(['offline', 'disabled', 'decommissioned', 'maintenance'])

export type DeviceConnectivityState = 'connected' | 'stale' | 'offline'

export interface DeviceScheduleThresholds {
  expectedIntervalMs: number
  connectedGraceMs: number
  offlineAfterMs: number
}

export interface DeviceConnectivityContext {
  status?: string | null
  lastSeenAt?: Date | string | null
  latestReadingAt?: Date | string | null
  iotDataFrequency?: string | null
  projectType?: string | null
  createdAt?: Date | string | null
  commissionedAt?: Date | string | null
  now?: number
}

export interface DeviceConnectivityEvaluation {
  state: DeviceConnectivityState
  lastSignalAt: Date | null
  hasSignal: boolean
  isInterrupted: boolean
  thresholds: DeviceScheduleThresholds
}

function toTimestampMs(value?: Date | string | null): number {
  if (!value) return 0
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime()
  return Number.isFinite(ms) ? ms : 0
}

export function getScheduleThresholds(
  iotDataFrequency?: string | null,
  projectType?: string | null,
): DeviceScheduleThresholds {
  const freq = (iotDataFrequency || '').trim().toLowerCase()
  const isSolar = Boolean(projectType && SOLAR_PROJECT_TYPES.has(projectType.trim().toLowerCase()))

  if (freq === 'realtime' || freq === '5min') {
    return {
      expectedIntervalMs: 5 * MINUTE_MS,
      connectedGraceMs: 2 * HOUR_MS,
      offlineAfterMs: 6 * HOUR_MS,
    }
  }

  if (freq === 'hourly') {
    if (isSolar) {
      // Solar inverters pause overnight (~13-15h); avoid false offline alerts between sunset and sunrise
      return {
        expectedIntervalMs: HOUR_MS,
        connectedGraceMs: 18 * HOUR_MS,
        offlineAfterMs: 28 * HOUR_MS,
      }
    }
    return {
      expectedIntervalMs: HOUR_MS,
      connectedGraceMs: 3 * HOUR_MS,
      offlineAfterMs: 12 * HOUR_MS,
    }
  }

  if (freq === 'weekly') {
    return {
      expectedIntervalMs: 7 * DAY_MS,
      connectedGraceMs: 8 * DAY_MS,
      offlineAfterMs: 14 * DAY_MS,
    }
  }

  // Default / 'daily': scheduled 24h cycle with 4h grace for cron jitter/timezone alignment,
  // and offline only after missing 2 consecutive scheduled cycles (48h).
  return {
    expectedIntervalMs: DAY_MS,
    connectedGraceMs: 28 * HOUR_MS,
    offlineAfterMs: 48 * HOUR_MS,
  }
}

export function evaluateDeviceConnectivity(
  context: DeviceConnectivityContext,
): DeviceConnectivityEvaluation {
  const now = context.now ?? Date.now()
  const normalizedStatus = (context.status || '').trim().toLowerCase()
  const thresholds = getScheduleThresholds(context.iotDataFrequency, context.projectType)

  const lastSeenMs = toTimestampMs(context.lastSeenAt)
  const latestReadingMs = toTimestampMs(context.latestReadingAt)
  const lastSignalMs = Math.max(lastSeenMs, latestReadingMs)
  const lastSignalAt = lastSignalMs > 0 ? new Date(lastSignalMs) : null
  const hasSignal = lastSignalMs > 0

  if (INACTIVE_STATUSES.has(normalizedStatus)) {
    return {
      state: 'offline',
      lastSignalAt,
      hasSignal,
      isInterrupted: true,
      thresholds,
    }
  }

  if (hasSignal) {
    const ageMs = Math.max(0, now - lastSignalMs)
    if (ageMs <= thresholds.connectedGraceMs) {
      return {
        state: 'connected',
        lastSignalAt,
        hasSignal: true,
        isInterrupted: false,
        thresholds,
      }
    }
    if (ageMs <= thresholds.offlineAfterMs) {
      return {
        state: 'stale',
        lastSignalAt,
        hasSignal: true,
        isInterrupted: false,
        thresholds,
      }
    }
    return {
      state: 'offline',
      lastSignalAt,
      hasSignal: true,
      isInterrupted: true,
      thresholds,
    }
  }

  // No telemetry signal recorded yet: respect explicit 'stale', otherwise check
  // whether the device has exceeded its first scheduled reporting window since registration.
  if (normalizedStatus === 'stale') {
    return {
      state: 'stale',
      lastSignalAt: null,
      hasSignal: false,
      isInterrupted: false,
      thresholds,
    }
  }

  const baselineMs = Math.max(
    toTimestampMs(context.createdAt),
    toTimestampMs(context.commissionedAt),
  )

  if (baselineMs > 0 && now - baselineMs > thresholds.offlineAfterMs && normalizedStatus !== 'connected') {
    return {
      state: 'offline',
      lastSignalAt: null,
      hasSignal: false,
      isInterrupted: true,
      thresholds,
    }
  }

  if (
    normalizedStatus === 'connected' ||
    normalizedStatus === 'registered' ||
    normalizedStatus === 'active' ||
    normalizedStatus === 'online' ||
    normalizedStatus === ''
  ) {
    return {
      state: 'connected',
      lastSignalAt: null,
      hasSignal: false,
      isInterrupted: false,
      thresholds,
    }
  }

  return {
    state: 'connected',
    lastSignalAt: null,
    hasSignal: false,
    isInterrupted: false,
    thresholds,
  }
}

export function getDeviceConnectivityState(
  statusOrContext: string | null | undefined | DeviceConnectivityContext,
  lastSeenAt?: Date | string | null,
  now = Date.now(),
): DeviceConnectivityState {
  if (statusOrContext && typeof statusOrContext === 'object') {
    return evaluateDeviceConnectivity(statusOrContext).state
  }

  const normalizedStatus = (statusOrContext || '').trim().toLowerCase()
  const lastSeenMs = toTimestampMs(lastSeenAt)

  if (INACTIVE_STATUSES.has(normalizedStatus)) {
    return 'offline'
  }

  if (normalizedStatus === 'stale' || (lastSeenMs > 0 && now - lastSeenMs > STALE_AFTER_MS)) {
    return 'stale'
  }

  if (
    normalizedStatus === 'connected' ||
    normalizedStatus === 'registered' ||
    normalizedStatus === 'active' ||
    normalizedStatus === 'online'
  ) {
    return 'connected'
  }

  return 'connected'
}
