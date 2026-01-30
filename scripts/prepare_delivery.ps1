# Prepare for Delivery
# Stops backend, cleans DBs, verifies state.

Write-Host "Preparing SecureGuard for Delivery..." -ForegroundColor Yellow

# 1. Stop Node Processes (release file locks)
Write-Host "Stopping Node.js processes..."
Stop-Process -Name "node" -Force -ErrorAction SilentlyContinue

# 2. Delete Local DBs
Write-Host "Cleaning local database files..."
Remove-Item -Path "backend/data/*.db" -Force -ErrorAction SilentlyContinue
Remove-Item -Path "backend/data/*.db-shm" -Force -ErrorAction SilentlyContinue
Remove-Item -Path "backend/data/*.db-wal" -Force -ErrorAction SilentlyContinue
Remove-Item -Path "*.db" -Force -ErrorAction SilentlyContinue

# 3. Verify
if (Test-Path "backend/data/secureguard.db") {
    Write-Host "Failed to delete DB. Ensure no other process is holding it." -ForegroundColor Red
} else {
    Write-Host "Workspace cleaned (DBs removed)." -ForegroundColor Green
}

Write-Host "Ready to zip/ship." -ForegroundColor Green
