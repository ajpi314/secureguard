param(
    [string]$ServiceName = "SecureGuardAgent",
    [string]$Runtime = "win-x64",
    [string]$InstallDir = "C:\ProgramData\SecureGuard\app"
)

$root = Resolve-Path "$PSScriptRoot\.."
$publishDir = Join-Path $root "publish"

Write-Host "Publishing agent..."
dotnet publish (Join-Path $root "SecureGuard.Agent.csproj") -c Release -r $Runtime -o $publishDir | Out-Null

if (-not (Test-Path $publishDir)) {
    Write-Error "Publish folder missing: $publishDir"
    exit 1
}

if (-not (Test-Path $InstallDir)) {
    New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
}

Write-Host "Copying files to $InstallDir..."
robocopy $publishDir $InstallDir /MIR /NFL /NDL /NJH /NJS | Out-Null

$updateScriptSource = Join-Path $PSScriptRoot "update-service.ps1"
$updateScriptTarget = "C:\ProgramData\SecureGuard\update-service.ps1"
if (Test-Path $updateScriptSource) {
    Copy-Item -Path $updateScriptSource -Destination $updateScriptTarget -Force
}

$exePath = Join-Path $InstallDir "SecureGuard.Agent.exe"
if (-not (Test-Path $exePath)) {
    Write-Error "Executable not found: $exePath"
    exit 1
}

if (Get-Service -Name $ServiceName -ErrorAction SilentlyContinue) {
    Write-Host "Service already exists. Skipping create."
} else {
    sc.exe create $ServiceName binPath= "`"$exePath`"" start= auto | Out-Null
    sc.exe description $ServiceName "SecureGuard Agent Service" | Out-Null
}

sc.exe start $ServiceName | Out-Null
Write-Host "Service started."
