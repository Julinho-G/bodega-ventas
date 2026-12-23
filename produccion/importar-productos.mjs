/**
 * Carga productos desde un archivo CSV al sistema, usando la API (como si los
 * registrara el administrador uno por uno): se respetan todas las reglas y el
 * stock inicial queda en el kardex.
 *
 *   node produccion/importar-productos.mjs [archivo.csv] [opciones]
 *
 *   archivo.csv   por defecto produccion/catalogo-bodega-rural.csv
 *   --probar      solo revisa el archivo y muestra qué haría, sin cambiar nada
 *   --api URL     por defecto http://localhost:8080/api (el sistema de la bodega).
 *                 Para el modo desarrollo: --api http://localhost:3000/api
 *   --usuario U   por defecto admin
 *
 * La contraseña se pide al empezar (o se toma de la variable BODEGA_PASSWORD).
 *
 * Columnas del CSV (la primera fila son los títulos; se puede editar en Excel):
 *   categoria, nombre, unidad (UND/KG/LT), precio_compra, precio_venta,
 *   stock_inicial, stock_minimo, codigo_barras (opcional)
 * Acepta separador "," o ";" y decimales con punto o coma.
 *
 * - Las categorías que no existan se crean.
 * - Los productos que ya existen (mismo nombre, sin importar mayúsculas ni tildes,
 *   o mismo código de barras) se saltan: se puede ejecutar varias veces sin duplicar.
 * - Si el archivo tiene algún error, no se carga nada.
 */
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

// ---------- Opciones ----------
const args = process.argv.slice(2);
const opcion = (nombre, porDefecto) => {
  const i = args.indexOf(nombre);
  return i >= 0 ? args[i + 1] : porDefecto;
};
const PROBAR = args.includes('--probar');
const API = opcion('--api', 'http://localhost:8080/api').replace(/\/$/, '');
const USUARIO = opcion('--usuario', 'admin');
const valoresDeOpciones = new Set([opcion('--api'), opcion('--usuario')]);
const ARCHIVO =
  args.find((a) => !a.startsWith('--') && !valoresDeOpciones.has(a)) ??
  'produccion/catalogo-bodega-rural.csv';

// ---------- Leer el CSV ----------
/** Separa una línea CSV respetando comillas ("Galleta, 30 g") */
function separar(linea, sep) {
  const campos = [];
  let actual = '';
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (comillas) {
      if (ch === '"' && linea[i + 1] === '"') {
        actual += '"';
        i++;
      } else if (ch === '"') comillas = false;
      else actual += ch;
    } else if (ch === '"') comillas = true;
    else if (ch === sep) {
      campos.push(actual.trim());
      actual = '';
    } else actual += ch;
  }
  campos.push(actual.trim());
  return campos;
}

/** "4,50" o "4.50" → 4.5; vacío → valor por defecto */
const numero = (texto, porDefecto) => {
  if (texto === '' || texto === undefined) return porDefecto;
  const n = Number(texto.replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};
const decimales = (n) => (String(n).split('.')[1] ?? '').length;
const normalizar = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

let texto;
try {
  texto = readFileSync(ARCHIVO, 'utf8').replace(/^﻿/, '');
} catch {
  console.error(`No se encontró el archivo ${ARCHIVO}`);
  process.exit(1);
}
const lineas = texto.split(/\r?\n/);
const sep =
  (lineas[0].match(/;/g) ?? []).length > (lineas[0].match(/,/g) ?? []).length
    ? ';'
    : ',';
const titulos = separar(lineas[0], sep).map((t) => normalizar(t));
const COLUMNAS = [
  'categoria',
  'nombre',
  'unidad',
  'precio_compra',
  'precio_venta',
  'stock_inicial',
  'stock_minimo',
  'codigo_barras',
];
const faltan = COLUMNAS.slice(0, 5).filter((c) => !titulos.includes(c));
if (faltan.length) {
  console.error(`Al archivo le faltan las columnas: ${faltan.join(', ')}`);
  process.exit(1);
}

const errores = [];
const productos = [];
const vistos = new Map();
lineas.slice(1).forEach((linea, i) => {
  const n = i + 2; // número de fila como en Excel
  if (!linea.trim() || /^[;,\s]*$/.test(linea)) return;
  const campos = separar(linea, sep);
  const f = Object.fromEntries(titulos.map((t, j) => [t, campos[j] ?? '']));
  const p = {
    fila: n,
    categoria: f.categoria,
    nombre: f.nombre.replace(/\s+/g, ' '),
    unidad: (f.unidad || 'UND').toUpperCase(),
    precioCompra: numero(f.precio_compra),
    precioVenta: numero(f.precio_venta),
    stockInicial: numero(f.stock_inicial, 0),
    stockMinimo: numero(f.stock_minimo, 0),
    codigoBarras: (f.codigo_barras ?? '').replace(/\s/g, ''),
  };
  const mal = (m) =>
    errores.push(`Fila ${n} (${p.nombre || 'sin nombre'}): ${m}`);
  if (!p.categoria) mal('falta la categoría');
  if (!p.nombre) mal('falta el nombre');
  if (p.nombre.length > 120) mal('el nombre tiene más de 120 caracteres');
  if (!['UND', 'KG', 'LT'].includes(p.unidad))
    mal('la unidad debe ser UND, KG o LT');
  for (const [campo, v] of [
    ['precio_compra', p.precioCompra],
    ['precio_venta', p.precioVenta],
  ]) {
    if (!Number.isFinite(v) || v < 0 || decimales(v) > 2)
      mal(`${campo} debe ser un número con máximo 2 decimales`);
  }
  if (p.precioVenta === 0) mal('precio_venta debe ser mayor que 0');
  if (p.precioVenta < p.precioCompra)
    mal('el precio de venta es menor que el de compra');
  for (const [campo, v] of [
    ['stock_inicial', p.stockInicial],
    ['stock_minimo', p.stockMinimo],
  ]) {
    if (!Number.isFinite(v) || v < 0 || decimales(v) > 3)
      mal(`${campo} debe ser un número con máximo 3 decimales`);
    else if (p.unidad === 'UND' && !Number.isInteger(v))
      mal(`${campo} debe ser entero para productos por unidad`);
  }
  if (p.codigoBarras && !/^\d{4,14}$/.test(p.codigoBarras))
    mal('el código de barras debe tener entre 4 y 14 dígitos');
  const clave = normalizar(p.nombre);
  if (vistos.has(clave))
    mal(`está repetido (ya aparece en la fila ${vistos.get(clave)})`);
  vistos.set(clave, n);
  productos.push(p);
});

if (errores.length) {
  console.error(
    `El archivo tiene ${errores.length} error(es); no se cargó nada:\n`,
  );
  for (const e of errores.slice(0, 50)) console.error(`  - ${e}`);
  if (errores.length > 50) console.error(`  ... y ${errores.length - 50} más`);
  process.exit(1);
}
console.log(`Archivo ${ARCHIVO}: ${productos.length} productos sin errores.`);

// ---------- Hablar con la API ----------
let token = '';
async function api(ruta, cuerpo) {
  let r;
  try {
    r = await fetch(API + ruta, {
      method: cuerpo === undefined ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new Error(
      `No se pudo conectar con ${API}. ¿Está prendido el sistema? (produccion\\iniciar.cmd)`,
    );
  }
  const datos = await r.json().catch(() => null);
  if (!r.ok) {
    const m = datos?.message;
    throw new Error(
      Array.isArray(m) ? m.join('; ') : (m ?? `error ${r.status}`),
    );
  }
  return datos;
}

/** Pide la contraseña sin mostrarla en pantalla */
function pedirContrasena() {
  if (process.env.BODEGA_PASSWORD)
    return Promise.resolve(process.env.BODEGA_PASSWORD);
  return new Promise((resolver) => {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.stdoutMuted = false;
    rl._writeToOutput = (s) => {
      if (!rl.stdoutMuted || s.includes('\n'))
        rl.output.write(rl.stdoutMuted ? '\n' : s);
    };
    let respondio = false;
    rl.question(`Contraseña de "${USUARIO}" en ${API}: `, (c) => {
      respondio = true;
      rl.close();
      resolver(c);
    });
    rl.stdoutMuted = true;
    // Si se cierra la entrada sin escribir nada (Ctrl + C, Ctrl + Z): terminar con un aviso
    rl.on('close', () => {
      if (!respondio) {
        console.error('\nNo se escribió la contraseña: no se cambió nada.');
        process.exit(1);
      }
    });
  });
}

try {
  const login = await api('/auth/login', {
    usuario: USUARIO,
    password: await pedirContrasena(),
  });
  token = login.accessToken;
  if (login.usuario?.rol !== 'ADMIN')
    throw new Error('Solo el administrador puede cargar productos');

  // Lo que ya existe en el sistema
  const categorias = new Map(
    (await api('/categorias')).map((c) => [normalizar(c.nombre), c]),
  );
  const existentes = new Set();
  const codigos = new Set();
  for (let pagina = 1; ; pagina++) {
    const r = await api(
      `/productos?incluirInactivos=true&limite=200&pagina=${pagina}`,
    );
    for (const p of r.datos) {
      existentes.add(normalizar(p.nombre));
      if (p.codigoBarras) codigos.add(p.codigoBarras);
    }
    if (pagina * r.limite >= r.total) break;
  }

  const nuevas = [...new Set(productos.map((p) => p.categoria))].filter(
    (c) => !categorias.has(normalizar(c)),
  );
  const aCrear = productos.filter(
    (p) =>
      !existentes.has(normalizar(p.nombre)) &&
      !(p.codigoBarras && codigos.has(p.codigoBarras)),
  );
  console.log(
    `En el sistema ya hay ${existentes.size} productos. Se crearán ${aCrear.length} y se saltarán ${productos.length - aCrear.length} que ya existen.`,
  );
  if (nuevas.length) console.log(`Categorías nuevas: ${nuevas.join(', ')}`);

  if (PROBAR) {
    console.log('\nModo --probar: no se cambió nada.');
    process.exit(0);
  }

  for (const nombre of nuevas) {
    const c = await api('/categorias', { nombre });
    categorias.set(normalizar(nombre), c);
  }

  let creados = 0;
  const fallidos = [];
  for (const p of aCrear) {
    try {
      await api('/productos', {
        nombre: p.nombre,
        categoriaId: categorias.get(normalizar(p.categoria)).id,
        unidad: p.unidad,
        precioCompra: p.precioCompra,
        precioVenta: p.precioVenta,
        stockInicial: p.stockInicial,
        stockMinimo: p.stockMinimo,
        ...(p.codigoBarras && { codigoBarras: p.codigoBarras }),
      });
      creados++;
      process.stdout.write(`\rCreando productos: ${creados}/${aCrear.length}`);
    } catch (e) {
      fallidos.push(`Fila ${p.fila} (${p.nombre}): ${e.message}`);
    }
  }
  console.log(`\n\nListo: ${creados} productos creados.`);
  if (fallidos.length) {
    console.log(`${fallidos.length} no se pudieron crear:`);
    for (const f of fallidos) console.log(`  - ${f}`);
    process.exitCode = 1;
  }
} catch (e) {
  console.error(`\n${e.message}`);
  process.exit(1);
}
