$ErrorActionPreference = "Continue"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir

# Single-instance mutex so two supervisors never collide on port 5178
$createdNew = $false
$mutex = New-Object System.Threading.Mutex($true, "Local\TikTokLiveKpiStudioSupervisor5178", [ref]$createdNew)
if (-not $createdNew) {
    exit 0
}

try {
    $DataDir = Join-Path $ScriptDir "data"
    if (-not (Test-Path $DataDir)) {
        New-Item -ItemType Directory -Force -Path $DataDir | Out-Null
    }
    $LogFile = Join-Path $DataDir "server.log"
    $OldLogFile = Join-Path $DataDir "server.log.old"

    if (-not $env:PORT) { $env:PORT = "5178" }
    if (-not $env:HOST) { $env:HOST = "0.0.0.0" }
    if (-not $env:ZALO_GATEWAY_URL) { $env:ZALO_GATEWAY_URL = "http://127.0.0.1:5055" }
    $env:NODE_ENV = "production"

    function Write-SupLog([string]$msg) {
        $ts = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
        try {
            Add-Content -Path $LogFile -Value "[$ts] [SUPERVISOR] $msg" -Encoding UTF8
        } catch {}
    }

    function Rotate-LogIfHuge {
        try {
            if ((Test-Path $LogFile) -and ((Get-Item $LogFile).Length -gt 5MB)) {
                if (Test-Path $OldLogFile) { Remove-Item $OldLogFile -Force -ErrorAction SilentlyContinue }
                Move-Item $LogFile $OldLogFile -Force -ErrorAction SilentlyContinue
            }
        } catch {}
    }

    $nodeCmd = Get-Command node.exe -ErrorAction SilentlyContinue
    $nodeExe = if ($nodeCmd) { $nodeCmd.Source } else { "C:\Program Files\nodejs\node.exe" }
    if (-not (Test-Path $nodeExe)) {
        Write-SupLog "ERROR: Khong tim thay node.exe tai $nodeExe"
        exit 1
    }

    $serverEntry = Join-Path $ScriptDir "dist-server\server.mjs"
    if (-not (Test-Path $serverEntry)) {
        Write-SupLog "ERROR: Khong tim thay $serverEntry"
        exit 1
    }

    Write-SupLog "Khoi dong che do chay ngam 24/7 (User: $([System.Security.Principal.WindowsIdentity]::GetCurrent().Name) | Port: $($env:PORT))"

    while ($true) {
        Rotate-LogIfHuge

        # Ensure port 5178 is not already owned by a stray copy of THIS server
        $pinfo = New-Object System.Diagnostics.ProcessStartInfo
        $pinfo.FileName = $nodeExe
        $pinfo.Arguments = "`"$serverEntry`""
        $pinfo.WorkingDirectory = $ScriptDir
        $pinfo.UseShellExecute = $false
        $pinfo.CreateNoWindow = $true
        $pinfo.RedirectStandardOutput = $true
        $pinfo.RedirectStandardError = $true
        $pinfo.StandardOutputEncoding = [System.Text.Encoding]::UTF8
        $pinfo.StandardErrorEncoding = [System.Text.Encoding]::UTF8

        $proc = New-Object System.Diagnostics.Process
        $proc.StartInfo = $pinfo

        $outAction = {
            if ($EventArgs.Data) {
                $ts = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
                try {
                    [System.IO.File]::AppendAllText($Event.MessageData, "[$ts] $($EventArgs.Data)`r`n", [System.Text.Encoding]::UTF8)
                } catch {}
            }
        }

        $outEvent = Register-ObjectEvent -InputObject $proc -EventName OutputDataReceived -Action $outAction -MessageData $LogFile
        $errEvent = Register-ObjectEvent -InputObject $proc -EventName ErrorDataReceived -Action $outAction -MessageData $LogFile

        try {
            [void]$proc.Start()
            $proc.BeginOutputReadLine()
            $proc.BeginErrorReadLine()
            Write-SupLog "Server KPI Studio da bat (PID: $($proc.Id))"
            $proc.WaitForExit()
            $code = $proc.ExitCode
            Write-SupLog "Server da dung (ExitCode=$code). Tu khoi dong lai sau 5 giay..."
        } catch {
            Write-SupLog "Loi khoi chay node.exe: $($_.Exception.Message). Thu lai sau 10 giay..."
        } finally {
            if ($outEvent) { Unregister-Event -SourceIdentifier $outEvent.Name -ErrorAction SilentlyContinue }
            if ($errEvent) { Unregister-Event -SourceIdentifier $errEvent.Name -ErrorAction SilentlyContinue }
            try { $proc.Dispose() } catch {}
        }

        Start-Sleep -Seconds 5
    }
} finally {
    try { $mutex.ReleaseMutex() } catch {}
    try { $mutex.Dispose() } catch {}
}
