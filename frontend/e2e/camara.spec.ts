/**
 * Escanear con la cámara. La cámara es simulada: un lienzo donde se dibujan códigos
 * EAN-13 de verdad. El lector (zxing-wasm) es el real, el mismo que usa el celular.
 */
import type { Page } from '@playwright/test';
import {
  anchoDePagina,
  crearCajero,
  expect,
  ingresar,
  llamar,
  test,
  tokenAdmin,
  unico,
} from './ayudas.ts';

test.use({ viewport: { width: 390, height: 844 } });

// Dígito de control válido: el lector descarta los códigos mal formados
const CODIGO = '7750243001236';

/** Reemplaza la cámara por un lienzo; window.mostrar(codigo) pone un producto delante */
async function camaraSimulada(page: Page) {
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

const mostrar = (page: Page, codigo: string) =>
  page.evaluate((c) => (window as any).mostrar(c), codigo);
const camarasEncendidas = (page: Page) =>
  page.evaluate(
    () =>
      (window as any).pistas.filter((t: any) => t.readyState === 'live').length,
  );

test('vender escaneando con la cámara del celular', async ({ page }) => {
  await camaraSimulada(page);
  const nombre = `Atún cámara ${unico()}`;
  await llamar('/productos', {
    token: await tokenAdmin(),
    cuerpo: {
      nombre,
      codigoBarras: CODIGO,
      categoriaId: 1,
      precioCompra: 3.6,
      precioVenta: 4.5,
      stockInicial: 20,
    },
  });
  const cajero = await crearCajero('Cámara Cajero');
  await llamar('/caja/abrir', {
    token: cajero.token,
    cuerpo: { montoInicial: 50 },
  });
  await ingresar(page, cajero.usuario, cajero.password);

  const ventana = page.getByRole('dialog', { name: 'Escanear productos' });
  const aviso = ventana.getByRole('status');
  const cantidad = page.getByLabel(`Cantidad de ${nombre}`);

  await page.getByRole('button', { name: 'Escanear con la cámara' }).click();
  await expect(aviso).toContainText('Pon el código de barras');

  await test.step('un producto quieto delante de la cámara se agrega UNA vez', async () => {
    await mostrar(page, CODIGO);
    await expect(aviso).toHaveText(`Agregado: ${nombre}, S/ 4.50`);
    await page.waitForTimeout(3000);
    await expect(cantidad).toHaveValue('1');
  });

  await test.step('si se retira y se vuelve a mostrar, suma otro', async () => {
    await mostrar(page, '');
    await page.waitForTimeout(1600);
    await mostrar(page, CODIGO);
    await expect(cantidad).toHaveValue('2');
  });

  await test.step('un código que no está registrado lo dice y no agrega nada', async () => {
    await mostrar(page, '4006381333931');
    await expect(aviso).toHaveText(
      'No hay ningún producto con el código 4006381333931',
    );
    await expect(cantidad).toHaveValue('2');
  });

  await test.step('al cerrar se apaga la cámara', async () => {
    expect(await anchoDePagina(page)).toBeLessThanOrEqual(390);
    expect(await camarasEncendidas(page)).toBe(1);
    await page.getByRole('button', { name: 'Cerrar la cámara' }).click();
    await expect(ventana).toBeHidden();
    expect(await camarasEncendidas(page)).toBe(0);
    await expect(page.locator('[aria-live=polite]').first()).toHaveText(
      'S/ 9.00',
    );
  });
});

test('registrar el código de un producto con la cámara', async ({ page }) => {
  await camaraSimulada(page);
  const nombre = `Galleta cámara ${unico()}`;
  const token = await tokenAdmin();
  const { id } = await llamar('/productos', {
    token,
    cuerpo: { nombre, categoriaId: 1, precioCompra: 1, precioVenta: 1.5 },
  });
  await ingresar(page, 'admin', 'admin123');
  await page.click('nav >> text=Productos');
  await page
    .getByPlaceholder(/Buscar|nombre|código/i)
    .first()
    .fill(nombre);
  await page.getByRole('button', { name: new RegExp(nombre) }).click();
  await page.getByRole('button', { name: 'Editar' }).click();

  await page.getByRole('button', { name: 'Escanear con la cámara' }).click();
  // UPC-A: la cámara lo ve como 0 + 12 dígitos y se guarda igual que con el lector USB
  await mostrar(page, '0036000291452');
  await expect(page.locator('#p-codigo')).toHaveValue('036000291452');
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(await camarasEncendidas(page)).toBe(0);
  await page.getByRole('button', { name: /Guardar/ }).click();
  await expect(page.getByText('Cód. 036000291452').first()).toBeVisible();
  const guardado = await llamar(`/productos/${id}`, { token });
  expect(guardado.codigoBarras).toBe('036000291452');
});

test('sin permiso de cámara explica qué hacer', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('no', 'NotAllowedError');
    };
  });
  const cajero = await crearCajero('Sin Permiso');
  await llamar('/caja/abrir', {
    token: cajero.token,
    cuerpo: { montoInicial: 50 },
  });
  await ingresar(page, cajero.usuario, cajero.password);
  await page.getByRole('button', { name: 'Escanear con la cámara' }).click();
  await expect(page.getByRole('alert')).toContainText('no tiene permiso');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});
