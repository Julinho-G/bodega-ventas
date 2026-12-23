/** Pantalla de ingreso: usuario y contraseña */
import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router';
import { Aviso, Boton, Campo, Etiqueta } from '../componentes/ui';
import { IlustracionBodega } from '../ingreso/IlustracionBodega';
import { ErrorApi } from '../lib/api';
import { NOMBRE_BODEGA } from '../lib/textos';
import { useSesion } from '../sesion/useSesion';

export default function Ingreso() {
  const { usuario, ingresar } = useSesion();
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to="/" replace />;

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    setError(null);
    setEnviando(true);
    try {
      await ingresar(
        String(datos.get('usuario')),
        String(datos.get('password')),
      );
    } catch (err) {
      setError(
        err instanceof ErrorApi
          ? err.message
          : 'No se pudo ingresar. Intenta de nuevo.',
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <PanelBodega />

      <div className="flex flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <Etiqueta className="mb-6 -rotate-1">
            <h1 className="cifra text-4xl leading-none">{NOMBRE_BODEGA}</h1>
            <p className="mt-1.5 font-medium">Caja y ventas</p>
          </Etiqueta>

          <p className="mb-4 px-1 text-tinta-suave">
            Dueño y empleados ingresan aquí con su propio usuario.
          </p>

          <form
            onSubmit={enviar}
            className="flex flex-col gap-4 rounded-xl border border-linea bg-papel p-6"
          >
            <Campo
              etiqueta="Usuario"
              id="usuario"
              name="usuario"
              autoComplete="username"
              autoCapitalize="none"
              required
              autoFocus
            />
            <Campo
              etiqueta="Contraseña"
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
            {error && <Aviso>{error}</Aviso>}
            <Boton type="submit" disabled={enviando} className="mt-1">
              {enviando ? 'Ingresando…' : 'Ingresar'}
            </Boton>
          </form>

          <p className="mt-4 px-1 text-sm text-tinta-suave">
            ¿Olvidaste tu contraseña? Pídele al administrador que te asigne una
            nueva.
          </p>
        </div>
      </div>
    </main>
  );
}

/**
 * Panel de la izquierda (o franja de arriba en pantallas angostas).
 * Si existe frontend/public/fondo-ingreso.jpg (una foto de la tienda) se muestra esa foto;
 * si no, el estante dibujado. Sin foto el servidor responde index.html y la <img> falla.
 */
function PanelBodega() {
  const [hayFoto, setHayFoto] = useState(true);

  return (
    <section className="relative flex h-56 items-center justify-center overflow-hidden bg-tinta sm:h-72 lg:h-auto">
      {hayFoto && (
        <img
          src="/fondo-ingreso.jpg"
          alt=""
          className="absolute inset-0 size-full object-cover"
          onError={() => setHayFoto(false)}
        />
      )}
      {hayFoto ? (
        <div className="absolute inset-0 bg-linear-to-t from-tinta/85 via-tinta/20 to-transparent" />
      ) : (
        <IlustracionBodega className="h-full max-h-[78vh] w-auto p-4 lg:p-10" />
      )}
      <p className="absolute right-0 bottom-0 left-0 hidden px-10 pb-8 text-lg font-medium text-pared lg:block">
        Abarrotes, bebidas, lácteos y más: todo lo del barrio, en un solo lugar.
      </p>
    </section>
  );
}
