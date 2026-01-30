param(
    [string]$ApiBase = "http://localhost:4000",
    [string]$BackendEnvPath = "",
    [string]$CompanyId = "org-default",
    [string]$DeviceId = "",
    [int]$BytesSentDeltaMb = 250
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
$apiKey = $envMap["DEFAULT_COMPANY_API_KEY"]
if (-not $apiKey) { $apiKey = $envMap["API_KEY"] }
if (-not $apiKey) { throw "missing_api_key" }

if (-not $DeviceId) {
    $DeviceId = "dev-alert-" + ([guid]::NewGuid().ToString("N").Substring(0, 8))
}

$now = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$bytesSent = $BytesSentDeltaMb * 1024 * 1024
$payload = @{
    deviceId = $DeviceId
    companyId = $CompanyId
    hostname = $DeviceId
    username = "e2e"
    os = "Windows"
    agentVersion = "1.0.0"
    bytesSentTotal = $bytesSent
    bytesRecvTotal = 0
    topProcesses = @(
        @{ pid = 1234; name = "powershell.exe"; bytesSent = $bytesSent; bytesRecv = 0; dataConfidence = 1; dataSource = "estats" }
    )
    connections = @(
        @{ remoteIp = "8.8.8.8"; port = 443; bytesSent = $bytesSent; bytesRecv = 0; domain = "drive.google.com"; domainConfidence = 1; dataConfidence = 1; domainSource = "manual" }
    )
    metrics = @{ deltaSent = $bytesSent; deltaRecv = 0 }
    connectionStats = @{ total = 1; estimated = 0; estatsCoverage = 1; dnsCoverage = 1 }
} | ConvertTo-Json -Depth 6

$headers = @{ "x-api-key" = $apiKey }
$resp = Invoke-RestMethod -Method Post -Uri "$ApiBase/api/telemetry" -Headers $headers -Body $payload -ContentType "application/json"

[pscustomobject]@{
    deviceId = $DeviceId
    alertId = $resp.alertId
    riskScore = $resp.riskScore
} | Format-List
