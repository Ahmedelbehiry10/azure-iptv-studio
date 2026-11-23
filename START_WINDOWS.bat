@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js 20 or newer is required.
  echo Download: https://nodejs.org/
  pause
  exit /b 1
)
echo Azure IPTV Studio - Starting local player...
echo If port 4173 is busy, NOVA will choose a different port automatically.
set "NOVA_OPEN_BROWSER=1"
node server.mjs
if errorlevel 1 pause
