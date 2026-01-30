param(
    [string]$ApiBase = "http://localhost:4000",
    [string]$BackendEnvPath = "",
    [int]$CompaniesCount = 3,
    [int]$UsersPerCompany = 4,
    [int]$TelemetryPerCompany = 2,
    [string]$RunId = ""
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
if (-not $adminPassword) { throw "missing_admin_password" }
if (-not $RunId) { $RunId = (Get-Date -Format "yyyyMMddHHmmss") }

$loginBody = @{ email = $adminEmail; password = $adminPassword } | ConvertTo-Json
$login = Invoke-RestMethod -Method Post -Uri "$ApiBase/api/auth/login" -Body $loginBody -ContentType "application/json"
$token = $login.token
if (-not $token) { throw "login_failed" }
$headers = @{ Authorization = "Bearer $token" }

$summary = @()

for ($i = 1; $i -le $CompaniesCount; $i++) {
    $companyId = "org-beta-$RunId-$i"
    $companyName = "Beta Company $i ($RunId)"
    $alertEmail = "alerts+$RunId-$i@company.test"
    $companyBody = @{
        id = $companyId
        name = $companyName
        plan = "PRO"
        alertEmail = $alertEmail
    } | ConvertTo-Json

    $companyResp = Invoke-RestMethod -Method Post -Headers $headers -Uri "$ApiBase/api/companies" -Body $companyBody -ContentType "application/json"
    $companyApiKey = $companyResp.company.apiKey

    $recipientBody = @{ emails = @("sec+$RunId-$i@company.test", "it+$RunId-$i@company.test") } | ConvertTo-Json
    Invoke-RestMethod -Method Post -Headers $headers -Uri "$ApiBase/api/companies/$companyId/alert-recipients" -Body $recipientBody -ContentType "application/json" | Out-Null

    $roles = @("ADMIN", "ANALYST", "HR", "USER")
    $maxUsers = [Math]::Min($UsersPerCompany, $roles.Count)
    for ($u = 0; $u -lt $maxUsers; $u++) {
        $role = $roles[$u]
        $userBody = @{
            name = "$role $i"
            email = "$($role.ToLower())+$RunId-$i@company.test"
            role = $role
            password = "TempPass!2026"
            companyId = $companyId
        } | ConvertTo-Json
        Invoke-RestMethod -Method Post -Headers $headers -Uri "$ApiBase/api/users" -Body $userBody -ContentType "application/json" | Out-Null
    }

    for ($t = 1; $t -le $TelemetryPerCompany; $t++) {
        $deviceId = "dev-$i-$t"
        $bytesSent = 220 * 1024 * 1024
        $payload = @{
            deviceId = $deviceId
            companyId = $companyId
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

        Invoke-RestMethod -Method Post -Headers @{ "x-api-key" = $companyApiKey } -Uri "$ApiBase/api/telemetry" -Body $payload -ContentType "application/json" | Out-Null
    }

    $summary += [pscustomobject]@{
        companyId = $companyId
        apiKey = $companyApiKey
        usersCreated = $maxUsers
        devicesSeeded = $TelemetryPerCompany
    }
}

$summary | Format-Table -AutoSize
