@echo off
title DANG NHAP TIKTOK LIVE BACKSTAGE - 1 LAN DUY NHAT
color 0B
cd /d "%~dp0"

echo =====================================================================
echo   DANG NHAP TIKTOK LIVE BACKSTAGE (1 LAN DUY NHAT TREN VPS)
echo =====================================================================
echo.

where node >nul 2>&1
if errorlevel 1 goto NO_NODE

if not exist "node_modules\playwright-core\package.json" goto INSTALL_DEPS
goto RUN_LOGIN

:INSTALL_DEPS
echo [*] Dang cai thu vien dong bo Chrome (chi mat 5-10 giay)...
call npm install --omit=dev
if errorlevel 1 goto NPM_ERR

:RUN_LOGIN
node dist-server\login-backstage.mjs
echo.
pause
exit /b 0

:NO_NODE
echo [LOI] Khong tim thay Node.js tren VPS!
pause
exit /b 1

:NPM_ERR
echo [LOI] Khong cai duoc thu vien playwright-core!
pause
exit /b 1
