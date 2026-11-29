-- ============================================================================
-- جدول لقطات Open-Meteo المُطلَقة بقراءات الإنفرتر: "InverterWeatherSnapshot"
-- نفس محتوى prisma/migrations/20261129100000_inverter_weather_snapshot/migration.sql
-- للتشغيل اليدوي على PostgreSQL (إن لم تستخدم prisma migrate deploy).
-- ============================================================================
BEGIN;

-- CreateTable
CREATE TABLE "InverterWeatherSnapshot" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "projectName" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "triggerReadingId" TEXT,
    "triggerDeviceId" TEXT,
    "triggerMeasuredAt" TIMESTAMP(3),
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "observedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'success',
    "errorMessage" TEXT,
    "temperatureC" DOUBLE PRECISION,
    "humidityPct" DOUBLE PRECISION,
    "cloudCoverPct" DOUBLE PRECISION,
    "precipitationMm" DOUBLE PRECISION,
    "windSpeedMs" DOUBLE PRECISION,
    "ghiWm2" DOUBLE PRECISION,
    "dniWm2" DOUBLE PRECISION,
    "difWm2" DOUBLE PRECISION,
    "directRadiationWm2" DOUBLE PRECISION,
    "isDay" BOOLEAN,
    "weatherCode" INTEGER,
    "elevationM" DOUBLE PRECISION,
    "apiLatitude" DOUBLE PRECISION,
    "apiLongitude" DOUBLE PRECISION,
    "rawPayload" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InverterWeatherSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InverterWeatherSnapshot_projectId_fetchedAt_idx" ON "InverterWeatherSnapshot"("projectId", "fetchedAt");

-- CreateIndex
CREATE INDEX "InverterWeatherSnapshot_triggerReadingId_idx" ON "InverterWeatherSnapshot"("triggerReadingId");

-- AddForeignKey
ALTER TABLE "InverterWeatherSnapshot" ADD CONSTRAINT "InverterWeatherSnapshot_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InverterWeatherSnapshot" ADD CONSTRAINT "InverterWeatherSnapshot_triggerReadingId_fkey" FOREIGN KEY ("triggerReadingId") REFERENCES "EnergyReading"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;

-- ----------------------- استعلام تحقق بعد التشغيل ----------------------------
-- SELECT "projectName","fetchedAt","observedAt","status","temperatureC","ghiWm2","dniWm2","errorMessage"
-- FROM "InverterWeatherSnapshot" ORDER BY "fetchedAt" DESC LIMIT 20;

-- ------------------------------ تراجع (Rollback) ----------------------------
-- DROP TABLE "InverterWeatherSnapshot";
