# SecureGuard Development Environment Setup
Write-Host "Setting up Development Environment..." -ForegroundColor Yellow

$EnvFile = "backend/.env"

function New-RandomHex {
    param([int]$Bytes = 32)
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $buffer = New-Object byte[] ($Bytes)
    $rng.GetBytes($buffer)
    ($buffer | ForEach-Object { $_.ToString("x2") }) -join ""
}

function New-StrongPassword {
    param([int]$Length = 20)
    $chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%*_-"
    $sb = New-Object System.Text.StringBuilder
    1..$Length | ForEach-Object {
        $index = Get-Random -Minimum 0 -Maximum $chars.Length
        $null = $sb.Append($chars[$index])
    }
    $sb.ToString()
}

# Generate strong defaults for dev
$Api = New-RandomHex 32
$Jwt = New-RandomHex 32
$Pilot = New-RandomHex 32
$Pass = New-StrongPassword 20
$AdminPass = New-StrongPassword 20
$AnalystPass = New-StrongPassword 20
$HrPass = New-StrongPassword 20

if (-not (Test-Path $EnvFile)) {
    New-Item -Path $EnvFile -ItemType File -Force | Out-Null
    Write-Host "Created backend/.env"
}

$Content = Get-Content -Path $EnvFile -Raw -ErrorAction SilentlyContinue

if ($null -eq $Content) { $Content = "" }

function Add-Env {
    param($Key, $Val)
    if ($Content -notmatch "$Key=") {
        Add-Content -Path $EnvFile -Value "$Key=$Val"
        Write-Host " + Added $Key" -ForegroundColor Gray
    }
    else {
        Write-Host " = $Key exists" -ForegroundColor DarkGray
    }
}

Add-Env "API_KEY" $Api
Add-Env "JWT_SECRET" $Jwt
Add-Env "PILOT_API_KEY" $Pilot
Add-Env "DEFAULT_SUPERADMIN_PASSWORD" $Pass
Add-Env "DEFAULT_ADMIN_PASSWORD" $AdminPass
Add-Env "DEFAULT_ANALYST_PASSWORD" $AnalystPass
Add-Env "DEFAULT_HR_PASSWORD" $HrPass

Write-Host "Development Environment Validated." -ForegroundColor Green
Write-Host "Passwords were generated and stored in backend/.env. Use those values to sign in."
Write-Host "Execute npm run dev in backend folder to start."
