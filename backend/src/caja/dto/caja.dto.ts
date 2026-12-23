import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { TipoMovimientoCaja } from '../../generated/prisma/client';

export class AbrirTurnoDto {
  /** Sencillo con el que empieza la caja (monedas y billetes para dar vuelto) */
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'montoInicial debe ser un número con máximo 2 decimales' },
  )
  @Min(0)
  montoInicial!: number;
}

export class CerrarTurnoDto {
  /** Efectivo que el cajero contó físicamente al cerrar */
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'montoContado debe ser un número con máximo 2 decimales' },
  )
  @Min(0)
  montoContado!: number;
}

export class MovimientoCajaDto {
  @IsEnum(TipoMovimientoCaja, { message: 'El tipo debe ser INGRESO o SALIDA' })
  tipo!: TipoMovimientoCaja;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'monto debe ser un número con máximo 2 decimales' },
  )
  @Min(0.01, { message: 'El monto debe ser mayor que 0' })
  monto!: number;

  /** Para qué salió o de dónde vino. Obligatorio: explica el cuadre al dueño */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'Escribe el motivo' })
  @MaxLength(150)
  motivo!: string;
}

/** Filtros del historial de turnos (llegan en la URL como texto) */
export class FiltroTurnosDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  usuarioId?: number;

  /** Solo turnos anteriores a este id: sirve para "ver más antiguas" */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  antesDe?: number;
}
