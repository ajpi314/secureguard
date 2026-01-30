# scripts/rotate_secrets.ps1
# Rotates secrets in backend/.env with cryptographically strong values

$ErrorActionPreference = "Stop"
$BackendEnvPath = "$PSScriptRoot/../backend/.env"

function Generate-RandomString {
    param([int]$Length = 32)
    $Bytes = New-Object byte[] $Length
    [System.Security.Cryptography.RNGCryptoServiceProvider]::Create().GetBytes($Bytes)
    return [Convert]::ToBase64String($Bytes).Replace('+', '').Replace('/', '').Replace('=', '').Substring(0, $Length)
}

Write-Host "Rotating Secrets for SecureGuard..." -ForegroundColor Cyan

if (-not (Test-Path $BackendEnvPath)) {
    Write-Error "Backend .env file not found at $BackendEnvPath"
    exit 1
}

$EnvContent = Get-Content $BackendEnvPath

# Define secrets to rotate
$Secrets = @{
    "JWT_SECRET" = (Generate-RandomString 64)
    "API_KEY" = (Generate-RandomString 48)
    "SESSION_SECRET" = (Generate-RandomString 32)
}

$NewContent = @()
foreach ($Line in $EnvContent) {
    $Matched = $false
    foreach ($Key in $Secrets.Keys) {
        if ($Line -match "^$Key=") {
            $NewContent += "$Key=$($Secrets[$Key])"
            Write-Host "  -> Rotated $Key" -ForegroundColor Green
            $Matched = $true
            break
        }
    }
    if (-not $Matched) {
        $NewContent += $Line
    }
}

$NewContent | Set-Content $BackendEnvPath
Write-Host "Secrets rotated successfully." -ForegroundColor Green
Write-Host "YOU MUST RESTART THE BACKEND FOR CHANGES TO TAKE EFFECT." -ForegroundColor Yellow
