-- Nombre de la empresa del dueño de flota (se muestra en el catálogo).
ALTER TABLE "usuarios" ADD COLUMN "nombre_empresa" TEXT;

-- Los admins que ya existen toman el negocio de su última solicitud aprobada.
UPDATE "usuarios" AS u
SET "nombre_empresa" = s."nombre_negocio"
FROM (
  SELECT DISTINCT ON ("usuario_id") "usuario_id", "nombre_negocio"
  FROM "solicitudes_admin"
  WHERE "estado" = 'aprobada'
  ORDER BY "usuario_id", "revisado_at" DESC NULLS LAST
) AS s
WHERE s."usuario_id" = u."id"
  AND u."rol" IN ('admin', 'superadmin')
  AND u."nombre_empresa" IS NULL;
