-- Soft delete de vehículos: un vehículo con historial de reservas no se borra,
-- se marca con deleted_at y deja de aparecer en el catálogo y en el panel.
ALTER TABLE "vehicles" ADD COLUMN "deleted_at" TIMESTAMPTZ(6);

-- La placa solo es única entre los vehículos que no se eliminaron, para poder
-- volver a registrar la placa de un vehículo eliminado.
DROP INDEX "vehicles_plate_key";
CREATE UNIQUE INDEX "vehicles_plate_activa_key" ON "vehicles"("plate") WHERE "deleted_at" IS NULL;
