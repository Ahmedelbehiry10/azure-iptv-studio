@echo off
setlocal
cd /d "%~dp0"
title Azure IPTV Studio 4.8 - Desktop Dev
where node >nul 2>&1 || (echo ERROR: Node.js 20+ required. & pause & exit /b 1)
if not exist "node_modules\electron" (
  call npm install --no-audit --no-fund
  if errorlevel 1 (echo ERROR: npm install failed. & pause & exit /b 1)
)
call npm run desktop
if errorlevel 1 (echo ERROR: Could not start NOVA Electron. & pause & exit /b 1)
