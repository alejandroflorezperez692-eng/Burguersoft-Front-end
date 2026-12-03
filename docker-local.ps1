# Levanta el paquete local completo de Burguersoft:
# API Laravel + PostgreSQL + Reverb + Frontend React + Mailpit (correo local)
# + Ollama (IA local: chat, herramientas, imágenes y comprobantes).
#
# Uso:
#   .\docker-local.ps1          # construye/levanta todo
#   .\docker-local.ps1 -Down    # apaga los contenedores
#   .\docker-local.ps1 -Fresh   # recrea la base de datos con datos demo
#
param(
    [switch]$Down,
    [switch]$Fresh
)

$ErrorActionPreference = 'Stop'

$frontend = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend  = Join-Path (Split-Path $frontend -Parent) 'Burguersoft-Back-end'

if (-not (Test-Path $backend)) {
    throw "No se encontro la carpeta del backend en: $backend"
}

function Invoke-Compose {
    param([string]$Path, [string[]]$Arguments)
    Push-Location $Path
    try { & docker compose @Arguments } finally { Pop-Location }
}

if ($Down) {
    Invoke-Compose $frontend @('down')
    Invoke-Compose $backend  @('down')
    Write-Host 'Contenedores detenidos.' -ForegroundColor Yellow
    return
}

# Red compartida entre backend y frontend.
docker network inspect burguersoft_network *> $null
if ($LASTEXITCODE -ne 0) {
    docker network create burguersoft_network | Out-Null
}

Write-Host 'Levantando backend, base de datos, Reverb, Mailpit e IA local (Ollama)...' -ForegroundColor Cyan
Invoke-Compose $backend @('up', '-d', '--build')

# Nginx resuelve el nombre "api" al arrancar; si el contenedor se recreo hay que reiniciarlo.
Invoke-Compose $backend @('restart', 'nginx_api')

Write-Host 'IA local (Ollama): los modelos ya descargados se reutilizan sin Internet.' -ForegroundColor Cyan
Write-Host 'Si falta un modelo y no hay red, el asistente lo avisa (no bloquea el arranque).' -ForegroundColor DarkGray
Write-Host 'Avance de descarga (si aplica): docker logs -f burguersoft_ollama_pull' -ForegroundColor DarkGray

if ($Fresh) {
    Write-Host 'Recreando base de datos con datos demo...' -ForegroundColor Cyan
    Invoke-Compose $backend @('exec', '-T', 'api', 'php', 'artisan', 'migrate:fresh', '--seed', '--force')
}

Write-Host 'Levantando frontend React...' -ForegroundColor Cyan
Invoke-Compose $frontend @('up', '-d', '--build')

Write-Host 'Arreglando enlace de imagenes y cache de Laravel...' -ForegroundColor Cyan
Invoke-Compose $backend @('exec', '-T', 'api', 'sh', '-lc', 'php artisan storage:link >/dev/null 2>&1 || true; php artisan config:clear >/dev/null; php artisan route:clear >/dev/null')

Write-Host ''
Write-Host 'Burguersoft local listo:' -ForegroundColor Green
Write-Host '  Frontend : http://localhost:5173'
Write-Host '  API      : http://localhost:8000/api'
Write-Host '  Correo   : http://localhost:8025  (Mailpit: aqui llegan los codigos)'
Write-Host '  IA local : http://localhost:11435/health  (Ollama: http://localhost:11434)'
Write-Host '  pgAdmin  : http://localhost:8081'
Write-Host '  Reverb   : ws://localhost:8080'
Write-Host ''
Write-Host 'El codigo de verificacion ya NO sale a Internet: aparece en Mailpit.' -ForegroundColor Yellow
Write-Host 'El asistente, el escaneo de facturas y los comprobantes usan la IA local.' -ForegroundColor Yellow
