import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EstadoTurno,
  EstadoVenta,
  MetodoPago,
  Prisma,
  Rol,
  TipoMovimientoCaja,
} from '../generated/prisma/client';
import type { UsuarioAutenticado } from '../auth/auth.types';
import { aDecimal } from '../common/decimal';
import { PrismaService } from '../prisma/prisma.service';
import { FiltroTurnosDto, MovimientoCajaDto } from './dto/caja.dto';

/** Cliente de BD normal o el de una transacción en curso */
type Db = PrismaService | Prisma.TransactionClient;

const CERO = new Prisma.Decimal(0);
const TURNOS_POR_PAGINA = 30;

/** Dinero que se cobra pero NO entra al cajón: se compara con la app o el POS */
const METODOS_DIGITALES = [
  MetodoPago.YAPE,
  MetodoPago.PLIN,
  MetodoPago.TARJETA,
];

@Injectable()
export class CajaService {
  constructor(private readonly prisma: PrismaService) {}

  /** Un usuario solo puede tener UN turno abierto a la vez */
  async abrir(usuarioId: number, montoInicial: number) {
    const abierto = await this.buscarTurnoAbierto(usuarioId);
    if (abierto) {
      throw new ConflictException(
        `Ya tienes la caja abierta desde ${abierto.apertura.toLocaleString('es-PE', { timeZone: 'America/Lima' })}`,
      );
    }
    return this.prisma.turnoCaja.create({
      data: { usuarioId, montoInicial: aDecimal(montoInicial) },
    });
  }

  /**
   * Turno abierto del usuario con su resumen en vivo.
   * Tener la caja cerrada no es un error: responde 200 con { turno: null, resumen: null }.
   */
  async actual(usuarioId: number) {
    const turno = await this.buscarTurnoAbierto(usuarioId);
    if (!turno) return { turno: null, resumen: null };
    return { turno, resumen: await this.resumen(turno.id) };
  }

  /**
   * Cierra el turno: compara el efectivo que DEBERÍA haber con el que se contó.
   * diferencia > 0 → sobra dinero;  diferencia < 0 → falta dinero.
   */
  async cerrar(usuarioId: number, montoContado: number) {
    const contado = aDecimal(montoContado);

    return this.prisma.$transaction(async (tx) => {
      const turno = await this.bloquearTurnoAbierto(usuarioId, tx);
      const resumen = await this.resumen(turno.id, tx);
      const cerrado = await tx.turnoCaja.update({
        where: { id: turno.id },
        data: {
          estado: EstadoTurno.CERRADO,
          cierre: new Date(),
          montoContado: contado,
        },
      });

      return {
        turno: cerrado,
        resumen,
        montoContado: contado,
        diferencia: contado.minus(resumen.efectivoEsperado),
      };
    });
  }

  /**
   * Dinero que entra o sale del cajón sin ser una venta: pagarle al proveedor,
   * traer más sencillo... No se borra: un error se corrige con el movimiento contrario.
   */
  async registrarMovimiento(usuarioId: number, dto: MovimientoCajaDto) {
    const monto = aDecimal(dto.monto);

    return this.prisma.$transaction(async (tx) => {
      const turno = await this.bloquearTurnoAbierto(usuarioId, tx);
      if (dto.tipo === TipoMovimientoCaja.SALIDA) {
        const { efectivoEsperado } = await this.resumen(turno.id, tx);
        if (monto.gt(efectivoEsperado)) {
          throw new BadRequestException(
            `En el cajón solo debe haber S/ ${efectivoEsperado.toFixed(2)}: no puede salir más`,
          );
        }
      }
      return tx.movimientoCaja.create({
        data: {
          turnoCajaId: turno.id,
          tipo: dto.tipo,
          monto,
          motivo: dto.motivo,
        },
      });
    });
  }

  /** Historial de turnos (para el administrador) */
  async listarTurnos(filtro: FiltroTurnosDto = {}) {
    const turnos = await this.prisma.turnoCaja.findMany({
      where: {
        usuarioId: filtro.usuarioId,
        id: filtro.antesDe ? { lt: filtro.antesDe } : undefined,
      },
      orderBy: { id: 'desc' },
      take: TURNOS_POR_PAGINA,
      include: { usuario: { select: { id: true, nombre: true } } },
    });
    return Promise.all(
      turnos.map(async (t) => {
        const resumen = await this.resumen(t.id);
        return {
          ...t,
          efectivoEsperado: resumen.efectivoEsperado,
          totalVendido: resumen.totalVendido,
          salidas: resumen.salidas,
          diferencia: t.montoContado
            ? t.montoContado.minus(resumen.efectivoEsperado)
            : null,
        };
      }),
    );
  }

  /** Detalle de un turno: el ADMIN ve cualquiera, el cajero solo los suyos */
  async detalleTurno(id: number, usuario: UsuarioAutenticado) {
    const turno = await this.prisma.turnoCaja.findUnique({
      where: { id },
      include: { usuario: { select: { id: true, nombre: true } } },
    });
    if (!turno) throw new NotFoundException('Turno no encontrado');
    if (usuario.rol !== Rol.ADMIN && turno.usuarioId !== usuario.id) {
      throw new ForbiddenException('Solo puedes ver tus propios turnos');
    }
    return { turno, resumen: await this.resumen(id) };
  }

  // ---------------- Usado también por el módulo de ventas ----------------

  buscarTurnoAbierto(usuarioId: number, db: Db = this.prisma) {
    return db.turnoCaja.findFirst({
      where: { usuarioId, estado: EstadoTurno.ABIERTO },
    });
  }

  async obtenerTurnoAbierto(usuarioId: number, db: Db = this.prisma) {
    const turno = await this.buscarTurnoAbierto(usuarioId, db);
    if (!turno) {
      throw new BadRequestException(
        'No tienes la caja abierta. Abre tu turno antes de continuar',
      );
    }
    return turno;
  }

  /**
   * Bloquea el turno abierto hasta que termine la transacción (SELECT ... FOR UPDATE):
   * un movimiento y el cierre, desde dos equipos a la vez, no se pisan.
   */
  private async bloquearTurnoAbierto(
    usuarioId: number,
    tx: Prisma.TransactionClient,
  ) {
    await tx.$queryRaw`SELECT id FROM turnos_caja
      WHERE usuario_id = ${usuarioId} AND estado = 'ABIERTO' FOR UPDATE`;
    return this.obtenerTurnoAbierto(usuarioId, tx);
  }

  /**
   * Cuadre del turno (solo ventas PAGADAS; las anuladas no cuentan):
   *   efectivo esperado = monto inicial + ventas en EFECTIVO + fiados cobrados en EFECTIVO
   *                       + ingresos − salidas del cajón
   * Yape, Plin y tarjeta se reportan aparte (digital) porque ese dinero no está en el cajón.
   */
  async resumen(turnoId: number, db: Db = this.prisma) {
    const turno = await db.turnoCaja.findUniqueOrThrow({
      where: { id: turnoId },
      include: { movimientos: { orderBy: { id: 'asc' } } },
    });

    const porMetodo = await db.venta.groupBy({
      by: ['metodoPago'],
      where: { turnoCajaId: turnoId, estado: EstadoVenta.PAGADA },
      _sum: { total: true },
      _count: { _all: true },
    });
    const anuladas = await db.venta.count({
      where: { turnoCajaId: turnoId, estado: EstadoVenta.ANULADA },
    });
    const pagos = await db.pagoFiado.groupBy({
      by: ['metodoPago'],
      where: { turnoCajaId: turnoId },
      _sum: { monto: true },
    });

    // Todos los métodos aparecen, aunque tengan 0 ventas
    const ventasPorMetodo = Object.values(MetodoPago).map((metodo) => {
      const fila = porMetodo.find((f) => f.metodoPago === metodo);
      return {
        metodo,
        cantidad: fila?._count._all ?? 0,
        total: fila?._sum.total ?? CERO,
      };
    });

    const sumar = (montos: Prisma.Decimal[]) =>
      montos.reduce((acc, m) => acc.plus(m), CERO);
    const vendidoCon = (m: MetodoPago) =>
      ventasPorMetodo.find((v) => v.metodo === m)!.total;
    const fiadoCobradoCon = (m: MetodoPago) =>
      pagos.find((p) => p.metodoPago === m)?._sum.monto ?? CERO;
    const movido = (tipo: TipoMovimientoCaja) =>
      sumar(
        turno.movimientos.filter((m) => m.tipo === tipo).map((m) => m.monto),
      );

    const pagosFiadoEfectivo = fiadoCobradoCon(MetodoPago.EFECTIVO);
    const ingresos = movido(TipoMovimientoCaja.INGRESO);
    const salidas = movido(TipoMovimientoCaja.SALIDA);

    return {
      montoInicial: turno.montoInicial,
      ventasPorMetodo,
      cantidadVentas: ventasPorMetodo.reduce((acc, v) => acc + v.cantidad, 0),
      ventasAnuladas: anuladas,
      totalVendido: sumar(ventasPorMetodo.map((v) => v.total)),
      pagosFiadoRecibidos: sumar(pagos.map((p) => p._sum.monto ?? CERO)),
      pagosFiadoEfectivo,
      ingresos,
      salidas,
      movimientos: turno.movimientos.map(
        ({ id, tipo, monto, motivo, fecha }) => ({
          id,
          tipo,
          monto,
          motivo,
          fecha,
        }),
      ),
      digital: METODOS_DIGITALES.map((metodo) => ({
        metodo,
        ventas: vendidoCon(metodo),
        fiado: fiadoCobradoCon(metodo),
        total: vendidoCon(metodo).plus(fiadoCobradoCon(metodo)),
      })),
      efectivoEsperado: turno.montoInicial
        .plus(vendidoCon(MetodoPago.EFECTIVO))
        .plus(pagosFiadoEfectivo)
        .plus(ingresos)
        .minus(salidas),
    };
  }
}
