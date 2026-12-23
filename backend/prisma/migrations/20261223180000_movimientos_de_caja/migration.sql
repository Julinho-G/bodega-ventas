-- 1. Con qué paga el cliente su fiado. Los pagos anteriores se contaron como efectivo
--    en su cuadre, así que se quedan como EFECTIVO: ningún turno ya cerrado cambia.
ALTER TABLE "pagos_fiado" ADD COLUMN "metodo_pago" "MetodoPago" NOT NULL DEFAULT 'EFECTIVO';

-- Un fiado no se puede pagar con otro fiado
ALTER TABLE "pagos_fiado" ADD CONSTRAINT "pagos_fiado_metodo_pago_check" CHECK ("metodo_pago" <> 'FIADO');

-- 2. Dinero que entra o sale del cajón sin ser una venta (pagar al proveedor, traer sencillo...)
CREATE TYPE "TipoMovimientoCaja" AS ENUM ('INGRESO', 'SALIDA');

CREATE TABLE "movimientos_caja" (
    "id" SERIAL NOT NULL,
    "turno_caja_id" INTEGER NOT NULL,
    "tipo" "TipoMovimientoCaja" NOT NULL,
    "monto" DECIMAL(10,2) NOT NULL,
    "motivo" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimientos_caja_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "movimientos_caja_monto_check" CHECK ("monto" > 0)
);

CREATE INDEX "movimientos_caja_turno_caja_id_idx" ON "movimientos_caja"("turno_caja_id");

ALTER TABLE "movimientos_caja" ADD CONSTRAINT "movimientos_caja_turno_caja_id_fkey" FOREIGN KEY ("turno_caja_id") REFERENCES "turnos_caja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
