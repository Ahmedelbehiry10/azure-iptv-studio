@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"
title Azure IPTV Studio 5.14.0 - Clean Windows Build
set "AZURE_VERSION=5.14.0"
set "AZURE_OUT=dist\AZURE_5.14.0_PORTABLE"

echo ================================================
echo Azure IPTV Studio 5.14.0 - CLEAN / PRO PLAYER BUILD
echo ================================================
echo.
rem An older Azure instance retains the single-instance lock and may re-open
rem its own UI when you start a newer executable. Never silently proceed.
tasklist /FI "IMAGENAME eq Azure IPTV Studio.exe" /FO CSV /NH 2>nul | find /I "Azure IPTV Studio.exe" >nul
if not errorlevel 1 (
  echo [STOP] Azure IPTV Studio is already running.
  echo Close ALL running Azure windows and exit the app from Task Manager.
  echo Re-run this build only after the process has fully exited.
  goto failed
)
where node >nul 2>&1 || (echo [ERROR] Node.js 22 not found & goto failed)
where npm >nul 2>&1 || (echo [ERROR] npm not found & goto failed)
where powershell >nul 2>&1 || (echo [ERROR] Windows PowerShell not found & goto failed)
echo [1/8] Installing dependencies without deleting user data...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install-windows-deps.ps1"
if errorlevel 1 goto failed
echo [2/8] Checking HLS and app assets...
call npm run verify:release
if errorlevel 1 goto failed
echo [3/8] Running application tests...
call npm test
if errorlevel 1 goto failed
echo [4/8] Verifying locally installed Windows x64 Electron...
call node scripts\verify-local-electron.cjs
if errorlevel 1 goto failed

echo [5/8] Clearing previous OUTPUT ONLY, not settings or subscriptions...
if exist "dist\win-unpacked" rmdir /s /q "dist\win-unpacked"
if exist "dist\win-unpacked" (echo [ERROR] Close Azure or Explorer and unlock dist\win-unpacked & goto failed)
if exist "%AZURE_OUT%" rmdir /s /q "%AZURE_OUT%"
if exist "%AZURE_OUT%" (echo [ERROR] Release output is still locked & goto failed)

echo [6/8] Packaging the NEW app into a clean Windows folder...
call npm run build:win:dir
if errorlevel 1 goto failed
if not exist "dist\win-unpacked\Azure IPTV Studio.exe" (echo [ERROR] EXE missing & goto failed)
rename "dist\win-unpacked" "AZURE_5.14.0_PORTABLE"
if errorlevel 1 goto failed

echo [7/8] Verifying that packaged app contains the new UI version...
call node scripts\verify-packaged-azure.cjs
if errorlevel 1 goto failed

echo [8/8] Creating the unique portable ZIP...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\package-windows-zip.ps1"
if errorlevel 1 goto failed
if /I "%AZURE_SKIP_INSTALLER%"=="1" goto success

echo.
echo [OPTIONAL] Creating installer (may need additional downloads)...
call npm run build:win
if errorlevel 1 echo [WARNING] Setup failed. The versioned portable folder and ZIP are SAFE and ready.
:success
echo.
echo [SUCCESS] AZURE 5.14.0 WITH THE UPDATED UI IS READY
 echo New EXE: %CD%\%AZURE_OUT%\Azure IPTV Studio.exe
 echo Portable ZIP: %CD%\dist\Azure IPTV Studio 5.14.0 PORTABLE.zip
 echo Open More to view the application version.
echo IMPORTANT: Never launch an EXE from an older dist folder.
explorer "%CD%\%AZURE_OUT%"
pause
exit /b 0
:failed
echo.
echo [BUILD FAILED] No older output was represented as the new version.
pause
exit /b 1
