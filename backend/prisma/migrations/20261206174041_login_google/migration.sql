-- Login con Google: las cuentas que solo usan Google no tienen contraseña.

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "google_id" TEXT,
ALTER COLUMN "password" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_google_id_key" ON "usuarios"("google_id");

-- Manual: toda cuenta debe poder entrar de alguna forma (contraseña o Google).
ALTER TABLE "usuarios"
  ADD CONSTRAINT "usuarios_tiene_forma_de_entrar"
  CHECK ("password" IS NOT NULL OR "google_id" IS NOT NULL);
