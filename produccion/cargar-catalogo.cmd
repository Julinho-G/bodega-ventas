@echo off
rem ===================================================================
rem  Carga el catalogo de productos (produccion\catalogo-bodega-rural.csv)
rem  1. Prende el sistema si esta apagado (iniciar.cmd).
rem  2. Hace una copia de seguridad.
rem  3. Carga los productos: pide la contrasena de admin.
rem  Si lo ejecutas otra vez no duplica nada.
rem  Otro archivo: cargar-catalogo.cmd D:\ruta\mi-lista.csv
rem ===================================================================
call "%~dp0iniciar.cmd"
if errorlevel 1 goto fin
cd /d "%~dp0.."
echo.
echo Haciendo una copia de seguridad antes de cargar...
docker compose -f produccion\docker-compose.yml exec -T respaldos sh /respaldar.sh ahora
if errorlevel 1 goto fin
echo.
node produccion\importar-productos.mjs %*
:fin
echo.
pause
