/**
 * Estante de bodega dibujado en SVG para la pantalla de ingreso.
 * Va dentro del código (no es una imagen descargada): funciona sin internet.
 */

// Colores de los productos (sobre el fondo azul oscuro del panel)
const ROJO = '#e0533f';
const VERDE = '#3fa46a';
const NARANJA = '#f08a2c';
const AZUL = '#4d8fe0';
const CREMA = '#f3ead8';
const AMARILLO = '#f5c542';

/** Tablas del estante: altura donde se apoyan los productos */
const TABLAS = [178, 318, 458];

function Botella({
  x,
  color,
  alto = 92,
}: {
  x: number;
  color: string;
  alto?: number;
}) {
  const base = TABLAS[0];
  const arriba = base - alto;
  return (
    <g>
      <rect
        x={x + 11}
        y={arriba - 30}
        width={14}
        height={34}
        rx={4}
        fill={color}
      />
      <rect
        x={x + 10}
        y={arriba - 36}
        width={16}
        height={8}
        rx={2}
        fill={CREMA}
      />
      <rect x={x} y={arriba} width={36} height={alto} rx={9} fill={color} />
      <rect
        x={x}
        y={arriba + alto * 0.38}
        width={36}
        height={22}
        fill={CREMA}
        opacity={0.9}
      />
      <rect
        x={x + 5}
        y={arriba + 8}
        width={5}
        height={alto * 0.26}
        rx={2.5}
        fill="#fff"
        opacity={0.28}
      />
    </g>
  );
}

function Caja({
  x,
  ancho,
  alto,
  color,
}: {
  x: number;
  ancho: number;
  alto: number;
  color: string;
}) {
  const base = TABLAS[1];
  return (
    <g>
      <rect
        x={x}
        y={base - alto}
        width={ancho}
        height={alto}
        rx={3}
        fill={color}
      />
      <rect
        x={x + 6}
        y={base - alto + 14}
        width={ancho - 12}
        height={alto * 0.32}
        rx={2}
        fill={CREMA}
        opacity={0.92}
      />
      <circle
        cx={x + ancho / 2}
        cy={base - alto * 0.3}
        r={ancho * 0.16}
        fill="#fff"
        opacity={0.3}
      />
    </g>
  );
}

function CajaLeche({ x }: { x: number }) {
  const base = TABLAS[1];
  return (
    <g>
      <polygon
        points={`${x},${base - 72} ${x + 18},${base - 90} ${x + 36},${base - 72}`}
        fill={CREMA}
      />
      <rect x={x} y={base - 72} width={36} height={72} rx={2} fill="#fdfbf6" />
      <rect x={x} y={base - 46} width={36} height={20} fill={AZUL} />
    </g>
  );
}

function Lata({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g>
      <rect x={x} y={y - 44} width={32} height={44} rx={5} fill={color} />
      <rect
        x={x}
        y={y - 30}
        width={32}
        height={14}
        fill={CREMA}
        opacity={0.85}
      />
      <rect x={x + 2} y={y - 46} width={28} height={4} rx={2} fill="#c9d2dc" />
    </g>
  );
}

function Saco({
  x,
  color,
  texto,
}: {
  x: number;
  color: string;
  texto: string;
}) {
  const base = TABLAS[2];
  return (
    <g>
      <path
        d={`M${x + 10},${base - 92} Q${x + 36},${base - 82} ${x + 62},${base - 92}
            L${x + 70},${base - 12} Q${x + 70},${base} ${x + 58},${base}
            L${x + 14},${base} Q${x + 2},${base} ${x + 2},${base - 12} Z`}
        fill={CREMA}
      />
      <rect
        x={x + 16}
        y={base - 96}
        width={40}
        height={10}
        rx={5}
        fill={color}
      />
      <rect
        x={x + 6}
        y={base - 62}
        width={60}
        height={30}
        rx={4}
        fill={color}
      />
      <text
        x={x + 36}
        y={base - 42}
        textAnchor="middle"
        fontSize={texto.length > 6 ? 9.5 : 11}
        fontWeight={800}
        fill="#fff"
      >
        {texto}
      </text>
    </g>
  );
}

function Galonera({ x, color }: { x: number; color: string }) {
  const base = TABLAS[2];
  return (
    <g>
      <path
        d={`M${x},${base - 70} Q${x},${base - 84} ${x + 14},${base - 84} L${x + 30},${base - 84}
            L${x + 30},${base - 96} L${x + 42},${base - 96} L${x + 42},${base - 84}
            Q${x + 56},${base - 84} ${x + 56},${base - 70} L${x + 56},${base - 6}
            Q${x + 56},${base} ${x + 50},${base} L${x + 6},${base} Q${x},${base} ${x},${base - 6} Z`}
        fill={color}
      />
      <rect
        x={x + 8}
        y={base - 56}
        width={40}
        height={26}
        rx={3}
        fill={CREMA}
        opacity={0.9}
      />
    </g>
  );
}

/** Cartel amarillo de precio colgado del borde de la tabla */
function Cartel({
  x,
  tabla,
  texto,
}: {
  x: number;
  tabla: number;
  texto: string;
}) {
  const y = TABLAS[tabla] + 14;
  const ancho = texto.length * 8.2 + 30;
  return (
    <g transform={`rotate(${tabla % 2 ? 2 : -2} ${x} ${y})`}>
      <polygon
        points={`${x},${y + 13} ${x + 12},${y} ${x + ancho},${y} ${x + ancho},${y + 26} ${x + 12},${y + 26}`}
        fill="var(--color-cartulina)"
        stroke="var(--color-cartulina-borde)"
        strokeWidth={2}
      />
      <circle cx={x + 13} cy={y + 13} r={3.5} fill="var(--color-tinta)" />
      <text
        x={x + 22}
        y={y + 18}
        fontSize={13}
        fontWeight={800}
        fill="var(--color-tinta)"
      >
        {texto}
      </text>
    </g>
  );
}

export function IlustracionBodega({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 480 520"
      className={className}
      role="img"
      aria-label="Estante de bodega con bebidas, abarrotes y productos de limpieza"
    >
      {/* fondo del estante */}
      <rect x={28} y={24} width={424} height={448} rx={14} fill="#22304f" />
      <rect
        x={28}
        y={24}
        width={424}
        height={448}
        rx={14}
        fill="none"
        stroke="#33446b"
        strokeWidth={3}
      />

      {/* fila 1: bebidas */}
      <Botella x={58} color={ROJO} />
      <Botella x={102} color={ROJO} />
      <Botella x={146} color={VERDE} alto={84} />
      <Botella x={196} color={NARANJA} alto={100} />
      <Botella x={240} color={NARANJA} alto={100} />
      <Botella x={294} color={AZUL} alto={108} />
      <Botella x={338} color={AZUL} alto={108} />
      <Botella x={386} color={VERDE} alto={84} />

      {/* fila 2: abarrotes y lácteos */}
      <Caja x={56} ancho={54} alto={94} color={ROJO} />
      <Caja x={116} ancho={54} alto={94} color={AMARILLO} />
      <CajaLeche x={184} />
      <CajaLeche x={226} />
      <Lata x={278} y={TABLAS[1]} color={VERDE} />
      <Lata x={314} y={TABLAS[1]} color={VERDE} />
      <Lata x={296} y={TABLAS[1] - 46} color={ROJO} />
      <Lata x={360} y={TABLAS[1]} color={NARANJA} />
      <Lata x={396} y={TABLAS[1]} color={AZUL} />
      <Lata x={378} y={TABLAS[1] - 46} color={NARANJA} />

      {/* fila 3: sacos y limpieza */}
      <Saco x={54} color={VERDE} texto="ARROZ" />
      <Saco x={130} color={NARANJA} texto="AZÚCAR" />
      <Galonera x={222} color={AZUL} />
      <Galonera x={286} color={VERDE} />
      <Saco x={358} color={ROJO} texto="MENESTRA" />

      {/* tablas */}
      {TABLAS.map((y) => (
        <g key={y}>
          <rect x={20} y={y} width={440} height={16} rx={3} fill="#5a6c94" />
          <rect x={20} y={y} width={440} height={4} rx={2} fill="#7b8db5" />
        </g>
      ))}

      {/* carteles por categoría */}
      <Cartel x={70} tabla={0} texto="Bebidas" />
      <Cartel x={292} tabla={0} texto="Agua" />
      <Cartel x={70} tabla={1} texto="Abarrotes" />
      <Cartel x={276} tabla={1} texto="Conservas" />
      <Cartel x={70} tabla={2} texto="Granos" />
      <Cartel x={250} tabla={2} texto="Limpieza" />
    </svg>
  );
}
