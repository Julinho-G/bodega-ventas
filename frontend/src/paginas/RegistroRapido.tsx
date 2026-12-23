/**
 * Registro rápido (solo ADMIN), pensado para el celular frente al anaquel:
 * escanear → (si el código es nuevo, elegir de qué producto es o crearlo) →
 * cantidad y precios → guardar, y la cámara vuelve a abrirse para el siguiente.
 */
import { ArrowLeft, ScanBarcode } from 'lucide-react';
import { lazy, Suspense, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { ResultadoLectura } from '../componentes/LectorCamara';
import { Aviso, Boton, Campo } from '../componentes/ui';
import { api, ErrorApi } from '../lib/api';
import { NOMBRE_UNIDAD } from '../lib/textos';
import DatosRegistro from '../productos/DatosRegistro';
import FormProducto from '../productos/FormProducto';
import ListaElegir from '../productos/ListaElegir';
import { useSesion } from '../sesion/useSesion';
import type { Producto } from '../tipos';

const LectorCamara = lazy(() => import('../componentes/LectorCamara'));

type Paso =
  | { tipo: 'buscar' }
  | { tipo: 'asignar'; codigo: string }
  | { tipo: 'crear'; codigo?: string; nombre?: string }
  | { tipo: 'datos'; producto: Producto; codigoNuevo?: string };

const ES_CODIGO = /^\d{4,14}$/;

export default function RegistroRapido() {
  const { usuario } = useSesion();
  const [paso, setPaso] = useState<Paso>({ tipo: 'buscar' });
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [camara, setCamara] = useState(false);
  // Si se está usando la cámara, se vuelve a abrir sola después de guardar
  const [conCamara, setConCamara] = useState(false);
  const [leido, setLeido] = useState('');
  const [listos, setListos] = useState<string[]>([]);

  if (usuario?.rol !== 'ADMIN') {
    return (
      <Aviso>Solo el administrador puede registrar productos y stock.</Aviso>
    );
  }

  function ir(siguiente: Paso) {
    setPaso(siguiente);
    setTexto('');
    setError(null);
  }

  /** Decide el siguiente paso según el código. Devuelve el problema, o null si avanzó */
  async function abrirCodigo(codigo: string): Promise<string | null> {
    try {
      const producto = await api<Producto>(`/productos/codigo/${codigo}`);
      ir({ tipo: 'datos', producto });
      return null;
    } catch (e) {
      if (e instanceof ErrorApi && e.status === 404) {
        ir({ tipo: 'asignar', codigo });
        return null;
      }
      return e instanceof Error ? e.message : 'No se pudo buscar el código';
    }
  }

  async function alLeer(codigo: string): Promise<ResultadoLectura> {
    setLeido(codigo);
    const problema = await abrirCodigo(codigo);
    return problema
      ? { ok: false, mensaje: problema }
      : { ok: true, mensaje: `Código ${codigo}`, cerrar: true };
  }

  async function buscar(e: FormEvent) {
    e.preventDefault();
    const codigo = texto.trim();
    // Con letras, los resultados ya se muestran debajo mientras se escribe
    if (!ES_CODIGO.test(codigo)) return;
    setConCamara(false);
    setError(await abrirCodigo(codigo));
  }

  function terminar(mensaje: string) {
    setListos((l) => [mensaje, ...l]);
    ir({ tipo: 'buscar' });
    if (conCamara) setCamara(true);
  }

  const volver = () => ir({ tipo: 'buscar' });

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div>
        <Link
          to="/productos"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-tinta-suave hover:text-tinta"
        >
          <ArrowLeft aria-hidden className="size-4" />
          Productos
        </Link>
        <h1 className="mt-1 text-2xl font-bold">Registro rápido</h1>
      </div>

      {paso.tipo === 'buscar' && (
        <>
          {listos.length > 0 && <Aviso tipo="ok">Guardado. {listos[0]}.</Aviso>}
          <Boton
            type="button"
            onClick={() => {
              setConCamara(true);
              setLeido(''); // al abrirla a mano se puede leer cualquiera
              setCamara(true);
            }}
            className="flex h-16 items-center justify-center gap-3 text-lg"
          >
            <ScanBarcode aria-hidden className="size-7" />
            Escanear con la cámara
          </Boton>
          <form onSubmit={buscar}>
            <Campo
              etiqueta="O busca por nombre o código"
              id="r-buscar"
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value);
                setError(null);
              }}
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Ej.: papa, arroz o 7750243001236"
              ayuda="Para lo que no tiene código (verduras, pan, granel), búscalo por nombre."
            />
          </form>
          {error && <Aviso>{error}</Aviso>}
          {!ES_CODIGO.test(texto.trim()) && (
            <ListaElegir
              texto={texto}
              alElegir={(producto) => {
                setConCamara(false);
                ir({ tipo: 'datos', producto });
              }}
            />
          )}
          {listos.length > 0 && (
            <section>
              <h2 className="font-bold">
                Registrados en esta visita ({listos.length})
              </h2>
              <ul className="mt-2 text-tinta-suave">
                {listos.slice(0, 10).map((m, i) => (
                  <li key={listos.length - i} className="py-0.5">
                    {m}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {paso.tipo === 'asignar' && (
        <>
          <div className="rounded-xl border border-linea bg-papel p-5">
            <h2 className="text-lg font-bold">¿De qué producto es?</h2>
            <p className="mt-1 text-tinta-suave">
              El código <span className="tabular-nums">{paso.codigo}</span>{' '}
              todavía no está registrado.
            </p>
            <div className="mt-4">
              <Campo
                etiqueta="Busca el producto por nombre"
                id="r-asignar"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                autoComplete="off"
                autoFocus
                placeholder="Ej.: atún"
              />
            </div>
          </div>
          <ListaElegir
            texto={texto}
            soloSinCodigo
            alElegir={(producto) =>
              ir({ tipo: 'datos', producto, codigoNuevo: paso.codigo })
            }
          />
          <div className="flex gap-2">
            <Boton
              type="button"
              variante="secundario"
              onClick={volver}
              className="flex-1"
            >
              Cancelar
            </Boton>
            <Boton
              type="button"
              variante="secundario"
              onClick={() =>
                ir({
                  tipo: 'crear',
                  codigo: paso.codigo,
                  nombre: texto.trim(),
                })
              }
              className="flex-1"
            >
              Crear nuevo
            </Boton>
          </div>
        </>
      )}

      {paso.tipo === 'crear' && (
        <FormProducto
          inicial={{ codigo: paso.codigo, nombre: paso.nombre }}
          alCancelar={volver}
          alGuardar={(p) =>
            terminar(
              `${p.nombre}: hay ${Number(p.stock)} ${NOMBRE_UNIDAD[p.unidad]}`,
            )
          }
        />
      )}

      {paso.tipo === 'datos' && (
        <DatosRegistro
          key={paso.producto.id}
          producto={paso.producto}
          codigoNuevo={paso.codigoNuevo}
          alCancelar={volver}
          alGuardar={terminar}
        />
      )}

      {camara && (
        <Suspense fallback={null}>
          <LectorCamara
            titulo="Escanear producto"
            alLeer={alLeer}
            yaLeido={leido}
            alCerrar={() => setCamara(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
