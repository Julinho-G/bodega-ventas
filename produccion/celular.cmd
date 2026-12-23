@echo off
rem ===================================================================
rem  Muestra la direccion para abrir el sistema en un celular
rem  conectado al mismo WiFi que esta laptop.
rem ===================================================================
cd /d "%~dp0"
set PUERTO_CELULAR=8443
for /f "tokens=1,* delims==" %%a in ('findstr /b /c:"PUERTO_CELULAR=" .env 2^>nul') do set PUERTO_CELULAR=%%b

echo.
echo  En el celular (mismo WiFi que esta laptop) escribe:
echo.
powershell -NoProfile -Command "$r = @(Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' }); if (-not $r) { '    Esta laptop no esta conectada a ninguna red.' }; foreach ($c in $r) { '    https://' + @($c.IPv4Address)[0].IPAddress + ':%PUERTO_CELULAR%     (red: ' + $c.NetProfile.Name + ')'; if ($c.NetProfile.NetworkCategory -eq 'Public') { '    Aviso: Windows tiene esta red como PUBLICA y puede bloquear al celular.' } }"
echo.
echo  La primera vez dira que la conexion no es privada: es tu propia laptop.
echo  Pulsa "Configuracion avanzada" y continua.
echo.
pause
