@echo off
setlocal
cd /d "%~dp0"
call "%~dp0BUILD_WINDOWS.bat"
exit /b %errorlevel%
