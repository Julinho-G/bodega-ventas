/** Resultados de una búsqueda por nombre para elegir UN producto */
import { useQuery } from '@tanstack/react-query';
import { Aviso } from '../componentes/ui';
import { api } from '../lib/api';
import { soles } from '../lib/dinero';
import { NOMBRE_UNIDAD } from '../lib/textos';
import { useRetrasado } from '../lib/useRetrasado';
import type { Pagina, Producto } from '../tipos';

export default function ListaElegir({
  texto,
  soloSinCodigo = false,
  alElegir,
}: {
  texto: string;
  /** Los que ya tienen código no se pueden elegir: sería otra presentación */
  soloSinCodigo?: boolean;
  alElegir: (producto: Producto) => void;
}) {
  const buscar = useRetrasado(texto.trim(), 250);
  const resultado = useQuery({
    queryKey: ['productos', 'elegir', buscar],
    queryFn: () =>
      api<Pagina<Producto>>(
        `/productos?buscar=${encodeURIComponent(buscar)}&limite=20`,
      ),
    enabled: buscar.length >= 2,
  });
  if (buscar.length < 2 || resultado.isPending) return null;
  if (resultado.isError) return <Aviso>{resultado.error.message}</Aviso>;

  const { datos, total } = resultado.data;
  if (datos.length === 0)
    return (
      <p className="text-tinta-suave">
        No hay productos que coincidan con “{buscar}”.
      </p>
    );

  return (
    <div>
      <ul
        aria-label="Productos encontrados"
        className="overflow-hidden rounded-xl border border-linea bg-papel"
      >
        {datos.map((p) => {
          const ocupado = soloSinCodigo && p.codigoBarras !== null;
          return (
            <li key={p.id} className="border-b border-linea/60 last:border-0">
              <button
                type="button"
                disabled={ocupado}
                onClick={() => alElegir(p)}
                className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-pared focus-visible:bg-pared focus-visible:outline-none disabled:opacity-50"
              >
                <span className="min-w-0">
                  <span className="font-semibold break-words">{p.nombre}</span>
                  <span className="block text-sm text-tinta-suave">
                    {ocupado
                      ? 'Ya tiene otro código'
                      : `Hay ${Number(p.stock)} ${NOMBRE_UNIDAD[p.unidad]}`}
                  </span>
                </span>
                <span className="font-semibold whitespace-nowrap tabular-nums">
                  {soles(p.precioVenta)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {total > datos.length && (
        <p className="mt-2 text-sm text-tinta-suave">
          Hay {total - datos.length} más: escribe un poco más del nombre.
        </p>
      )}
    </div>
  );
}
