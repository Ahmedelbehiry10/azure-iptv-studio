# Infinity Studio Windows dependency installation & recovery.
# Approves the pinned Electron postinstall (see package.json allowScripts).
# Supports a SHA-256-verified, user-supplied official Electron ZIP if GitHub times out.
# User settings, subscriptions, downloads and npm cache are never deleted.
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot

$electronPackage = Join-Path $projectRoot 'node_modules\electron\package.json'
$electronDist = Join-Path $projectRoot 'node_modules\electron\dist'
$electronExe = Join-Path $electronDist 'electron.exe'
$electronInstaller = Join-Path $projectRoot 'node_modules\electron\install.js'
$electronBuilder = Join-Path $projectRoot 'node_modules\electron-builder\package.json'
$hlsDependency = Join-Path $projectRoot 'node_modules\hls.js\dist\hls.min.js'
$vendorScript = Join-Path $projectRoot 'scripts\vendor-hls.mjs'
$vendorOutput = Join-Path $projectRoot 'public\vendor\hls.min.js'
$offlineDir = Join-Path $projectRoot 'electron-offline'

function Get-ElectronVersion {
    if (-not (Test-Path -LiteralPath $electronPackage -PathType Leaf)) { return $null }
    try { return ([string]((Get-Content -LiteralPath $electronPackage -Raw | ConvertFrom-Json).version)) }
    catch { return $null }
}

function Test-ElectronRuntime {
    if (-not (Test-Path -LiteralPath $electronExe -PathType Leaf)) { return $false }
    $v = Get-ElectronVersion
    if (-not $v) { return $false }
    $versionPath = Join-Path $electronDist 'version'
    $resourcesPath = Join-Path $electronDist 'resources\default_app.asar'
    $icuPath = Join-Path $electronDist 'icudtl.dat'
    if (-not (Test-Path -LiteralPath $versionPath -PathType Leaf)) { return $false }
    if (-not (Test-Path -LiteralPath $resourcesPath -PathType Leaf)) { return $false }
    if (-not (Test-Path -LiteralPath $icuPath -PathType Leaf)) { return $false }
    $runtimeVersion = (Get-Content -LiteralPath $versionPath -Raw).Trim().TrimStart('v')
    return ($runtimeVersion -eq $v)
}

function Test-Dependencies {
    $hasElectron = Test-ElectronRuntime
    $hasBuilder = Test-Path -LiteralPath $electronBuilder -PathType Leaf
    $hasHls = Test-Path -LiteralPath $hlsDependency -PathType Leaf
    return ($hasElectron -and $hasBuilder -and $hasHls)
}

function Invoke-CheckedProcess([string] $Program, [string[]] $Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) {
        Write-Warning ('{0} failed with exit code {1}' -f $Program, $LASTEXITCODE)
        return $false
    }
    return $true
}

function Install-OfflineElectron {
    $v = Get-ElectronVersion
    if (-not $v) { return $false }
    $zipName = 'electron-v{0}-win32-x64.zip' -f $v
    $zipPath = Join-Path $offlineDir $zipName
    $sumPath = Join-Path $offlineDir 'SHASUMS256.txt'
    if (-not (Test-Path -LiteralPath $zipPath -PathType Leaf)) { return $false }
    if (-not (Test-Path -LiteralPath $sumPath -PathType Leaf)) {
        Write-Host '[ERROR] Offline Electron ZIP found, but SHASUMS256.txt is missing.' -ForegroundColor Red
        throw 'Official checksum file required for offline Electron installation.'
    }
    $matchingLine = $null
    foreach ($line in (Get-Content -LiteralPath $sumPath)) {
        if ($line -match '^([a-fA-F0-9]{64})\s+\*?(.+)$') {
            if ($Matches[2].Trim() -ceq $zipName) {
                $matchingLine = $Matches[1].ToLowerInvariant()
                break
            }
        }
    }
    if (-not $matchingLine) { throw 'The offline checksum file has no matching ZIP filename.' }
    $actualHash = (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualHash -cne $matchingLine) { throw 'Offline Electron ZIP checksum mismatch; refusing to use it.' }
    Write-Host ('[OFFLINE] Verified SHA-256 for ' + $zipName) -ForegroundColor Green

    $moduleDir = Split-Path -Parent $electronPackage
    $staging = Join-Path $moduleDir ('azure-electron-staging-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $staging -Force | Out-Null
    try {
        Expand-Archive -LiteralPath $zipPath -DestinationPath $staging -Force
        foreach ($relative in @('electron.exe', 'icudtl.dat', 'resources.pak', 'resources\default_app.asar')) {
            if (-not (Test-Path -LiteralPath (Join-Path $staging $relative) -PathType Leaf)) {
                throw ('Offline Electron ZIP is incomplete: ' + $relative)
            }
        }
        $archiveVersionPath = Join-Path $staging 'version'
        if (Test-Path -LiteralPath $archiveVersionPath -PathType Leaf) {
            $archiveVersion = (Get-Content -LiteralPath $archiveVersionPath -Raw).Trim().TrimStart('v')
            if ($archiveVersion -ne $v) { throw 'Offline Electron runtime version does not match the package.' }
        } else {
            # The official installer normally writes this marker post-extraction.
            Set-Content -LiteralPath $archiveVersionPath -Value $v -NoNewline -Encoding Ascii
        }
        # Only dependency artifacts are replaced, never app/user data.
        if (Test-Path -LiteralPath $electronDist) { Remove-Item -LiteralPath $electronDist -Force -Recurse }
        Move-Item -LiteralPath $staging -Destination $electronDist
        Set-Content -LiteralPath (Join-Path $moduleDir 'path.txt') -Value 'electron.exe' -NoNewline -Encoding Ascii
    } finally {
        if (Test-Path -LiteralPath $staging) { Remove-Item -LiteralPath $staging -Force -Recurse }
    }
    if (-not (Test-ElectronRuntime)) { throw 'Electron offline installation verification failed.' }
    Write-Host '[OK] Electron runtime installed from verified offline ZIP.' -ForegroundColor Green
    return $true
}

# Fix for Electron's npm ZIP extractor returning success after downloading but
# failing to populate dist/ on newer Node.js versions. Uses the Windows/.NET
# ZIP extractor on an already-downloaded, validated archive from @electron/get.
function Invoke-CachedElectronRecovery {
    $repairScript = Join-Path $PSScriptRoot 'restore-electron-from-cache.ps1'
    if (-not (Test-Path -LiteralPath $repairScript -PathType Leaf)) { return $false }
    $ps = (Get-Command powershell.exe -ErrorAction Stop).Source
    & $ps -NoProfile -ExecutionPolicy Bypass -File $repairScript
    $status = $LASTEXITCODE
    return ($status -eq 0 -and (Test-ElectronRuntime))
}

$npmExe = (Get-Command npm.cmd -ErrorAction Stop).Source
$nodeExe = (Get-Command node.exe -ErrorAction Stop).Source
$initialMirror = $env:ELECTRON_MIRROR
$initialCustomDir = $env:ELECTRON_CUSTOM_DIR

# Electron 45.5.0's npm package may already be installed without a runnable
# dist/electron.exe. Installing npm packages again does NOT necessarily invoke
# its postinstall script. Bootstrap the runtime independently below.
$hasBuilderPackage = Test-Path -LiteralPath $electronBuilder -PathType Leaf
$hasHlsPackage = Test-Path -LiteralPath $hlsDependency -PathType Leaf
$hasInstallerPackage = Test-Path -LiteralPath $electronInstaller -PathType Leaf
$packagesAvailable = ($hasBuilderPackage -and $hasHlsPackage -and $hasInstallerPackage)

if (Test-Dependencies) {
    Write-Host '[REUSE] Electron runtime, packaging tools and HLS are already installed.' -ForegroundColor Green
} else {
    if (-not $packagesAvailable) {
        Write-Host '[NPM] Installing JavaScript dependencies; user settings and npm cache are preserved.'
        $ok = Invoke-CheckedProcess $npmExe @('install', '--no-audit', '--no-fund', '--fetch-retries=2')
        if (-not $ok) {
            # A failed Electron postinstall can make npm return nonzero even when
            # the JavaScript dependencies themselves have installed correctly.
            # Re-run the npm package phase without native install scripts, and
            # bootstrap just Electron below from a verified upstream artifact.
            Write-Host '[NPM] Installer hook failed; completing package installation without install scripts.' -ForegroundColor Yellow
            $ok = Invoke-CheckedProcess $npmExe @('install', '--ignore-scripts', '--no-audit', '--no-fund')
            if (-not $ok) {
                Write-Host '[ERROR] npm JavaScript dependencies could not be installed.' -ForegroundColor Red
                exit 1
            }
        }
    } else {
        Write-Host '[REUSE] npm JavaScript dependencies are present. No npm reinstall required.' -ForegroundColor Green
    }

    # An offline ZIP takes priority even when GitHub is timing out. The
    # authoritative SHA256 is read from a separately supplied SHASUMS256.txt.
    $version = Get-ElectronVersion
    if (-not $version) {
        Write-Host '[ERROR] Installed Electron package metadata is missing.' -ForegroundColor Red
        exit 1
    }
    $zipName = 'electron-v{0}-win32-x64.zip' -f $version
    $offlineZip = Join-Path $offlineDir $zipName
    if (-not (Test-ElectronRuntime) -and (Test-Path -LiteralPath $offlineZip -PathType Leaf)) {
        Write-Host ('[OFFLINE] Found ' + $zipName + ', verifying against SHASUMS256.txt.')
        if (-not (Install-OfflineElectron)) { exit 1 }
    }

    if (-not (Test-ElectronRuntime)) {
        if (Invoke-CachedElectronRecovery) {
            Write-Host '[OK] Recovered Electron directly from its downloaded cache; no new network download.' -ForegroundColor Green
        }
    }

    if (-not (Test-ElectronRuntime)) {
        if (-not (Test-Path -LiteralPath $electronInstaller -PathType Leaf)) {
            Write-Host '[ERROR] Electron npm install.js is missing.' -ForegroundColor Red
            exit 1
        }

        # @electron/get (Electron's own downloader) validates the downloaded
        # release archive and uses the existing %LOCALAPPDATA% Electron cache.
        # The same npm packages are reused while changing only the binary URL.
        $sources = @()
        if ($initialMirror) {
            Write-Host '[SOURCE] Explicit alternative mirror selected by Windows build script.' -ForegroundColor Yellow
            $sources += @{ Name = 'user-selected mirror'; Mirror = $initialMirror; Dir = $initialCustomDir }
            if ($initialMirror -eq 'https://npmmirror.com/mirrors/electron/') {
                $otherDir = 'v{{ version }}'
                if ($initialCustomDir -eq 'v{{ version }}') { $otherDir = '{{ version }}' }
                $sources += @{ Name = 'alternate mirror directory layout'; Mirror = $initialMirror; Dir = $otherDir }
            }
        } else {
            $sources += @{ Name = 'official GitHub Electron release'; Mirror = ''; Dir = '' }
            # Electron's official installation guide documents this mirror.
            # The choice and URL are always printed before download.
            if ($env:AZURE_DISABLE_AUTO_MIRROR -ne '1') {
                $sources += @{ Name = 'documented npmmirror CDN'; Mirror = 'https://npmmirror.com/mirrors/electron/'; Dir = 'v{{ version }}' }
                $sources += @{ Name = 'documented npmmirror alternate path'; Mirror = 'https://npmmirror.com/mirrors/electron/'; Dir = '{{ version }}' }
            }
        }

        $step = 0
        try {
            foreach ($source in $sources) {
                $step++
                if ($source.Mirror) {
                    $env:ELECTRON_MIRROR = [string]$source.Mirror
                    $env:ELECTRON_CUSTOM_DIR = [string]$source.Dir
                    Write-Host ('[SOURCE {0}/{1}] {2}  {3}' -f $step, $sources.Count, $source.Name, $source.Mirror) -ForegroundColor Cyan
                } else {
                    Remove-Item Env:ELECTRON_MIRROR -ErrorAction SilentlyContinue
                    Remove-Item Env:ELECTRON_CUSTOM_DIR -ErrorAction SilentlyContinue
                    Write-Host ('[SOURCE {0}/{1}] {2}' -f $step, $sources.Count, $source.Name) -ForegroundColor Cyan
                }
                # Do not let a previously interrupted extraction or stale
                # path.txt fool Electron's postinstall into assuming success.
                $moduleDir = Split-Path -Parent $electronPackage
                $pathTxt = Join-Path $moduleDir 'path.txt'
                if (Test-Path -LiteralPath $pathTxt -PathType Leaf) {
                    try { Remove-Item -LiteralPath $pathTxt -Force -ErrorAction Stop }
                    catch { Write-Warning ('Unable to reset stale Electron path.txt: ' + $_.Exception.Message) }
                }
                if (Test-Path -LiteralPath $electronDist) {
                    try { Remove-Item -LiteralPath $electronDist -Recurse -Force -ErrorAction Stop }
                    catch {
                        Write-Host '[ERROR] Electron runtime directory is locked by another process. Close Infinity Studio/Electron and try again.' -ForegroundColor Red
                        exit 1
                    }
                }
                $ok = Invoke-CheckedProcess $nodeExe @($electronInstaller)
                if (-not (Test-ElectronRuntime)) {
                    # The JS downloader may have fetched 100% while its Node ZIP
                    # extractor silently stopped. Recover from its cached ZIP.
                    if (Invoke-CachedElectronRecovery) {
                        Write-Host '[OK] Native Windows recovery fixed Electron extraction.' -ForegroundColor Green
                        break
                    }
                }
                if (Test-ElectronRuntime) {
                    Write-Host ('[OK] Windows Electron v{0} installed from {1}.' -f $version, $source.Name) -ForegroundColor Green
                    break
                }
                if ($ok) {
                    Write-Host '[RETRY] Electron installer returned successfully but required runtime files are absent.' -ForegroundColor Yellow
                } else {
                    Write-Host '[RETRY] Electron download failed; moving to next source without reinstalling npm packages.' -ForegroundColor Yellow
                }
            }
        } finally {
            # Environment variables must not leak to unrelated npm calls.
            if ($null -ne $initialMirror -and $initialMirror -ne '') { $env:ELECTRON_MIRROR = $initialMirror }
            else { Remove-Item Env:ELECTRON_MIRROR -ErrorAction SilentlyContinue }
            if ($null -ne $initialCustomDir -and $initialCustomDir -ne '') { $env:ELECTRON_CUSTOM_DIR = $initialCustomDir }
            else { Remove-Item Env:ELECTRON_CUSTOM_DIR -ErrorAction SilentlyContinue }
        }
    }
}

if (-not (Test-Dependencies)) {
    Write-Host ''
    Write-Host '[ERROR] Windows Electron runtime is still unavailable.' -ForegroundColor Red
    $v = Get-ElectronVersion
    if ($v) {
        Write-Host ('[DETAIL] npm package Electron v' + $v + ' exists, but the matching electron.exe runtime is missing.')
        Write-Host '[OFFLINE] Download the two official release assets via your browser:'
        Write-Host ('  electron-v' + $v + '-win32-x64.zip')
        Write-Host '  SHASUMS256.txt'
        Write-Host ('[OFFLINE] Place both original files (do NOT extract) in: ' + $offlineDir)
        Write-Host '[OFFLINE] Re-run BUILD_AZURE_PORTABLE_ONLY.bat. The ZIP SHA-256 is verified before extraction.'
    }
    Write-Host '[TIP] Electron also checks its local download cache under %LOCALAPPDATA%\electron\Cache.'
    Write-Host '[SAFE] Settings, IPTV accounts and existing saved content have not been deleted.'
    exit 1
}

Write-Host '[HLS] Preparing bundled offline HLS player library.'
if (-not (Invoke-CheckedProcess $nodeExe @($vendorScript))) { exit 1 }
if (-not (Test-Path -LiteralPath $vendorOutput -PathType Leaf)) {
    Write-Host '[ERROR] Bundled HLS player library is missing.' -ForegroundColor Red
    exit 1
}
Write-Host '[OK] Windows dependencies and offline playback assets verified.' -ForegroundColor Green
exit 0
