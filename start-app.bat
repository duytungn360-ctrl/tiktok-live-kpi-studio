@echo off
title TikTok LIVE KPI Studio (Port 5178)
cd /d "%~dp0"
if not exist "dist-server\server.mjs" (
    echo Dang build lan dau...
    call npm run build
)
echo Dang khoi dong TikTok LIVE KPI Studio tai http://127.0.0.1:5178 ...
start "" "http://127.0.0.1:5178"
npm start
pause
