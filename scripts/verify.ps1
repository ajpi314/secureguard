param(
    [string]$ApiBase = "http://localhost:4000",
    [string]$BackendEnvPath = ""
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

function Require-Env {
    param([hashtable]$Map, [string]$Key, [string]$Hint)
    $value = $Map[$Key]
    if (-not $value) {
        $message = "Missing $Key in backend/.env."
        if ($Hint) { $message = "$message $Hint" }
        throw $message
    }
    return $value
}

function Add-Result {
    param([string]$Name, [bool]$Ok, [string]$Details)
    [pscustomobject]@{
        Check = $Name
        Status = if ($Ok) { "OK" } else { "FAIL" }
        Details = $Details
    }
}

function Format-Age {
    param([object]$Value)
    if (-not $Value) { return "n/a" }
    try {
        if ($Value -is [string]) {
            $trim = $Value.Trim()
            if ($trim -match '^\d+$') {
                $ts = [int64]$trim
            } else {
                $ts = [DateTimeOffset]::Parse($trim).ToUnixTimeMilliseconds()
            }
        } else {
            $ts = [int64]$Value
        }
        $epoch = [DateTime]::SpecifyKind([DateTime]'1970-01-01T00:00:00', 'Utc')
        $age = (Get-Date).ToUniversalTime() - $epoch.AddMilliseconds($ts)
        return ("{0}s" -f [math]::Round($age.TotalSeconds))
    } catch {
        return "n/a"
    }
}

function Parse-Timestamp {
    param([object]$Value)
    if (-not $Value) { return $null }
    try {
        if ($Value -is [string]) {
            $trim = $Value.Trim()
            if ($trim -match '^\d+$') {
                return [int64]$trim
            }
            return [DateTimeOffset]::Parse($trim).ToUnixTimeMilliseconds()
        }
        return [int64]$Value
    } catch {
        return $null
    }
}

$envMap = Read-EnvFile -Path $BackendEnvPath
$adminEmail = $envMap["DEFAULT_ADMIN_EMAIL"]
if (-not $adminEmail) { $adminEmail = "admin@secureguard.local" }
$adminPassword = Require-Env -Map $envMap -Key "DEFAULT_ADMIN_PASSWORD" -Hint "Run scripts/setup_dev_env.ps1 or set it manually."

$results = @()

try {
    $health = Invoke-RestMethod -Uri "$ApiBase/api/health" -TimeoutSec 5
    $healthTime = $health.time
    if (-not $healthTime) { $healthTime = $health.timestamp }
    $results += Add-Result -Name "backend_health" -Ok ($health.status -eq "ok") -Details ("status={0} time={1}" -f $health.status, $healthTime)
} catch {
    $results += Add-Result -Name "backend_health" -Ok $false -Details $_.Exception.Message
    $results | Format-Table -AutoSize
    exit 1
}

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

if ($token) {
    try {
        $companies = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/companies"
        $count = ($companies.companies | Measure-Object).Count
        $companyId = $null
        if ($companies.companies -and $companies.companies.Count -gt 0) {
            $companyId = $companies.companies[0].id
        }
        $results += Add-Result -Name "companies_list" -Ok ($count -ge 1) -Details ("count={0}" -f $count)
    } catch {
        $results += Add-Result -Name "companies_list" -Ok $false -Details $_.Exception.Message
    }

    $devices = $null
    try {
        $devices = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/devices"
        $count = ($devices.devices | Measure-Object).Count
        $results += Add-Result -Name "devices_list" -Ok ($count -ge 1) -Details ("count={0}" -f $count)
    } catch {
        $results += Add-Result -Name "devices_list" -Ok $false -Details $_.Exception.Message
    }

    try {
        $alerts = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/alerts"
        $count = ($alerts.alerts | Measure-Object).Count
        $results += Add-Result -Name "alerts_list" -Ok $true -Details ("count={0}" -f $count)
    } catch {
        $results += Add-Result -Name "alerts_list" -Ok $false -Details $_.Exception.Message
    }

    try {
        $audit = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/audit?limit=5"
        $count = ($audit.audit | Measure-Object).Count
        $results += Add-Result -Name "audit_list" -Ok $true -Details ("count={0}" -f $count)
    } catch {
        $results += Add-Result -Name "audit_list" -Ok $false -Details $_.Exception.Message
    }

    try {
        $companyPolicies = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/company-policies"
        $policy = if ($companyPolicies.policy) { $companyPolicies.policy } else { $companyPolicies }
        $results += Add-Result -Name "policies_list" -Ok $true -Details "policy_loaded"
    } catch {
        $results += Add-Result -Name "policies_list" -Ok $false -Details $_.Exception.Message
    }

    if ($companyId) {
        try {
            if (-not $companyPolicies) {
                $companyPolicies = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/company-policies"
            }
            $policy = if ($companyPolicies.policy) { $companyPolicies.policy } else { $companyPolicies }
            if ($null -eq $policy.minEstatsCoverage -and $null -ne $policy.min_estats_coverage) { $policy | Add-Member -NotePropertyName minEstatsCoverage -NotePropertyValue $policy.min_estats_coverage -Force }
            if ($null -eq $policy.minDnsCoverage -and $null -ne $policy.min_dns_coverage) { $policy | Add-Member -NotePropertyName minDnsCoverage -NotePropertyValue $policy.min_dns_coverage -Force }
            if ($null -eq $policy.trustedCategories -and $null -ne $policy.trusted_categories_json) { $policy | Add-Member -NotePropertyName trustedCategories -NotePropertyValue $policy.trusted_categories_json -Force }
            if ($null -eq $policy.riskyCategories -and $null -ne $policy.risky_categories_json) { $policy | Add-Member -NotePropertyName riskyCategories -NotePropertyValue $policy.risky_categories_json -Force }
            $hasEstats = $null -ne $policy.minEstatsCoverage
            $hasDns = $null -ne $policy.minDnsCoverage
            $details = "company={0} minEstatsCoverage={1} minDnsCoverage={2}" -f $companyId, $policy.minEstatsCoverage, $policy.minDnsCoverage
            $results += Add-Result -Name "company_policies" -Ok ($hasEstats -and $hasDns) -Details $details
        } catch {
            $results += Add-Result -Name "company_policies" -Ok $false -Details $_.Exception.Message
        }
    }

    if ($policies -and $policies.rules) {
        $requiredRules = @('new_destination', 'risky_category', 'destination_fanout')
        $missingRules = $requiredRules | Where-Object { -not ($policies.rules.id -contains $_) }
        $results += Add-Result -Name "policy_rules" -Ok ($missingRules.Count -eq 0) -Details ("missing={0}" -f ($missingRules -join ',' ))
    } else {
        $results += Add-Result -Name "policy_rules" -Ok $true -Details "skipped_no_policy_rules"
    }

    if ($companyPolicies -and $companyPolicies.policy) {
        $policy = $companyPolicies.policy
        $trustedCount = @($policy.trustedCategories).Count
        $riskyCount = @($policy.riskyCategories).Count
        $ttlDays = $policy.destinationTrustTtlDays
        $roleMultipliers = if ($policy.roleBaselineMultipliers) { ($policy.roleBaselineMultipliers.PSObject.Properties | Measure-Object).Count } else { 0 }
        $details = "trusted={0} risky={1} ttlDays={2} baselineHour={3} baselineWeekday={4} roleMultipliers={5}" -f $trustedCount, $riskyCount, $ttlDays, $policy.baselineByHourEnabled, $policy.baselineByWeekdayEnabled, $roleMultipliers
        $results += Add-Result -Name "policy_context" -Ok ($ttlDays -ne $null) -Details $details
    }

    if ($companyId) {
        try {
            $destinations = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/destinations?companyId=$companyId&limit=5"
            $count = ($destinations.destinations | Measure-Object).Count
            $results += Add-Result -Name "destinations_list" -Ok ($count -ge 1) -Details ("count={0}" -f $count)
            if ($count -ge 1 -and $companyPolicies -and $companyPolicies.policy) {
                $ttlDays = [double]$companyPolicies.policy.destinationTrustTtlDays
                $first = $destinations.destinations[0]
                $lastSeen = Parse-Timestamp $first.last_seen
                if ($ttlDays -gt 0 -and $lastSeen) {
                    $expiresAt = $lastSeen + ($ttlDays * 86400000)
                    $remainingMs = $expiresAt - [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
                    $remainingDays = [math]::Ceiling($remainingMs / 86400000)
                    $status = if ($remainingMs -le 0) { "expired" } else { "remainingDays=$remainingDays" }
                    $results += Add-Result -Name "destination_ttl" -Ok $true -Details $status
                } else {
                    $results += Add-Result -Name "destination_ttl" -Ok $false -Details "ttl_or_last_seen_missing"
                }
            }
        } catch {
            $results += Add-Result -Name "destinations_list" -Ok $false -Details $_.Exception.Message
        }
    }

    if ($devices -and $devices.devices -and $devices.devices.Count -gt 0) {
        $deviceId = $devices.devices[0].id
        $lastTelemetryAt = $devices.devices[0].lastTelemetryAt
        try {
            $telemetry = Invoke-RestMethod -Headers $headers -Uri "$ApiBase/api/telemetry?deviceId=$deviceId&limit=1"
            $count = ($telemetry.telemetry | Measure-Object).Count
            $latestTs = $null
            if ($telemetry.telemetry -and $telemetry.telemetry.Count -gt 0) {
                $latestTs = $telemetry.telemetry[0].ts
            }
            if (-not $latestTs) { $latestTs = $lastTelemetryAt }
            $results += Add-Result -Name "telemetry_latest" -Ok ($count -ge 1) -Details ("device={0} age={1}" -f $deviceId, (Format-Age $latestTs))
            if ($telemetry.telemetry -and $telemetry.telemetry.Count -gt 0) {
                $stats = $telemetry.telemetry[0].connectionStats
                if ($stats) {
                    $estats = $stats.estatsCoverage
                    $dns = $stats.dnsCoverage
                    $details = "estats={0} dns={1}" -f $estats, $dns
                    $results += Add-Result -Name "data_quality_stats" -Ok $true -Details $details
                } else {
                    $results += Add-Result -Name "data_quality_stats" -Ok $false -Details "missing_connection_stats"
                }
            }
        } catch {
            $results += Add-Result -Name "telemetry_latest" -Ok $false -Details $_.Exception.Message
        }
    }
}

$service = Get-Service -Name "SecureGuardAgent" -ErrorAction SilentlyContinue
if ($service) {
    $results += Add-Result -Name "agent_service" -Ok ($service.Status -eq "Running") -Details ("status={0}" -f $service.Status)
} else {
    $results += Add-Result -Name "agent_service" -Ok $false -Details "not_installed"
}

$agentConfig = "C:\ProgramData\SecureGuard\app\appsettings.json"
if (Test-Path $agentConfig) {
    $results += Add-Result -Name "agent_config" -Ok $true -Details $agentConfig
} else {
    $results += Add-Result -Name "agent_config" -Ok $false -Details "missing"
}

$results | Format-Table -AutoSize
