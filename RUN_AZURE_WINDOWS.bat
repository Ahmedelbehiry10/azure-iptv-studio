@echo off
setlocal
cd /d "%~dp0"
call "%~dp0RUN_NOVA_WINDOWS.bat"
exit /b %errorlevel%
