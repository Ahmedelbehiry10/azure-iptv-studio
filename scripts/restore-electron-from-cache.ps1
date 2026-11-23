# Azure IPTV Studio: recover a downloaded Electron runtime WITHOUT the npm ZIP extractor.
# Safe for user data: writes only under node_modules/electron/.
# Windows PowerShell 5.1 compatible. Checks archive structure, ZIP integrity,
# Windows x64 PE header and the version before committing any files.
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$moduleDir = Join-Path $projectRoot 'node_modules\electron'
$metaPath = Join-Path $moduleDir 'package.json'
if (-not (Test-Path -LiteralPath $metaPath -PathType Leaf)) {
    Write-Host '[CACHE] Electron npm package is not installed.' -ForegroundColor Yellow
    exit 2
}
$version = [string]((Get-Content -LiteralPath $metaPath -Raw | ConvertFrom-Json).version)
if ($version -notmatch '^\d+\.\d+\.\d+$') {
    Write-Host '[ERROR] Invalid installed Electron version.' -ForegroundColor Red
    exit 1
}
$zipName = 'electron-v{0}-win32-x64.zip' -f $version
$distDir = Join-Path $moduleDir 'dist'
$runtimeExe = Join-Path $distDir 'electron.exe'
$runtimeVersion = Join-Path $distDir 'version'
$offlineDir = Join-Path $projectRoot 'electron-offline'

function Test-InstalledRuntime {
    foreach ($relative in @('electron.exe', 'icudtl.dat', 'resources.pak', 'resources\default_app.asar', 'version')) {
        $fullPath = Join-Path $distDir $relative
        if (-not (Test-Path -LiteralPath $fullPath -PathType Leaf)) { return $false }
        if ((Get-Item -LiteralPath $fullPath).Length -le 0) { return $false }
    }
    $foundVersion = (Get-Content -LiteralPath $runtimeVersion -Raw).Trim().TrimStart('v')
    return ($foundVersion -eq $version)
}
if (Test-InstalledRuntime) {
    Write-Host '[OK] Electron runtime is already present. No extraction needed.' -ForegroundColor Green
    exit 0
}

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Test-ZipStructure([string]$zipFile) {
    try {
        $reader = [System.IO.Compression.ZipFile]::OpenRead($zipFile)
        try {
            $seen = @{}
            if ($reader.Entries.Count -lt 25) { return $false }
            foreach ($entry in $reader.Entries) {
                $name = $entry.FullName.Replace('\', '/')
                if ($name.StartsWith('/') -or $name.StartsWith('../') -or $name.Contains('/../') -or $name.Contains(':')) { return $false }
                $seen[$name.ToLowerInvariant()] = $entry.Length
            }
            foreach ($name in @('electron.exe', 'icudtl.dat', 'resources.pak', 'resources/default_app.asar')) {
                if (-not $seen.ContainsKey($name)) { return $false }
                if ($seen[$name] -le 0) { return $false }
            }
            # Reject truncated or substitute ZIPs before touching the installed runtime.
            if ($seen['electron.exe'] -lt 10000000) { return $false }
            return $true
        } finally { $reader.Dispose() }
    } catch {
        Write-Host ('[CACHE] Skipping invalid ZIP: ' + $_.Exception.Message) -ForegroundColor Yellow
        return $false
    }
}

function Test-ExpectedChecksum([string]$zipFile, [bool]$strict) {
    $sumPath = Join-Path $offlineDir 'SHASUMS256.txt'
    if (-not (Test-Path -LiteralPath $sumPath -PathType Leaf)) {
        if ($strict) {
            Write-Host '[ERROR] User-supplied ZIP needs the matching official SHASUMS256.txt.' -ForegroundColor Red
            return $false
        }
        # The @electron/get cache is populated by Electron's checksummed downloader.
        Write-Host '[CACHE] Reusing archive previously downloaded by Electron; verifying ZIP structure.'
        return $true
    }
    $expected = $null
    foreach ($line in (Get-Content -LiteralPath $sumPath)) {
        if ($line -match '^([0-9a-fA-F]{64})\s+\*?(.+)$') {
            if ($Matches[2].Trim() -ceq $zipName) { $expected = $Matches[1].ToLowerInvariant(); break }
        }
    }
    if (-not $expected) {
        Write-Host '[ERROR] SHA-256 manifest does not list the selected Electron ZIP.' -ForegroundColor Red
        return $false
    }
    $actual = (Get-FileHash -LiteralPath $zipFile -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -cne $expected) {
        Write-Host '[ERROR] SHA-256 mismatch. Refusing to extract the archive.' -ForegroundColor Red
        return $false
    }
    Write-Host '[OK] Electron archive SHA-256 matches the release manifest.' -ForegroundColor Green
    return $true
}

function Test-PE64([string]$exe) {
    $stream = [System.IO.File]::OpenRead($exe)
    try {
        $br = New-Object System.IO.BinaryReader($stream)
        if ($br.ReadUInt16() -ne 0x5a4d) { return $false }
        $stream.Position = 0x3c
        $offset = $br.ReadUInt32()
        if ($offset -lt 64 -or $offset -gt 4096) { return $false }
        $stream.Position = $offset
        if ($br.ReadUInt32() -ne 0x00004550) { return $false }
        if ($br.ReadUInt16() -ne 0x8664) { return $false }
        return $true
    } finally { $stream.Dispose() }
}

$candidatePaths = New-Object System.Collections.Generic.List[string]
$offlineZip = Join-Path $offlineDir $zipName
if (Test-Path -LiteralPath $offlineZip -PathType Leaf) { $candidatePaths.Add($offlineZip) }
$cacheRoots = New-Object System.Collections.Generic.List[string]
if ($env:electron_config_cache) { $cacheRoots.Add($env:electron_config_cache) }
if ($env:LOCALAPPDATA) { $cacheRoots.Add((Join-Path $env:LOCALAPPDATA 'electron\Cache')) }
if ($env:USERPROFILE) { $cacheRoots.Add((Join-Path $env:USERPROFILE '.electron')) }
foreach ($root in $cacheRoots) {
    if (-not (Test-Path -LiteralPath $root -PathType Container)) { continue }
    Write-Host ('[CACHE] Looking for ' + $zipName + ' in ' + $root)
    $items = @(Get-ChildItem -LiteralPath $root -Filter $zipName -File -Recurse -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending)
    foreach ($item in $items) {
        if (-not $candidatePaths.Contains($item.FullName)) { $candidatePaths.Add($item.FullName) }
    }
}
if ($candidatePaths.Count -eq 0) {
    Write-Host ('[NOT FOUND] Electron ZIP is not in the local download cache: ' + $zipName) -ForegroundColor Yellow
    Write-Host ('[OFFLINE] You can place official ' + $zipName + ' and SHASUMS256.txt in electron-offline.')
    exit 2
}

foreach ($zipFile in $candidatePaths) {
    $fromOffline = ($zipFile -ceq $offlineZip)
    if (-not (Test-ExpectedChecksum $zipFile $fromOffline)) { continue }
    if (-not (Test-ZipStructure $zipFile)) {
        Write-Host ('[CACHE] Skipping incomplete archive: ' + $zipFile) -ForegroundColor Yellow
        continue
    }
    Write-Host ('[EXTRACT] Using Windows ZIP extractor on: ' + $zipFile) -ForegroundColor Cyan
    $stagingDir = Join-Path $moduleDir ('azure-electron-unpack-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $stagingDir -Force | Out-Null
    try {
        # No dependency on npm's extract-zip/yauzl (problematic with some Node versions).
        [System.IO.Compression.ZipFile]::ExtractToDirectory($zipFile, $stagingDir)
        $exePath = Join-Path $stagingDir 'electron.exe'
        if (-not (Test-PE64 $exePath)) { throw 'Electron executable is not a Windows x64 PE binary.' }
        foreach ($relative in @('icudtl.dat', 'resources.pak', 'resources\default_app.asar')) {
            if (-not (Test-Path -LiteralPath (Join-Path $stagingDir $relative) -PathType Leaf)) {
                throw ('Missing runtime resource: ' + $relative)
            }
        }
        $versionFile = Join-Path $stagingDir 'version'
        if (Test-Path -LiteralPath $versionFile -PathType Leaf) {
            $archiveVersion = (Get-Content -LiteralPath $versionFile -Raw).Trim().TrimStart('v')
            if ($archiveVersion -ne $version) { throw 'Archive version does not match npm package version.' }
        } else {
            # Electron's install.js normally creates this marker after extraction.
            Set-Content -LiteralPath $versionFile -Value $version -NoNewline -Encoding ASCII
        }
        # Only replace the incomplete dependency directory after full validation.
        if (Test-Path -LiteralPath $distDir) { Remove-Item -LiteralPath $distDir -Force -Recurse }
        Move-Item -LiteralPath $stagingDir -Destination $distDir
        Set-Content -LiteralPath (Join-Path $moduleDir 'path.txt') -Value 'electron.exe' -NoNewline -Encoding ASCII
        if (-not (Test-InstalledRuntime)) { throw 'Post-extraction runtime check failed.' }
        Write-Host ('[SUCCESS] Electron v' + $version + ' is now ready at node_modules\electron\dist\electron.exe') -ForegroundColor Green
        exit 0
    } catch {
        Write-Host ('[CACHE] Could not recover from this archive: ' + $_.Exception.Message) -ForegroundColor Yellow
    } finally {
        if (Test-Path -LiteralPath $stagingDir) { Remove-Item -LiteralPath $stagingDir -Force -Recurse -ErrorAction SilentlyContinue }
    }
}
Write-Host '[ERROR] Downloaded archives were found but none produced a valid Electron runtime.' -ForegroundColor Red
exit 1
