/**
 * Lector de códigos de barras con la cámara (del celular o de la laptop).
 *
 *  - Lee EAN-13, EAN-8 y UPC-A: los códigos de los productos envasados.
 *  - La lectura se hace en el propio equipo con zxing-wasm: funciona sin internet y
 *    ninguna imagen sale del celular.
 *  - Los navegadores solo prestan la cámara en páginas seguras: https o localhost.
 *    Por eso el celular entra por https://IP-DE-LA-LAPTOP:8443 (ver produccion/celular.cmd).
 *
 * Se carga solo al tocar el botón de la cámara (ver BotonCamara), para no hacer
 * más pesada la página de quien usa el lector USB.
 */
import { Flashlight, X } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

// El lector se sirve desde este mismo sistema (por defecto lo bajaría de internet)
prepareZXingModule({
  overrides: {
    locateFile: (archivo: string, prefijo: string) =>
      archivo.endsWith('.wasm') ? wasmUrl : prefijo + archivo,
  },
});

export type ResultadoLectura = {
  ok: boolean;
  mensaje: string;
  /** true: se cierra la cámara después de esta lectura */
  cerrar?: boolean;
};

type Props = {
  titulo: string;
  /** Recibe cada código leído y devuelve qué mostrarle al usuario */
  alLeer: (codigo: string) => Promise<ResultadoLectura> | ResultadoLectura;
  alCerrar: () => void;
  /** Código atendido justo antes: se ignora mientras siga delante de la cámara */
  yaLeido?: string;
};

const PAUSA_MS = 100;
/** El mismo código solo se vuelve a leer si salió de la cámara este tiempo */
const FUERA_DE_VISTA_MS = 1200;
const PUERTO_SEGURO = import.meta.env.VITE_PUERTO_CELULAR ?? '8443';

/** Un UPC-A puede llegar como EAN-13 con un 0 delante; los lectores USB envían 12 dígitos */
const normalizar = (codigo: string) =>
  /^0\d{12}$/.test(codigo) ? codigo.slice(1) : codigo;

function explicarError(e: unknown): string {
  const nombre = e instanceof Error ? e.name : '';
  if (nombre === 'NotAllowedError')
    return 'El navegador no tiene permiso para usar la cámara. Actívalo en los permisos de esta página y vuelve a intentar.';
  if (nombre === 'NotFoundError' || nombre === 'OverconstrainedError')
    return 'Este equipo no tiene una cámara disponible.';
  if (nombre === 'NotReadableError')
    return 'Otra aplicación está usando la cámara. Ciérrala y vuelve a intentar.';
  return 'No se pudo abrir la cámara. Cierra esta ventana y vuelve a intentar.';
}

/** "Bip" corto si se leyó bien; más grave si hubo un problema */
function avisar(audio: AudioContext | null, ok: boolean) {
  navigator.vibrate?.(ok ? 80 : [80, 60, 80]);
  if (!audio) return;
  const tono = audio.createOscillator();
  const volumen = audio.createGain();
  tono.frequency.value = ok ? 1400 : 300;
  volumen.gain.value = 0.15;
  tono.connect(volumen).connect(audio.destination);
  tono.start();
  tono.stop(audio.currentTime + (ok ? 0.1 : 0.3));
}

export default function LectorCamara({
  titulo,
  alLeer,
  alCerrar,
  yaLeido = '',
}: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const pista = useRef<MediaStreamTrack | null>(null);
  const [lista, setLista] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoLectura | null>(null);
  const [tieneLinterna, setTieneLinterna] = useState(false);
  const [linterna, setLinterna] = useState(false);
  const insegura = !window.isSecureContext;

  const procesar = useEffectEvent(async (codigo: string) => alLeer(codigo));
  const cerrar = useEffectEvent(() => alCerrar());
  const codigoPrevio = useEffectEvent(() => yaLeido);

  useEffect(() => {
    const d = dialogo.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  useEffect(() => {
    if (insegura) return;
    let activo = true;
    let flujo: MediaStream | null = null;
    let espera: ReturnType<typeof setTimeout>;
    const audio = 'AudioContext' in window ? new AudioContext() : null;
    const lienzo = document.createElement('canvas');
    const ctx = lienzo.getContext('2d', { willReadFrequently: true });

    let candidato = ''; // se acepta un código cuando sale igual dos veces seguidas
    let ultimo = codigoPrevio();
    let ultimaVez = 0;

    async function leerCuadro() {
      const v = video.current;
      if (!v || !ctx || v.videoWidth === 0) return;
      lienzo.width = v.videoWidth;
      lienzo.height = v.videoHeight;
      ctx.drawImage(v, 0, 0);
      const [leido] = await readBarcodes(
        ctx.getImageData(0, 0, lienzo.width, lienzo.height),
        { formats: ['EAN13', 'EAN8', 'UPCA'], maxNumberOfSymbols: 1 },
      );
      if (!activo || !leido?.isValid) return;

      const codigo = normalizar(leido.text);
      const ahora = Date.now();
      if (codigo === ultimo && ahora - ultimaVez < FUERA_DE_VISTA_MS) {
        ultimaVez = ahora; // sigue delante de la cámara: no se cuenta otra vez
        return;
      }
      if (codigo !== candidato) {
        candidato = codigo;
        return;
      }
      candidato = '';
      const r = await procesar(codigo);
      ultimo = codigo;
      ultimaVez = Date.now();
      if (!activo) return;
      avisar(audio, r.ok);
      setResultado(r);
      if (r.cerrar) {
        activo = false;
        cerrar();
      }
    }

    async function repetir() {
      try {
        await leerCuadro();
      } catch {
        if (activo)
          setError(
            'No se pudo iniciar el lector. Recarga la página y vuelve a intentar.',
          );
        return;
      }
      if (activo) espera = setTimeout(repetir, PAUSA_MS);
    }

    async function abrir() {
      try {
        const nuevo = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' }, // la cámara de atrás
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
        // Se cerró la ventana mientras el usuario daba el permiso
        if (!activo) return nuevo.getTracks().forEach((t) => t.stop());
        flujo = nuevo;
        const t = nuevo.getVideoTracks()[0];
        pista.current = t;
        // "torch" existe en Android; TypeScript todavía no lo conoce
        const puede = t.getCapabilities?.() as { torch?: boolean } | undefined;
        setTieneLinterna(!!puede?.torch);
        t.addEventListener('ended', () => {
          if (activo)
            setError(
              'La cámara se apagó. Cierra esta ventana y vuelve a abrirla.',
            );
        });
        const v = video.current;
        if (!v) return;
        v.srcObject = nuevo;
        await v.play();
        if (!activo) return;
        setLista(true);
        ultimaVez = Date.now();
        repetir();
      } catch (e) {
        if (activo) setError(explicarError(e));
      }
    }
    abrir();

    return () => {
      activo = false;
      clearTimeout(espera);
      flujo?.getTracks().forEach((t) => t.stop());
      pista.current = null;
      audio?.close();
    };
  }, [insegura]);

  async function alternarLinterna() {
    const nueva = !linterna;
    try {
      await pista.current?.applyConstraints({
        advanced: [{ torch: nueva } as MediaTrackConstraintSet],
      });
      setLinterna(nueva);
    } catch {
      setTieneLinterna(false);
    }
  }

  const direccion = `https://${window.location.hostname}:${PUERTO_SEGURO}`;

  return (
    <dialog
      ref={dialogo}
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
      className="m-auto w-[min(100vw-1.5rem,32rem)] rounded-xl bg-papel p-0 text-tinta backdrop:bg-tinta/70"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <h2 className="text-lg font-bold">{titulo}</h2>
        <button
          type="button"
          onClick={alCerrar}
          aria-label="Cerrar la cámara"
          className="grid size-11 place-items-center rounded-lg border border-linea hover:border-tinta focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tinta"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>

      {insegura ? (
        <div className="flex flex-col gap-3 px-4 pb-5">
          <p>
            Para usar la cámara, abre el sistema con la dirección segura
            (empieza con https):
          </p>
          <a
            href={direccion}
            className="font-bold break-all underline underline-offset-2"
          >
            {direccion}
          </a>
          <p className="text-sm text-tinta-suave">
            La primera vez el navegador dirá que la conexión no es privada. Es
            tu propia laptop: elige “Configuración avanzada” y continúa.
          </p>
        </div>
      ) : error ? (
        <p role="alert" className="px-4 pb-5 font-medium text-rojo">
          {error}
        </p>
      ) : (
        <>
          <div className="relative aspect-[4/3] bg-tinta">
            <video
              ref={video}
              muted
              playsInline
              className="size-full object-cover"
            />
            {!lista && (
              <p className="absolute inset-0 grid place-items-center text-white">
                Abriendo la cámara…
              </p>
            )}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-[10%] inset-y-[28%] rounded-lg border-3 border-white/90"
            />
            {tieneLinterna && (
              <button
                type="button"
                onClick={alternarLinterna}
                aria-pressed={linterna}
                aria-label="Linterna"
                className={`absolute right-3 bottom-3 grid size-12 place-items-center rounded-lg ${
                  linterna ? 'bg-white text-tinta' : 'bg-tinta/80 text-white'
                }`}
              >
                <Flashlight aria-hidden className="size-6" />
              </button>
            )}
          </div>
          <p
            role="status"
            className={`min-h-16 px-4 py-3 font-semibold ${
              resultado === null
                ? 'text-tinta-suave'
                : resultado.ok
                  ? 'bg-verde-fondo text-verde'
                  : 'bg-rojo-fondo text-rojo'
            }`}
          >
            {resultado?.mensaje ??
              'Pon el código de barras dentro del recuadro, a un palmo de distancia.'}
          </p>
        </>
      )}
    </dialog>
  );
}
