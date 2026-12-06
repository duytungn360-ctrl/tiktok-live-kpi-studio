@echo off
chcp 65001 >nul
title Log 24/7 - TikTok LIVE KPI Studio (Port 5178)
cd /d "%~dp0"
if not exist "data\server.log" (
    echo Chua co file data\server.log. Hay chay CAI_CHAY_NGAM_24_7.bat truoc!
    pause
    exit /b 0
)
echo Dang xem 60 dong log moi nhat (bam Ctrl+C hoac nut X de dong cua so - server van chay ngam!):
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-Content -Path '%~dp0data\server.log' -Tail 60 -Wait -Encoding UTF8"
