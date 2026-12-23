@echo off
rem ===================================================================
rem  Crea en el escritorio el icono BODEGA D' CONSTANTINA.
rem  Con doble clic en ese icono se enciende el sistema y se abre la app.
rem  Solo hace falta ejecutarlo una vez (o si mueves la carpeta).
rem ===================================================================
set "CARPETA=%~dp0"
powershell -NoProfile -Command "$ErrorActionPreference = 'Stop'; $c = $env:CARPETA; $s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) ('BODEGA D' + [char]39 + ' CONSTANTINA.lnk'))); $s.TargetPath = (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'); $s.Arguments = '-NoProfile -ExecutionPolicy RemoteSigned -WindowStyle Hidden -File ' + [char]34 + $c + 'abrir-app.ps1' + [char]34; $s.WorkingDirectory = $c; $s.IconLocation = $c + 'bodega.ico'; $s.WindowStyle = 7; $s.Description = 'Enciende el sistema y abre la caja'; $s.Save()"
if errorlevel 1 (
  echo.
  echo No se pudo crear el icono. Revisa el mensaje de arriba.
  pause
  exit /b 1
)
echo.
echo LISTO: busca el icono BODEGA D' CONSTANTINA en tu escritorio.
echo Desde ahora, doble clic en ese icono enciende todo y abre la app.
echo.
pause
