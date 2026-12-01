@echo off
title TIKTOK LIVE KPI STUDIO - PORT 5178 - ZALO 08:00
color 0A
cd /d "%~dp0"

echo =====================================================================
echo   TIKTOK LIVE KPI STUDIO - PORT 5178 - WINDOWS VPS 24/7
echo   Doc lap 100%% - KHONG anh huong du an TikTok Idol Manager
echo =====================================================================
echo.
echo [*] Thu muc hien tai: %CD%

if not exist "dist-server\server.mjs" goto MISSING_FILES

where node >nul 2>&1
if errorlevel 1 goto NO_NODE

for /f "delims=" %%v in ('node -v') do echo [OK] Da tim thay Node.js: %%v

if not exist "node_modules\express\package.json" goto DO_INSTALL
if not exist "node_modules\playwright-core\package.json" goto DO_INSTALL
goto SKIP_INSTALL

:DO_INSTALL
echo [*] Dang cai thu vien express va playwright-core, cho 5-15 giay...
call npm install --omit=dev
if errorlevel 1 goto NPM_FAIL

:SKIP_INSTALL
if not exist "data" mkdir data

echo [*] Dang kiem tra tuong lua cong 5178...
netsh advfirewall firewall show rule name="TikTok KPI Studio 5178" >nul 2>&1
if errorlevel 1 netsh advfirewall firewall add rule name="TikTok KPI Studio 5178" dir=in action=allow protocol=TCP localport=5178 >nul 2>&1

if "%PORT%"=="" set PORT=5178
if "%HOST%"=="" set HOST=0.0.0.0
if "%ZALO_GATEWAY_URL%"=="" set ZALO_GATEWAY_URL=http://127.0.0.1:5055
set NODE_ENV=production

echo.
echo [OK] Dang khoi chay server tai: http://127.0.0.1:5178
echo [OK] Dung chung Zalo Gateway chi doc va gui HTTP: %ZALO_GATEWAY_URL%
echo [OK] Giu cua so nay mo hoac thu nho xuong Taskbar de bao cao 08:00 chay 24/7!
echo.

:LOOP
node dist-server\server.mjs
echo.
echo [CANH BAO] Server vua dung. Tu dong khoi dong lai sau 3 giay...
timeout /t 3 /nobreak >nul
goto LOOP

:MISSING_FILES
echo [LOI] Khong tim thay file dist-server\server.mjs!
echo Hay dam bao anh da GIAI NEN file zip ra thu muc rieng truoc khi bam chay.
pause
exit /b 1

:NO_NODE
echo [LOI] Khong tim thay Node.js tren VPS!
echo Vui long cai Node.js LTS tai https://nodejs.org roi chay lai file nay.
pause
exit /b 1

:NPM_FAIL
echo [LOI] Cai thu vien express that bai. Vui long kiem tra mang tren VPS!
pause
exit /b 1
