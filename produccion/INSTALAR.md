# Instalar el sistema en la laptop (modo producción)

Esta guía instala **BODEGA D' CONSTANTINA** para usarlo de verdad en la tienda. Todo es gratis y funciona **sin internet**.

Queda **separado** de lo que usas para programar. Las ventas reales viven en su propia base de datos, así que `npm run dev`, `npm run test:e2e` o `npm run test:web` nunca las tocan.

| | Desarrollo (`npm run dev` + `npm run web`) | Producción (esta guía) |
|---|---|---|
| Dirección | localhost:5173 | **http://localhost:8080** |
| Base de datos | `bodega_db` (pruebas) | `bodega` en el volumen `bodega-produccion_datos` |
| Arranque | 2 terminales abiertas | Doble clic en `iniciar.cmd` |

---

## 1. Requisitos

- **Docker Desktop** abierto (el mismo que ya usas).
- El proyecto en `D:\bodega-ventas`.

## 2. Configurar (una sola vez)

En PowerShell:

```powershell
cd D:\bodega-ventas\produccion
copy .env.example .env
```

Para generar una clave aleatoria, ejecuta esto **tres veces** y copia cada resultado:

```powershell
-join ((48..57) + (65..90) + (97..122) | Get-Random -Count 40 | ForEach-Object { [char]$_ })
```

Abre `produccion\.env` en VS Code y completa los valores:

| Variable | Qué poner |
|---|---|
| `DB_PASSWORD` | La primera clave generada |
| `JWT_SECRET` | La segunda clave generada |
| `ADMIN_PASSWORD` | La contraseña con la que **tú** vas a entrar como `admin` (mínimo 8 caracteres). Anótala. |
| `CARPETA_RESPALDOS` | Una carpeta de OneDrive, por ejemplo `C:/Users/ASUS/OneDrive/Respaldos bodega` (con `/`). Así las copias también quedan en la nube. Crea la carpeta antes. |

> ⚠️ **No cambies `DB_PASSWORD` después de instalar.** La base se crea con esa clave la primera vez. Si luego la cambias, la API ya no podrá conectarse.

## 3. Instalar

```powershell
cd D:\bodega-ventas\produccion
docker compose up -d --build
```

La primera vez tarda unos minutos: descarga las imágenes y compila el sistema. Para comprobar que todo funciona:

```powershell
docker compose ps
```

Deben aparecer 4 servicios en estado `running`: `db` (healthy), `api`, `web` y `respaldos`. Para ver que la API creó tu usuario:

```powershell
docker compose logs api
```

Debe decir `[inicializar] Usuario "admin" creado` y `6 categorías creadas`.

## 4. Abrir el sistema como una aplicación

1. En **Microsoft Edge**, abre **http://localhost:8080** e ingresa con `admin` y tu `ADMIN_PASSWORD`.
2. Menú **⋯ → Aplicaciones → Instalar este sitio como aplicación**.
3. Queda un ícono **BODEGA D' CONSTANTINA** en el escritorio y en el menú Inicio, que se abre en su propia ventana.

La base empieza **vacía**: sin los productos de ejemplo de desarrollo. Registra tus productos en **Productos → Nuevo producto**.

### Cargar un catálogo de productos (opcional)

En vez de registrar los productos uno por uno, puedes cargar de golpe el catálogo de una **bodega rural** que viene en `produccion/catalogo-bodega-rural.csv`: 177 productos en 11 categorías (abarrotes, granos a granel, bebidas, lácteos, limpieza, cuidado personal, verduras...).

> ⚠️ **Los precios son de referencia** (aproximados). Revísalos y ajústalos a lo que tú pagas y cobras: puedes abrir el archivo en Excel y cambiarlos antes de cargarlo, o después en **Productos → Editar**.

1. **Revisa el archivo en Excel** (opcional). Puedes cambiar precios, borrar filas de lo que no vendes o agregar productos. En la columna `stock_inicial` pon lo que tienes en el anaquel; si la dejas en 0, lo registras después con **Llegó mercadería**. Guarda como **CSV**.
2. Con el sistema prendido, haz **una copia de seguridad** y **prueba** la carga sin cambiar nada:
   ```powershell
   cd D:\bodega-ventas
   npm run prod:respaldar
   npm run prod:importar -- --probar
   ```
   Te pide la contraseña de `admin`. Dice cuántos productos se crearán y si el archivo tiene algún error (con el número de fila).
3. **Cárgalo de verdad:**
   ```powershell
   npm run prod:importar
   ```

Si lo ejecutas otra vez **no duplica nada**: salta los productos que ya existen (mismo nombre o mismo código de barras). Así puedes agregar filas al CSV y volver a cargarlo. Para cargar otro archivo: `npm run prod:importar -- D:\ruta\mi-lista.csv`.

Los productos se cargan **sin código de barras**, porque cada marca y presentación tiene el suyo. Complétalos en **Productos → Registro rápido**: escaneas (con la cámara del celular o el lector), eliges de qué producto es, pones cantidad y precios, y sigues con el próximo.

**Mientras no tengan stock, no se pueden vender.** El filtro **Stock bajo** de la pantalla Productos te muestra cuáles te faltan registrar.

## 5. Prender y apagar el sistema

El sistema **no se prende solo** al encender la laptop. Lo prendes cuando vas a atender:

| Para… | Haz doble clic en | O desde la raíz del proyecto |
|---|---|---|
| **Prender** | `produccion\iniciar.cmd` | `npm run prod:iniciar` |
| **Apagar** | `produccion\detener.cmd` | `npm run prod:detener` |

`iniciar.cmd` abre Docker Desktop si está cerrado, prende el sistema, espera a que responda y abre la caja en el navegador. Para tenerlo a mano: clic derecho en `iniciar.cmd` → **Mostrar más opciones → Enviar a → Escritorio (crear acceso directo)**.

Al apagar, tus ventas y productos **quedan guardados**.

### Con un ícono en el escritorio (recomendado)

Haz doble clic **una sola vez** en `produccion\crear-icono.cmd`. Crea en el escritorio el ícono **BODEGA D' CONSTANTINA**: con doble clic enciende Docker y el sistema, y abre la app en su propia ventana, sin ventanas negras. Si ya está encendido, abre la app al instante.

Si antes instalaste la página como aplicación desde Edge (paso 4), quita ese ícono: ese solo abre la página y no enciende el sistema. Cerrar la app no apaga el sistema; para eso usa `detener.cmd`.

### Que Docker Desktop no se abra al prender la laptop

**Docker Desktop → ⚙ Settings → General →** desmarca **"Start Docker Desktop when you sign in to your computer"** y pulsa **Apply**. Ya no hace falta, porque `iniciar.cmd` lo abre cuando lo necesitas.

Si también se abre sola la ventana de la aplicación BODEGA instalada en Edge, entra a `edge://apps`, haz clic derecho en la aplicación y desmarca **"Iniciar automáticamente al iniciar sesión"**.

### Para que no se corte mientras atiendes

En **Windows → Configuración → Sistema → Energía**, configura que la laptop **no se suspenda** mientras está enchufada.

### Cómo funciona

Los servicios tienen `restart: "no"`: Docker **nunca** los prende por su cuenta, ni al abrir Docker Desktop ni después de apagar la laptop con el sistema encendido. Solo se prenden con `iniciar.cmd`.

Si algún día la caja deja de responder mientras atiendes, vuelve a hacer doble clic en `iniciar.cmd`: prende de nuevo lo que se haya detenido, sin tocar tus datos.

## 6. Copias de seguridad

Son **automáticas**. Mientras el sistema está prendido, se hace una copia al día en `CARPETA_RESPALDOS` (y al prenderlo, si la última tiene más de 20 horas), por ejemplo `bodega-2026-10-23_2200.dump`. Se guardan 30 días y las más antiguas se borran solas.

Para hacer una copia **ahora mismo** (por ejemplo, antes de actualizar el sistema):

```powershell
docker compose exec respaldos sh /respaldar.sh ahora
```

### Restaurar una copia

Solo si pasó algo grave, como una base dañada o datos borrados por error:

```powershell
docker compose stop api
docker compose exec respaldos sh /restaurar.sh                       # lista las copias disponibles
docker compose exec respaldos sh /restaurar.sh bodega-2026-10-23_2200.dump
docker compose start api
```

Antes de restaurar, el script guarda el estado actual como `antes-de-restaurar-....dump`, por si te equivocas de archivo.

**Si se malogra o roban la laptop:** instala Docker en otra PC y sigue esta guía desde el paso 2, con la misma `CARPETA_RESPALDOS` de OneDrive. Después restaura la copia más reciente.

## 7. Actualizar el sistema

Cuando mejores el código y sus pruebas pasen (`npm run test:e2e` y `npm run test:web`), haz doble clic en `produccion\actualizar.cmd`. Hace una copia de seguridad y luego actualiza (necesita internet). Es lo mismo que:

```powershell
cd D:\bodega-ventas\produccion
docker compose exec respaldos sh /respaldar.sh ahora   # por si acaso
docker compose up -d --build
```

Tus ventas se conservan. Si hay migraciones nuevas, la API las aplica sola al arrancar.

## 8. Usarlo desde un celular y escanear con la cámara

**Antes, crea un usuario para cada persona** en **Usuarios → Nuevo usuario**, con el rol **Cajero**. Así cada una tiene su propia caja y no ve los reportes ni cambia precios. Cuando alguien ya no trabaje en la tienda, desactívalo ahí mismo (después de que cierre su caja).

El celular y la laptop deben estar en el **mismo WiFi**, con el sistema prendido.

1. En la laptop, haz doble clic en `produccion\celular.cmd`. Muestra la dirección, por ejemplo `https://192.168.1.35:8443`.
2. En el celular, escribe esa dirección en Chrome (o Safari), **con https**.
3. La primera vez dirá que **la conexión no es privada**. Es normal: el certificado lo creó tu propia laptop. Pulsa **Configuración avanzada → Continuar** (en iPhone: **Mostrar detalles → Visitar este sitio web**).
4. Ingresa con el usuario de esa persona y pulsa el botón del código de barras. Cuando pida permiso para la cámara, elige **Permitir**.

| Para… | Dónde |
|---|---|
| **Vender** | En **Vender**, botón junto al buscador. La cámara queda abierta y agrega cada producto. Para sumar otro igual, retíralo un momento y vuelve a mostrarlo, o escribe `6*` antes de escanear. |
| **Registrar el código de un producto** | **Productos** → elige el producto → **Editar** → botón junto a "Código de barras" → **Guardar**. |

La venta se arma y se cobra **en el celular**: no aparece en la pantalla de la laptop, pero las dos usan los mismos productos, stock y caja (si entras con el mismo usuario).

**Si la página no abre en el celular:**
- Comprueba que los dos estén en el mismo WiFi (no uses los datos móviles ni una red de "invitados").
- Si Windows pregunta por el firewall, permite el acceso en **redes privadas**. El WiFi de la tienda debe estar como **red privada**: Configuración → Red e Internet → Wi‑Fi → propiedades de la red.
- La dirección puede cambiar otro día: vuelve a abrir `celular.cmd`.

## Comandos útiles (desde `produccion/`)

| Comando | Qué hace |
|---|---|
| `docker compose ps` | Ver si todo está funcionando |
| `docker compose logs -f api` | Ver lo que pasa en la API (Ctrl + C para salir) |
| `docker compose restart api` | Reiniciar la API |
| `docker compose stop` | Apagar el sistema (los datos **se conservan**), igual que `detener.cmd` |
| `docker compose up -d` | Prenderlo, igual que `iniciar.cmd` |

Desde la raíz del proyecto también funcionan `npm run prod:iniciar`, `npm run prod:detener`, `npm run prod:instalar`, `npm run prod:estado`, `npm run prod:logs` y `npm run prod:respaldar`.

> 🚫 **Nunca uses `docker compose down -v`.** La `-v` borra el volumen con **todas las ventas**.

## Problemas comunes

- **`docker compose ps` muestra `api` reiniciándose:** mira `docker compose logs api`.
  - `falta ADMIN_PASSWORD`: completa esa variable en `.env`. Solo se pide cuando la base está vacía.
  - `JWT_SECRET debe tener al menos 32 caracteres`: usa una clave generada como en el paso 2.
  - `password authentication failed`: cambiaste `DB_PASSWORD` después de instalar. Vuelve a poner la clave original.
- **`port is already allocated` (8080 ocupado):** cambia `PUERTO=8081` en `.env` y abre `http://localhost:8081`.
- **No aparecen copias en OneDrive:** revisa que la ruta de `CARPETA_RESPALDOS` exista, use `/` y que `docker compose logs respaldos` diga `Copia lista`.
- **Después de actualizar no ves los cambios:** recarga con **Ctrl + F5**.
