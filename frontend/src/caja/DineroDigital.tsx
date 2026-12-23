/**
 * Lo cobrado con Yape, Plin y tarjeta (ventas y fiados). Ese dinero no está en el
 * cajón: el cajero lo compara con lo que recibió en cada aplicación.
 */
import { soles } from '../lib/dinero';
import { NOMBRE_METODO } from '../lib/textos';
import type { ResumenTurno } from '../tipos';

export default function DineroDigital({ resumen }: { resumen: ResumenTurno }) {
  return (
    <section>
      <h2 className="text-lg font-bold">Yape, Plin y tarjeta</h2>
      <p className="mt-1 text-sm text-tinta-suave">
        Este dinero no está en el cajón. Compara cada monto con lo que recibiste
        en la aplicación.
      </p>
      <dl className="mt-3">
        {resumen.digital.map((d) => (
          <div
            key={d.metodo}
            className="flex items-start justify-between gap-4 border-b border-linea/60 py-2 last:border-0"
          >
            <dt>
              {NOMBRE_METODO[d.metodo]}
              {Number(d.fiado) > 0 && (
                <span className="block text-sm text-tinta-suave">
                  Ventas {soles(d.ventas)} + fiado cobrado {soles(d.fiado)}
                </span>
              )}
            </dt>
            <dd className="font-semibold whitespace-nowrap tabular-nums">
              {soles(d.total)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
