param(
    [string]$EnvPath = "backend/.env"
)

if (-not (Test-Path $EnvPath)) {
    Write-Host "Env file not found: $EnvPath" -ForegroundColor Yellow
    exit 1
}

$lines = Get-Content $EnvPath | Where-Object { $_ -match "=" -and $_ -notmatch "^\s*#" }
$map = @{}
foreach ($line in $lines) {
    $parts = $line.Split("=", 2)
    if ($parts.Length -eq 2) {
        $map[$parts[0].Trim()] = $parts[1].Trim()
    }
}

function Get-EnvValue([string]$key) {
    if ($map.ContainsKey($key)) { return $map[$key] }
    return ""
}

function Test-WeakSecret {
    param([string]$Value, [int]$MinLength = 24)
    if (-not $Value) { return $true }
    return ($Value.Trim().Length -lt $MinLength)
}

function Test-WeakApiKey {
    param([string]$Value)
    if (-not $Value) { return $true }
    $trimmed = $Value.Trim()
    if ($trimmed.Length -lt 32 -or $trimmed.Length -gt 128) { return $true }
    return -not ($trimmed -match '^[a-fA-F0-9]+$')
}

function Test-WeakPassword {
    param([string]$Value)
    if (-not $Value) { return $true }
    $trimmed = $Value.Trim()
    if ($trimmed.Length -lt 12) { return $true }
    if ($trimmed -notmatch '[A-Za-z]') { return $true }
    if ($trimmed -notmatch '[0-9]') { return $true }
    return $false
}

$warnings = @()

if (Test-WeakApiKey (Get-EnvValue "API_KEY")) { $warnings += "API_KEY es debil o invalida." }
if (Test-WeakApiKey (Get-EnvValue "PILOT_API_KEY")) { $warnings += "PILOT_API_KEY es debil o invalida." }
if (Test-WeakSecret (Get-EnvValue "JWT_SECRET")) { $warnings += "JWT_SECRET es debil o demasiado corto." }
if (Test-WeakSecret (Get-EnvValue "PASSWORD_SALT")) { $warnings += "PASSWORD_SALT es debil o demasiado corto." }
if (Test-WeakPassword (Get-EnvValue "DEFAULT_SUPERADMIN_PASSWORD")) { $warnings += "DEFAULT_SUPERADMIN_PASSWORD es debil." }
if (Test-WeakPassword (Get-EnvValue "DEFAULT_ADMIN_PASSWORD")) { $warnings += "DEFAULT_ADMIN_PASSWORD es debil." }
if (Test-WeakPassword (Get-EnvValue "DEFAULT_ANALYST_PASSWORD")) { $warnings += "DEFAULT_ANALYST_PASSWORD es debil." }
if (Test-WeakPassword (Get-EnvValue "DEFAULT_HR_PASSWORD")) { $warnings += "DEFAULT_HR_PASSWORD es debil." }

if ($warnings.Count -eq 0) {
    Write-Host "Hardening check: OK" -ForegroundColor Green
    exit 0
}

Write-Host "Hardening check: WARN" -ForegroundColor Yellow
$warnings | ForEach-Object { Write-Host "- $_" }
exit 0
