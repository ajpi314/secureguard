$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
$runScript = Join-Path $root "scripts\\run-local.ps1"
$stopScript = Join-Path $root "scripts\\stop-local.ps1"
$dashboardPort = 5173
$openBrowser = $true
$monitorIntervalSeconds = 3

function Test-Port {
    param([int]$Port)
    try {
        return (Test-NetConnection 127.0.0.1 -Port $Port -InformationLevel Quiet)
    } catch {
        return $false
    }
}

function Get-BackendStatus {
    try {
        $health = Invoke-RestMethod -Uri "http://localhost:4000/api/health" -TimeoutSec 2
        if ($health.status -eq "ok") { return "OK" }
        return "FAIL"
    } catch {
        return "DOWN"
    }
}

function Get-SmtpStatus {
    try {
        $envPath = Join-Path $root "backend\\.env"
        if (-not (Test-Path $envPath)) { return "ENV_MISSING" }
        $map = @{}
        Get-Content $envPath | ForEach-Object {
            $line = $_.Trim()
            if (-not $line -or $line.StartsWith("#")) { return }
            $parts = $line -split "=", 2
            if ($parts.Count -eq 2) {
                $map[$parts[0].Trim()] = $parts[1].Trim()
            }
        }
        $host = $map["SMTP_HOST"]
        $portValue = $map["SMTP_PORT"]
        if (-not $host -or -not $portValue) { return "UNCONFIGURED" }
        $port = 0
        if (-not [int]::TryParse($portValue, [ref]$port)) { return "INVALID_PORT" }
        $ok = Test-NetConnection $host -Port $port -InformationLevel Quiet
        return $ok ? "OK" : "DOWN"
    } catch {
        return "UNKNOWN"
    }
}

function Get-LastAlertInfo {
    try {
        $envPath = Join-Path $root "backend\\.env"
        if (-not (Test-Path $envPath)) { return "alerts=env_missing" }
        $map = @{}
        Get-Content $envPath | ForEach-Object {
            $line = $_.Trim()
            if (-not $line -or $line.StartsWith("#")) { return }
            $parts = $line -split "=", 2
            if ($parts.Count -eq 2) {
                $map[$parts[0].Trim()] = $parts[1].Trim()
            }
        }
        $email = $map["DEFAULT_SUPERADMIN_EMAIL"]
        $password = $map["DEFAULT_SUPERADMIN_PASSWORD"]
        if (-not $email -or -not $password) { return "alerts=missing_credentials" }
        $loginBody = @{ email = $email; password = $password } | ConvertTo-Json
        $login = Invoke-RestMethod -Method Post -Uri "http://localhost:4000/api/auth/login" -Body $loginBody -ContentType "application/json" -TimeoutSec 2
        if (-not $login.token) { return "alerts=auth_failed" }
        $headers = @{ Authorization = "Bearer $($login.token)" }
        $alerts = Invoke-RestMethod -Method Get -Uri "http://localhost:4000/api/alerts?limit=1" -Headers $headers -TimeoutSec 2
        if (-not $alerts.alerts -or $alerts.alerts.Count -eq 0) { return "alerts=0" }
        $alert = $alerts.alerts[0]
        return "alerts=1 last=$($alert.type) score=$($alert.score)"
    } catch {
        return "alerts=unavailable"
    }
}

function Show-StatusLine {
    $backendStatus = Get-BackendStatus
    $dashboardStatus = if (Test-Port -Port $dashboardPort) { "OK" } else { "DOWN" }
    $agentStatus = "UNKNOWN"
    try {
        $service = Get-Service -Name "SecureGuardAgent" -ErrorAction SilentlyContinue
        if ($service) {
            $agentStatus = $service.Status.ToString()
        } else {
            $agentStatus = "NOT_INSTALLED"
        }
    } catch {
        $agentStatus = "UNKNOWN"
    }
    $smtpStatus = Get-SmtpStatus
    $alertInfo = Get-LastAlertInfo
    Write-Host "Estado backend: $backendStatus | Dashboard ($dashboardPort): $dashboardStatus | Agente: $agentStatus | SMTP: $smtpStatus | $alertInfo"
}

function Show-Menu {
    Write-Host ""
    Write-Host "SecureGuard - Menu local" -ForegroundColor Cyan
    Show-StatusLine
    Write-Host "1) Iniciar (backend + dashboard + datos + verify)"
    Write-Host "2) Detener (backend + dashboard)"
    Write-Host "3) Cambiar puerto dashboard (actual: $dashboardPort)"
    Write-Host "4) Alternar abrir navegador (actual: $openBrowser)"
    Write-Host "5) Abrir navegador ahora"
    Write-Host "6) Monitor en vivo (cada $monitorIntervalSeconds s)"
    Write-Host "7) Salir"
}

while ($true) {
    Show-Menu
    $choice = Read-Host "Selecciona una opcion"
    switch ($choice) {
        '1' {
            & powershell -ExecutionPolicy Bypass -File $runScript -DashboardPort $dashboardPort -OpenBrowser:$openBrowser
        }
        '2' {
            & powershell -ExecutionPolicy Bypass -File $stopScript
            Write-Host "Servicios detenidos." -ForegroundColor Yellow
        }
        '3' {
            $inputPort = Read-Host "Nuevo puerto (1-65535)"
            $parsed = 0
            if ([int]::TryParse($inputPort, [ref]$parsed) -and $parsed -ge 1 -and $parsed -le 65535) {
                $dashboardPort = $parsed
                Write-Host "Puerto actualizado a $dashboardPort." -ForegroundColor Green
            } else {
                Write-Host "Puerto invalido." -ForegroundColor Red
            }
        }
        '4' {
            $openBrowser = -not $openBrowser
            Write-Host "Abrir navegador = $openBrowser" -ForegroundColor Yellow
        }
        '5' {
            Start-Process "http://localhost:$dashboardPort" | Out-Null
        }
        '6' {
            Write-Host "Monitor en vivo (Ctrl+C para salir)..." -ForegroundColor Yellow
            while ($true) {
                Clear-Host
                Write-Host "SecureGuard - Monitor en vivo" -ForegroundColor Cyan
                Show-StatusLine
                Start-Sleep -Seconds $monitorIntervalSeconds
            }
        }
        '7' {
            break
        }
        default {
            Write-Host "Opcion invalida." -ForegroundColor Red
        }
    }
}
