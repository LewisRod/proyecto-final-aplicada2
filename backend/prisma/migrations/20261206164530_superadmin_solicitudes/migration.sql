-- CreateEnum
CREATE TYPE "estado_solicitud" AS ENUM ('pendiente', 'aprobada', 'rechazada');

-- AlterEnum
ALTER TYPE "rol" ADD VALUE 'superadmin';

-- CreateTable
CREATE TABLE "solicitudes_admin" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "nombre_negocio" TEXT NOT NULL,
    "telefono" TEXT,
    "mensaje" TEXT,
    "estado" "estado_solicitud" NOT NULL DEFAULT 'pendiente',
    "motivo_rechazo" TEXT,
    "revisado_por" UUID,
    "revisado_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "solicitudes_admin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "solicitudes_admin_usuario_id_idx" ON "solicitudes_admin"("usuario_id");

-- CreateIndex
CREATE INDEX "solicitudes_admin_estado_idx" ON "solicitudes_admin"("estado");

-- AddForeignKey
ALTER TABLE "solicitudes_admin" ADD CONSTRAINT "solicitudes_admin_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitudes_admin" ADD CONSTRAINT "solicitudes_admin_revisado_por_fkey" FOREIGN KEY ("revisado_por") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Manual (Prisma no lo expresa)
-- ---------------------------------------------------------------------------

-- Solo una solicitud pendiente por usuario.
CREATE UNIQUE INDEX "solicitudes_admin_una_pendiente"
  ON "solicitudes_admin"("usuario_id") WHERE "estado" = 'pendiente';

-- Un rechazo siempre lleva motivo; una revisión, fecha.
ALTER TABLE "solicitudes_admin"
  ADD CONSTRAINT "solicitudes_admin_rechazo_con_motivo"
  CHECK ("estado" <> 'rechazada' OR length(trim("motivo_rechazo")) > 0),
  ADD CONSTRAINT "solicitudes_admin_revisada_con_fecha"
  CHECK ("estado" = 'pendiente' OR "revisado_at" IS NOT NULL);
