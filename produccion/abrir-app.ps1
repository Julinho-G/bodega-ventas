# ===================================================================
#  Enciende BODEGA D' CONSTANTINA y abre la aplicacion, sin ventana negra.
#  Lo ejecuta el icono del escritorio (se crea con crear-icono.cmd).
#
#  1. Si el sistema ya esta encendido, abre la aplicacion de inmediato.
#  2. Si no: abre Docker Desktop, enciende el sistema y espera a que responda,
#     mostrando una ventana pequena con el avance.
# ===================================================================
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing

$carpeta = $PSScriptRoot
$titulo = "BODEGA D' CONSTANTINA"
$registro = Join-Path ([IO.Path]::GetTempPath()) 'bodega-encender.log'

# region logica
$puerto = '8080'
$archivoEnv = Join-Path $carpeta '.env'
if (Test-Path -LiteralPath $archivoEnv) {
    foreach ($linea in Get-Content -LiteralPath $archivoEnv) {
        if ($linea -match '^PUERTO=\s*"?(\d+)') { $puerto = $Matches[1] }
    }
}
$direccion = "http://localhost:$puerto"

function Test-Sistema {
    try {
        $r = Invoke-WebRequest -Uri "http://127.0.0.1:$puerto/api/health" -UseBasicParsing -TimeoutSec 2
        return $r.StatusCode -eq 200
    } catch { return $false }
}

# Ejecuta un comando oculto, sin esperar a que termine; los mensajes van al registro
function Start-Oculto([string]$comando) {
    $p = Start-Process -FilePath 'cmd.exe' -ArgumentList "/d /c `"$comando > `"$registro`" 2>&1`"" `
        -WorkingDirectory $carpeta -WindowStyle Hidden -PassThru
    $null = $p.Handle # necesario para poder leer ExitCode despues
    return $p
}

$script:paso = 'revisar-docker'
$script:proceso = $null
$script:docker = $false      # ya se pidio abrir Docker Desktop
$script:desde = Get-Date     # inicio del paso actual
$script:proximo = Get-Date   # no volver a consultar antes de esta hora

# Avanza un paso. Devuelve 'seguir', 'listo' o el mensaje de error.
function Step-Encendido {
    if ((Get-Date) -lt $script:proximo) { return 'seguir' }
    switch ($script:paso) {
        'revisar-docker' {
            if ($null -eq $script:proceso) {
                $script:proceso = Start-Oculto 'docker info'
                return 'seguir'
            }
            if (-not $script:proceso.HasExited) {
                if (((Get-Date) - $script:desde).TotalMinutes -ge 5) { return 'Docker Desktop no responde. Reinicia la laptop y vuelve a intentar.' }
                return 'seguir'
            }
            $codigo = $script:proceso.ExitCode
            $script:proceso = $null
            if ($codigo -eq 0) {
                $script:paso = 'encender'
                return 'seguir'
            }
            if (-not $script:docker) {
                $script:docker = $true
                $exe = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
                if (-not (Test-Path -LiteralPath $exe)) { return 'No se encontro Docker Desktop en esta laptop.' }
                Start-Process -FilePath $exe
            }
            if (((Get-Date) - $script:desde).TotalMinutes -ge 4) {
                return 'Docker Desktop no termino de abrir. Abrelo a mano, espera a que diga "Engine running" y vuelve a intentar.'
            }
            $script:proximo = (Get-Date).AddSeconds(3)
            return 'seguir'
        }
        'encender' {
            if ($null -eq $script:proceso) {
                $script:proceso = Start-Oculto 'docker compose up -d'
                return 'seguir'
            }
            if (-not $script:proceso.HasExited) { return 'seguir' }
            $codigo = $script:proceso.ExitCode
            $script:proceso = $null
            if ($codigo -ne 0) {
                $detalle = (Get-Content -LiteralPath $registro -Tail 4 -ErrorAction SilentlyContinue) -join "`n"
                return "No se pudo encender el sistema.`n`n$detalle"
            }
            $script:paso = 'esperar'
            $script:desde = Get-Date
            return 'seguir'
        }
        'esperar' {
            if (Test-Sistema) { return 'listo' }
            if (((Get-Date) - $script:desde).TotalSeconds -ge 90) {
                return 'El sistema se encendio, pero no responde. Vuelve a intentar en un minuto.'
            }
            $script:proximo = (Get-Date).AddSeconds(1)
            return 'seguir'
        }
    }
}
# endregion

# Abre la aplicacion en su propia ventana (Edge); si no hay Edge, en el navegador
function Open-Aplicacion {
    try { Start-Process -FilePath 'msedge.exe' -ArgumentList "--app=$direccion" }
    catch { Start-Process $direccion }
}

# Si se hace doble clic varias veces, solo trabaja la primera
$primera = $false
$candado = New-Object System.Threading.Mutex($true, 'BodegaConstantinaEncender', [ref]$primera)
if (-not $primera) { exit }

try {
    if (Test-Sistema) {
        Open-Aplicacion
        exit
    }

    [System.Windows.Forms.Application]::EnableVisualStyles()
    $tinta = [System.Drawing.Color]::FromArgb(24, 35, 61)

    $ventana = New-Object System.Windows.Forms.Form
    $ventana.Text = $titulo
    $ventana.ClientSize = New-Object System.Drawing.Size(420, 150)
    $ventana.StartPosition = 'CenterScreen'
    $ventana.FormBorderStyle = 'FixedDialog'
    $ventana.MaximizeBox = $false
    $ventana.BackColor = [System.Drawing.Color]::White
    $ventana.ForeColor = $tinta
    $icono = Join-Path $carpeta 'bodega.ico'
    if (Test-Path -LiteralPath $icono) { $ventana.Icon = New-Object System.Drawing.Icon($icono) }

    $nombre = New-Object System.Windows.Forms.Label
    $nombre.Text = $titulo
    $nombre.Font = New-Object System.Drawing.Font('Segoe UI', 15, [System.Drawing.FontStyle]::Bold)
    $nombre.SetBounds(20, 18, 380, 34)

    $avance = New-Object System.Windows.Forms.Label
    $avance.Font = New-Object System.Drawing.Font('Segoe UI', 10)
    $avance.Text = 'Encendiendo el sistema...'
    $avance.SetBounds(22, 58, 380, 26)

    $barra = New-Object System.Windows.Forms.ProgressBar
    $barra.Style = 'Marquee'
    $barra.MarqueeAnimationSpeed = 30
    $barra.SetBounds(22, 98, 376, 16)

    $ventana.Controls.AddRange(@($nombre, $avance, $barra))

    $reloj = New-Object System.Windows.Forms.Timer
    $reloj.Interval = 500
    $reloj.Add_Tick({
        $reloj.Stop()
        try { $estado = Step-Encendido } catch { $estado = "Ocurrio un problema: $($_.Exception.Message)" }
        if ($estado -eq 'seguir') {
            $avance.Text = switch ($script:paso) {
                'revisar-docker' { if ($script:docker) { 'Abriendo Docker (puede tardar un minuto)...' } else { 'Encendiendo el sistema...' } }
                'encender' { 'Encendiendo la base de datos y la caja...' }
                'esperar' { 'Ya casi esta listo...' }
            }
            $reloj.Start()
            return
        }
        if ($estado -eq 'listo') { Open-Aplicacion }
        else {
            $barra.Visible = $false
            $null = [System.Windows.Forms.MessageBox]::Show($ventana, $estado, $titulo, 'OK', 'Warning')
        }
        $ventana.Close()
    })
    $ventana.Add_Shown({ $ventana.Activate(); $reloj.Start() })
    $null = $ventana.ShowDialog()
} finally {
    $candado.ReleaseMutex()
}
