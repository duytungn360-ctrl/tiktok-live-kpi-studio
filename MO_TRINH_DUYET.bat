@echo off
set "URL=http://127.0.0.1:5178"

if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" goto OPEN_CHROME_64
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" goto OPEN_CHROME_32
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" goto OPEN_CHROME_USER
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" goto OPEN_EDGE_32
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" goto OPEN_EDGE_64

start "" "%URL%"
exit /b 0

:OPEN_CHROME_64
start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%URL%"
exit /b 0

:OPEN_CHROME_32
start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "%URL%"
exit /b 0

:OPEN_CHROME_USER
start "" "%LocalAppData%\Google\Chrome\Application\chrome.exe" "%URL%"
exit /b 0

:OPEN_EDGE_32
start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%URL%"
exit /b 0

:OPEN_EDGE_64
start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" "%URL%"
exit /b 0
