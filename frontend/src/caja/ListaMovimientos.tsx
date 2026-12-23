/** Ingresos y salidas de dinero de un turno, del más reciente al más antiguo */
import { soles } from '../lib/dinero';
import { hora } from '../lib/textos';
import type { MovimientoCaja } from '../tipos';

export default function ListaMovimientos({
  movimientos,
}: {
  movimientos: MovimientoCaja[];
}) {
  return (
    <ul
      className="mt-4 border-t border-linea"
      aria-label="Ingresos y salidas de este turno"
    >
      {[...movimientos].reverse().map((m) => (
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
  );
}
