# Módulo de reservas

Usa los modelos y migraciones existentes. No necesita cambios de esquema.
Las rutas se montan directamente en `/reservas`, como las demás rutas del backend.
Los roles del token y de Prisma son `cliente` y `admin` en minúsculas.

## Rutas

Todas requieren `Authorization: Bearer <token>`.

| Método | Ruta | Rol | Función |
|---|---|---|---|
| POST | `/reservas` | cliente | Solicitar una reserva |
| GET | `/reservas/mis-reservas` | cliente | Listar reservas propias, más recientes primero |
| GET | `/reservas/mis-reservas/:id` | cliente | Consultar una reserva propia |
| GET | `/reservas` | admin | Listar reservas de sus vehículos |
| GET | `/reservas/:id` | admin | Consultar una reserva de sus vehículos |
| PUT | `/reservas/:id/aceptar` | admin | Aceptar una solicitud pendiente y habilitar el pago |

Los IDs son UUID, según `schema.prisma`. El ID numérico del ejemplo original
de la guía no corresponde al modelo actual. Una reserva ajena devuelve 404.

## Crear una reserva

Enviar un UUID real del catálogo:

```json
{
  "vehiculoId": "33333333-3333-4333-8333-333333333333",
  "fechaInicio": "2027-01-10",
  "fechaFin": "2027-01-14",
  "ubicacion": "Aeropuerto Internacional del Cibao",
  "notas": "Necesito el vehículo temprano"
}
```

El backend obtiene nombre, correo y teléfono del cliente autenticado, y guarda
una copia en la reserva. Calcula `days` como la diferencia de días entre las fechas
(en el ejemplo, 4), conserva la tarifa en `dailyPrice` y calcula `totalPrice`
con aritmética decimal. No acepta precios, propietario, cliente ni estado enviados
por el solicitante: únicamente utiliza los cinco campos documentados.
`ubicacion` y `notas` son opcionales y admiten `null`.

Devuelve 201 con los campos del modelo `Reserva`, incluyendo `id`,
`numero` (`PKR-AAAA-NNNN`), `vehicleId`, `clientId`, `clientName`, `clientEmail`,
`clientPhone`, `startDate`, `endDate`, `days`, `dailyPrice`, `totalPrice`,
`status`, `paymentDueAt`, `location`, `notes`, `createdAt`, `updatedAt`,
y las relaciones `vehiculo` y `cliente` con selección de campos públicos y de contacto.
Las listas devuelven arreglos de reservas y los detalles un objeto individual.
Los decimales se serializan como cadenas y las fechas como ISO, igual que Prisma.

## Disponibilidad y concurrencia

Se validan fechas reales en formato `AAAA-MM-DD` y `fechaInicio < fechaFin`.
El vehículo debe estar `available`, tener administrador asociado y tarifa positiva.
Las reservas `pendiente`, `pendiente_pago`, `confirmada` y `activa` bloquean
las fechas en las consultas, como en el catálogo actual; `cancelada` y `finalizada`
no bloquean. Los extremos son inclusivos: si una reserva termina el día 14,
otra no puede comenzar el mismo día 14. Esto coincide con la restricción
`reservations_no_overlap` de la migración existente.

La creación y aceptación usan transacciones `Serializable` con hasta tres intentos
para conflictos de escritura o de número único. El correlativo usa el mayor
número del año UTC y conserva huecos existentes. Al aceptar se vuelve a revisar
el estado del vehículo y la disponibilidad, excluyendo la propia reserva.

## Flujo con pagos

1. El cliente crea la reserva: `pendiente`.
2. El dueño usa `PUT /reservas/:id/aceptar`, sin body: `pendiente_pago` y
   `paymentDueAt` a 48 horas desde la aceptación.
3. El cliente usa el endpoint existente `POST /pagos`:

   ```json
   {
     "reservationId": "44444444-4444-4444-8444-444444444444",
     "metodoPago": "Transferencia",
     "referencia": "TRX-123"
   }
   ```

4. El dueño usa `PUT /pagos/:id/confirmar`. En una transacción el pago pasa a
   `completado` y la reserva a `confirmada`. La reserva debe seguir en
   `pendiente_pago`. Solo pagos puede confirmar la reserva.
5. Si el dueño usa `PUT /pagos/:id/rechazar` con `motivoRechazo`, el pago pasa
   a `fallido` y la reserva continúa pendiente de pago, permitiendo otro reporte.

Se conservan `reservationId` y `metodoPago` del contrato actual de pagos;
los métodos admitidos siguen siendo `Transferencia` y `Efectivo`.
El monto lo obtiene el backend del total de la reserva.
Registrar, confirmar y rechazar pagos también usan transacciones para evitar
reportes duplicados y decisiones simultáneas sobre un mismo pago.

`paymentDueAt` registra el plazo definido en el esquema. El flujo existente no
implementa vencimiento automático ni cancelación por plazo: esta entrega tampoco
añade un proceso programado ni rechaza comprobantes por esa fecha.
Los cambios a `activa`, `finalizada` y `cancelada` no tienen rutas en las guías
de este módulo y quedan fuera de estos endpoints.

## Verificación

Con Node.js 24 y las dependencias del proyecto:

```powershell
npm ci
npm run build
npm test
npm run test:unit
```

`build` lee `prisma.config.ts`, que requiere `DATABASE_URL` aunque la generación
no abre una conexión. Para arrancar la API también se necesita `JWT_SECRET`.

`npm test` ejecuta los ejemplos de Jest y Supertest de `test/reservas.api.test.js`:
comprueba `/health`, una reserva sin token (401) y fechas iguales con un token
de cliente válido (400). Estos casos se resuelven antes de consultar la base de
datos y no crean reservas. Supertest envía las peticiones a `app` y Jest compara
la respuesta con `expect`. No hace falta ejecutar `npm start` por separado.

La aplicación se exporta desde `src/app.js`. `src/index.js` la importa y arranca
el servidor cuando se usa `npm start`. La configuración de Jest solo busca
archivos `*.api.test.js`. El comando usa `--experimental-vm-modules` porque el
proyecto utiliza `import` y `export` (`"type": "module"`).

`npm run test:unit` conserva las 35 pruebas con `node:test`. Estas pruebas
inyectan peticiones HTTP en Express sin abrir puertos y simulan
Prisma. Cubren roles, aislamiento de consultas, validaciones, precios, cruces,
correlativos, reintentos y el recorrido de reserva hasta confirmación o rechazo
del pago. No modifican datos reales ni sustituyen una prueba de integración
contra PostgreSQL para verificar bloqueos y restricciones bajo concurrencia.
