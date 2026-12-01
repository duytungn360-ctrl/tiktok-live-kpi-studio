$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "[1/3] Building latest v1.1 client + server + login CLI..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) { throw "Build failed with exit code $LASTEXITCODE" }

$pwVer = (Get-Content package.json | ConvertFrom-Json).dependencies.'playwright-core'
$expVer = (Get-Content package.json | ConvertFrom-Json).dependencies.express

$stage = Join-Path $PSScriptRoot "_hotfix_stage"
$payload = Join-Path $stage "payload"
$hotfixZip = Join-Path $PSScriptRoot "hotfix_v2.3_kpi_studio.zip"

if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
if (Test-Path $hotfixZip) { Remove-Item $hotfixZip -Force }

New-Item -ItemType Directory -Force -Path $payload | Out-Null

Write-Host "[2/3] Staging hotfix payload + 1-click CAP_NHAT_HOTFIX.bat..." -ForegroundColor Cyan
Copy-Item -Recurse -Force "dist" (Join-Path $payload "dist")
Copy-Item -Recurse -Force "dist-server" (Join-Path $payload "dist-server")

$runtimePkg = @{
    name = "tiktok-live-kpi-analyzer"
    version = "1.1.0"
    type = "module"
    scripts = @{
        start = "node dist-server/server.mjs"
    }
    dependencies = @{
        express = $expVer
        "playwright-core" = $pwVer
    }
} | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText((Join-Path $payload "package.json"), $runtimePkg, (New-Object System.Text.UTF8Encoding($false)))

foreach ($bat in @("START_KPI_STUDIO_VPS.bat", "DANG_NHAP_BACKSTAGE_1_LAN.bat", "MO_TRINH_DUYET.bat", "CAI_TU_DONG_KHOI_DONG_WINDOWS.bat")) {
    $batText = (Get-Content -Raw $bat) -replace "`r?`n", "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $payload $bat), $batText, (New-Object System.Text.UTF8Encoding($false)))
}
Copy-Item -Force "HUONG_DAN_WINDOWS_VPS.txt" $payload

# Root 1-click updater .bat (CRLF + no BOM)
$hfBatText = (Get-Content -Raw "CAP_NHAT_HOTFIX.bat") -replace "`r?`n", "`r`n"
[System.IO.File]::WriteAllText((Join-Path $stage "CAP_NHAT_HOTFIX.bat"), $hfBatText, (New-Object System.Text.UTF8Encoding($false)))

Write-Host "[3/3] Compressing $hotfixZip..." -ForegroundColor Cyan
Compress-Archive -Path "$stage\*" -DestinationPath $hotfixZip -Force
Remove-Item $stage -Recurse -Force

$sizeMb = [Math]::Round((Get-Item $hotfixZip).Length / 1MB, 2)
Write-Host "DONE! Created $hotfixZip ($sizeMb MB)" -ForegroundColor Green
