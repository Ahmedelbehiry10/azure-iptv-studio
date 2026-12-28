$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$portable = Join-Path $root 'dist\AZURE_6.7.0_PORTABLE'
$exe = Join-Path $portable 'Infinity Studio.exe'
$archive = Join-Path $root 'dist\Infinity Studio 6.7.0 PORTABLE.zip'
if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'Current 6.7.0 executable missing.' }
Compress-Archive -LiteralPath $portable -DestinationPath $archive -CompressionLevel Optimal -Force
if ((Get-Item -LiteralPath $archive).Length -lt 1MB) { throw 'ZIP archive is too small.' }
Write-Host ('[OK] New build ZIP: '+ $archive) -ForegroundColor Green
