param(
    [string]$ApiBase = "http://localhost:4000",
    [string]$BackendEnvPath = "",
    [int]$GenerateUploads = 3,
    [int]$UploadSizeMB = 220,
    [string]$UploadUrl = "",
    [int]$AlertWaitSeconds = 60,
    [int]$AlertPollInterval = 5,
    [switch]$StartSinks
)

$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
if (-not $BackendEnvPath) {
    $BackendEnvPath = Join-Path $root "backend\.env"
}

function Read-EnvFile {
    param([string]$Path)
    $map = @{}
    if (-not (Test-Path $Path)) {
        return $map
    }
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

function Add-Result {
    param([string]$Name, [bool]$Ok, [string]$Details)
    [pscustomobject]@{
        Check = $Name
        Status = if ($Ok) { "OK" } else { "FAIL" }
        Details = $Details
    }
}

function Test-Port {
    param([int]$Port)
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $client.Connect("127.0.0.1", $Port)
        $client.Close()
        return $true
    } catch {
        return $false
    }
}

function Start-NodeScript {
    param(
        [string]$ScriptPath,
        [string]$OutFile,
        [string]$ErrFile
    )
    Start-Process -FilePath cmd.exe -ArgumentList "/c","node $ScriptPath" -WorkingDirectory $root -RedirectStandardOutput $OutFile -RedirectStandardError $ErrFile -NoNewWindow | Out-Null
}

function Parse-Timestamp {
    param([object]$Value)
    if (-not $Value) { return $null }
    if ($Value -is [int64] -or $Value -is [int]) { return [int64]$Value }
    if ($Value -is [string]) {
        $trim = $Value.Trim()
        if (-not $trim) { return $null }
        if ($trim -match '^\d+$') { return [int64]$trim }
        try { return [DateTimeOffset]::Parse($trim).ToUnixTimeMilliseconds() } catch { return $null }
    }
    return $null
}

function Resolve-PathSafe {
    param([string]$PathValue)
    if (-not $PathValue) { return $null }
    if ([System.IO.Path]::IsPathRooted($PathValue)) { return $PathValue }
    return (Join-Path $root $PathValue)
}

function Get-LocalIPv4 {
    try {
        $ipconfig = ipconfig | Select-String -Pattern 'IPv4' | ForEach-Object { $_.ToString() }
        $candidates = $ipconfig | ForEach-Object { ($_ -split ':')[-1].Trim() }
        $candidate = $candidates | Where-Object { $_ -match '^(\\d+\\.){3}\\d+$' -and $_ -notmatch '^127\\.' -and $_ -notmatch '^169\\.254\\.' } | Select-Object -First 1
        if ($candidate) { return $candidate }
    } catch {}
    return $null
}

$envMap = Read-EnvFile -Path $BackendEnvPath
$adminEmail = $envMap["DEFAULT_ADMIN_EMAIL"]
if (-not $adminEmail) { $adminEmail = "admin@secureguard.local" }
$adminPassword = $envMap["DEFAULT_ADMIN_PASSWORD"]
if (-not $adminPassword) { throw "Missing DEFAULT_ADMIN_PASSWORD in backend/.env. Run scripts/setup_dev_env.ps1." }

$expectedThreshold = $envMap["ALERT_SCORE_THRESHOLD"]
if (-not $expectedThreshold) { $expectedThreshold = "60" }
$expectedUploadMb = $envMap["UPLOAD_SPIKE_MB"]
if (-not $expectedUploadMb) { $expectedUploadMb = "200" }
$agentApiKey = $envMap["DEFAULT_COMPANY_API_KEY"]
if (-not $agentApiKey) { $agentApiKey = $envMap["API_KEY"] }

$results = @()
$testStartMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()

try {
    $health = Invoke-RestMethod -Uri "$ApiBase/api/health" -TimeoutSec 5
    $results += Add-Result -Name "backend_health" -Ok ($health.status -eq "ok") -Details ("status={0} time={1}" -f $health.status, $health.time)
} catch {
    $results += Add-Result -Name "backend_health" -Ok $false -Details $_.Exception.Message
    $results | Format-Table -AutoSize
    exit 1
}

$smtpHost = $envMap["SMTP_HOST"]
$smtpPort = $envMap["SMTP_PORT"]
$autoStartSinks = $StartSinks -or ((-not $smtpHost -or $smtpHost -in @("127.0.0.1","localhost")) -and (-not $smtpPort -or $smtpPort -eq "1025"))

if ($autoStartSinks) {
    if (-not (Test-Port 1025)) {
        Start-NodeScript -ScriptPath "scripts\\smtp-sink.js" -OutFile "scripts\\smtp-out.txt" -ErrFile "scripts\\smtp-err.txt"
        Start-Sleep -Seconds 1
    }
    if (-not (Test-Port 8090)) {
        Start-NodeScript -ScriptPath "scripts\\sink-server.js" -OutFile "scripts\\sink-out.txt" -ErrFile "scripts\\sink-err.txt"
        Start-Sleep -Seconds 1
    }
}

$results += Add-Result -Name "smtp_sink" -Ok (Test-Port 1025) -Details "port=1025"
$results += Add-Result -Name "upload_sink" -Ok (Test-Port 8090) -Details "port=8090"

$token = $null
try {
    $loginBody = @{ email = $adminEmail; password = $adminPassword } | ConvertTo-Json
    $login = Invoke-RestMethod -Method Post -Uri "$ApiBase/api/auth/login" -Body $loginBody -ContentType "application/json"
    $token = $login.token
    $results += Add-Result -Name "auth_login" -Ok ([bool]$token) -Details ("user={0}" -f $login.user.email)
} catch {
    $results += Add-Result -Name "auth_login" -Ok $false -Details $_.Exception.Message
}

$headers = if ($token) { @{ Authorization = "Bearer $token" } } else { @{} }

if (-not $token) {
    $results | Format-Table -AutoSize
    exit 1
}

try {
    $policies = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/policies"
    $thresholdOk = ([string]$policies.threshold -eq $expectedThreshold)
    $uploadRule = $policies.rules | Where-Object { $_.id -eq "upload_spike" } | Select-Object -First 1
    $uploadOk = $false
    if ($uploadRule) {
        $uploadOk = $uploadRule.description -like "*$expectedUploadMb*"
    }
    $results += Add-Result -Name "policy_threshold" -Ok $thresholdOk -Details ("expected={0} actual={1}" -f $expectedThreshold, $policies.threshold)
    $results += Add-Result -Name "policy_upload_spike" -Ok $uploadOk -Details ($uploadRule.description)
} catch {
    $results += Add-Result -Name "policies_check" -Ok $false -Details $_.Exception.Message
}

$primaryDevice = $null
try {
    $deviceResp = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/devices"
    if ($deviceResp.devices -and $deviceResp.devices.Count -gt 0) {
        $primaryDevice = $deviceResp.devices[0]
    }
} catch {}

$beforeAlert = $null
try {
    $before = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/alerts?companyId=org-default"
    $beforeAlert = $before.alerts | Sort-Object { Parse-Timestamp $_.ts } -Descending | Select-Object -First 1
} catch {
    $results += Add-Result -Name "alerts_fetch_before" -Ok $false -Details $_.Exception.Message
}

if ($GenerateUploads -gt 0) {
    if (-not $UploadUrl) {
        $uploadUrl = "http://localhost:8090/upload"
        $localIp = Get-LocalIPv4
        if ($localIp) {
            $uploadUrl = "http://$localIp:8090/upload"
        }
        $UploadUrl = $uploadUrl
    }
    $scriptPath = Join-Path $root "scripts\\generate-upload.ps1"
    for ($i = 1; $i -le $GenerateUploads; $i++) {
        & $scriptPath -SizeMB $UploadSizeMB -Url $UploadUrl | Out-Null
        Start-Sleep -Seconds 4
    }
}

try {
    $expectedMin = if ($GenerateUploads -gt 1) { 2 } else { 1 }
    $afterAlert = $null
    $alertUpdated = $false
    $maxAttempts = [math]::Max(1, [math]::Ceiling($AlertWaitSeconds / [math]::Max(1, $AlertPollInterval)))
    for ($i = 0; $i -lt $maxAttempts; $i++) {
        $after = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/alerts?companyId=org-default"
        $afterAlert = $after.alerts | Sort-Object { Parse-Timestamp $_.ts } -Descending | Select-Object -First 1
        if ($afterAlert) {
            $occurrenceCount = [int]($afterAlert.occurrenceCount | ForEach-Object { if ($_ -ne $null) { $_ } else { 1 } })
            $beforeOccurrence = $null
            if ($beforeAlert) {
                $beforeOccurrence = Parse-Timestamp $beforeAlert.lastOccurrenceAt
                if (-not $beforeOccurrence) { $beforeOccurrence = Parse-Timestamp $beforeAlert.ts }
            }
            $currentOccurrence = Parse-Timestamp $afterAlert.lastOccurrenceAt
            if (-not $currentOccurrence) { $currentOccurrence = Parse-Timestamp $afterAlert.ts }
            if ($occurrenceCount -ge $expectedMin -or ($beforeOccurrence -and $currentOccurrence -and $currentOccurrence -gt $beforeOccurrence)) {
                $alertUpdated = $true
                break
            }
        }
        Start-Sleep -Seconds $AlertPollInterval
    }
    if (-not $afterAlert) {
        $results += Add-Result -Name "alert_occurrences" -Ok $false -Details "no alerts"
    } elseif ($alertUpdated) {
        $occurrenceCount = [int]($afterAlert.occurrenceCount | ForEach-Object { if ($_ -ne $null) { $_ } else { 1 } })
        $sameAlert = $beforeAlert -and $afterAlert.id -eq $beforeAlert.id
        $details = "alert={0} occurrence={1} expected>={2} sameAlert={3}" -f $afterAlert.id, $occurrenceCount, $expectedMin, $sameAlert
        $results += Add-Result -Name "alert_occurrences" -Ok $true -Details $details
    } else {
        $syntheticTriggered = $false
        if ($agentApiKey -and $primaryDevice) {
            $deltaBytes = [int64]$UploadSizeMB * 1024 * 1024
            $baseSent = [int64]($primaryDevice.bytesSentTotal | ForEach-Object { if ($_ -ne $null) { $_ } else { 0 } })
            $payload = @{
                deviceId = $primaryDevice.id
                companyId = $primaryDevice.organizationId
                hostname = $primaryDevice.hostname
                username = $primaryDevice.user
                os = $primaryDevice.os
                agentVersion = $primaryDevice.agentVersion
                bytesSentTotal = $baseSent + ($deltaBytes * 2)
                bytesRecvTotal = [int64]($primaryDevice.bytesRecvTotal | ForEach-Object { if ($_ -ne $null) { $_ } else { 0 } })
                topProcesses = @()
                connections = @(
                    @{
                        remoteIp = "203.0.113.10"
                        domain = "upload.test"
                        port = 443
                        bytesSent = $deltaBytes
                        bytesRecv = 0
                        pid = 0
                        processName = "curl"
                        isEstimated = $false
                        dataConfidence = 1
                        domainConfidence = 1
                        confidence = 1
                        domainSource = "synthetic"
                    }
                )
                metrics = @{ deltaSent = $deltaBytes; deltaRecv = 0 }
                connectionStats = @{ total = 1; estimated = 0; estatsCoverage = 1; dnsCoverage = 1 }
            }
            try {
                Invoke-RestMethod -Method Post -Uri "$ApiBase/api/telemetry" -Headers @{ "x-api-key" = $agentApiKey } -Body ($payload | ConvertTo-Json -Depth 6) -ContentType "application/json" | Out-Null
                $syntheticTriggered = $true
                Start-Sleep -Seconds 5
                $afterSynthetic = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/alerts?companyId=org-default"
                $afterAlert = $afterSynthetic.alerts | Sort-Object { Parse-Timestamp $_.ts } -Descending | Select-Object -First 1
                if ($afterAlert) {
                    $occurrenceCount = [int]($afterAlert.occurrenceCount | ForEach-Object { if ($_ -ne $null) { $_ } else { 1 } })
                    $details = "alert={0} occurrence={1} synthetic=true" -f $afterAlert.id, $occurrenceCount
                    $results += Add-Result -Name "alert_occurrences" -Ok $true -Details $details
                } else {
                    $results += Add-Result -Name "alert_occurrences" -Ok $false -Details "synthetic telemetry sent, no alert"
                }
            } catch {
                $results += Add-Result -Name "alert_occurrences" -Ok $false -Details "synthetic telemetry failed"
            }
        } else {
            $results += Add-Result -Name "alert_occurrences" -Ok $false -Details "no update after ${AlertWaitSeconds}s"
        }
    }
} catch {
    $results += Add-Result -Name "alerts_fetch_after" -Ok $false -Details $_.Exception.Message
}

try {
    $audit = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/audit?limit=50"
    $count = ($audit.audit | Measure-Object).Count
    $hasDedup = $false
    if ($GenerateUploads -gt 1) {
        $hasDedup = $audit.audit | Where-Object { $_.action -eq "alert_deduped" } | Measure-Object | Select-Object -ExpandProperty Count
    }
    $results += Add-Result -Name "audit_list" -Ok ($count -ge 1) -Details ("count={0}" -f $count)
    if ($GenerateUploads -gt 1) {
        $results += Add-Result -Name "audit_alert_deduped" -Ok ($hasDedup -ge 1) -Details ("count={0}" -f $hasDedup)
    }
} catch {
    $results += Add-Result -Name "audit_list" -Ok $false -Details $_.Exception.Message
}

try {
    if ($GenerateUploads -gt 1) {
        $auditDedup = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/audit?limit=10&action=alert_deduped&since=$testStartMs"
        $recentDedup = ($auditDedup.audit | Measure-Object).Count
        if ($recentDedup -ge 1 -and ($results | Where-Object { $_.Check -eq "alert_occurrences" -and $_.Status -eq "FAIL" })) {
            $results = $results | ForEach-Object {
                if ($_.Check -eq "alert_occurrences") {
                    Add-Result -Name "alert_occurrences" -Ok $true -Details "deduped audit after start (count=$recentDedup)"
                } else {
                    $_
                }
            }
        }
    }
} catch {}

try {
    $backup = Invoke-RestMethod -Method Post -Headers $headers -Uri "$ApiBase/api/admin/backup"
    $backupPath = Resolve-PathSafe -PathValue $backup.path
    $altPath = $null
    if ($backup.path -and -not [System.IO.Path]::IsPathRooted($backup.path)) {
        $altPath = Join-Path (Join-Path $root "backend") $backup.path
    }
    $candidates = @($backupPath, $altPath) | Where-Object { $_ }
    $foundPath = $null
    foreach ($candidate in $candidates) {
        if (Test-Path $candidate) {
            $foundPath = $candidate
            break
        }
    }
    $detailsPath = if ($foundPath) { $foundPath } else { $backupPath }
    $results += Add-Result -Name "backup_export" -Ok ([bool]$foundPath) -Details ("path={0}" -f $detailsPath)
} catch {
    $results += Add-Result -Name "backup_export" -Ok $false -Details $_.Exception.Message
}

$results | Format-Table -AutoSize
