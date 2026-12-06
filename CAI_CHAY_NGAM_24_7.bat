@echo off
chcp 65001 >nul
title Cai dat chay ngam 24/7 - TikTok LIVE KPI Studio
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0vps-setup-247.ps1" %*
echo.
pause
