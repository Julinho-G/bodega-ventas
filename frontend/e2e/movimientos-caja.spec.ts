/** Mi caja: dinero que entra o sale del cajón, y Yape/Plin/tarjeta por separado */
import {
  anchoDePagina,
  crearCajero,
  expect,
  ingresar,
  llamar,
  PRODUCTO,
  test,
} from './ayudas.ts';

test('sacar y agregar dinero cambia lo que debe haber en el cajón', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { usuario, password, token } = await crearCajero('Pedro Cuadre');
  await llamar('/caja/abrir', { token, cuerpo: { montoInicial: 50 } });
  for (const metodoPago of ['EFECTIVO', 'YAPE']) {
    await llamar('/ventas', {
      token,
      cuerpo: {
        items: [{ productoId: PRODUCTO.arroz, cantidad: 2 }],
        metodoPago,
      },
    });
  }
  await ingresar(page, usuario, password);
  await page.click('nav >> text=Mi caja');
  const cajon = page.locator('main .cifra').first();
  const guardar = page.getByRole('button', { name: 'Guardar' });

  await test.step('el Yape no suma al cajón y se muestra aparte', async () => {
    await expect(cajon).toHaveText('S/ 59.00');
    const digital = page.locator('section', {
      has: page.getByRole('heading', { name: 'Yape, Plin y tarjeta' }),
    });
    await expect(digital.locator('dl > div').first()).toHaveText(
      /Yape\s*S\/ 9\.00/,
    );
  });

  await test.step('una salida exige motivo y no supera lo que hay', async () => {
    await page.getByRole('button', { name: 'Sacar dinero' }).click();
    await page.fill('#mov-monto', '80');
    await guardar.click();
    await expect(page.getByRole('alert')).toHaveText(
      'En el cajón solo debe haber S/ 59.00.',
    );
    await page.fill('#mov-monto', '20,50');
    await guardar.click();
    await expect(page.getByRole('alert')).toHaveText(
      'Escribe para qué es el dinero',
    );
    await page.fill('#mov-motivo', 'Proveedor de pan');
    await guardar.click();
    await expect(page.getByRole('status')).toHaveText(
      'Salida registrada: S/ 20.50, Proveedor de pan.',
    );
    await expect(cajon).toHaveText('S/ 38.50');
  });

  await test.step('un ingreso suma y ambos quedan en la lista', async () => {
    await page.getByRole('button', { name: 'Agregar dinero' }).click();
    await page.fill('#mov-monto', '10');
    await page.fill('#mov-motivo', 'Más sencillo');
    await guardar.click();
    await expect(cajon).toHaveText('S/ 48.50');
    const lista = page.getByRole('list', { name: /Ingresos y salidas/ });
    await expect(lista.locator('li')).toHaveCount(2);
    await expect(lista.locator('li').last()).toContainText('− S/ 20.50');
    expect(await anchoDePagina(page)).toBeLessThanOrEqual(390);
    await page.screenshot({ path: '/tmp/c.png', fullPage: true });
  });

  await test.step('al cerrar cuadra y recuerda lo cobrado con Yape', async () => {
    await page.fill('#contado', '48.50');
    await page.getByRole('button', { name: 'Cerrar caja' }).click();
    await expect(page.getByText('La caja cuadra exacto.')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Yape, Plin y tarjeta' }),
    ).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
  });
});
