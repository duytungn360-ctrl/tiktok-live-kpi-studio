@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "STARTUP_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "TARGET=%~dp0START_KPI_STUDIO_VPS.bat"
set "LNK=%STARTUP_DIR%\TikTok_KPI_Studio_5178.lnk"

echo Dang cai dat tu dong chay TikTok LIVE KPI Studio khi Windows VPS khoi dong lai...
powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $sc = $ws.CreateShortcut('%LNK%'); $sc.TargetPath = '%TARGET%'; $sc.WorkingDirectory = '%~dp0'; $sc.WindowStyle = 7; $sc.Save()"

if exist "%LNK%" (
    echo [THANH CONG] Da them shortcut tu khoi dong vao Windows Startup!
    echo File: %LNK%
) else (
    echo [LOI] Khong tao duoc shortcut Startup.
)
pause
