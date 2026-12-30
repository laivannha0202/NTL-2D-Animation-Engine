@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0START-NTL-STUDIO.ps1" %*
set code=%errorlevel%
echo.
pause
exit /b %code%
