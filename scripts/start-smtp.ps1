param(
    [int]$Port = 1025
)

$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
$scriptPath = Join-Path $root "scripts\smtp-sink.js"
$logOut = Join-Path $root "scripts\smtp-out.txt"
$logErr = Join-Path $root "scripts\smtp-err.txt"

if (-not (Test-Path $scriptPath)) {
    throw "smtp-sink.js not found"
}

$env:SMTP_PORT = $Port

$proc = Start-Process -FilePath "node" `
    -ArgumentList "`"$scriptPath`"" `
    -RedirectStandardOutput $logOut `
    -RedirectStandardError $logErr `
    -PassThru

"smtp_pid=$($proc.Id)"
