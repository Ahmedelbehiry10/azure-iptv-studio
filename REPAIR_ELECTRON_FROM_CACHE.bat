@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Infinity Studio - Repair Electron from downloaded ZIP

echo ==============================================================
echo  INFINITY STUDIO - REPAIR CACHED ELECTRON WITHOUT RE-DOWNLOADING
 echo ==============================================================
echo.
where powershell >nul 2>&1 || (echo [ERROR] Windows PowerShell not found. & goto failed)
where node >nul 2>&1 || (echo [ERROR] Node.js is required. & goto failed)
node --version
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\restore-electron-from-cache.ps1"
if errorlevel 1 goto failed
call node scripts\verify-local-electron.cjs
if errorlevel 1 goto failed
echo.
echo [SUCCESS] Electron is ready. Run BUILD_AZURE_PORTABLE_ONLY.bat.
pause
exit /b 0
:failed
echo.
echo [FAILED] No valid cached Electron archive was found or extraction failed.
echo See ELECTRON_CACHE_RECOVERY_AR.md. No user data was removed.
pause
exit /b 1
