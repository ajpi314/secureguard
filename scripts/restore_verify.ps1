# scripts/restore_verify.ps1
# Verifies that the latest backup can be restored and accessed

$ErrorActionPreference = "Stop"
$ProjectPath = "$PSScriptRoot/.."
$BackendPath = "$ProjectPath/backend"
$EnvPath = "$BackendPath/.env"
$BackupDir = "$ProjectPath/backups"

Write-Host "Starting Restore Verification Drill..." -ForegroundColor Cyan
Write-Host "Looking for backups in: $BackupDir"

if (-not (Test-Path $BackupDir)) {
    Write-Host "   -> Directory NOT FOUND" 
    exit 1
}

# 1. Find latest backup
$LatestBackup = Get-ChildItem -Path $BackupDir -Filter "backup_sqlite_*.db" | Sort-Object LastWriteTime -Descending | Select-Object -First 1

if (-not $LatestBackup) {
    Write-Error "No backups found to verify!"
}

Write-Host "Found backup: $($LatestBackup.Name)" -ForegroundColor Yellow

# 2. Restore to temporary loc
$RestoredDB = "$BackendPath/data/restored_test.db"
Copy-Item $LatestBackup.FullName -Destination $RestoredDB -Force
Write-Host "Restored to temporary file: restored_test.db" -ForegroundColor Green

# 3. Modify .env to use restored DB
$OriginalEnv = Get-Content $EnvPath
$NewEnv = $OriginalEnv -replace "DB_PATH=./data/secureguard.db", "DB_PATH=./data/restored_test.db"
Set-Content -Path $EnvPath -Value $NewEnv
Write-Host "Pointed backend to Restored DB." -ForegroundColor Yellow

Write-Host "BACKEND IS NOW USING THE RESTORED BACKUP DATABASE." -ForegroundColor Magenta
Write-Host "Please verify in Browser that you can login."
Write-Host "Run 'node scripts/restore_cleanup.js' when done."
