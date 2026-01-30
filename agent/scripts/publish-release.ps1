param(
    [string]$Runtime = "win-x64",
    [string]$BackendDir = "..\\backend",
    [string]$DownloadsDir = "..\\backend\\data\\downloads",
    [string]$ManifestPath = "..\\backend\\data\\agent-manifest.json"
)

$root = Resolve-Path "$PSScriptRoot\\.."
$publishDir = Join-Path $root "publish"

Write-Host "Publishing agent..."
dotnet publish (Join-Path $root "SecureGuard.Agent.csproj") -c Release -r $Runtime -o $publishDir | Out-Null

$downloads = Resolve-Path (Join-Path $root $DownloadsDir) -ErrorAction SilentlyContinue
if (-not $downloads) {
    $downloads = New-Item -ItemType Directory -Path (Join-Path $root $DownloadsDir) -Force
}

$zipPath = Join-Path $downloads "secureguard-agent.zip"
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
Compress-Archive -Path (Join-Path $publishDir '*') -DestinationPath $zipPath

$version = (Get-Item (Join-Path $publishDir "SecureGuard.Agent.exe")).VersionInfo.FileVersion
$sha256 = (Get-FileHash -Path $zipPath -Algorithm SHA256).Hash

$manifest = @{
    version = $version
    downloadUrl = "http://localhost:4000/downloads/secureguard-agent.zip"
    sha256 = $sha256
}

$manifestPathResolved = Join-Path $root $ManifestPath
($manifest | ConvertTo-Json -Depth 4) | Set-Content -Path $manifestPathResolved -Encoding UTF8
Write-Host "Release published: $zipPath"
