$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "[1/3] Building frontend & server bundle..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) { throw "npm run build failed with exit code $LASTEXITCODE" }

$stage = Join-Path $PSScriptRoot "_vps_stage"
$winZip = Join-Path $PSScriptRoot "tiktok_kpi_studio_windows_vps.zip"
$linuxZip = Join-Path $PSScriptRoot "tiktok_kpi_studio_vps.zip"

if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
if (Test-Path $winZip) { Remove-Item $winZip -Force }
if (Test-Path $linuxZip) { Remove-Item $linuxZip -Force }

New-Item -ItemType Directory -Force -Path $stage | Out-Null

Write-Host "[2/3] Staging clean VPS runtime files (minimal Express-only package.json)..." -ForegroundColor Cyan
Copy-Item -Recurse -Force "dist" (Join-Path $stage "dist")
Copy-Item -Recurse -Force "dist-server" (Join-Path $stage "dist-server")

# Minimal production package.json so npm install --omit=dev on VPS only installs express + playwright-core (~5-10s!)
$runtimePkg = @{
    name = "tiktok-live-kpi-analyzer"
    version = "1.1.0"
    type = "module"
    scripts = @{
        start = "node dist-server/server.mjs"
    }
    dependencies = @{
        express = "^5.2.1"
        "playwright-core" = "^1.65.1"
    }
} | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText((Join-Path $stage "package.json"), $runtimePkg, (New-Object System.Text.UTF8Encoding($false)))

# Windows VPS 1-click files (force pure CRLF + ASCII-safe UTF-8 without BOM for Windows cmd.exe!)
foreach ($bat in @("START_KPI_STUDIO_VPS.bat", "DANG_NHAP_BACKSTAGE_1_LAN.bat", "MO_TRINH_DUYET.bat", "CAI_TU_DONG_KHOI_DONG_WINDOWS.bat")) {
    $batText = (Get-Content -Raw $bat) -replace "`r?`n", "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $stage $bat), $batText, (New-Object System.Text.UTF8Encoding($false)))
}
Copy-Item -Force "HUONG_DAN_WINDOWS_VPS.txt" $stage
Copy-Item -Force "README.md" $stage

Write-Host "[3/3] Compressing Windows VPS package..." -ForegroundColor Cyan
Compress-Archive -Path "$stage\*" -DestinationPath $winZip -Force

# Also add Linux deploy script to universal zip
Copy-Item -Force "deploy_vps_linux.sh" $stage
Copy-Item -Force "HUONG_DAN_DEPLOY_VPS.md" $stage
$shPath = Join-Path $stage "deploy_vps_linux.sh"
$shText = (Get-Content -Raw $shPath) -replace "`r`n", "`n"
[System.IO.File]::WriteAllText($shPath, $shText, (New-Object System.Text.UTF8Encoding($false)))
Compress-Archive -Path "$stage\*" -DestinationPath $linuxZip -Force

Remove-Item $stage -Recurse -Force

$winMb = [Math]::Round((Get-Item $winZip).Length / 1MB, 2)
Write-Host "DONE! Created $winZip ($winMb MB)" -ForegroundColor Green
