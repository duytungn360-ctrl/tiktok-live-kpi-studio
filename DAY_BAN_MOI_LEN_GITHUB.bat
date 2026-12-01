@echo off
title DAY BAN MOI LEN GITHUB PRIVATE - TIKTOK LIVE KPI STUDIO
color 0A
cd /d "%~dp0"

echo =====================================================================
echo   BUILD VA DAY BAN MOI LEN GITHUB PRIVATE (KHONG CHUA DATA / COOKIE)
echo =====================================================================
echo.

echo [1/4] Chay kiem thu unit test...
call npm test
if errorlevel 1 goto ERR

echo.
echo [2/4] Build ban chay moi nhat cho VPS (dist + dist-server)...
call npm run build
if errorlevel 1 goto ERR

echo.
echo [3/4] Kiem tra remote GitHub...
git remote get-url origin >nul 2>&1
if errorlevel 1 goto NO_REMOTE

echo [4/4] Dang commit va day len GitHub...
git add -A
git diff --cached --quiet
if errorlevel 1 git commit -m "Update KPI Studio build for VPS"
git push -u origin main
if errorlevel 1 goto ERR

echo.
echo =====================================================================
echo   [THANH CONG] DA DAY LEN GITHUB!
echo   Tren VPS anh chi can bam dup CAP_NHAT_TU_GITHUB.bat (10 giay xong)
echo =====================================================================
pause
exit /b 0

:NO_REMOTE
echo [!] Chua gan link GitHub Private Repo cho thu muc nay.
set /p "REPO_URL=Dan link repo (vd: https://github.com/tenban/tiktok-live-kpi-studio.git): "
if "%REPO_URL%"=="" goto ERR
git remote add origin "%REPO_URL%"
git branch -M main
git add -A
git diff --cached --quiet
if errorlevel 1 git commit -m "Release TikTok LIVE KPI Studio for VPS"
git push -u origin main
if errorlevel 1 goto ERR
echo.
echo [THANH CONG] Da ket noi va day ban dau tien len GitHub!
pause
exit /b 0

:ERR
echo.
echo [LOI] Qua trinh build hoac day len GitHub bi dung. Hay xem chi tiet o tren.
pause
exit /b 1
