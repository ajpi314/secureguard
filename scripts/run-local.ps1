param(
    [string]$ApiBase = "http://localhost:4000",
    [int]$DashboardPort = 5173,
    [int]$WaitSeconds = 20,
    [int]$SeedAlertMb = 250,
    [switch]$OpenBrowser = $true
)

$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
$backendDir = Join-Path $root "backend"
$dashboardDir = Join-Path $root "dashboard"
$backendOut = Join-Path $backendDir "dev.out.log"
$backendErr = Join-Path $backendDir "dev.err.log"
$dashOut = Join-Path $dashboardDir "dev.out.log"
$dashErr = Join-Path $dashboardDir "dev.err.log"

function Read-EnvFile {
    param([string]$Path)
    $map = @{}
    if (-not (Test-Path $Path)) { return $map }
    Get-Content $Path | ForEach-Object {
        $line = $_.Trim()
        if (-not $line -or $line.StartsWith("#")) { return }
        $parts = $line -split "=", 2
        if ($parts.Count -eq 2) {
            $map[$parts[0].Trim()] = $parts[1].Trim()
        }
    }
    return $map
}

function Test-Port {
    param([int]$Port)
    try {
        return (Test-NetConnection 127.0.0.1 -Port $Port -InformationLevel Quiet)
    } catch {
        return $false
    }
}

function Wait-Backend {
    param([int]$Seconds)
    for ($i = 0; $i -lt $Seconds; $i++) {
        try {
            $health = Invoke-RestMethod -Uri "$ApiBase/api/health" -TimeoutSec 2
            if ($health.status -eq "ok") { return $true }
        } catch { }
        Start-Sleep -Seconds 1
    }
    return $false
}

if (-not (Test-Port -Port 4000)) {
    Start-Process -FilePath npm.cmd -ArgumentList "run","dev" -WorkingDirectory $backendDir -RedirectStandardOutput $backendOut -RedirectStandardError $backendErr -WindowStyle Hidden | Out-Null
}

if (-not (Wait-Backend -Seconds $WaitSeconds)) {
    throw "backend_not_ready"
}

if (-not (Test-Port -Port $DashboardPort)) {
    Start-Process -FilePath npm.cmd -ArgumentList "run","dev" -WorkingDirectory $dashboardDir -RedirectStandardOutput $dashOut -RedirectStandardError $dashErr -WindowStyle Hidden | Out-Null
}

for ($i = 0; $i -lt $WaitSeconds; $i++) {
    if (Test-Port -Port $DashboardPort) { break }
    Start-Sleep -Seconds 1
}

$envMap = Read-EnvFile -Path (Join-Path $backendDir ".env")
$adminEmail = $envMap["DEFAULT_SUPERADMIN_EMAIL"]
$adminPassword = $envMap["DEFAULT_SUPERADMIN_PASSWORD"]
if (-not $adminEmail) { $adminEmail = $envMap["DEFAULT_ADMIN_EMAIL"] }
if (-not $adminPassword) { $adminPassword = $envMap["DEFAULT_ADMIN_PASSWORD"] }
if (-not $adminEmail -or -not $adminPassword) { throw "missing_admin_credentials" }

$loginBody = @{ email = $adminEmail; password = $adminPassword } | ConvertTo-Json
$login = Invoke-RestMethod -Method Post -Uri "$ApiBase/api/auth/login" -Body $loginBody -ContentType "application/json"
$headers = @{ Authorization = "Bearer $($login.token)" }
$companies = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/companies?includeApiKey=true"
$company = $companies.companies | Select-Object -First 1
if (-not $company) { throw "no_companies" }
$apiKey = $company.apiKey
if (-not $apiKey) { $apiKey = $envMap["API_KEY"] }
if (-not $apiKey) { throw "missing_company_api_key" }

$deviceId = "dev-seed-" + ([guid]::NewGuid().ToString("N").Substring(0, 8))
$bytesSent = $SeedAlertMb * 1024 * 1024
$payload = @{
    deviceId = $deviceId
    companyId = $company.id
    hostname = $deviceId
    username = "seed"
    os = "Windows"
    agentVersion = "1.0.0"
    bytesSentTotal = $bytesSent
    bytesRecvTotal = 0
    topProcesses = @(
        @{ pid = 4321; name = "powershell.exe"; bytesSent = $bytesSent; bytesRecv = 0; dataConfidence = 1; dataSource = "estats" }
    )
    connections = @(
        @{ remoteIp = "8.8.8.8"; port = 443; bytesSent = $bytesSent; bytesRecv = 0; domain = "drive.google.com"; domainConfidence = 1; dataConfidence = 1; domainSource = "manual" }
    )
    metrics = @{ deltaSent = $bytesSent; deltaRecv = 0 }
    connectionStats = @{ total = 1; estimated = 0; estatsCoverage = 1; dnsCoverage = 1 }
} | ConvertTo-Json -Depth 6

Invoke-RestMethod -Method Post -Uri "$ApiBase/api/telemetry" -Headers @{ "x-api-key" = $apiKey } -Body $payload -ContentType "application/json" | Out-Null

& powershell -ExecutionPolicy Bypass -File (Join-Path $root "scripts\\verify.ps1")

if ($OpenBrowser) {
    Start-Process "http://localhost:$DashboardPort" | Out-Null
}
