@echo off
setlocal EnableExtensions
cd /d "%~dp0"
set "AZURE_SKIP_INSTALLER=1"
call "%~dp0BUILD_WINDOWS.bat"
exit /b %errorlevel%
