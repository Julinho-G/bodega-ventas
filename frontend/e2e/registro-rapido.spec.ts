/** Registro rápido: escanear, asignar o crear, cantidad y precios, y al siguiente */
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
import { camaraSimulada, mostrar } from './camara-simulada.ts';

test.use({ viewport: { width: 390, height: 844 } });

/** EAN-13 distinto en cada prueba, con su dígito de control */
function codigoNuevo() {
  const base = `775${unico().padStart(9, '0').slice(-9)}`;
  const suma = [...base].reduce(
    (s, d, i) => s + Number(d) * (i % 2 ? 3 : 1),
    0,
  );
  return base + ((10 - (suma % 10)) % 10);
}

async function crearProducto(nombre: string, extra: object = {}) {
  return llamar('/productos', {
    token: await tokenAdmin(),
    cuerpo: {
      nombre,
      categoriaId: 1,
      precioCompra: 3,
      precioVenta: 4,
      ...extra,
    },
  });
}

test('con la cámara: asigna el código, guarda todo y sigue con el próximo', async ({
  page,
}) => {
  await camaraSimulada(page);
  const token = await tokenAdmin();
  const atun = await crearProducto(`Atún registro ${unico()}`);
  const codigo = codigoNuevo();
  const otroCodigo = codigoNuevo();
  await ingresar(page, 'admin', 'admin123');
  await page.click('nav >> text=Productos');
  await page.getByRole('link', { name: 'Registro rápido' }).click();
  const camara = page.getByRole('dialog');

  await test.step('código desconocido: pregunta de qué producto es', async () => {
    await page.getByRole('button', { name: 'Escanear con la cámara' }).click();
    await mostrar(page, codigo);
    await expect(
      page.getByRole('heading', { name: '¿De qué producto es?' }),
    ).toBeVisible();
    await expect(camara).toBeHidden();
    await page.fill('#r-asignar', atun.nombre);
    await page.getByRole('button', { name: new RegExp(atun.nombre) }).click();
    await expect(page.getByText(`Código nuevo: ${codigo}`)).toBeVisible();
  });

  await test.step('valida y guarda código, precios y stock juntos', async () => {
    await page.fill('#r-cantidad', '12');
    await page.fill('#r-costo', '5');
    await expect(page.getByText('Pierdes S/ 1.00 por und.')).toBeVisible();
    await page.getByRole('button', { name: 'Guardar y seguir' }).click();
    await expect(page.getByRole('alert')).toContainText('no puede ser menor');
    await page.fill('#r-precio', '6,20');
    await expect(page.getByText('Ganas S/ 1.20 por und.')).toBeVisible();
    await expect(page.getByText('Quedarán 12 und')).toBeVisible();
    expect(await anchoDePagina(page)).toBeLessThanOrEqual(390);
    await page.getByRole('button', { name: 'Guardar y seguir' }).click();
    // La cámara se abre sola para el siguiente
    await expect(camara).toBeVisible();
    const p = await llamar(`/productos/${atun.id}`, { token });
    expect(p.codigoBarras).toBe(codigo);
    expect([+p.stock, +p.precioCompra, +p.precioVenta]).toEqual([12, 5, 6.2]);
  });

  await test.step('el mismo producto, aún delante, no se vuelve a leer', async () => {
    await page.waitForTimeout(2500);
    await expect(camara).toBeVisible();
    await expect(page.locator('#r-cantidad')).toHaveCount(0);
  });

  await test.step('otro código nuevo: se crea el producto', async () => {
    const nombre = `Snack registro ${unico()}`;
    await mostrar(page, otroCodigo);
    await page.fill('#r-asignar', nombre);
    await page.getByRole('button', { name: 'Crear nuevo' }).click();
    await expect(page.locator('#p-codigo')).toHaveValue(otroCodigo);
    await expect(page.locator('#p-nombre')).toHaveValue(nombre);
    await page.selectOption('#p-categoria', { index: 1 });
    await page
      .getByLabel(/costo|compra/i)
      .first()
      .fill('1');
    await page
      .getByLabel(/precio de venta|venta/i)
      .first()
      .fill('1.50');
    await page.locator('form button[type=submit]').click();
    await expect(camara).toBeVisible();
    const p = await llamar(`/productos/codigo/${otroCodigo}`, { token });
    expect(p.nombre).toBe(nombre);
  });

  await test.step('un código ya registrado va directo a la cantidad y suma', async () => {
    await mostrar(page, codigo);
    await expect(
      page.getByRole('heading', { name: atun.nombre }),
    ).toBeVisible();
    await page.fill('#r-cantidad', '3');
    await page.getByRole('button', { name: 'Guardar y seguir' }).click();
    await expect(camara).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar la cámara' }).click();
    await expect(page.getByRole('status').first()).toHaveText(
      `Guardado. ${atun.nombre}: hay 15 und.`,
    );
    await expect(
      page.getByText('Registrados en esta visita (3)'),
    ).toBeVisible();
  });
});

test('sin cámara: por nombre (granel) y con lector USB', async ({ page }) => {
  const token = await tokenAdmin();
  const papa = await crearProducto(`Papa registro ${unico()}`, {
    unidad: 'KG',
  });
  const codigo = codigoNuevo();
  const conCodigo = await crearProducto(`Fideo registro ${unico()}`, {
    codigoBarras: codigo,
  });
  await ingresar(page, 'admin', 'admin123');
  await page.goto('/productos/registro');

  // Granel, sin código: solo precios primero (sin stock) y luego 10.5 kg
  await page.fill('#r-buscar', papa.nombre);
  await page.getByRole('button', { name: new RegExp(papa.nombre) }).click();
  await page.fill('#r-precio', '4.50');
  await page.getByRole('button', { name: 'Guardar y seguir' }).click();
  await expect(page.getByRole('status')).toContainText('hay 0 kg');
  await page.fill('#r-buscar', papa.nombre);
  await page.getByRole('button', { name: new RegExp(papa.nombre) }).click();
  await expect(page.locator('#r-precio')).toHaveValue('4.50');
  await page.fill('#r-cantidad', '10,5');
  await page.getByRole('button', { name: 'Guardar y seguir' }).click();
  await expect(page.getByRole('status')).toContainText('hay 10.5 kg');
  const kardex = await llamar(`/inventario/kardex/${papa.id}`, { token });
  expect(kardex.movimientos).toHaveLength(1);
  expect(kardex.cuadra).toBe(true);

  // El lector USB escribe el código y presiona Enter
  await page.fill('#r-buscar', codigo);
  await page.press('#r-buscar', 'Enter');
  await expect(
    page.getByRole('heading', { name: conCodigo.nombre }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();

  // Un código nuevo no se puede dar a un producto que ya tiene otro
  await page.fill('#r-buscar', codigoNuevo());
  await page.press('#r-buscar', 'Enter');
  await page.fill('#r-asignar', conCodigo.nombre);
  await expect(
    page.getByRole('button', { name: new RegExp(conCodigo.nombre) }),
  ).toBeDisabled();
});

test('el cajero no puede usar el registro rápido', async ({ page }) => {
  const cajero = await crearCajero('Cajero Registro');
  await ingresar(page, cajero.usuario, cajero.password);
  await page.goto('/productos/registro');
  await expect(
    page.getByText('Solo el administrador puede registrar'),
  ).toBeVisible();
});
