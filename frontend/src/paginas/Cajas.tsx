/**
 * Historial de cajas (solo ADMIN): los turnos de todos los empleados, si cuadraron
 * y cuánto dinero salió. Lista a la izquierda, detalle del turno a la derecha.
 */
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { estadoTurno } from '../caja/estadoTurno';
import PanelTurno from '../caja/PanelTurno';
import { Aviso, Boton } from '../componentes/ui';
import { api } from '../lib/api';
import { soles } from '../lib/dinero';
import { diaMes, hora } from '../lib/textos';
import { useSesion } from '../sesion/useSesion';
import type { TurnoHistorial, UsuarioGestion } from '../tipos';

const POR_PAGINA = 30; // los que devuelve la API en cada petición

export default function Cajas() {
  const { usuario: yo } = useSesion();
  const esAdmin = yo?.rol === 'ADMIN';
  const [empleado, setEmpleado] = useState('');
  const [elegido, setElegido] = useState<number | null>(null);

  const usuarios = useQuery({
    queryKey: ['usuarios'],
    queryFn: () => api<UsuarioGestion[]>('/usuarios'),
    enabled: esAdmin,
  });
  const historial = useInfiniteQuery({
    queryKey: ['turnos', 'historial', empleado],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams();
      if (empleado) params.set('usuarioId', empleado);
      if (pageParam) params.set('antesDe', String(pageParam));
      return api<TurnoHistorial[]>(`/caja/turnos?${params}`);
    },
    initialPageParam: 0,
    getNextPageParam: (ultima) =>
      ultima.length === POR_PAGINA ? ultima.at(-1)!.id : undefined,
    enabled: esAdmin,
    refetchOnMount: 'always', // las cajas abiertas cambian con cada venta
  });

  if (!esAdmin) {
    return <Aviso>Solo el administrador puede ver las cajas de todos.</Aviso>;
  }

  const turnos = historial.data?.pages.flat() ?? [];
  const turno = turnos.find((t) => t.id === elegido);

  function elegir(id: number) {
    setElegido(id);
    if (!window.matchMedia('(min-width: 1024px)').matches) {
      setTimeout(() =>
        document
          .getElementById('ficha-turno')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      );
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_420px]">
      <section className="min-w-0">
        <h1 className="text-2xl font-bold">Cajas</h1>
        <p className="mt-1 text-tinta-suave">
          Cada vez que alguien abre y cierra su caja queda registrado aquí.
        </p>

        <label
          htmlFor="filtro-empleado"
          className="mt-4 block text-sm font-semibold"
        >
          Empleado
        </label>
        <select
          id="filtro-empleado"
          value={empleado}
          onChange={(e) => {
            setEmpleado(e.target.value);
            setElegido(null);
          }}
          className="mt-1.5 h-12 w-full rounded-lg border border-linea bg-papel px-3 text-lg focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tinta"
        >
          <option value="">Todos</option>
          {usuarios.data?.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nombre}
            </option>
          ))}
        </select>

        {historial.isPending && (
          <p className="mt-4 text-tinta-suave">Cargando…</p>
        )}
        {historial.isError && (
          <div className="mt-4">
            <Aviso>{historial.error.message}</Aviso>
          </div>
        )}
        {historial.isSuccess && turnos.length === 0 && (
          <p className="mt-5 rounded-xl border-2 border-dashed border-linea p-8 text-center text-tinta-suave">
            {empleado
              ? 'Esta persona todavía no ha abierto su caja.'
              : 'Todavía nadie ha abierto una caja.'}
          </p>
        )}

        {turnos.length > 0 && (
          <ul
            aria-label="Historial de cajas"
            className="mt-4 overflow-hidden rounded-xl border border-linea bg-papel"
          >
            {turnos.map((t) => {
              const estado = estadoTurno(t.diferencia);
              return (
                <li
                  key={t.id}
                  className="border-b border-linea/60 last:border-0"
                >
                  <button
                    type="button"
                    onClick={() => elegir(t.id)}
                    aria-current={elegido === t.id}
                    className={`grid w-full grid-cols-[1fr_auto] items-center gap-x-4 px-4 py-3 text-left hover:bg-pared focus-visible:bg-pared focus-visible:outline-none ${
                      elegido === t.id ? 'bg-pared' : ''
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="font-semibold break-words">
                        {t.usuario.nombre}
                      </span>
                      <span className="block text-sm text-tinta-suave">
                        {diaMes(t.apertura)}, {hora(t.apertura)}
                        {t.cierre && ` a ${hora(t.cierre)}`}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className={`block font-bold ${estado.color}`}>
                        {estado.texto}
                      </span>
                      <span className="block text-sm text-tinta-suave tabular-nums">
                        Vendió {soles(t.totalVendido)}
                      </span>
                      {Number(t.salidas) > 0 && (
                        <span className="block text-sm text-tinta-suave tabular-nums">
                          Sacó {soles(t.salidas)}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {historial.hasNextPage && (
          <Boton
            type="button"
            variante="secundario"
            onClick={() => historial.fetchNextPage()}
            disabled={historial.isFetchingNextPage}
            className="mt-4 w-full"
          >
            {historial.isFetchingNextPage
              ? 'Cargando…'
              : 'Ver cajas más antiguas'}
          </Boton>
        )}
      </section>

      <aside id="ficha-turno" className="min-w-0 scroll-mt-4">
        {turno ? (
          <PanelTurno key={turno.id} turno={turno} />
        ) : (
          <p className="rounded-xl border-2 border-dashed border-linea p-6 text-tinta-suave">
            Elige una caja para ver si cuadró, cuánto se vendió con cada medio
            de pago y en qué se sacó dinero.
          </p>
        )}
      </aside>
    </div>
  );
}
