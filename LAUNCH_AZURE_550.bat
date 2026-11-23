@echo off
setlocal
cd /d "%~dp0"
set "AZURE_EXE=%~dp0dist\AZURE_5.7.0_PORTABLE\Azure IPTV Studio.exe"
if not exist "%AZURE_EXE%" (
 echo [ERROR] Version 5.7.0 not built. Run BUILD_AZURE_PORTABLE_ONLY.bat first.
 pause
 exit /b 1
)
tasklist /FI "IMAGENAME eq Azure IPTV Studio.exe" /FO CSV /NH 2>nul | find /I "Azure IPTV Studio.exe" >nul
if not errorlevel 1 (
 echo [STOP] A possibly older Azure instance is still running.
 echo Close ALL Azure windows in Task Manager, then run this file again.
 pause
 exit /b 1
)
start "" "%AZURE_EXE%"
