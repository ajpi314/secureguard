#!/usr/bin/env pwsh
# Script para ejecutar todos los tests backend de SecureGuard
#
# Uso: .\run_backend_tests.ps1

Write-Host "`n==================================================" -ForegroundColor Cyan
Write-Host "   SecureGuard - Backend Integration Tests" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

$testResults = @()

# Test 1: Multi-Tenant Isolation
Write-Host "`n[1/2] Running Multi-Tenant Isolation Tests..." -ForegroundColor Yellow
npm test -- src/tests/multi_tenant.integration.test.js
if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Multi-Tenant Tests PASSED" -ForegroundColor Green
    $testResults += @{Name = "Multi-Tenant"; Status = "PASS" }
}
else {
    Write-Host "❌ Multi-Tenant Tests FAILED" -ForegroundColor Red
    $testResults += @{Name = "Multi-Tenant"; Status = "FAIL" }
}

# Test 2: Policy Integration
Write-Host "`n[2/2] Running Policy Integration Tests..." -ForegroundColor Yellow
npm test -- src/tests/policy.integration.test.js
if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Policy Tests PASSED" -ForegroundColor Green
    $testResults += @{Name = "Policy"; Status = "PASS" }
}
else {
    Write-Host "❌ Policy Tests FAILED" -ForegroundColor Red
    $testResults += @{Name = "Policy"; Status = "FAIL" }
}

# Summary
Write-Host "`n==================================================" -ForegroundColor Cyan
Write-Host "                 TEST SUMMARY" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

foreach ($result in $testResults) {
    $status = if ($result.Status -eq "PASS") { "✅ PASSED" } else { "❌ FAILED" }
    $color = if ($result.Status -eq "PASS") { "Green" } else { "Red" }
    Write-Host "$($result.Name): $status" -ForegroundColor $color
}

$passed = ($testResults | Where-Object { $_.Status -eq "PASS" }).Count
$total = $testResults.Count
$percentage = [math]::Round(($passed / $total) * 100, 1)

Write-Host "`nTotal: $passed/$total tests passing ($percentage%)" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

if ($passed -eq $total) {
    Write-Host "`n🎉 All backend tests passing! 🎉`n" -ForegroundColor Green
    exit 0
}
else {
    Write-Host "`n⚠️  Some tests failed. Review logs above.`n" -ForegroundColor Yellow
    exit 1
}
