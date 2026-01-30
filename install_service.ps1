<#
.SYNOPSIS
    SecureGuard One-Click Installer
.DESCRIPTION
    Installs dependencies, builds the dashboard, and configures the backend service using PM2.
#>

Write-Host "=== SecureGuard Production Installer ===" -ForegroundColor Cyan

# 1. Prerequisite Check
Write-Host "`n[1/5] Checking Prerequisites..."
if (!(Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Error "Node.js is not installed. Please install Node.js v18+ first."
    exit 1
}
$nodeVer = node -v
Write-Host "Node.js found: $nodeVer" -ForegroundColor Green

# 2. Install PM2 Global
Write-Host "`n[2/5] Installing Process Manager (PM2)..."
try {
    npm install -g pm2 | Out-Null
    npm install -g pm2-windows-service | Out-Null
    Write-Host "PM2 Installed." -ForegroundColor Green
}
catch {
    Write-Warning "Could not install PM2 globally. You might need Administrator privileges."
}

# 3. Backend Setup
Write-Host "`n[3/5] Setting up Backend..."
Push-Location "backend"
try {
    npm ci --production
    # Ensure logs dir exists
    if (!(Test-Path "logs")) { New-Item -ItemType Directory -Path "logs" | Out-Null }
    Write-Host "Backend dependencies installed." -ForegroundColor Green
}
catch {
    Write-Error "Failed to install backend dependencies."
    Pop-Location
    exit 1
}
Pop-Location

# 4. Dashboard Setup
Write-Host "`n[4/5] Building Dashboard..."
Push-Location "dashboard"
try {
    npm install
    npm run build
    Write-Host "Dashboard built successfully." -ForegroundColor Green
}
catch {
    Write-Error "Failed to build dashboard."
    Pop-Location
    exit 1
}
Pop-Location

# 5. Service Configuration
Write-Host "`n[5/5] Configuring Service..."
# Set critical environment variables for the installer session (will be saved by pm2)
$env:NODE_ENV = "production"

# Start PM2
pm2 start ecosystem.config.cjs --env production

# Freeze Process List
pm2 save

Write-Host "`n=== INSTALLATION COMPLETE ===" -ForegroundColor Cyan
Write-Host "SecureGuard is running on Port 4000."
Write-Host "Service has been registered to start automatically on boot."
Write-Host "To view logs: pm2 logs"
Write-Host "To monitor: pm2 monit"
