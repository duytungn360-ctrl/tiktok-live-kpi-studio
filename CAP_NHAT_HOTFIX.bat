@echo off
title CAP NHAT HOTFIX V2.3 - TIKTOK LIVE KPI STUDIO
color 0E
cd /d "%~dp0"

echo =====================================================================
echo   CAP NHAT HOTFIX V2.3 - TIKTOK LIVE KPI STUDIO (PORT 5178)
echo   - Tu dong sao luu data\ cu (giu 100%% so lieu va cau hinh Zalo)
echo   - Chi dung rieng cong 5178 - TUYET DOI KHONG dung cong 5055 / 8080
echo =====================================================================
echo.

set "TARGET_DIR="

if exist "%~dp0..\dist-server\server.mjs" set "TARGET_DIR=%~dp0.."
if "%TARGET_DIR%"=="" if exist "%USERPROFILE%\Desktop\tiktok_kpi_studio_windows_vps\dist-server\server.mjs" set "TARGET_DIR=%USERPROFILE%\Desktop\tiktok_kpi_studio_windows_vps"
if "%TARGET_DIR%"=="" if exist "C:\Users\Administrator\Desktop\tiktok_kpi_studio_windows_vps\dist-server\server.mjs" set "TARGET_DIR=C:\Users\Administrator\Desktop\tiktok_kpi_studio_windows_vps"
if "%TARGET_DIR%"=="" if exist "C:\tiktok_kpi_studio\dist-server\server.mjs" set "TARGET_DIR=C:\tiktok_kpi_studio"

if not "%TARGET_DIR%"=="" goto FOUND_TARGET

echo [!] Khong tu tim thay thu muc tiktok_kpi_studio_windows_vps.
echo Hay keo thu muc KPI Studio cu vao cua so nay hoac dan duong dan roi bam Enter:
set /p "TARGET_DIR=Duong dan thu muc cu: "
set "TARGET_DIR=%TARGET_DIR:"=%"
if not exist "%TARGET_DIR%" goto BAD_TARGET

:FOUND_TARGET
for %%I in ("%TARGET_DIR%") do set "TARGET_DIR=%%~fI"
echo [OK] Thu muc cap nhat: %TARGET_DIR%
echo.

echo [1/5] Dang dung rieng cua so cmd.exe va tien trinh KPI Studio tai cong 5178 (KHONG dung vao Chrome)...
taskkill /FI "IMAGENAME eq cmd.exe" /FI "WINDOWTITLE eq TIKTOK LIVE KPI STUDIO - PORT 5178*" /F >nul 2>&1
taskkill /FI "IMAGENAME eq cmd.exe" /FI "WINDOWTITLE eq Administrator: TIKTOK LIVE KPI STUDIO - PORT 5178*" /F >nul 2>&1
taskkill /FI "IMAGENAME eq cmd.exe" /FI "WINDOWTITLE eq Select TIKTOK LIVE KPI STUDIO - PORT 5178*" /F >nul 2>&1
taskkill /FI "IMAGENAME eq cmd.exe" /FI "WINDOWTITLE eq Select Administrator: TIKTOK LIVE KPI STUDIO - PORT 5178*" /F >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5178 " ^| findstr "LISTENING"') do (
    echo     - Dung PID %%a tren cong 5178...
    taskkill /FI "IMAGENAME eq node.exe" /PID %%a /F >nul 2>&1
)
timeout /t 2 /nobreak >nul

echo [2/5] Dang sao luu an toan thu muc data\...
if exist "%TARGET_DIR%\data" (
    if not exist "%TARGET_DIR%\data_backup_hotfix" mkdir "%TARGET_DIR%\data_backup_hotfix"
    copy /Y "%TARGET_DIR%\data\*.json" "%TARGET_DIR%\data_backup_hotfix\" >nul 2>&1
    echo     - Da sao luu *.json vao %TARGET_DIR%\data_backup_hotfix
)

echo [3/5] Dang cap nhat ma nguon moi v1.1 (giu nguyen 100%% thu muc data\)...
if exist "%TARGET_DIR%\dist" rmdir /S /Q "%TARGET_DIR%\dist"
xcopy /E /I /Y "%~dp0payload\dist" "%TARGET_DIR%\dist" >nul
xcopy /E /I /Y "%~dp0payload\dist-server" "%TARGET_DIR%\dist-server" >nul
copy /Y "%~dp0payload\package.json" "%TARGET_DIR%\package.json" >nul
copy /Y "%~dp0payload\START_KPI_STUDIO_VPS.bat" "%TARGET_DIR%\START_KPI_STUDIO_VPS.bat" >nul
copy /Y "%~dp0payload\DANG_NHAP_BACKSTAGE_1_LAN.bat" "%TARGET_DIR%\DANG_NHAP_BACKSTAGE_1_LAN.bat" >nul
copy /Y "%~dp0payload\MO_TRINH_DUYET.bat" "%TARGET_DIR%\MO_TRINH_DUYET.bat" >nul
copy /Y "%~dp0payload\CAI_TU_DONG_KHOI_DONG_WINDOWS.bat" "%TARGET_DIR%\CAI_TU_DONG_KHOI_DONG_WINDOWS.bat" >nul
copy /Y "%~dp0payload\HUONG_DAN_WINDOWS_VPS.txt" "%TARGET_DIR%\HUONG_DAN_WINDOWS_VPS.txt" >nul
echo     - Da chep xong toan bo file v1.1!

echo [4/5] Dang kiem tra thu vien express va playwright-core...
pushd "%TARGET_DIR%"
if exist "node_modules\express\package.json" if exist "node_modules\playwright-core\package.json" goto SKIP_NPM
call npm install --omit=dev
if errorlevel 1 goto NPM_FAIL
:SKIP_NPM
popd

echo [5/5] Dang khoi dong lai KPI Studio (Port 5178)...
start "" /D "%TARGET_DIR%" "%TARGET_DIR%\START_KPI_STUDIO_VPS.bat"

echo.
echo =====================================================================
echo   [THANH CONG] DA CAP NHAT HOTFIX V2.3 HOAN TAT!
echo   - Du lieu va nhom Zalo cu duoc bao toan 100%%!
echo   - Du an TikTok Idol Manager (cong 8080 va 5055) KHONG bi anh huong!
echo.
echo   Buoc tiep theo:
echo   1. Bam F5 tren trinh duyet http://127.0.0.1:5178
echo   2. Vao tab "Tu dong Backstage & Zalo" -> bat Giam sat Thong bao & Vi pham!
echo =====================================================================
pause
exit /b 0

:BAD_TARGET
echo [LOI] Thu muc khong ton tai: %TARGET_DIR%
pause
exit /b 1

:NPM_FAIL
popd
echo [LOI] Khong cai duoc thu vien npm. Kiem tra mang tren VPS roi chay lai!
pause
exit /b 1
