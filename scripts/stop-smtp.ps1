param(
    [int]$Port = 1025
)

$ErrorActionPreference = "Stop"

$pids = netstat -ano | Select-String ":$Port" | Select-String "LISTENING" | ForEach-Object {
    ($_ -split "\s+")[-1]
} | Select-Object -Unique

if (-not $pids) {
    Write-Host "smtp_not_running"
    exit 0
}

foreach ($pid in $pids) {
    try {
        Stop-Process -Id $pid -Force -ErrorAction Stop
        Write-Host "stopped_pid=$pid"
    } catch {
        Write-Host "failed_pid=$pid $($_.Exception.Message)"
    }
}
