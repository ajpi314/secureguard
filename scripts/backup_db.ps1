# scripts/backup_db.ps1
# Backs up the SecureGuard database

$ErrorActionPreference = "Stop"
$ProjectPath = "$PSScriptRoot/.."
$BackendEnvPath = "$ProjectPath/backend/.env"
$BackupDir = "$ProjectPath/backups"

if (-not (Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir | Out-Null
}

$EnvVars = Get-Content $BackendEnvPath | ConvertFrom-StringData

$DB_PROVIDER = $EnvVars.DB_PROVIDER
if (-not $DB_PROVIDER) { $DB_PROVIDER = "sqlite" }

$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"

Write-Host "Starting Backup for provider: $DB_PROVIDER" -ForegroundColor Cyan

if ($DB_PROVIDER -eq "postgres") {
    $PGHOST = $EnvVars.PGHOST
    $PGUSER = $EnvVars.PGUSER
    $PGDATABASE = $EnvVars.PGDATABASE
    $BackupFile = "$BackupDir/backup_postgres_$Timestamp.sql"
    try {
        $env:PGPASSWORD = $EnvVars.PGPASSWORD
        pg_dump -h $PGHOST -U $PGUSER -f $BackupFile $PGDATABASE
        Write-Host "PostgreSQL backup created at $BackupFile" -ForegroundColor Green
    }
    catch {
        Write-Error "Failed to backup PostgreSQL: $_"
    }
}
else {
    $DBPathRaw = $EnvVars.DB_PATH
    if (-not $DBPathRaw) { $DBPathRaw = "./data/secureguard.db" }
    $SourceDB = "$ProjectPath/backend/$DBPathRaw"
    $BackupFile = "$BackupDir/backup_sqlite_$Timestamp.db"
    if (Test-Path $SourceDB) {
        Copy-Item $SourceDB -Destination $BackupFile
        Write-Host "Backup created at $BackupFile" -ForegroundColor Green
    }
    else {
        Write-Host "Source DB not found at $SourceDB" -ForegroundColor Red
    }
}
