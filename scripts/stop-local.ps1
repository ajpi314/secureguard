$ErrorActionPreference = "SilentlyContinue"

$backendPorts = @(4000)
$frontendPorts = @(5173)

function Stop-PortProcess {
    param([int]$Port)
    $connections = netstat -ano | Select-String ":$Port" | ForEach-Object {
        ($_ -split '\s+')[-1]
    } | Where-Object { $_ -match '^\d+$' } | Select-Object -Unique
    foreach ($pid in $connections) {
        try { Stop-Process -Id $pid -Force } catch { }
    }
}

foreach ($port in $backendPorts) {
    Stop-PortProcess -Port $port
}

foreach ($port in $frontendPorts) {
    Stop-PortProcess -Port $port
}
