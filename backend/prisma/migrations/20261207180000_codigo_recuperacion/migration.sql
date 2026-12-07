-- La recuperación de contraseña pasa a un código de 6 dígitos con intentos limitados.
ALTER TABLE "tokens_recuperacion" ADD COLUMN "intentos" INTEGER NOT NULL DEFAULT 0;
