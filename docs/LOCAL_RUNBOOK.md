# SecureGuard - Local Runbook

## Start everything (recommended)
```
powershell -ExecutionPolicy Bypass -File scripts/run-local.ps1
```

## Stop everything
```
powershell -ExecutionPolicy Bypass -File scripts/stop-local.ps1
```

## Interactive menu (status + monitor)
```
powershell -ExecutionPolicy Bypass -File scripts/menu.ps1
```

## Seed multi-tenant demo
```
powershell -ExecutionPolicy Bypass -File scripts/seed-multi-tenant.ps1
```

## Verification only
```
powershell -ExecutionPolicy Bypass -File scripts/verify.ps1
```
