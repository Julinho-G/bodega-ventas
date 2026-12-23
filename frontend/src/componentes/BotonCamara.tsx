/** Botón que abre el lector de códigos de barras con la cámara */
import { ScanBarcode } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import type { ResultadoLectura } from './LectorCamara';

const LectorCamara = lazy(() => import('./LectorCamara'));

export default function BotonCamara({
  titulo,
  alLeer,
  className = '',
}: {
  titulo: string;
  alLeer: (codigo: string) => Promise<ResultadoLectura> | ResultadoLectura;
  className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label="Escanear con la cámara"
        title="Escanear con la cámara"
        className={`grid shrink-0 place-items-center rounded-lg border border-linea bg-papel hover:border-tinta focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tinta ${className}`}
      >
        <ScanBarcode aria-hidden className="size-6" />
      </button>
      {abierto && (
        <Suspense fallback={null}>
          <LectorCamara
            titulo={titulo}
            alLeer={alLeer}
            alCerrar={() => setAbierto(false)}
          />
        </Suspense>
      )}
    </>
  );
}
