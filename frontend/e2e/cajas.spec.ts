/** Historial de cajas: el administrador revisa los turnos de sus empleados */
import {
  anchoDePagina,
  crearCajero,
  expect,
  ingresar,
  llamar,
  PRODUCTO,
  test,
  unico,
} from './ayudas.ts';

test('el administrador ve quién cuadró, quién no y en qué salió dinero', async ({
  page,
}) => {
  const nombre = `Lucía ${unico()}`;
  const { token } = await crearCajero(nombre);
  const caja = (ruta: string, cuerpo: object) =>
    llamar(`/caja/${ruta}`, { token, cuerpo });
  const vender = (metodoPago: string) =>
    llamar('/ventas', {
      token,
      cuerpo: {
        items: [{ productoId: PRODUCTO.incaKola, cantidad: 2 }],
        metodoPago,
      },
    });

  // Turno 1: 50 + 5 en efectivo − 10 = 45; cuenta 43 (faltan 2). Además 5 con Yape
  await caja('abrir', { montoInicial: 50 });
  await vender('EFECTIVO');
  await vender('YAPE');
  await caja('movimientos', {
    tipo: 'SALIDA',
    monto: 10,
    motivo: 'Proveedor de pan',
  });
  await caja('cerrar', { montoContado: 43 });
  // Turno 2: cuadra. Turno 3: sigue abierto
  await caja('abrir', { montoInicial: 20 });
  await caja('cerrar', { montoContado: 20 });
  await caja('abrir', { montoInicial: 30 });

  await page.setViewportSize({ width: 390, height: 844 });
  await ingresar(page, 'admin', 'admin123');
  await page.click('nav >> text=Cajas');
  await page.selectOption('#filtro-empleado', { label: nombre });
  const filas = page
    .getByRole('list', { name: 'Historial de cajas' })
    .locator('li');

  await expect(filas).toHaveCount(3);
  await expect(filas.nth(0)).toContainText('Abierta');
  await expect(filas.nth(1)).toContainText('Cuadró');
  await expect(filas.nth(2)).toContainText('Faltó S/ 2.00');
  await expect(filas.nth(2)).toContainText('Vendió S/ 10.00');
  await expect(filas.nth(2)).toContainText('Sacó S/ 10.00');

  await filas.nth(2).getByRole('button').click();
  const ficha = page.locator('#ficha-turno');
  await expect(
    ficha.getByRole('heading', { name: `Caja de ${nombre}` }),
  ).toBeVisible();
  await expect(ficha).toContainText('Faltó S/ 2.00');
  await expect(ficha).toContainText('Debe haber en el cajónS/ 45.00');
  await expect(ficha).toContainText('Contó al cerrarS/ 43.00');
  await expect(ficha).toContainText('Proveedor de pan');
  expect(await anchoDePagina(page)).toBeLessThanOrEqual(390);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: '/tmp/cj.png' });
});

test('más de 30 cajas: se cargan las más antiguas', async ({ page }) => {
  const nombre = `Antiguo ${unico()}`;
  const { token } = await crearCajero(nombre);
  for (let i = 0; i < 32; i++) {
    await llamar('/caja/abrir', { token, cuerpo: { montoInicial: i } });
    await llamar('/caja/cerrar', { token, cuerpo: { montoContado: i } });
  }
  await ingresar(page, 'admin', 'admin123');
  await page.goto('/cajas');
  await page.selectOption('#filtro-empleado', { label: nombre });
  const filas = page
    .getByRole('list', { name: 'Historial de cajas' })
    .locator('li');
  await expect(filas).toHaveCount(30);
  await page.getByRole('button', { name: 'Ver cajas más antiguas' }).click();
  await expect(filas).toHaveCount(32);
  await expect(
    page.getByRole('button', { name: 'Ver cajas más antiguas' }),
  ).toHaveCount(0);
});

test('el cajero no ve las cajas de los demás', async ({ page }) => {
  const cajero = await crearCajero('Cajero Curioso');
  await ingresar(page, cajero.usuario, cajero.password);
  await expect(
    page.locator('nav').getByText('Cajas', { exact: true }),
  ).toHaveCount(0);
  await page.goto('/cajas');
  await expect(
    page.getByText('Solo el administrador puede ver las cajas de todos.'),
  ).toBeVisible();
});
