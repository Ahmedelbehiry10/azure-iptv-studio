@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
set "ROOT=%CD%"
set "RUNTIME=%ROOT%\Azure-5.14.0"
set "CACHE=%ROOT%\SetupDownloads"
set "MP=%ProgramFiles%\Windows Defender\MpCmdRun.exe"
if exist "%ROOT%\setup-scan-stopped.txt" goto :securitystop
if exist "%RUNTIME%\azure-ready.txt" goto :launch
if exist "%RUNTIME%\" goto :incomplete
echo Azure IPTV Studio 5.14.0 - first start for Windows x64
echo Downloading verified components from their publishers. This may take a few minutes.
echo Nothing will be installed system-wide.
if not exist "%CACHE%\" md "%CACHE%" || goto :failed
set "STAGE=%ROOT%\Azure-setup-%RANDOM%-%RANDOM%"
md "%STAGE%" || goto :failed
md "%STAGE%\packages" || goto :failed
call :download electron.zip https://github.com/electron/electron/releases/download/v45.5.0/electron-v45.5.0-win32-x64.zip 20155c8b8aa5b1f575f3757bdf21490e0bac2f19a65a26ce9ba99bcf9f2c69bd || goto :failed
call :download ffmpeg.zip https://github.com/GyanD/codexffmpeg/releases/download/9.1/ffmpeg-9.1-essentials_build.zip b9bbbb3acece000cbeec994f856649354e52c773807841e78908374b24d658fd || goto :failed
call :download whisper.zip https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.2/whisper-bin-x64.zip b1514ebc099765e39fa37eb780b92a140a94c86bb0b3b3d98226b38825979732 || goto :failed
call :download rclone.zip https://github.com/rclone/rclone/releases/download/v1.73.0/rclone-v1.73.0-windows-amd64.zip 14e1c40f34ec18532e832c228231338bd182817af6f6529a402474c69acabe0b || goto :failed
call :download yt-dlp.exe https://github.com/yt-dlp/yt-dlp/releases/download/2026.10.26/yt-dlp.exe f5389d3698ecde4ef06f4e6b1ce0294fe9ac1396228c8990b8d3416d6d177a7d || goto :failed
call :download onnx.tgz https://registry.npmjs.org/onnxruntime-node/-/onnxruntime-node-1.21.1.tgz 94c8c061f889e88894888666af226d92e7d3f84593c30b98bf881b6404d99a17 || goto :failed
echo Preparing the local application...
tar.exe -xf "%CACHE%\electron.zip" -C "%STAGE%" || goto :failed
robocopy "%ROOT%\payload" "%STAGE%\resources" /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 goto :failed
set "TOOLS=%STAGE%\resources\tools"
set "ONNX=%STAGE%\resources\app.asar.unpacked\node_modules\onnxruntime-node\bin\napi-v3\win32\x64"
md "%ONNX%" || goto :failed
md "%TOOLS%\whisper" || goto :failed
tar.exe -xf "%CACHE%\ffmpeg.zip" -C "%STAGE%\packages" ffmpeg-9.1-essentials_build/bin/ffmpeg.exe ffmpeg-9.1-essentials_build/bin/ffprobe.exe || goto :failed
copy /b /y "%STAGE%\packages\ffmpeg-9.1-essentials_build\bin\ffmpeg.exe" "%TOOLS%\ffmpeg.exe" >nul || goto :failed
copy /b /y "%STAGE%\packages\ffmpeg-9.1-essentials_build\bin\ffprobe.exe" "%TOOLS%\ffprobe.exe" >nul || goto :failed
tar.exe -xf "%CACHE%\whisper.zip" -C "%STAGE%\packages" || goto :failed
copy /b /y "%STAGE%\packages\Release\*.dll" "%TOOLS%\whisper\" >nul || goto :failed
copy /b /y "%STAGE%\packages\Release\whisper-cli.exe" "%TOOLS%\whisper\whisper-cli.exe" >nul || goto :failed
copy /b /y "%STAGE%\packages\Release\whisper-server.exe" "%TOOLS%\whisper\whisper-server.exe" >nul || goto :failed
tar.exe -xf "%CACHE%\rclone.zip" -C "%STAGE%\packages" rclone-v1.73.0-windows-amd64/rclone.exe || goto :failed
copy /b /y "%STAGE%\packages\rclone-v1.73.0-windows-amd64\rclone.exe" "%TOOLS%\rclone.exe" >nul || goto :failed
copy /b /y "%CACHE%\yt-dlp.exe" "%TOOLS%\yt-dlp.exe" >nul || goto :failed
tar.exe -xf "%CACHE%\onnx.tgz" -C "%STAGE%\packages" package/bin/napi-v3/win32/x64 || goto :failed
robocopy "%STAGE%\packages\package\bin\napi-v3\win32\x64" "%ONNX%" /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 goto :failed
rd /s /q "%STAGE%\packages"
echo Checking every installed file against the release manifest...
call :verify || goto :failed
echo Scanning the application with Microsoft Defender before first launch...
if not exist "%MP%" for /f "delims=" %%D in ('dir /b /ad /o-d "%ProgramData%\Microsoft\Windows Defender\Platform" 2^>nul') do call :locateDefender "%%D"
if not exist "%MP%" goto :noscan
"%MP%" -Scan -ScanType 3 -File "%STAGE%"
set "SCAN_RC=%errorlevel%"
if "%SCAN_RC%"=="5" goto :scanpermission
if "%SCAN_RC%"=="-2147024891" goto :scanpermission
if not "%SCAN_RC%"=="0" goto :securitystopwrite
goto :checkthreats
:scanpermission
echo Windows requires permission to run its own antivirus scanner.
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop';$a='-Scan -ScanType 3 -File '+[char]34+$env:STAGE+[char]34;$p=Start-Process -FilePath $env:MP -ArgumentList $a -Verb RunAs -Wait -PassThru;exit $p.ExitCode"
if not "%errorlevel%"=="0" goto :securitystopwrite
:checkthreats
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $hits=@(Get-MpThreatDetection | Where-Object {($_.Resources -join ';').IndexOf($env:STAGE,[StringComparison]::OrdinalIgnoreCase) -ge 0}); if ($hits.Count) {exit 1}"
if not "%errorlevel%"=="0" goto :securitystopwrite
call :verify || goto :securitystopwrite
> "%STAGE%\azure-ready.txt" echo Version 5.14.0 - verified installation
ren "%STAGE%" "Azure-5.14.0" || goto :failed
:launch
if not exist "%RUNTIME%\electron.exe" goto :securitystop
if not exist "%RUNTIME%\resources\app.asar" goto :incomplete
start "" "%RUNTIME%\electron.exe"
popd
exit /b 0

:locateDefender
if exist "%MP%" exit /b 0
if exist "%ProgramData%\Microsoft\Windows Defender\Platform\%~1\MpCmdRun.exe" set "MP=%ProgramData%\Microsoft\Windows Defender\Platform\%~1\MpCmdRun.exe"
exit /b 0
:download
set "TARGET=%CACHE%\%~1"
set "DIGEST=%~3"
if not exist "%TARGET%" goto :fetch
call :checkhash
if not errorlevel 1 exit /b 0
echo A cached file failed its integrity check: %~1
exit /b 1
:fetch
echo Downloading %~1 ...
set "TRANSFER=%STAGE%\%~1.download"
curl.exe --fail --show-error --location --retry 3 --output "%TRANSFER%" "%~2" || exit /b 1
set "TARGET=%TRANSFER%"
call :checkhash || exit /b 1
move /y "%TRANSFER%" "%CACHE%\%~1" >nul || exit /b 1
exit /b 0
:checkhash
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; if ((Get-FileHash -LiteralPath $env:TARGET -Algorithm SHA256).Hash -ne $env:DIGEST) {exit 1}"
exit /b %errorlevel%
:verify
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $list=Get-Content -Raw -LiteralPath (Join-Path $env:ROOT 'files.json')|ConvertFrom-Json; foreach($f in $list){$p=Join-Path $env:STAGE $f.path; if((Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash -ne $f.sha256){Write-Host ('Verification failed: '+$f.path);exit 1}}; if(@(Get-ChildItem -LiteralPath $env:STAGE -File -Recurse).Count -ne @($list).Count){Write-Host 'Unexpected installation file count';exit 1}"
exit /b %errorlevel%
:securitystopwrite
> "%ROOT%\setup-scan-stopped.txt" echo Defender scan did not complete cleanly. Check Windows Security before proceeding.
:securitystop
echo Setup stopped. Open Windows Security, Virus and threat protection, Protection history.
echo Leave any detected file in quarantine. The application has not been started.
goto :stop
:noscan
echo Microsoft Defender was not available to scan this installation. The application has not been started.
goto :stop
:incomplete
echo The runtime folder is incomplete. The application has not been started.
goto :stop
:failed
echo Setup could not finish. Check the message above and the available disk space and network.
:stop
pause
popd
exit /b 1
