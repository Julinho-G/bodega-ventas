/** Usuarios: el administrador crea cajeros, cambia contraseñas y quita el acceso */
import {
  anchoDePagina,
  crearCajero,
  expect,
  ingresar,
  llamar,
  test,
  unico,
} from './ayudas.ts';

test('dar y quitar acceso a un cajero', async ({ page, browser }) => {
  const cuenta = `maria${unico()}`;
  const nombre = `María ${unico()}`;
  await ingresar(page, 'admin', 'admin123');
  await page.click('nav >> text=Usuarios');
  const fila = page.getByRole('button', { name: new RegExp(nombre) });

  await test.step('avisa si faltan datos', async () => {
    await page.click('text=Nuevo usuario');
    await page.fill('#u-nombre', nombre);
    await page.fill('#u-usuario', 'maría q');
    await page.fill('#u-password', '123');
    await page.getByRole('button', { name: 'Crear usuario' }).click();
    await expect(page.getByRole('alert')).toContainText('sin tilde');
    await page.fill('#u-usuario', 'ADMIN');
    await page.getByRole('button', { name: 'Crear usuario' }).click();
    await expect(page.getByRole('alert')).toContainText('al menos 6');
    await page.fill('#u-password', 'clave123');
    await page.getByRole('button', { name: 'Crear usuario' }).click();
    await expect(page.getByRole('alert')).toHaveText(
      'El usuario "admin" ya existe',
    );
  });

  await test.step('crea al cajero', async () => {
    await page.fill('#u-usuario', cuenta);
    await page.getByRole('button', { name: 'Crear usuario' }).click();
    await expect(page.getByRole('status')).toHaveText(
      `Listo: ${nombre} ya puede ingresar como ${cuenta}.`,
    );
    await expect(fila).toContainText('Cajero');
    await expect(fila).toContainText('Activo');
  });

  // El cajero, en su propio celular
  const celular = await browser.newContext({
    baseURL: 'http://localhost:5174',
    viewport: { width: 390, height: 844 },
  });
  const suPagina = await celular.newPage();

  await test.step('el cajero ingresa y no ve lo del administrador', async () => {
    await ingresar(suPagina, cuenta, 'clave123');
    await expect(suPagina.locator('nav').getByText('Vender')).toBeVisible();
    await expect(suPagina.locator('nav').getByText('Usuarios')).toHaveCount(0);
    await suPagina.goto('/usuarios');
    await expect(
      suPagina.getByText('Solo el administrador puede gestionar'),
    ).toBeVisible();
    const { accessToken } = await llamar('/auth/login', {
      cuerpo: { usuario: cuenta, password: 'clave123' },
    });
    await llamar('/caja/abrir', {
      token: accessToken,
      cuerpo: { montoInicial: 20 },
    });
  });

  await test.step('le cambia la contraseña', async () => {
    await page.reload();
    await expect(fila).toContainText('Caja abierta');
    await fila.click();
    await page.fill('#u-password', 'nueva456');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByRole('status')).toContainText('Cambios guardados');
    await llamar('/auth/login', {
      cuerpo: { usuario: cuenta, password: 'nueva456' },
    });
    await expect(
      llamar('/auth/login', {
        cuerpo: { usuario: cuenta, password: 'clave123' },
      }),
    ).rejects.toThrow();
  });

  await test.step('al desactivarlo pierde el acceso de inmediato', async () => {
    await fila.click();
    await page.getByLabel('Puede ingresar al sistema').uncheck();
    await expect(page.getByRole('alert')).toContainText(
      'Tiene su caja abierta',
    );
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(fila).toContainText('Desactivado');
    await suPagina.goto('/');
    await expect(suPagina.locator('#usuario')).toBeVisible();
    await suPagina.fill('#usuario', cuenta);
    await suPagina.fill('#password', 'nueva456');
    await suPagina.click('button[type=submit]');
    await expect(suPagina.getByRole('alert')).toHaveText(
      'Tu usuario está desactivado',
    );
  });
  await celular.close();
});

test('el administrador no puede quitarse el acceso; la lista cabe en el celular', async ({
  page,
}) => {
  await crearCajero('Cajera con un nombre bastante largo para la lista');
  await page.setViewportSize({ width: 390, height: 844 });
  await ingresar(page, 'admin', 'admin123');
  await page.goto('/usuarios');
  await page.getByRole('button', { name: /\(tú\)/ }).click();
  await expect(page.getByText('Este es tu usuario')).toBeVisible();
  await expect(page.getByLabel('Puede ingresar al sistema')).toHaveCount(0);
  await expect(page.getByRole('radio')).toHaveCount(0);
  expect(await anchoDePagina(page)).toBeLessThanOrEqual(390);
  // En una laptop se ven todas las secciones sin desplazar el menú
  await page.setViewportSize({ width: 1024, height: 768 });
  const nav = page.locator('nav[aria-label=Secciones]');
  expect(
    await nav.evaluate((n) => n.scrollWidth - n.clientWidth),
  ).toBeLessThanOrEqual(0);
});
