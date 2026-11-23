@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo.
echo [NOTICE] This opt-in build uses the npmmirror.com Electron binary mirror.
echo [NOTICE] For the official GitHub source, run BUILD_AZURE_WINDOWS.bat instead.
echo.
set "ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/"
set "ELECTRON_CUSTOM_DIR={{ version }}"
call "%~dp0BUILD_WINDOWS.bat"
exit /b %errorlevel%
