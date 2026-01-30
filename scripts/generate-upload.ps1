param(
    [int]$SizeMB = 220,
    [string]$Url = "http://localhost:8090/upload"
)

$ErrorActionPreference = "Stop"

$tempPath = Join-Path $env:TEMP "secureguard-upload.bin"
$bytes = [int64]$SizeMB * 1024 * 1024

function Get-LocalIPv4 {
    try {
        $net = Get-Command Get-NetIPAddress -ErrorAction SilentlyContinue
        if ($net) {
            $candidate = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
                Where-Object { $_.IPAddress -and $_.IPAddress -notmatch '^127\\.' -and $_.IPAddress -notmatch '^169\\.254\\.' } |
                Select-Object -First 1
            if ($candidate -and $candidate.IPAddress) { return $candidate.IPAddress }
        }
    } catch {}
    try {
        $host = [System.Net.Dns]::GetHostName()
        $addresses = [System.Net.Dns]::GetHostAddresses($host) | Where-Object {
            $_.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and
            -not [System.Net.IPAddress]::IsLoopback($_)
        }
        $candidate = $addresses | Select-Object -First 1
        if ($candidate) { return $candidate.IPAddressToString }
    } catch {}
    try {
        $ipconfig = ipconfig | Select-String -Pattern 'IPv4' | ForEach-Object { $_.ToString() }
        $candidates = $ipconfig | ForEach-Object { ($_ -split ':')[-1].Trim() }
        $candidate = $candidates | Where-Object { $_ -match '^(\\d+\\.){3}\\d+$' -and $_ -notmatch '^127\\.' -and $_ -notmatch '^169\\.254\\.' } | Select-Object -First 1
        if ($candidate) { return $candidate }
    } catch {}
    return $null
}

$resolvedUrl = $Url
if ($resolvedUrl -match "localhost|127\\.0\\.0\\.1") {
    $localIp = Get-LocalIPv4
    if ($localIp) {
        $resolvedUrl = $resolvedUrl -replace "localhost", $localIp
        $resolvedUrl = $resolvedUrl -replace "127\\.0\\.0\\.1", $localIp
    }
}

Write-Host "Creating $SizeMB MB file at $tempPath..."
$stream = [System.IO.File]::Open($tempPath, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
try {
    $stream.SetLength($bytes)
} finally {
    $stream.Close()
}

$curl = Get-Command curl.exe -ErrorAction SilentlyContinue
if ($curl) {
    Write-Host "Uploading with curl to $resolvedUrl..."
    & $curl.Source -X POST --data-binary "@$tempPath" $resolvedUrl | Out-Null
} else {
    Write-Host "curl.exe not found. Uploading with Invoke-WebRequest..."
    Invoke-WebRequest -Method Post -InFile $tempPath -Uri $resolvedUrl | Out-Null
}

Remove-Item $tempPath -Force
Write-Host "Upload complete."
