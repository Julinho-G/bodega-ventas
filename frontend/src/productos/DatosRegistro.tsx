/**
 * Segundo paso del registro rápido: con el producto ya elegido, cuántos se agregan
 * y a cuánto se compra y se vende. Todo se guarda en una sola petición.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Aviso, Boton, Campo } from '../componentes/ui';
import { api } from '../lib/api';
import {
  aCentimos,
  leerCantidadOCero,
  leerMonto,
  solesDeCentimos,
} from '../lib/dinero';
import { NOMBRE_UNIDAD } from '../lib/textos';
import type { Producto } from '../tipos';

type Props = {
  producto: Producto;
  /** Código recién escaneado que se le va a asignar (si todavía no lo tenía) */
  codigoNuevo?: string;
  alGuardar: (mensaje: string) => void;
  alCancelar: () => void;
};

/** Suma sin errores de decimales: 0.1 + 0.2 = 0.3 */
const sumar = (a: number, b: number) => Math.round((a + b) * 1000) / 1000;

export default function DatosRegistro({
  producto: p,
  codigoNuevo,
  alGuardar,
  alCancelar,
}: Props) {
  const queryClient = useQueryClient();
  const u = NOMBRE_UNIDAD[p.unidad];
  const stock = Number(p.stock);
  const [cant, setCant] = useState('');
  const [costo, setCosto] = useState(Number(p.precioCompra).toFixed(2));
  const [precio, setPrecio] = useState(Number(p.precioVenta).toFixed(2));
  const [error, setError] = useState<string | null>(null);

  const cantNum = cant.trim() ? leerCantidadOCero(cant, p.unidad) : 0;
  const costoNum = leerMonto(costo);
  const precioNum = leerMonto(precio);
  const ganancia =
    costoNum !== null && precioNum !== null
      ? aCentimos(precioNum) - aCentimos(costoNum)
      : null;

  const guardar = useMutation({
    mutationFn: ({
      cantidad,
      ...datos
    }: {
      cantidad: number;
      precioCompra: number;
      precioVenta: number;
      codigoBarras?: string;
    }) =>
      cantidad > 0
        ? api('/inventario/ingresos', {
            metodo: 'POST',
            cuerpo: { items: [{ productoId: p.id, cantidad, ...datos }] },
          })
        : api(`/productos/${p.id}`, { metodo: 'PATCH', cuerpo: datos }),
    onSuccess: async (_r, { cantidad }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['productos'] }),
        queryClient.invalidateQueries({ queryKey: ['kardex', p.id] }),
      ]);
      alGuardar(`${p.nombre}: hay ${sumar(stock, cantidad)} ${u}`);
    },
    onError: (e) => setError(e.message),
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    const errorDe =
      cantNum === null
        ? p.unidad === 'UND'
          ? 'Escribe una cantidad entera, por ejemplo 12'
          : 'Escribe la cantidad con hasta 3 decimales, por ejemplo 2.5'
        : costoNum === null
          ? 'Escribe el costo con hasta 2 decimales, por ejemplo 3.60'
          : precioNum === null || precioNum <= 0
            ? 'Escribe el precio de venta, por ejemplo 4.50'
            : precioNum < costoNum
              ? 'El precio de venta no puede ser menor que el costo'
              : null;
    if (errorDe) return setError(errorDe);
    setError(null);
    guardar.mutate({
      cantidad: cantNum!,
      precioCompra: costoNum!,
      precioVenta: precioNum!,
      ...(codigoNuevo && { codigoBarras: codigoNuevo }),
    });
  }

  return (
    <form
      onSubmit={enviar}
      onChange={() => error && setError(null)}
      className="flex flex-col gap-4 rounded-xl border border-linea bg-papel p-5"
    >
      <div>
        <h2 className="text-lg font-bold">{p.nombre}</h2>
        <p className="text-tinta-suave tabular-nums">
          {codigoNuevo
            ? `Código nuevo: ${codigoNuevo}`
            : p.codigoBarras
              ? `Cód. ${p.codigoBarras}`
              : 'Sin código de barras'}
        </p>
      </div>
      <Campo
        etiqueta={`¿Cuántos ${u} agregas?`}
        id="r-cantidad"
        value={cant}
        onChange={(e) => setCant(e.target.value)}
        inputMode={p.unidad === 'UND' ? 'numeric' : 'decimal'}
        placeholder="0"
        autoComplete="off"
        autoFocus
        ayuda={
          cantNum
            ? `Hay ${stock} ${u}. Quedarán ${sumar(stock, cantNum)} ${u}.`
            : `El sistema tiene ${stock} ${u}. Déjalo vacío si no agregas nada.`
        }
      />
      <div className="grid grid-cols-2 gap-3">
        <Campo
          etiqueta="Te cuesta (S/)"
          id="r-costo"
          value={costo}
          onChange={(e) => setCosto(e.target.value)}
          onFocus={(e) => e.target.select()}
          inputMode="decimal"
          autoComplete="off"
        />
        <Campo
          etiqueta="Lo vendes a (S/)"
          id="r-precio"
          value={precio}
          onChange={(e) => setPrecio(e.target.value)}
          onFocus={(e) => e.target.select()}
          inputMode="decimal"
          autoComplete="off"
        />
      </div>
      {ganancia !== null && (
        <p
          className={`-mt-1 text-sm ${ganancia < 0 ? 'font-semibold text-rojo' : 'text-tinta-suave'}`}
        >
          {ganancia < 0
            ? `Pierdes ${solesDeCentimos(-ganancia)} por ${u}.`
            : `Ganas ${solesDeCentimos(ganancia)} por ${u}.`}
        </p>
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
        <Boton
          type="submit"
          disabled={guardar.isPending}
          className="flex-1 px-2 whitespace-nowrap"
        >
          {guardar.isPending ? 'Guardando…' : 'Guardar y seguir'}
        </Boton>
      </div>
    </form>
  );
}
