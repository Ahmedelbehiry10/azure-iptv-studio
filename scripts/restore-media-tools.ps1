[CmdletBinding()]
param([string]$PortableTools)
$ErrorActionPreference='Stop'
$rootDir=Split-Path -Parent $PSScriptRoot
& python (Join-Path $PSScriptRoot 'restore-discovery.py')
if($LASTEXITCODE -ne 0){throw 'Discovery model verification failed.'}
$dest=Join-Path $rootDir 'tools'
$hashes=Get-Content (Join-Path $PSScriptRoot 'media-tools-sha256.json') -Raw | ConvertFrom-Json
function Assert-Binaries([string]$Location) {
  foreach($item in $hashes.PSObject.Properties) {
    $file=Join-Path $Location $item.Name
    if(!(Test-Path -LiteralPath $file -PathType Leaf) -or (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $item.Value) {return $false}
  }
  return $true
}
if(Assert-Binaries $dest){return}
$staging=Join-Path ([System.IO.Path]::GetTempPath()) ("azure-media-"+[Guid]::NewGuid())
New-Item $staging -ItemType Directory | Out-Null
function Get-VerifiedFile($urls,$file,$sha) {
  foreach($url in $urls){
    try{
      $h=@{'User-Agent'='Azure-IPTV-Studio'}
      if($url -like 'https://api.github.com/*' -and $env:GH_TOKEN){$h.Authorization='Bearer '+$env:GH_TOKEN}
      Invoke-WebRequest -UseBasicParsing -Uri $url -Headers $h -OutFile $file
      if((Get-FileHash $file -Algorithm SHA256).Hash -eq $sha){return}
    }catch{Write-Verbose $_}
  }
  throw "Could not obtain the pinned binary. Supply -PortableTools with the tools folder of the Windows package."
}
try {
  if($PortableTools){$source=$PortableTools}
  else{
    $source=Join-Path $staging 'verified'
    New-Item $source -ItemType Directory -Force | Out-Null
    Get-VerifiedFile @('https://github.com/yt-dlp/yt-dlp/releases/download/2026.10.26/yt-dlp.exe') (Join-Path $source 'yt-dlp.exe') $hashes.'yt-dlp.exe'
    $archive=Join-Path $staging 'ffmpeg.zip'
    Get-VerifiedFile @('https://api.github.com/repos/yt-dlp/FFmpeg-Builds/actions/artifacts/14282057780/zip','https://nightly.link/yt-dlp/FFmpeg-Builds/actions/artifacts/14282057780.zip') $archive '7199f9f41c603ac91a0affa909f6f9369bf45516ce5cb770e2a11adf762c960f'
    $outer=Join-Path $staging 'ff-outer';Expand-Archive $archive $outer
    $nested=Get-ChildItem $outer -Filter '*.zip' | Select-Object -First 1
    $inner=Join-Path $staging 'ff-inner';Expand-Archive $nested.FullName $inner
    $bin=(Get-ChildItem $inner -Recurse -Filter 'ffmpeg.exe' | Select-Object -First 1).Directory
    foreach($f in $hashes.PSObject.Properties.Name){if($f -notmatch '[/\\]' -and $f -notin @('yt-dlp.exe','rclone.exe')){Copy-Item (Join-Path $bin.FullName $f) (Join-Path $source $f)}}
    $archive=Join-Path $staging 'rclone.zip'
    Get-VerifiedFile @('https://github.com/rclone/rclone/releases/download/v1.73.0/rclone-v1.73.0-windows-amd64.zip') $archive '14e1c40f34ec18532e832c228231338bd182817af6f6529a402474c69acabe0b'
    $rcDir=Join-Path $staging 'rclone';Expand-Archive $archive $rcDir
    Copy-Item (Get-ChildItem $rcDir -Recurse -Filter 'rclone.exe' | Select-Object -First 1).FullName (Join-Path $source 'rclone.exe')
  }
  if(!(Assert-Binaries $source)){throw 'Native tool checksum mismatch.'}
  foreach($item in $hashes.PSObject.Properties){$out=Join-Path $dest $item.Name;New-Item (Split-Path $out) -ItemType Directory -Force | Out-Null;Copy-Item (Join-Path $source $item.Name) $out -Force}
}finally{Remove-Item -LiteralPath $staging -Recurse -Force}
