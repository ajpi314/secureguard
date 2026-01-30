param(
    [string]$ApiBase = "http://localhost:4000",
    [string]$BackendEnvPath = "",
    [string]$CompanyId = "",
    [double]$MinConnectionConfidence = 0.5,
    [double]$MinDomainConfidence = 0.6,
    [double]$MinEstatsCoverage = 0.6,
    [double]$MinDnsCoverage = 0.6,
    [int]$DestinationConsistentMinCount = 5,
    [int]$DestinationConsistentMinDays = 3,
    [int]$DestinationTrustTtlDays = 30,
    [string]$TrustedCategories = "developer,email,cloud",
    [string]$RiskyCategories = "social,messaging",
    [double]$BaselineUploadMultiplier = 3,
    [double]$BaselineDestMultiplier = 2,
    [double]$BaselineRawIpMultiplier = 3,
    [int]$BaselineMinSamples = 30,
    [int]$BaselineLookbackDays = 7,
    [bool]$BaselineByHourEnabled = $true,
    [bool]$BaselineByWeekdayEnabled = $false,
    [int]$BaselineHourMinSamples = 10,
    [double]$QualityScoreScaleMin = 0.7,
    [double]$UploadSmoothingAlpha = 0.3,
    [double]$RiskyCategoryMb = 10,
    [string]$RoleBaselineMultipliersJson = "{}"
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

$trustedList = $TrustedCategories -split "," | ForEach-Object { $_.Trim().ToLower() } | Where-Object { $_ }
$riskyList = $RiskyCategories -split "," | ForEach-Object { $_.Trim().ToLower() } | Where-Object { $_ }

$roleMultipliers = @{}
function Convert-ToHashtable {
    param([object]$InputObject)
    if ($null -eq $InputObject) { return @{} }
    if ($InputObject -is [hashtable]) { return $InputObject }
    $table = @{}
    $InputObject.PSObject.Properties | ForEach-Object {
        $table[$_.Name] = $_.Value
    }
    return $table
}

$roleMultipliers = @{}
if ($RoleBaselineMultipliersJson -is [hashtable]) {
    $roleMultipliers = $RoleBaselineMultipliersJson
} elseif ([string]::IsNullOrWhiteSpace($RoleBaselineMultipliersJson)) {
    $roleMultipliers = @{}
} else {
    try {
        $parsed = $RoleBaselineMultipliersJson | ConvertFrom-Json
        if ($parsed -is [System.Collections.IEnumerable] -and $parsed -isnot [string] -and $parsed -isnot [hashtable]) {
            Write-Warning "invalid_role_multipliers_json; using empty defaults"
            $roleMultipliers = @{}
        } else {
            $roleMultipliers = Convert-ToHashtable $parsed
        }
    } catch {
        Write-Warning "invalid_role_multipliers_json; using empty defaults"
        $roleMultipliers = @{}
    }
}

$payload = @{
    minConnectionConfidence = $MinConnectionConfidence
    minDomainConfidence = $MinDomainConfidence
    minEstatsCoverage = $MinEstatsCoverage
    minDnsCoverage = $MinDnsCoverage
    destinationConsistentMinCount = $DestinationConsistentMinCount
    destinationConsistentMinDays = $DestinationConsistentMinDays
    destinationTrustTtlDays = $DestinationTrustTtlDays
    trustedCategories = $trustedList
    riskyCategories = $riskyList
    roleBaselineMultipliers = $roleMultipliers
    baselineUploadMultiplier = $BaselineUploadMultiplier
    baselineDestMultiplier = $BaselineDestMultiplier
    baselineRawIpMultiplier = $BaselineRawIpMultiplier
    baselineMinSamples = $BaselineMinSamples
    baselineLookbackDays = $BaselineLookbackDays
    baselineByHourEnabled = $BaselineByHourEnabled
    baselineByWeekdayEnabled = $BaselineByWeekdayEnabled
    baselineHourMinSamples = $BaselineHourMinSamples
    qualityScoreScaleMin = $QualityScoreScaleMin
    uploadSmoothingAlpha = $UploadSmoothingAlpha
    riskyCategoryMb = $RiskyCategoryMb
} | ConvertTo-Json -Depth 6

$response = Invoke-RestMethod -Method Put -Headers $headers -Uri "$ApiBase/api/company-policies/$CompanyId" -Body $payload -ContentType "application/json"

[pscustomobject]@{
    companyId = $CompanyId
    minConnectionConfidence = $response.policy.minConnectionConfidence
    minDomainConfidence = $response.policy.minDomainConfidence
    minEstatsCoverage = $response.policy.minEstatsCoverage
    minDnsCoverage = $response.policy.minDnsCoverage
    destinationTrustTtlDays = $response.policy.destinationTrustTtlDays
    trustedCategories = ($response.policy.trustedCategories -join ",")
    riskyCategories = ($response.policy.riskyCategories -join ",")
} | Format-List
