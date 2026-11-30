import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createMockPrisma(): PrismaClient {
  console.warn('[AI Studio] Database not connected — using mock')
  const noOpModel = new Proxy(
    {
      findMany: async () => [],
      findFirst: async () => null,
      findFirstOrThrow: async () => ({}),
      findUnique: async () => null,
      findUniqueOrThrow: async () => ({}),
      count: async () => 0,
      aggregate: async () => ({ _sum: {}, _avg: {}, _min: {}, _max: {}, _count: 0 }),
      groupBy: async () => [],
      create: async (d: { data?: unknown }) => d?.data ?? {},
      createMany: async () => ({ count: 0 }),
      update: async (d: { data?: unknown }) => d?.data ?? {},
      updateMany: async () => ({ count: 0 }),
      upsert: async (d: { create?: unknown }) => d?.create ?? {},
      delete: async () => ({}),
      deleteMany: async () => ({ count: 0 }),
    },
    {
      get(target, prop) {
        if (prop in target) return target[prop as keyof typeof target]
        return async () => null
      },
    },
  )

  const proxy: unknown = new Proxy(
    {
      $connect: async () => {},
      $disconnect: async () => {},
      $queryRaw: async () => [],
      $queryRawUnsafe: async () => [],
      $executeRaw: async () => 0,
      $executeRawUnsafe: async () => 0,
      $transaction: async (fnOrOps: unknown) => {
        if (typeof fnOrOps === 'function') {
          return (fnOrOps as (tx: unknown) => unknown)(proxy)
        }
        if (Array.isArray(fnOrOps)) {
          return Promise.all(fnOrOps)
        }
        return []
      },
    },
    {
      get(target, prop) {
        if (prop in target) return target[prop as keyof typeof target]
        return noOpModel
      },
    },
  )

  return proxy as PrismaClient
}

function initPrisma(): PrismaClient {
  if (!process.env.DATABASE_URL) {
    return createMockPrisma()
  }
  try {
    return new PrismaClient({
      log: process.env.NODE_ENV === 'production' ? ['error', 'warn'] : ['query', 'error', 'warn'],
    })
  } catch {
    return createMockPrisma()
  }
}

// PRIORITY 8: Disable query logging in production for performance
export const db: PrismaClient = globalForPrisma.prisma ?? initPrisma()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db