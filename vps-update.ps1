param(
    [string]$Repo = "",
    [string]$Branch = "main",
    [string]$Token = "",
    [switch]$ResetConfig
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# 1. Locate KPI Studio directory on VPS
$TargetDir = $null
$Candidates = @(
    $ScriptDir,
    (Join-Path $ScriptDir ".."),
    (Join-Path $env:USERPROFILE "Desktop\tiktok_kpi_studio_windows_vps"),
    "C:\Users\Administrator\Desktop\tiktok_kpi_studio_windows_vps",
    "C:\tiktok_kpi_studio"
)
foreach ($c in $Candidates) {
    if ($c -and (Test-Path (Join-Path $c "dist-server\server.mjs"))) {
        $TargetDir = (Resolve-Path $c).Path
        break
    }
}
if (-not $TargetDir) {
    Write-Host "[!] Khong tu tim thay thu muc tiktok_kpi_studio_windows_vps." -ForegroundColor Yellow
    $inputDir = (Read-Host "Dan duong dan thu muc KPI Studio tren VPS").Trim('"').Trim()
    if (-not (Test-Path $inputDir)) {
        throw "Thu muc khong ton tai: $inputDir"
    }
    $TargetDir = (Resolve-Path $inputDir).Path
}

Write-Host "=====================================================================" -ForegroundColor Cyan
Write-Host "  CAP NHAT TU DONG TU GITHUB PRIVATE - TIKTOK LIVE KPI STUDIO" -ForegroundColor Cyan
Write-Host "  Thu muc VPS: $TargetDir" -ForegroundColor Cyan
Write-Host "  - Bao toan 100% thu muc data\ & phien Chrome Backstage" -ForegroundColor Green
Write-Host "  - Chi khoi dong lai cong 5178 (KHONG dung cong 5055 / 8080)" -ForegroundColor Green
Write-Host "=====================================================================" -ForegroundColor Cyan
Write-Host ""

$DataDir = Join-Path $TargetDir "data"
if (-not (Test-Path $DataDir)) { New-Item -ItemType Directory -Force -Path $DataDir | Out-Null }
$CfgPath = Join-Path $DataDir "github_updater.json"

$PlainToken = $Token.Trim()
if ($Repo) {
    $Repo = ($Repo.Trim() -replace '^https?://github\.com/', '' -replace '\.git$', '').Trim('/')
}

# Allow resetting saved config via -ResetConfig
if ($ResetConfig -and (Test-Path $CfgPath)) {
    Remove-Item $CfgPath -Force
}

if ((-not $Repo -or -not $PlainToken) -and (Test-Path $CfgPath)) {
    try {
        $saved = Get-Content -Raw $CfgPath | ConvertFrom-Json
        if (-not $Repo -and $saved.repo) { $Repo = [string]$saved.repo }
        if ($saved.branch) { $Branch = [string]$saved.branch }
        if (-not $PlainToken -and $saved.tokenDpapi) {
            $sec = ConvertTo-SecureString $saved.tokenDpapi
            $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
            try { $PlainToken = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
        }
    } catch {
        Write-Host "[!] File cau hinh cu khong doc duoc, se nhap lai." -ForegroundColor Yellow
        $Repo = ""
        $PlainToken = ""
    }
}

$NeedSave = -not (Test-Path $CfgPath) -or [bool]$ResetConfig -or [bool]$Token
if (-not $Repo) {
    $rawRepo = (Read-Host "Nhap GitHub Private Repo (vd: tenban/tiktok-live-kpi-studio)").Trim()
    $rawRepo = $rawRepo -replace '^https?://github\.com/', '' -replace '\.git$', ''
    $rawRepo = $rawRepo.Trim('/')
    if ($rawRepo -notmatch '^[^/\s]+/[^/\s]+$') {
        throw "Dinh dang repo khong hop le. Vi du dung: tenban/tiktok-live-kpi-studio"
    }
    $Repo = $rawRepo
    $NeedSave = $true
}

if (-not $PlainToken) {
    Write-Host "Nhap GitHub Fine-grained Token (chi can quyen Contents: Read-only cho 1 repo nay):" -ForegroundColor Yellow
    $secInput = Read-Host -AsSecureString "GitHub Token (an ky tu)"
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secInput)
    try { $PlainToken = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr).Trim() } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
    if (-not $PlainToken) {
        throw "Token khong duoc de trong!"
    }
    $NeedSave = $true
}

# 2. Download latest release zipball from GitHub Private Repo over HTTPS TLS 1.2
$TmpRoot = Join-Path $env:TEMP ("kpi_gh_update_" + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds())
New-Item -ItemType Directory -Force -Path $TmpRoot | Out-Null
$ZipFile = Join-Path $TmpRoot "repo.zip"
$ExtractDir = Join-Path $TmpRoot "extracted"

try {
    $ApiUrl = "https://api.github.com/repos/$Repo/zipball/$Branch"
    Write-Host "[1/6] Dang tai ban moi nhat tu GitHub ($Repo @ $Branch)..." -ForegroundColor Cyan
    $Headers = @{
        "Authorization" = "Bearer $PlainToken"
        "Accept" = "application/vnd.github+json"
        "User-Agent" = "TikTok-LIVE-KPI-Studio-Updater"
    }
    Invoke-WebRequest -Uri $ApiUrl -Headers $Headers -OutFile $ZipFile -UseBasicParsing

    # Save DPAPI-encrypted config ONLY AFTER download succeeds!
    if ($NeedSave) {
        $secToSave = ConvertTo-SecureString $PlainToken -AsPlainText -Force
        $encToken = ConvertFrom-SecureString $secToSave
        $cfgObj = @{
            repo = $Repo
            branch = $Branch
            tokenDpapi = $encToken
            savedAt = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
        } | ConvertTo-Json -Depth 3
        [System.IO.File]::WriteAllText($CfgPath, $cfgObj, (New-Object System.Text.UTF8Encoding($false)))
        Write-Host "    - Da luu cau hinh GitHub (ma hoa Windows DPAPI, lan sau chi can bam dup!)." -ForegroundColor Green
    }

    Write-Host "[2/6] Dang giai nen & kiem tra goi cap nhat..." -ForegroundColor Cyan
    Expand-Archive -Path $ZipFile -DestinationPath $ExtractDir -Force
    $RepoRoot = (Get-ChildItem -Path $ExtractDir -Directory | Select-Object -First 1).FullName
    if (-not $RepoRoot -or -not (Test-Path (Join-Path $RepoRoot "dist-server\server.mjs")) -or -not (Test-Path (Join-Path $RepoRoot "dist\index.html"))) {
        throw "Repo khong chua dist/ hoac dist-server/server.mjs da build san! Hay chay DAY_BAN_MOI_LEN_GITHUB.bat tren may chinh truoc."
    }

    Write-Host "[3/6] Dang dung rieng cua so & tien trinh cu cua KPI Studio (cong 5178)..." -ForegroundColor Cyan
    Write-Host "    (An toan tuyet doi: KHONG dung vao Chrome/trinh duyet hay du an khac tren cong 5055 / 8080)" -ForegroundColor DarkGray

    # Explicit browser/external app guard — NEVER touch Chrome, Edge, Firefox, Zalo, etc.
    $protectedNames = @("chrome", "msedge", "firefox", "brave", "opera", "zalo")

    # Layer 1: Stop ONLY cmd.exe windows whose title matches START_KPI_STUDIO_VPS.bat ("...PORT 5178...")
    # NEVER run blanket taskkill /FI "WINDOWTITLE eq ..." without IMAGENAME=cmd.exe (would match browser tab titles!)
    try {
        $cmdProcs = Get-Process -Name "cmd" -ErrorAction SilentlyContinue
        foreach ($cp in $cmdProcs) {
            if ($cp.Id -eq $PID) { continue }
            $title = [string]$cp.MainWindowTitle
            if ($title -like "*TIKTOK LIVE KPI STUDIO - PORT 5178*") {
                Write-Host "    - Tat cua so cmd.exe cu KPI Studio (PID $($cp.Id))"
                Stop-Process -Id $cp.Id -Force -ErrorAction SilentlyContinue
            }
        }
    } catch {}

    # Layer 2: Surgical WMI match strictly on THIS project's supervisor/vbs/cmd/node processes ONLY
    try {
        $procs = Get-WmiObject Win32_Process -ErrorAction SilentlyContinue
        foreach ($p in $procs) {
            if (-not $p.CommandLine) { continue }
            $cl = [string]$p.CommandLine
            $pId = [int]$p.ProcessId
            if ($pId -eq $PID) { continue }
            $pNameBase = ([System.IO.Path]::GetFileNameWithoutExtension([string]$p.Name)).ToLowerInvariant()
            if ($protectedNames -contains $pNameBase) { continue }

            $isSup = (($p.Name -ieq "powershell.exe") -or ($p.Name -ieq "pwsh.exe")) -and ($cl -match "kpi-studio-supervisor\.ps1")
            $isVbs = (($p.Name -ieq "wscript.exe") -or ($p.Name -ieq "cscript.exe")) -and ($cl -match "kpi-studio-daemon\.vbs")
            $isOldLoop = ($p.Name -ieq "cmd.exe") -and ($cl -match "START_KPI_STUDIO_VPS\.bat")
            $isOldNode = ($p.Name -ieq "node.exe") -and ($cl -match "dist-server[/\\]server\.mjs")
            if ($isSup -or $isVbs -or $isOldLoop -or $isOldNode) {
                Write-Host "    - Tat tien trinh cu KPI Studio: $($p.Name) (PID $pId)"
                Stop-Process -Id $pId -Force -ErrorAction SilentlyContinue
            }
        }
    } catch {
        # fallback to port 5178 check below
    }

    Start-Sleep -Seconds 1

    # Layer 3: Final safety check strictly on node.exe LISTENING on port :5178 ONLY (NEVER touches Chrome or 5055 / 8080!)
    $portLines = netstat -ano | Select-String ":5178 " | Select-String "LISTENING"
    foreach ($line in $portLines) {
        $parts = ($line.ToString().Trim() -split '\s+')
        $procId = $parts[-1]
        if ($procId -match '^\d+$' -and [int]$procId -gt 0 -and [int]$procId -ne $PID) {
            $owner = Get-Process -Id ([int]$procId) -ErrorAction SilentlyContinue
            if ($owner -and ($owner.ProcessName -ieq "node")) {
                Write-Host "    - Giai phong cong 5178 (node.exe PID $procId)..."
                Stop-Process -Id ([int]$procId) -Force -ErrorAction SilentlyContinue
            }
        }
    }
    Start-Sleep -Seconds 2

    Write-Host "[4/6] Dang sao luu an toan thu muc data\..." -ForegroundColor Cyan
    $BackupDir = Join-Path $TargetDir "data_backup_github"
    if (-not (Test-Path $BackupDir)) { New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null }
    Get-ChildItem -Path $DataDir -Filter "*.json" -ErrorAction SilentlyContinue | ForEach-Object {
        Copy-Item -Path $_.FullName -Destination (Join-Path $BackupDir $_.Name) -Force
    }

    Write-Host "[5/6] Dang cap nhat ma nguon moi (giu nguyen 100% data\)..." -ForegroundColor Cyan
    $TargetDist = Join-Path $TargetDir "dist"
    $TargetDistServer = Join-Path $TargetDir "dist-server"
    if (Test-Path $TargetDist) { Remove-Item -Recurse -Force $TargetDist }
    if (Test-Path $TargetDistServer) { Remove-Item -Recurse -Force $TargetDistServer }
    Copy-Item -Recurse -Force (Join-Path $RepoRoot "dist") $TargetDist
    Copy-Item -Recurse -Force (Join-Path $RepoRoot "dist-server") $TargetDistServer

    if (Test-Path (Join-Path $RepoRoot "vps-package.json")) {
        Copy-Item -Force (Join-Path $RepoRoot "vps-package.json") (Join-Path $TargetDir "package.json")
    }
    foreach ($f in @(
        "START_KPI_STUDIO_VPS.bat",
        "DANG_NHAP_BACKSTAGE_1_LAN.bat",
        "MO_TRINH_DUYET.bat",
        "CAI_TU_DONG_KHOI_DONG_WINDOWS.bat",
        "CAI_CHAY_NGAM_24_7.bat",
        "XEM_LOG_SERVER.bat",
        "kpi-studio-daemon.vbs",
        "kpi-studio-supervisor.ps1",
        "vps-setup-247.ps1",
        "CAP_NHAT_TU_GITHUB.bat",
        "vps-update.ps1",
        "HUONG_DAN_WINDOWS_VPS.txt"
    )) {
        $srcFile = Join-Path $RepoRoot $f
        if (Test-Path $srcFile) {
            Copy-Item -Force $srcFile (Join-Path $TargetDir $f)
        }
    }

    # Check minimal runtime dependencies (express + playwright-core)
    $hasExp = Test-Path (Join-Path $TargetDir "node_modules\express\package.json")
    $hasPw = Test-Path (Join-Path $TargetDir "node_modules\playwright-core\package.json")
    if (-not $hasExp -or -not $hasPw) {
        Write-Host "    - Dang cai thu vien express va playwright-core..." -ForegroundColor Yellow
        Push-Location $TargetDir
        try {
            & npm install --omit=dev
            if ($LASTEXITCODE -ne 0) { throw "npm install that bai!" }
        } finally {
            Pop-Location
        }
    }

    $BgFlag = Join-Path $DataDir "background_mode.flag"
    $DaemonVbs = Join-Path $TargetDir "kpi-studio-daemon.vbs"
    $restartedHidden = $false
    if ((Test-Path $BgFlag) -and (Test-Path $DaemonVbs)) {
        Write-Host "[6/6] Dang khoi dong lai o che do CHAY NGAM 24/7 (0 cua so) & kiem tra ket noi..." -ForegroundColor Cyan
        $bgMode = "administrator"
        $bgTask = "TikTok_LIVE_KPI_Studio_247"
        try {
            $bgJson = Get-Content -Raw $BgFlag | ConvertFrom-Json
            if ($bgJson.mode) { $bgMode = [string]$bgJson.mode }
            if ($bgJson.taskName) { $bgTask = [string]$bgJson.taskName }
        } catch {}
        if ($bgMode -eq "system") {
            cmd /c "schtasks /Run /TN `"$bgTask`" >nul 2>&1" | Out-Null
        } else {
            Start-Process -FilePath "wscript.exe" -ArgumentList "`"$DaemonVbs`"" -WorkingDirectory $TargetDir
        }
        $restartedHidden = $true
    } else {
        Write-Host "[6/6] Dang mo cua so moi KPI Studio (Port 5178) va kiem tra ket noi..." -ForegroundColor Cyan
        Start-Process -FilePath (Join-Path $TargetDir "START_KPI_STUDIO_VPS.bat") -WorkingDirectory $TargetDir
    }

    $healthOk = $false
    for ($i = 1; $i -le 8; $i++) {
        Start-Sleep -Seconds 1
        try {
            $h = Invoke-WebRequest -Uri "http://127.0.0.1:5178/api/health" -UseBasicParsing -TimeoutSec 2
            if ($h.StatusCode -eq 200) { $healthOk = $true; break }
        } catch {
            # still booting
        }
    }

    Write-Host ""
    Write-Host "=====================================================================" -ForegroundColor Green
    Write-Host "  [THANH CONG] DA CAP NHAT KPI STUDIO TU GITHUB HOAN TAT!" -ForegroundColor Green
    if ($healthOk) {
        Write-Host "  - Server moi tai http://127.0.0.1:5178 DA SAN SANG (200 OK)!" -ForegroundColor Green
    } else {
        Write-Host "  - Cua so moi dang khoi dong... doi 3 giay roi bam F5 tren trinh duyet." -ForegroundColor Yellow
    }
    Write-Host "  - Da tat sach cua so cu & giu nguyen 100% du lieu data\ va nhom Zalo!" -ForegroundColor Green
    Write-Host "  - Cac du an khac (cong 5055 / 8080) KHONG bi dung toi!" -ForegroundColor Green
    Write-Host "  - Hay bam F5 tren trinh duyet http://127.0.0.1:5178" -ForegroundColor Green
    Write-Host "=====================================================================" -ForegroundColor Green
} finally {
    if (Test-Path $TmpRoot) {
        Remove-Item -Recurse -Force $TmpRoot -ErrorAction SilentlyContinue
    }
}
