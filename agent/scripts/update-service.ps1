param(
    [Parameter(Mandatory = $true)]
    [string]$PackagePath,
    [string]$ServiceName = "SecureGuardAgent",
    [string]$InstallDir = "C:\ProgramData\SecureGuard\app"
)

if (-not (Test-Path $PackagePath)) {
    Write-Error "Package not found: $PackagePath"
    exit 1
}

$backupDir = "C:\ProgramData\SecureGuard\backup\app-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
if (Test-Path $InstallDir) {
    robocopy $InstallDir $backupDir /MIR /NFL /NDL /NJH /NJS | Out-Null
}

if (Get-Service -Name $ServiceName -ErrorAction SilentlyContinue) {
    sc.exe stop $ServiceName | Out-Null
    Start-Sleep -Seconds 2
}

$tempDir = Join-Path $env:TEMP "secureguard-agent-update"
if (Test-Path $tempDir) { Remove-Item -Recurse -Force $tempDir }
New-Item -ItemType Directory -Path $tempDir -Force | Out-Null

Expand-Archive -Path $PackagePath -DestinationPath $tempDir -Force
robocopy $tempDir $InstallDir /MIR /NFL /NDL /NJH /NJS | Out-Null

sc.exe start $ServiceName | Out-Null
Write-Host "Update applied."
