$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $root "backend"
$frontendDir = Join-Path $root "frontend"
$portableJdk = Join-Path $root ".tools\jdk-21.0.13+9"

if (-not (Get-NetTCPConnection -LocalPort 5433 -State Listen -ErrorAction SilentlyContinue)) {
    Write-Warning "PostgreSQL ne semble pas écouter sur le port 5433. Vérifiez que le service PostgreSQL est démarré."
}

$javaHomeCmd = if (Test-Path $portableJdk) {
    "`$env:JAVA_HOME = '$portableJdk'; "
} else {
    ""
}

Write-Host "Démarrage du Backend DevTrack (port 8082)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$backendDir'; $javaHomeCmd.\mvnw.cmd spring-boot:run"

Write-Host "Démarrage du Frontend DevTrack (port 5174)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$frontendDir'; npm run dev"

Write-Host ""
Write-Host "DevTrack est en cours de lancement :" -ForegroundColor Green
Write-Host "  Frontend : http://localhost:5174"
Write-Host "  API      : http://localhost:8082"
Write-Host "  Swagger  : http://localhost:8082/swagger-ui.html"
