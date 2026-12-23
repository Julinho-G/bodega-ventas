/** De dónde sale el efectivo que debe haber en el cajón, línea por línea */
import { soles } from '../lib/dinero';
import type { ResumenTurno } from '../tipos';

export default function DesgloseEfectivo({
  resumen,
}: {
  resumen: ResumenTurno;
}) {
  const efectivo = resumen.ventasPorMetodo.find(
    (v) => v.metodo === 'EFECTIVO',
  )!;

  return (
    <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 px-1 text-tinta-suave">
      <dt>Sencillo inicial</dt>
      <dd className="tabular-nums">{soles(resumen.montoInicial)}</dd>
      <dt>Ventas en efectivo</dt>
      <dd className="tabular-nums">+ {soles(efectivo.total)}</dd>
      <dt>Fiado cobrado en efectivo</dt>
      <dd className="tabular-nums">+ {soles(resumen.pagosFiadoEfectivo)}</dd>
      {Number(resumen.ingresos) > 0 && (
        <>
          <dt>Dinero agregado</dt>
          <dd className="tabular-nums">+ {soles(resumen.ingresos)}</dd>
        </>
      )}
      {Number(resumen.salidas) > 0 && (
        <>
          <dt>Dinero que salió</dt>
          <dd className="tabular-nums">− {soles(resumen.salidas)}</dd>
        </>
      )}
    </dl>
  );
}
