/** Lo vendido en un turno, separado por medio de pago */
import { soles } from '../lib/dinero';
import { NOMBRE_METODO } from '../lib/textos';
import type { ResumenTurno } from '../tipos';

export default function VentasTurno({ resumen }: { resumen: ResumenTurno }) {
  return (
    <section className="rounded-xl border border-linea bg-papel p-5">
      <h2 className="text-lg font-bold">Ventas de este turno</h2>
      <table className="mt-3 w-full">
        <thead className="sr-only">
          <tr>
            <th>Método</th>
            <th>Ventas</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {resumen.ventasPorMetodo.map((v) => (
            <tr
              key={v.metodo}
              className="border-b border-linea/60 last:border-0"
            >
              <td className="py-2">{NOMBRE_METODO[v.metodo]}</td>
              <td className="py-2 text-right text-tinta-suave tabular-nums">
                {v.cantidad} {v.cantidad === 1 ? 'venta' : 'ventas'}
              </td>
              <td className="py-2 text-right font-semibold tabular-nums">
                {soles(v.total)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 flex justify-between border-t-2 border-tinta pt-3 text-lg font-bold">
        <span>Total vendido</span>
        <span className="tabular-nums">{soles(resumen.totalVendido)}</span>
      </p>
      {resumen.ventasAnuladas > 0 && (
        <p className="mt-1 text-sm text-tinta-suave">
          {resumen.ventasAnuladas}{' '}
          {resumen.ventasAnuladas === 1 ? 'venta anulada' : 'ventas anuladas'}{' '}
          (no suman)
        </p>
      )}
    </section>
  );
}
