# One-command launcher: starts the hardened local x402 server + Cloudflare Quick Tunnel
# Usage: powershell -ExecutionPolicy Bypass -File .\scripts\start_tunnel.ps1

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

$Uvicorn = Join-Path $ProjectRoot ".venv\Scripts\uvicorn.exe"
$Cloudflared = Join-Path $ProjectRoot "bin\cloudflared.exe"

if (-not (Test-Path $Uvicorn)) { throw "Missing $Uvicorn — create venv and install requirements.txt first." }
if (-not (Test-Path $Cloudflared)) { throw "Missing $Cloudflared — download official cloudflared binary into bin\." }

Write-Host "[1/2] Starting hardened x402 FastAPI server on 127.0.0.1:8000 ..." -ForegroundColor Cyan
$serverProc = Start-Process -FilePath $Uvicorn `
  -ArgumentList "app.main:app --host 127.0.0.1 --port 8000 --proxy-headers --forwarded-allow-ips=127.0.0.1 --limit-concurrency 32" `
  -PassThru -NoNewWindow

try {
  Start-Sleep -Seconds 2
  Write-Host "[2/2] Starting Cloudflare Quick Tunnel (Ctrl+C to stop both) ..." -ForegroundColor Cyan
  & $Cloudflared tunnel --url http://127.0.0.1:8000 --no-autoupdate
} finally {
  if ($serverProc -and -not $serverProc.HasExited) {
    Write-Host "Stopping local x402 server (PID $($serverProc.Id)) ..." -ForegroundColor Yellow
    Stop-Process -Id $serverProc.Id -Force
  }
}
