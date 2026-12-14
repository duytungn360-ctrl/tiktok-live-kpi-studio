param(
    [switch]$AsSystem,
    [switch]$Uninstall
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$TargetDir = $ScriptDir
if (-not (Test-Path (Join-Path $TargetDir "dist-server\server.mjs"))) {
    throw "Khong tim thay dist-server\server.mjs trong $TargetDir"
}

$DataDir = Join-Path $TargetDir "data"
if (-not (Test-Path $DataDir)) { New-Item -ItemType Directory -Force -Path $DataDir | Out-Null }

$TaskName = "TikTok_LIVE_KPI_Studio_247"
$DaemonVbs = Join-Path $TargetDir "kpi-studio-daemon.vbs"
$SupervisorPs = Join-Path $TargetDir "kpi-studio-supervisor.ps1"
$FlagFile = Join-Path $DataDir "background_mode.flag"
$StartupLnk = Join-Path ([Environment]::GetFolderPath("Startup")) "TikTok_KPI_Studio_5178.lnk"

function Stop-KpiStudioOnly {
    Write-Host "[*] Dang dung rieng tien trinh cu cua TikTok LIVE KPI Studio (cong 5178)..." -ForegroundColor Cyan
    $protectedNames = @("chrome", "msedge", "firefox", "brave", "opera", "zalo")
    # Layer 1: Strictly cmd.exe windows whose title matches START_KPI_STUDIO_VPS.bat (NEVER touches Chrome!)
    try {
        $cmdProcs = Get-Process -Name "cmd" -ErrorAction SilentlyContinue
        foreach ($cp in $cmdProcs) {
            if ($cp.Id -eq $PID) { continue }
            $title = [string]$cp.MainWindowTitle
            if ($title -like "*TIKTOK LIVE KPI STUDIO - PORT 5178*") {
                Write-Host "    - Tat cua so cmd.exe cu: PID $($cp.Id)" -ForegroundColor DarkGray
                Stop-Process -Id $cp.Id -Force -ErrorAction SilentlyContinue
            }
        }
    } catch {}
    # Layer 2: Strictly supervisor/daemon/bat/server.mjs processes ONLY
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
            $isBat = ($p.Name -ieq "cmd.exe") -and ($cl -match "START_KPI_STUDIO_VPS\.bat")
            $isNode = ($p.Name -ieq "node.exe") -and ($cl -match "dist-server[/\\]server\.mjs")
            if ($isSup -or $isVbs -or $isBat -or $isNode) {
                Write-Host "    - Tat tien trinh cu: $($p.Name) (PID $pId)" -ForegroundColor DarkGray
                Stop-Process -Id $pId -Force -ErrorAction SilentlyContinue
            }
        }
    } catch {}
    Start-Sleep -Seconds 1
    $portLines = netstat -ano | Select-String ":5178 " | Select-String "LISTENING"
    foreach ($line in $portLines) {
        $parts = ($line.ToString().Trim() -split '\s+')
        $procId = $parts[-1]
        if ($procId -match '^\d+$' -and [int]$procId -gt 0 -and [int]$procId -ne $PID) {
            $owner = Get-Process -Id ([int]$procId) -ErrorAction SilentlyContinue
            if ($owner -and ($owner.ProcessName -ieq "node")) {
                Stop-Process -Id ([int]$procId) -Force -ErrorAction SilentlyContinue
            }
        }
    }
    Start-Sleep -Seconds 1
}

if ($Uninstall) {
    Stop-KpiStudioOnly
    cmd /c "schtasks /Delete /TN `"$TaskName`" /F >nul 2>&1" | Out-Null
    if (Test-Path $StartupLnk) { Remove-Item $StartupLnk -Force -ErrorAction SilentlyContinue }
    if (Test-Path $FlagFile) { Remove-Item $FlagFile -Force -ErrorAction SilentlyContinue }
    Write-Host "[OK] Da go che do chay ngam 24/7 cua KPI Studio (cac du an khac khong bi anh huong)." -ForegroundColor Green
    exit 0
}

Write-Host "=========================================================================" -ForegroundColor Cyan
Write-Host "  CAI DAT CHAY NGAM 24/7 KHONG CUA SO - TIKTOK LIVE KPI STUDIO (PORT 5178)" -ForegroundColor Cyan
Write-Host "  An toan 100%: KHONG cham vao Zalo Gateway (5055) hay du an khac (8080)" -ForegroundColor Green
Write-Host "=========================================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Prevent VPS sleep/hibernate
Write-Host "[1/5] Tat che do ngu dong (Sleep/Hibernate) cua Windows VPS..." -ForegroundColor Cyan
try {
    powercfg /change standby-timeout-ac 0 | Out-Null
    powercfg /change hibernate-timeout-ac 0 | Out-Null
} catch {}

# 2. Ensure Firewall allows port 5178 (so Tailscale & LAN can reach http://<IP>:5178)
Write-Host "[2/5] Mo tuong lua cong 5178 (cho phep truy cap qua Tailscale)..." -ForegroundColor Cyan
cmd /c "netsh advfirewall firewall show rule name=`"TikTok KPI Studio 5178`" >nul 2>&1 || netsh advfirewall firewall add rule name=`"TikTok KPI Studio 5178`" dir=in action=allow protocol=TCP localport=5178 >nul 2>&1" | Out-Null

# 3. Stop any visible black CMD window or old server copy
Write-Host "[3/5] Dong cua so den cu (neu co) de chuyen sang chay ngam 0 cua so..." -ForegroundColor Cyan
Stop-KpiStudioOnly

# 4. Register 24/7 auto-start using native schtasks.exe (AVOIDS PowerShell New-ScheduledTaskAction 0x80070534 bug!)
Write-Host "[4/5] Dang ky tu dong chay ngam 24/7 khi VPS khoi dong..." -ForegroundColor Cyan
$mode = "administrator"
$runCmd = "wscript.exe `"$DaemonVbs`""
$taskCreated = $false

if ($AsSystem) {
    Write-Host ""
    Write-Host "  [LUU Y QUAN TRONG VE QUYEN SYSTEM]" -ForegroundColor Yellow
    Write-Host "  - Quyen SYSTEM chay ngam ngay khi VPS khoi dong khong can mo RDP." -ForegroundColor Yellow
    Write-Host "  - TUY NHIEN: Chrome ma hoa Cookie Backstage theo user Administrator (DPAPI)," -ForegroundColor Yellow
    Write-Host "    nen duoi quyen SYSTEM Chrome KHONG giai ma duoc Cookie cua Administrator!" -ForegroundColor Yellow
    Write-Host "  - Neu thay bao loi het phien Backstage, hay chay lai file nay chon Muc 1 (Administrator)." -ForegroundColor Yellow
    Write-Host ""

    $sysTr = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$SupervisorPs`""
    cmd /c "schtasks /Create /TN `"$TaskName`" /SC ONSTART /RU `"NT AUTHORITY\SYSTEM`" /RL HIGHEST /TR `"$sysTr`" /F"
    if ($LASTEXITCODE -eq 0) {
        $mode = "system"
        $taskCreated = $true
    }
} else {
    Write-Host ""
    Write-Host "  Chon che do tu khoi dong sau khi VPS khoi dong lai (Reboot):" -ForegroundColor White
    Write-Host "    [1] Khuyen dung: Chay ngam duoi quyen Administrator (0 cua so, GIU 100% Cookie Backstage)" -ForegroundColor Green
    Write-Host "        -> Neu nhap mat khau Administrator 1 lan: tu chay ngay khi VPS bat nguon (ONSTART)!" -ForegroundColor DarkGray
    Write-Host "        -> Neu bo trong bam Enter: tu chay ngam ngay khi dang nhap VPS + giu 24/7 khi tat RDP." -ForegroundColor DarkGray
    Write-Host "    [2] Chay duoi quyen SYSTEM (ONSTART - chi phu hop neu KHONG dung Chrome Backstage cua Administrator)" -ForegroundColor Yellow
    Write-Host ""
    $choice = (Read-Host "  Nhap 1 hoac 2 (Enter = 1)").Trim()

    if ($choice -eq "2") {
        $sysTr = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$SupervisorPs`""
        cmd /c "schtasks /Create /TN `"$TaskName`" /SC ONSTART /RU `"NT AUTHORITY\SYSTEM`" /RL HIGHEST /TR `"$sysTr`" /F"
        if ($LASTEXITCODE -eq 0) {
            $mode = "system"
            $taskCreated = $true
        }
    } else {
        $curUser = "$env:COMPUTERNAME\$env:USERNAME"
        Write-Host ""
        Write-Host "  (Tuy chon) Nhap mat khau Windows cua '$curUser' de chay ngay khi VPS Reboot (chua can RDP)." -ForegroundColor Cyan
        Write-Host "  Hoac nhan ENTER de bo qua (van chay ngam 0 cua so 24/7, khong can giu cua so nao mo!):" -ForegroundColor DarkGray
        $secPwd = Read-Host -AsSecureString "  Mat khau Windows (an ky tu, Enter de bo qua)"
        $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secPwd)
        $plainPwd = ""
        try { $plainPwd = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }

        if ($plainPwd) {
            $procCreate = Start-Process -FilePath "schtasks.exe" -ArgumentList @(
                "/Create", "/TN", $TaskName, "/SC", "ONSTART",
                "/RU", $curUser, "/RP", $plainPwd, "/RL", "HIGHEST",
                "/TR", $runCmd, "/F"
            ) -NoNewWindow -Wait -PassThru
            $plainPwd = ""
            if ($procCreate.ExitCode -eq 0) {
                $mode = "administrator_onstart"
                $taskCreated = $true
                Write-Host "  [OK] Da dang ky Task ONSTART duoi quyen $curUser (tu chay ngay khi VPS khoi dong)!" -ForegroundColor Green
            } else {
                Write-Host "  [!] Khong tao duoc Task ONSTART (sai mat khau hoac chinh sach Windows). Chuyen sang Startup an..." -ForegroundColor Yellow
            }
        }

        if (-not $taskCreated) {
            # Fallback 1: Native schtasks ONLOGON (no password needed, zero CIM SID bug!)
            cmd /c "schtasks /Create /TN `"$TaskName`" /SC ONLOGON /RL HIGHEST /TR `"$runCmd`" /F >nul 2>&1" | Out-Null
            if ($LASTEXITCODE -eq 0) {
                $mode = "administrator_onlogon"
                $taskCreated = $true
            }
            # Fallback 2: Always also place silent VBS shortcut in Startup folder so reboot->RDP auto-starts hidden
            try {
                $ws = New-Object -ComObject WScript.Shell
                $sc = $ws.CreateShortcut($StartupLnk)
                $sc.TargetPath = "wscript.exe"
                $sc.Arguments = "`"$DaemonVbs`""
                $sc.WorkingDirectory = $TargetDir
                $sc.WindowStyle = 7
                $sc.Save()
                $taskCreated = $true
            } catch {}
        }
    }
}

# Save mode marker so CAP_NHAT_TU_GITHUB.bat always restarts in silent background mode!
$flagPayload = @{
    mode = $mode
    taskName = $TaskName
    installedAt = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
} | ConvertTo-Json -Depth 2
[System.IO.File]::WriteAllText($FlagFile, $flagPayload, (New-Object System.Text.UTF8Encoding($false)))

# 5. Start the background daemon right now & verify 200 OK
Write-Host "[5/5] Dang khoi chay ngam 0 cua so & kiem tra http://127.0.0.1:5178/api/health..." -ForegroundColor Cyan
if ($mode -eq "system") {
    cmd /c "schtasks /Run /TN `"$TaskName`"" | Out-Null
} else {
    Start-Process -FilePath "wscript.exe" -ArgumentList "`"$DaemonVbs`"" -WorkingDirectory $TargetDir
}

$healthOk = $false
for ($i = 1; $i -le 12; $i++) {
    Start-Sleep -Seconds 1
    try {
        $h = Invoke-WebRequest -Uri "http://127.0.0.1:5178/api/health" -UseBasicParsing -TimeoutSec 2
        if ($h.StatusCode -eq 200) { $healthOk = $true; break }
    } catch {}
}

Write-Host ""
Write-Host "=========================================================================" -ForegroundColor Green
if ($healthOk) {
    Write-Host "  [THANH CONG 100%] KPI STUDIO DANG CHAY NGAM 24/7 (KHONG CAN CUA SO NAO!)" -ForegroundColor Green
} else {
    Write-Host "  [CANH BAO] Da bat tien trinh ngam, doi 5 giay roi kiem tra XEM_LOG_SERVER.bat" -ForegroundColor Yellow
}
Write-Host "  - Che do     : $mode (Task: $TaskName)" -ForegroundColor Green
Write-Host "  - Web noi bo : http://127.0.0.1:5178" -ForegroundColor Green
Write-Host "  - Log 24/7   : $DataDir\server.log (bam dup XEM_LOG_SERVER.bat de xem)" -ForegroundColor Green
Write-Host "  - Anh co the DONG HET cua so va tat cua so Remote Desktop (bam nut X)," -ForegroundColor Green
Write-Host "    bot van tu chay 24/7 va truy cap tu may ca nhan qua Tailscale!" -ForegroundColor Green
Write-Host "=========================================================================" -ForegroundColor Green
