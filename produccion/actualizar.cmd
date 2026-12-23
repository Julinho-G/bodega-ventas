@echo off
rem ===================================================================
rem  Actualiza el sistema con los ultimos cambios del codigo.
rem  1. Prende el sistema si esta apagado (iniciar.cmd).
rem  2. Hace una copia de seguridad; si falla, no actualiza nada.
rem  3. Compila y reemplaza la API y las pantallas. Los datos se conservan.
rem  Necesita internet y tarda unos minutos.
rem ===================================================================
call "%~dp0iniciar.cmd"
if errorlevel 1 goto fin
cd /d "%~dp0"
echo.
echo Haciendo una copia de seguridad...
docker compose exec -T respaldos sh /respaldar.sh ahora
if errorlevel 1 goto error
echo.
echo Actualizando el sistema. No cierres esta ventana...
docker compose up -d --build
if errorlevel 1 goto error
echo.
echo LISTO: sistema actualizado. Recarga la pagina con Ctrl + F5.
echo Para usarlo en el celular abre celular.cmd
goto fin

:error
echo.
echo NO se pudo actualizar. Tus datos estan intactos. Revisa los mensajes de arriba.

:fin
echo.
pause
