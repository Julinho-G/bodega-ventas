/** Cámara de mentira para las pruebas: un lienzo donde se dibujan códigos EAN-13 de verdad */
import type { Page } from '@playwright/test';

/** Reemplaza la cámara por un lienzo; window.mostrar(codigo) pone un producto delante */
export async function camaraSimulada(page: Page) {
  await page.addInitScript(() => {
    const L =
      '0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011'.split(
        ' ',
      );
    const invertir = (s: string) =>
      s.replace(/./g, (b) => (b === '0' ? '1' : '0'));
    const R = L.map(invertir);
    const G = R.map((s) => [...s].reverse().join(''));
    const PARIDAD =
      'LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL'.split(
        ' ',
      );
    const barras = (c: string) => {
      const d = [...c].map(Number);
      const izq = d
        .slice(1, 7)
        .map((n, i) => (PARIDAD[d[0]][i] === 'L' ? L : G)[n]);
      return `101${izq.join('')}01010${d
        .slice(7)
        .map((n) => R[n])
        .join('')}101`;
    };

    const lienzo = document.createElement('canvas');
    lienzo.width = 1280;
    lienzo.height = 720;
    const ctx = lienzo.getContext('2d')!;
    let codigo = '';
    setInterval(() => {
      ctx.resetTransform();
      ctx.fillStyle = '#9a8f80';
      ctx.fillRect(0, 0, 1280, 720);
      if (!codigo) return;
      // Etiqueta un poco girada, como cuando se sostiene el producto con la mano
      ctx.translate(640, 360);
      ctx.rotate(0.12);
      ctx.fillStyle = '#f4f1ea';
      ctx.fillRect(-240, -110, 480, 220);
      ctx.fillStyle = '#222';
      [...barras(codigo)].forEach((b, i) => {
        if (b === '1') ctx.fillRect(-190 + i * 4, -80, 4, 160);
      });
    }, 50);

    const w = window as any;
    w.pistas = [];
    w.mostrar = (c: string) => (codigo = c);
    navigator.mediaDevices.getUserMedia = async () => {
      const flujo = lienzo.captureStream(20);
      w.pistas.push(...flujo.getTracks());
      return flujo;
    };
  });
}

export const mostrar = (page: Page, codigo: string) =>
  page.evaluate((c) => (window as any).mostrar(c), codigo);
export const camarasEncendidas = (page: Page) =>
  page.evaluate(
    () =>
      (window as any).pistas.filter((t: any) => t.readyState === 'live').length,
  );
