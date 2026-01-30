param(
    [string]$ApiBase = "http://localhost:4000",
    [string]$BackendEnvPath = "",
    [string]$CompanyId = "",
    [string]$Status = "failed"
)

$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
if (-not $BackendEnvPath) {
    $BackendEnvPath = Join-Path $root "backend\\.env"
}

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

$envMap = Read-EnvFile -Path $BackendEnvPath
$adminEmail = $envMap["DEFAULT_ADMIN_EMAIL"]
if (-not $adminEmail) { $adminEmail = "admin@secureguard.local" }
$adminPassword = $envMap["DEFAULT_ADMIN_PASSWORD"]
if (-not $adminPassword) { throw "Missing DEFAULT_ADMIN_PASSWORD in backend/.env. Run scripts/setup_dev_env.ps1." }

$loginBody = @{ email = $adminEmail; password = $adminPassword } | ConvertTo-Json
$login = Invoke-RestMethod -Method Post -Uri "$ApiBase/api/auth/login" -Body $loginBody -ContentType "application/json"
$token = $login.token
if (-not $token) { throw "login_failed" }
$headers = @{ Authorization = "Bearer $token" }

if (-not $CompanyId) {
    $companies = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/companies"
    if (-not $companies.companies -or $companies.companies.Count -lt 1) {
        throw "no_companies"
    }
    $CompanyId = $companies.companies[0].id
}

$outboxResp = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/outbox?companyId=$CompanyId&status=$Status&limit=200"
$entries = @()
if ($outboxResp.outbox) { $entries = $outboxResp.outbox }

if (-not $entries -or $entries.Count -eq 0) {
    Write-Host "No outbox entries with status '$Status' for $CompanyId."
    return
}

foreach ($entry in $entries) {
    try {
        Invoke-RestMethod -Method Post -Headers $headers -Uri "$ApiBase/api/outbox/$($entry.id)/retry" -Body "{}" -ContentType "application/json" | Out-Null
        Write-Host "Retried $($entry.id) ($($entry.channel))"
    } catch {
        Write-Host "Failed retry for $($entry.id): $($_.Exception.Message)"
    }
}

Write-Host "Done."
