@echo off
setlocal EnableExtensions
cd /d "%~dp0"
rem Compatibility entrypoint: first and ONLY attempt native extraction from cache.
rem Unlike the former installer, this does not download Electron repeatedly.
call "%~dp0REPAIR_ELECTRON_FROM_CACHE.bat"
exit /b %errorlevel%
