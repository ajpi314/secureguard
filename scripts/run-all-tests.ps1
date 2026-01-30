$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
$backendDir = Join-Path $root "backend"
$dashboardDir = Join-Path $root "dashboard"

Write-Host "Running backend tests..." -ForegroundColor Cyan
Push-Location $backendDir
npm test
Pop-Location

Write-Host "Running dashboard tests..." -ForegroundColor Cyan
Push-Location $dashboardDir
npm test
Pop-Location

Write-Host "All tests completed." -ForegroundColor Green
