import { soles } from '../lib/dinero';

/** Cómo quedó una caja, según la diferencia entre lo contado y lo esperado */
export function estadoTurno(diferencia: string | null) {
  if (diferencia === null) return { texto: 'Abierta', color: 'text-tinta' };
  const d = Number(diferencia);
  if (d === 0) return { texto: 'Cuadró', color: 'text-verde' };
  return d < 0
    ? { texto: `Faltó ${soles(-d)}`, color: 'text-rojo' }
    : { texto: `Sobró ${soles(d)}`, color: 'text-rojo' };
}
