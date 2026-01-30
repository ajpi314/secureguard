# scripts/run_security_scan.ps1
# Runs OWASP ZAP Baseline Scan via Docker

$ErrorActionPreference = "Stop"
$ReportFile = "zap_report.html"
$TargetURL = "http://host.docker.internal:4000"

Write-Host "🛡️  Starting OWASP ZAP Security Scan..." -ForegroundColor Cyan
Write-Host "🎯 Target: $TargetURL"

# Check if Docker is running
docker ps -q > $null
if ($LASTEXITCODE -ne 0) {
    Write-Error "Docker is not running! Please start Docker Desktop."
}

# Pull latest image (optional, helps ensure we have it)
Write-Host "🐳 Pulling ZAP image (this might take a moment)..." -ForegroundColor Yellow
docker pull zaproxy/zap-stable

# Run Scan
# -t zaproxy/zap-stable: The image
# zap-baseline.py: The script inside the container
# -t $TargetURL: The target to scan
# -r $ReportFile: The report name (relative to /zap/wrk)
# -v $PWD:/zap/wrk: Mount current dir to save report
# --add-host: Ensure container can see host localhost

Write-Host "🚀 Launching Attack Simulation..." -ForegroundColor Cyan

# Using cmd /c to handle the volume mounting syntax correctly in mixed environments if needed, 
# but PowerShell usually handles ${PWD} fine.
# We map current folder to /zap/wrk so the report appears here.

docker run --rm `
    --add-host host.docker.internal:host-gateway `
    -v "${PWD}:/zap/wrk:rw" `
    -t zaproxy/zap-stable `
    zap-baseline.py `
    -t $TargetURL `
    -r $ReportFile 

Write-Host "✅ Scan Complete." -ForegroundColor Green
Write-Host "📄 Report saved to: $PWD\$ReportFile"
