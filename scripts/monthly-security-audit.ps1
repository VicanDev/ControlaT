#!/usr/bin/env pwsh
# Monthly Security Audit Script for ControlaT
# Run this every month to check for security vulnerabilities

Write-Host "🛡️  ControlaT - Monthly Security Audit" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

# Step 1: npm audit
Write-Host "📦 Step 1: Checking npm dependencies..." -ForegroundColor Yellow
npm audit

$auditExitCode = $LASTEXITCODE
if ($auditExitCode -eq 0) {
    Write-Host "✅ No vulnerabilities found!`n" -ForegroundColor Green
} else {
    Write-Host "⚠️  Vulnerabilities detected. Run 'npm audit fix' to resolve.`n" -ForegroundColor Red
}

# Step 2: Check for outdated packages
Write-Host "📊 Step 2: Checking for outdated packages..." -ForegroundColor Yellow
npm outdated

# Step 3: List Security Events (last 30 days)
Write-Host "`n🔐 Step 3: Security Events Summary (last 30 days)" -ForegroundColor Yellow
Write-Host "Run this query in Supabase SQL Editor:" -ForegroundColor Cyan
Write-Host @"
SELECT 
    event_type, 
    severity, 
    COUNT(*) as count
FROM security_events
WHERE created_at > NOW() - INTERVAL '30 days'
GROUP BY event_type, severity
ORDER BY severity DESC, count DESC;
"@ -ForegroundColor White

# Step 4: Recommendations
Write-Host "`n💡 Recommendations:" -ForegroundColor Yellow
Write-Host "  1. Review suspicious_activity events in Supabase" -ForegroundColor White
Write-Host "  2. Check if any rate limits were hit (429 errors)" -ForegroundColor White
Write-Host "  3. Update npm packages: npm update" -ForegroundColor White
Write-Host "  4. Re-run this script next month`n" -ForegroundColor White

# Step 5: Save audit log
$timestamp = Get-Date -Format "yyyy-MM-dd"
$logFile = "security-audit-$timestamp.log"
Write-Host "📝 Saving audit log to: $logFile" -ForegroundColor Cyan

@"
ControlaT Security Audit - $timestamp
========================================

NPM Audit Exit Code: $auditExitCode
$(if ($auditExitCode -eq 0) { "Status: PASSED" } else { "Status: VULNERABILITIES DETECTED" })

Next audit due: $(Get-Date (Get-Date).AddMonths(1) -Format "yyyy-MM-dd")
"@ | Out-File -FilePath $logFile

Write-Host "✅ Audit complete! Log saved.`n" -ForegroundColor Green
