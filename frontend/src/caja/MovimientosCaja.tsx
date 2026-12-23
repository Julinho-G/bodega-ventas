/**
 * Ingresos y salidas de efectivo que no son ventas: pagarle al proveedor,
 * traer más sencillo... Así el cuadre no marca un faltante que sí tiene explicación.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Aviso, Boton, Campo } from '../componentes/ui';
import { api } from '../lib/api';
import { aCentimos, leerMonto, soles } from '../lib/dinero';
import { hora } from '../lib/textos';
import type {
  MovimientoCaja,
  ResumenTurno,
  TipoMovimientoCaja,
} from '../tipos';

const TEXTOS: Record<
  TipoMovimientoCaja,
  { boton: string; ejemplo: string; hecho: string }
> = {
  SALIDA: {
    boton: 'Sacar dinero',
    ejemplo: 'Ej.: Pago al proveedor de pan',
    hecho: 'Salida registrada',
  },
  INGRESO: {
    boton: 'Agregar dinero',
    ejemplo: 'Ej.: Más sencillo para dar vuelto',
    hecho: 'Ingreso registrado',
  },
};

export default function MovimientosCaja({
  resumen,
}: {
  resumen: ResumenTurno;
}) {
  const queryClient = useQueryClient();
  const [tipo, setTipo] = useState<TipoMovimientoCaja | null>(null);
  const [monto, setMonto] = useState('');
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const guardar = useMutation({
    mutationFn: (cuerpo: {
      tipo: TipoMovimientoCaja;
      monto: number;
      motivo: string;
    }) => api<MovimientoCaja>('/caja/movimientos', { metodo: 'POST', cuerpo }),
    onSuccess: async (m) => {
      await queryClient.invalidateQueries({ queryKey: ['caja'] });
      setTipo(null);
      setMensaje(`${TEXTOS[m.tipo].hecho}: ${soles(m.monto)}, ${m.motivo}.`);
    },
    onError: (e) => setError(e.message),
  });

  function abrir(nuevo: TipoMovimientoCaja) {
    setTipo(nuevo);
    setMonto('');
    setMotivo('');
    setError(null);
    setMensaje(null);
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!tipo) return;
    const valor = leerMonto(monto);
    if (valor === null || valor <= 0)
      return setError('Escribe el monto, por ejemplo 10 o 10.50');
    if (
      tipo === 'SALIDA' &&
      aCentimos(valor) > aCentimos(resumen.efectivoEsperado)
    )
      return setError(
        `En el cajón solo debe haber ${soles(resumen.efectivoEsperado)}.`,
      );
    if (!motivo.trim()) return setError('Escribe para qué es el dinero');
    setError(null);
    guardar.mutate({ tipo, monto: valor, motivo: motivo.trim() });
  }

  return (
    <section className="rounded-xl border border-linea bg-papel p-5">
      <h2 className="text-lg font-bold">Dinero que entra o sale del cajón</h2>
      <p className="mt-1 text-sm text-tinta-suave">
        Anota aquí los pagos a proveedores, gastos o sencillo que agregues. Las
        ventas ya se cuentan solas.
      </p>

      {tipo === null ? (
        <div className="mt-3 flex gap-2">
          {(['SALIDA', 'INGRESO'] as const).map((t) => (
            <Boton
              key={t}
              type="button"
              variante="secundario"
              onClick={() => abrir(t)}
              className="flex-1 px-2"
            >
              {TEXTOS[t].boton}
            </Boton>
          ))}
        </div>
      ) : (
        <form
          onSubmit={enviar}
          onChange={() => error && setError(null)}
          className="mt-3 flex flex-col gap-3"
        >
          <h3 className="font-bold">{TEXTOS[tipo].boton}</h3>
          <Campo
            etiqueta="Monto (S/)"
            id="mov-monto"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            inputMode="decimal"
            placeholder="0.00"
            autoComplete="off"
            autoFocus
          />
          <Campo
            etiqueta="Motivo"
            id="mov-motivo"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={TEXTOS[tipo].ejemplo}
            maxLength={150}
            autoComplete="off"
          />
          {error && <Aviso>{error}</Aviso>}
          <div className="flex gap-2">
            <Boton
              type="button"
              variante="secundario"
              onClick={() => setTipo(null)}
              className="flex-1"
            >
              Cancelar
            </Boton>
            <Boton
              type="submit"
              disabled={guardar.isPending}
              className="flex-1"
            >
              {guardar.isPending ? 'Guardando…' : 'Guardar'}
            </Boton>
          </div>
        </form>
      )}
      {mensaje && (
        <div className="mt-3">
          <Aviso tipo="ok">{mensaje}</Aviso>
        </div>
      )}

      {resumen.movimientos.length > 0 && (
        <>
          <ul
            className="mt-4 border-t border-linea"
            aria-label="Ingresos y salidas de este turno"
          >
            {[...resumen.movimientos].reverse().map((m) => (
              <li
                key={m.id}
                className="flex justify-between gap-4 border-b border-linea/60 py-2 last:border-0"
              >
                <span className="min-w-0">
                  <span className="break-words">{m.motivo}</span>
                  <span className="block text-sm text-tinta-suave">
                    {hora(m.fecha)}
                  </span>
                </span>
                <span
                  className={`font-semibold whitespace-nowrap tabular-nums ${m.tipo === 'SALIDA' ? 'text-rojo' : 'text-verde'}`}
                >
                  {m.tipo === 'SALIDA' ? '−' : '+'} {soles(m.monto)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-tinta-suave">
            No se pueden borrar. Si te equivocaste, registra el movimiento
            contrario.
          </p>
        </>
      )}
    </section>
  );
}
