import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Rol } from '../generated/prisma/client';
import type { UsuarioAutenticado } from '../auth/auth.types';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsuarioActual } from '../auth/decorators/usuario-actual.decorator';
import { CajaService } from './caja.service';
import {
  AbrirTurnoDto,
  CerrarTurnoDto,
  FiltroTurnosDto,
  MovimientoCajaDto,
} from './dto/caja.dto';

@ApiTags('Caja')
@ApiBearerAuth()
@Controller('caja')
export class CajaController {
  constructor(private readonly caja: CajaService) {}

  /** POST /api/caja/abrir  { montoInicial } */
  @ApiOperation({ summary: 'Abrir mi turno de caja con el sencillo inicial' })
  @Post('abrir')
  abrir(
    @Body() dto: AbrirTurnoDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.caja.abrir(usuario.id, dto.montoInicial);
  }

  /** GET /api/caja/actual  → mi turno abierto + resumen en vivo ({ turno: null } si está cerrada) */
  @ApiOperation({
    summary:
      'Mi turno abierto con el resumen en vivo (turno: null si la caja está cerrada)',
  })
  @Get('actual')
  actual(@UsuarioActual() usuario: UsuarioAutenticado) {
    return this.caja.actual(usuario.id);
  }

  /** POST /api/caja/cerrar  { montoContado } → cuadre de caja */
  @ApiOperation({
    summary: 'Cerrar mi turno: cuadre entre lo esperado y lo contado',
  })
  @Post('cerrar')
  @HttpCode(200)
  cerrar(
    @Body() dto: CerrarTurnoDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.caja.cerrar(usuario.id, dto.montoContado);
  }

  /** POST /api/caja/movimientos  { tipo, monto, motivo } → dinero que entra o sale del cajón */
  @ApiOperation({
    summary:
      'Registrar un ingreso o una salida de efectivo del cajón (no es una venta)',
  })
  @Post('movimientos')
  registrarMovimiento(
    @Body() dto: MovimientoCajaDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.caja.registrarMovimiento(usuario.id, dto);
  }

  /** GET /api/caja/turnos?usuarioId=&antesDe=  → 30 turnos, del más nuevo al más antiguo (solo ADMIN) */
  @ApiOperation({
    summary: 'Historial de turnos de todos los cajeros · solo ADMIN',
  })
  @Roles(Rol.ADMIN)
  @Get('turnos')
  listarTurnos(@Query() filtro: FiltroTurnosDto) {
    return this.caja.listarTurnos(filtro);
  }

  /** GET /api/caja/turnos/:id  → detalle y cuadre de un turno */
  @ApiOperation({
    summary: 'Detalle y cuadre de un turno (el cajero solo ve los suyos)',
  })
  @Get('turnos/:id')
  detalleTurno(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.caja.detalleTurno(id, usuario);
  }
}
