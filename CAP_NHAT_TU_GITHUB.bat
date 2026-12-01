@echo off
title CAP NHAT TU GITHUB - TIKTOK LIVE KPI STUDIO
color 0B
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0vps-update.ps1" %*
if errorlevel 1 goto FAIL
pause
exit /b 0

:FAIL
echo.
echo [LOI] Cap nhat chua thanh cong. Kiem tra lai ten Repo hoac GitHub Token!
echo (Neu muon nhap lai Repo/Token, hay chay: CAP_NHAT_TU_GITHUB.bat -ResetConfig)
pause
exit /b 1
