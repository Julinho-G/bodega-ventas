/** Detalle de la caja de un empleado: cuadre, dinero que salió y ventas (solo ADMIN) */
import { useQuery } from '@tanstack/react-query';
import { Aviso } from '../componentes/ui';
import { api } from '../lib/api';
import { soles } from '../lib/dinero';
import { diaMes, hora } from '../lib/textos';
import type { ResumenTurno, TurnoHistorial } from '../tipos';
import { estadoTurno } from './estadoTurno';
import DesgloseEfectivo from './DesgloseEfectivo';
import DineroDigital from './DineroDigital';
import ListaMovimientos from './ListaMovimientos';
import VentasTurno from './VentasTurno';

const momento = (fecha: string) => `${diaMes(fecha)}, ${hora(fecha)}`;

export default function PanelTurno({ turno: t }: { turno: TurnoHistorial }) {
  const detalle = useQuery({
    queryKey: ['turnos', 'detalle', t.id],
    queryFn: () => api<{ resumen: ResumenTurno }>(`/caja/turnos/${t.id}`),
  });

  if (detalle.isPending)
    return <p className="text-tinta-suave">Cargando la caja…</p>;
  if (detalle.isError) return <Aviso>{detalle.error.message}</Aviso>;
  const { resumen } = detalle.data;
  // Se calcula con el mismo resumen que se muestra debajo, para que siempre coincidan
  const diferencia =
    t.montoContado === null
      ? null
      : (Number(t.montoContado) - Number(resumen.efectivoEsperado)).toFixed(2);
  const estado = estadoTurno(diferencia);

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border border-linea bg-papel p-5">
        <h2 className="text-lg font-bold">Caja de {t.usuario.nombre}</h2>
        <p className="text-tinta-suave">
          Abrió: {momento(t.apertura)}
          <span className="block">
            {t.cierre ? `Cerró: ${momento(t.cierre)}` : 'Sigue abierta'}
          </span>
        </p>
        <p className={`mt-3 text-xl font-bold ${estado.color}`}>
          {estado.texto}
        </p>

        <DesgloseEfectivo resumen={resumen} />
        <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t-2 border-tinta px-1 pt-3 font-bold">
          <dt>Debe haber en el cajón</dt>
          <dd className="tabular-nums">{soles(resumen.efectivoEsperado)}</dd>
          {t.montoContado !== null && (
            <>
              <dt>Contó al cerrar</dt>
              <dd className="tabular-nums">{soles(t.montoContado)}</dd>
            </>
          )}
        </dl>
      </section>

      <section className="rounded-xl border border-linea bg-papel p-5">
        <h2 className="text-lg font-bold">Dinero que entró o salió</h2>
        {resumen.movimientos.length === 0 ? (
          <p className="mt-1 text-tinta-suave">
            No se sacó ni se agregó dinero.
          </p>
        ) : (
          <ListaMovimientos movimientos={resumen.movimientos} />
        )}
      </section>

      <VentasTurno resumen={resumen} />
      <div className="rounded-xl border border-linea bg-papel p-5">
        <DineroDigital resumen={resumen} />
      </div>
    </div>
  );
}
