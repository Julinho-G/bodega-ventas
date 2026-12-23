/**
 * Usuarios (solo ADMIN): quién puede ingresar al sistema y con qué rol.
 * Lista a la izquierda, formulario para crear o editar a la derecha.
 */
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Aviso } from '../componentes/ui';
import { api } from '../lib/api';
import { NOMBRE_ROL } from '../lib/textos';
import { useSesion } from '../sesion/useSesion';
import type { TurnoHistorial, UsuarioGestion } from '../tipos';
import FormUsuario from '../usuarios/FormUsuario';

export default function Usuarios() {
  const { usuario: yo } = useSesion();
  const esAdmin = yo?.rol === 'ADMIN';
  const [elegido, setElegido] = useState<number | 'nuevo' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const lista = useQuery({
    queryKey: ['usuarios'],
    queryFn: () => api<UsuarioGestion[]>('/usuarios'),
    enabled: esAdmin,
  });
  const turnos = useQuery({
    queryKey: ['turnos', 'recientes'],
    queryFn: () => api<TurnoHistorial[]>('/caja/turnos'),
    enabled: esAdmin,
  });

  if (!esAdmin) {
    return <Aviso>Solo el administrador puede gestionar los usuarios.</Aviso>;
  }

  // Primero los que pueden ingresar
  const usuarios = [...(lista.data ?? [])].sort(
    (a, b) => Number(b.activo) - Number(a.activo),
  );
  const conCaja = new Set(
    turnos.data?.filter((t) => t.estado === 'ABIERTO').map((t) => t.usuarioId),
  );
  const editado =
    typeof elegido === 'number'
      ? usuarios.find((u) => u.id === elegido)
      : undefined;

  function elegir(id: number | 'nuevo') {
    setElegido(id);
    setAviso(null);
    if (!window.matchMedia('(min-width: 1024px)').matches) {
      setTimeout(() =>
        document
          .getElementById('ficha-usuario')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      );
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_420px]">
      <section className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Usuarios</h1>
          <button
            type="button"
            onClick={() => elegir('nuevo')}
            className="flex h-11 items-center gap-2 rounded-lg bg-tinta px-4 font-semibold text-white hover:bg-[#25335a] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tinta"
          >
            <Plus aria-hidden className="size-4" />
            Nuevo usuario
          </button>
        </div>
        <p className="mt-1 text-tinta-suave">
          Dale a cada persona su propio usuario: así cada una tiene su caja y
          sabes quién hizo cada venta.
        </p>

        {lista.isPending && <p className="mt-4 text-tinta-suave">Cargando…</p>}
        {lista.isError && (
          <div className="mt-4">
            <Aviso>{lista.error.message}</Aviso>
          </div>
        )}

        {usuarios.length > 0 && (
          <ul className="mt-4 overflow-hidden rounded-xl border border-linea bg-papel">
            {usuarios.map((u) => (
              <li key={u.id} className="border-b border-linea/60 last:border-0">
                <button
                  type="button"
                  onClick={() => elegir(u.id)}
                  aria-current={elegido === u.id}
                  className={`grid w-full grid-cols-[1fr_auto] items-center gap-x-4 px-4 py-3 text-left hover:bg-pared focus-visible:bg-pared focus-visible:outline-none ${
                    elegido === u.id ? 'bg-pared' : ''
                  }`}
                >
                  <span className="min-w-0">
                    <span className="font-semibold break-words">
                      {u.nombre}
                      {u.id === yo.id && ' (tú)'}
                    </span>
                    <span className="block text-sm break-words text-tinta-suave">
                      Ingresa como {u.usuario}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-semibold">
                      {NOMBRE_ROL[u.rol]}
                    </span>
                    <span
                      className={`text-sm ${u.activo ? 'text-tinta-suave' : 'font-semibold text-rojo'}`}
                    >
                      {!u.activo
                        ? 'Desactivado'
                        : conCaja.has(u.id)
                          ? 'Caja abierta'
                          : 'Activo'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <aside
        id="ficha-usuario"
        className="flex min-w-0 scroll-mt-4 flex-col gap-4"
      >
        {aviso && <Aviso tipo="ok">{aviso}</Aviso>}
        {elegido === 'nuevo' || editado ? (
          <FormUsuario
            key={elegido}
            usuario={editado}
            esPropio={editado?.id === yo.id}
            cajaAbierta={editado && conCaja.has(editado.id)}
            alCancelar={() => setElegido(null)}
            alGuardar={(u) => {
              setAviso(
                elegido === 'nuevo'
                  ? `Listo: ${u.nombre} ya puede ingresar como ${u.usuario}.`
                  : `Cambios guardados: ${u.nombre}.`,
              );
              setElegido(null);
            }}
          />
        ) : (
          <p className="rounded-xl border-2 border-dashed border-linea p-6 text-tinta-suave">
            Elige un usuario para cambiar su nombre, contraseña o rol, o para
            quitarle el acceso.
          </p>
        )}
      </aside>
    </div>
  );
}
