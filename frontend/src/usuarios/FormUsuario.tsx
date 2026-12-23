/**
 * Crear un usuario o editarlo: nombre, rol, contraseña nueva y acceso (solo ADMIN).
 * El nombre de usuario no se cambia después de crearlo. Tampoco se borran usuarios:
 * se desactivan, para que sus ventas y turnos sigan en el historial.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Aviso, Boton, Campo } from '../componentes/ui';
import { api } from '../lib/api';
import type { Rol, UsuarioGestion } from '../tipos';

type Props = {
  /** Si viene, se edita; si no, se crea uno nuevo */
  usuario?: UsuarioGestion;
  /** El administrador no puede quitarse a sí mismo el acceso ni el rol */
  esPropio?: boolean;
  cajaAbierta?: boolean;
  alGuardar: (usuario: UsuarioGestion) => void;
  alCancelar: () => void;
};

const ROLES: { valor: Rol; texto: string; detalle: string }[] = [
  {
    valor: 'CAJERO',
    texto: 'Cajero',
    detalle: 'Vende, cobra, registra clientes y maneja su propia caja.',
  },
  {
    valor: 'ADMIN',
    texto: 'Administrador',
    detalle: 'Además ve reportes y maneja productos, precios y usuarios.',
  },
];

const MIN_PASSWORD = 6;

export default function FormUsuario({
  usuario,
  esPropio = false,
  cajaAbierta = false,
  alGuardar,
  alCancelar,
}: Props) {
  const queryClient = useQueryClient();
  const editando = usuario !== undefined;

  const [nombre, setNombre] = useState(usuario?.nombre ?? '');
  const [cuenta, setCuenta] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState<Rol>(usuario?.rol ?? 'CAJERO');
  const [activo, setActivo] = useState(usuario?.activo ?? true);
  const [error, setError] = useState<string | null>(null);

  const guardar = useMutation({
    mutationFn: (cuerpo: object) =>
      editando
        ? api<UsuarioGestion>(`/usuarios/${usuario.id}`, {
            metodo: 'PATCH',
            cuerpo,
          })
        : api<UsuarioGestion>('/usuarios', { metodo: 'POST', cuerpo }),
    onSuccess: async (guardado) => {
      await queryClient.invalidateQueries({ queryKey: ['usuarios'] });
      alGuardar(guardado);
    },
    onError: (e) => setError(e.message),
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    const cuentaLimpia = cuenta.trim().toLowerCase();
    const errorDe = !nombre.trim()
      ? 'Escribe el nombre de la persona'
      : !editando && !/^[a-z0-9._]{3,30}$/.test(cuentaLimpia)
        ? 'El usuario debe tener de 3 a 30 caracteres: letras sin tilde ni ñ, números, punto o guion bajo'
        : (!editando || password) && password.length < MIN_PASSWORD
          ? `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres`
          : null;
    if (errorDe) return setError(errorDe);
    setError(null);

    guardar.mutate(
      editando
        ? {
            nombre: nombre.trim(),
            ...(password && { password }),
            ...(!esPropio && { rol, activo }),
          }
        : { nombre: nombre.trim(), usuario: cuentaLimpia, password, rol },
    );
  }

  return (
    <form
      onSubmit={enviar}
      onChange={() => error && setError(null)}
      className="flex flex-col gap-4 rounded-xl border border-linea bg-papel p-5"
    >
      <h2 className="text-lg font-bold">
        {editando ? `Editar ${usuario.nombre}` : 'Nuevo usuario'}
      </h2>
      <Campo
        etiqueta="Nombre"
        id="u-nombre"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        maxLength={100}
        placeholder="Ej.: María Quispe"
        autoComplete="off"
        autoFocus={!editando}
      />
      {editando ? (
        <p>
          <span className="block text-sm font-semibold">
            Usuario para ingresar
          </span>
          {usuario.usuario}
        </p>
      ) : (
        <Campo
          etiqueta="Usuario para ingresar"
          id="u-usuario"
          value={cuenta}
          onChange={(e) => setCuenta(e.target.value)}
          maxLength={30}
          placeholder="Ej.: maria"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          ayuda="Después no se puede cambiar."
        />
      )}
      {/* Se escribe a la vista porque el administrador se la tiene que decir a la persona */}
      <Campo
        etiqueta={editando ? 'Contraseña nueva (opcional)' : 'Contraseña'}
        id="u-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        maxLength={72}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        ayuda={
          editando
            ? 'Déjala vacía para no cambiarla.'
            : `Mínimo ${MIN_PASSWORD} caracteres. Anótala: después no se puede ver.`
        }
      />

      {esPropio ? (
        <p className="text-sm text-tinta-suave">
          Este es tu usuario: no puedes quitarte el rol de administrador ni
          desactivarte.
        </p>
      ) : (
        <>
          <fieldset>
            <legend className="text-sm font-semibold">Qué puede hacer</legend>
            <div className="mt-1.5 flex flex-col gap-2">
              {ROLES.map((r) => (
                <label
                  key={r.valor}
                  className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${
                    rol === r.valor
                      ? 'border-tinta bg-pared'
                      : 'border-linea hover:border-tinta'
                  }`}
                >
                  <input
                    type="radio"
                    name="rol"
                    value={r.valor}
                    checked={rol === r.valor}
                    onChange={() => setRol(r.valor)}
                    className="mt-1 size-4 shrink-0 accent-tinta"
                  />
                  <span>
                    <span className="font-semibold">{r.texto}</span>
                    <span className="block text-sm text-tinta-suave">
                      {r.detalle}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {editando && (
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={activo}
                onChange={(e) => setActivo(e.target.checked)}
                className="mt-1 size-4 shrink-0 accent-tinta"
              />
              <span>
                <span className="font-semibold">Puede ingresar al sistema</span>
                <span className="block text-sm text-tinta-suave">
                  Desmárcalo cuando ya no trabaje en la tienda. Sus ventas se
                  conservan.
                </span>
              </span>
            </label>
          )}
          {usuario?.activo && !activo && cajaAbierta && (
            <Aviso>
              Tiene su caja abierta. Pídele que la cuadre y la cierre antes de
              desactivarlo: solo esa persona puede cerrarla.
            </Aviso>
          )}
        </>
      )}

      {error && <Aviso>{error}</Aviso>}
      <div className="flex gap-2">
        <Boton
          type="button"
          variante="secundario"
          onClick={alCancelar}
          className="flex-1"
        >
          Cancelar
        </Boton>
        <Boton type="submit" disabled={guardar.isPending} className="flex-1">
          {guardar.isPending
            ? 'Guardando…'
            : editando
              ? 'Guardar cambios'
              : 'Crear usuario'}
        </Boton>
      </div>
    </form>
  );
}
