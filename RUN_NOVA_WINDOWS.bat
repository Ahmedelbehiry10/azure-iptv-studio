@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Azure IPTV Studio 5.7.0 - Windows Desktop
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Install Node.js 22 from https://nodejs.org/
  pause
  exit /b 1
)
where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm missing. Reinstall Node.js.
  pause
  exit /b 1
)
rem Upgrade packages when opening an older extracted folder with Electron already installed.
if not exist "node_modules\electron\dist\electron.exe" goto install_deps
goto check_assets

:install_deps
echo [SETUP] Installing Electron and hls.js dependencies...
call npm install --no-audit --no-fund
if errorlevel 1 goto failed

:check_assets
if not exist "public\vendor\hls.min.js" (
  echo [SETUP] Preparing offline HLS playback...
  call node scripts\vendor-hls.mjs
  if errorlevel 1 goto failed
)
if not exist "public\vendor\hls.min.js" goto failed

echo [START] Opening Azure IPTV Studio 5.7.0...
call npm run desktop
if errorlevel 1 goto failed
exit /b 0

:failed
echo [ERROR] Desktop launch failed. Copy this window's messages for support.
pause
exit /b 1
