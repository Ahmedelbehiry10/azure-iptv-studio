param([Parameter(Mandatory)] [string]$Folder, [Parameter(Mandatory)] [string]$Archive)
$ErrorActionPreference = 'Stop'
$since = (Get-Date).AddSeconds(-2)
$service = Get-Service -Name WinDefend
if ($service.Status -ne 'Running') { Start-Service -Name WinDefend }
Set-MpPreference -SubmitSamplesConsent NeverSend -PUAProtection Enabled -DisableRealtimeMonitoring $false -DisableArchiveScanning $false
# Hosted runners can lose contact with one Microsoft update endpoint.
# Keep the scan mandatory and use Defender's own freshness state for installed intelligence.
foreach ($source in 'MMPC','MicrosoftUpdateServer') {
  try {
    Update-MpSignature -UpdateSource $source -ErrorAction Stop
    break
  } catch {
    Write-Warning ("Signature update from {0} failed: {1}" -f $source, $_.Exception.Message)
    $installed = Get-MpComputerStatus
    if ($installed.AntivirusSignatureLastUpdated -and $installed.AntivirusSignatureAge -le 1 -and $installed.DefenderSignaturesOutOfDate -eq $false) { break }
  }
}
$status = Get-MpComputerStatus
if (-not $status.AntivirusSignatureLastUpdated -or $status.DefenderSignaturesOutOfDate -ne $false) {
  throw 'Microsoft Defender reports missing or outdated security intelligence'
}
Write-Output ("Signature update time (UTC): " + $status.AntivirusSignatureLastUpdated.ToUniversalTime().ToString('o'))
Write-Output ("Defender mode " + $status.AMRunningMode + ", service enabled " + $status.AMServiceEnabled + ", real-time enabled " + $status.RealTimeProtectionEnabled)
if (-not $status.AMServiceEnabled -or -not $status.AntivirusSignatureVersion) { throw 'The Defender scanner or its signatures are unavailable' }
Write-Output ("Defender engine " + $status.AMEngineVersion + " definitions " + $status.AntivirusSignatureVersion)
$platform = Get-ChildItem "$env:ProgramData\Microsoft\Windows Defender\Platform\*\MpCmdRun.exe" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
$cli = if ($platform) { $platform.FullName } else { Join-Path $env:ProgramFiles 'Windows Defender\MpCmdRun.exe' }
$count = @(Get-ChildItem -LiteralPath $Folder -Recurse -File).Count
if ($count -lt 20) { throw 'Packaged application incomplete' }
# Use a separate extraction of the actual download so workstation or build-folder exclusions
# do not silently turn an archive result into a successful verdict for its contents.
$absoluteArchive = (Resolve-Path -LiteralPath $Archive).Path
$absoluteFolder = (Resolve-Path -LiteralPath $Folder).Path
$review = Join-Path ([IO.Path]::GetPathRoot($absoluteFolder)) ('AzureStudioScan-' + [guid]::NewGuid().ToString('N'))
$expanded = Join-Path $review 'contents'
New-Item -ItemType Directory -Path $expanded -Force | Out-Null
try {
  [IO.Compression.ZipFile]::ExtractToDirectory($absoluteArchive, $expanded)
  $members = @(Get-ChildItem -LiteralPath $expanded -Recurse -File)
  if ($members.Count -ne $count) { throw 'ZIP member count differs from the build' }
  foreach ($member in $members) {
    $relative = [IO.Path]::GetRelativePath($expanded, $member.FullName)
    $source = Join-Path $absoluteFolder $relative
    if ((Get-FileHash -LiteralPath $source).Hash -ne (Get-FileHash -LiteralPath $member.FullName).Hash) {
      throw "ZIP member differs from the build: $relative"
    }
  }
  $assemblyResult = (& $cli -Scan -ScanType 3 -File $expanded 2>&1 | Out-String)
  $assemblyCode = $LASTEXITCODE
  Write-Output $assemblyResult
  if ($assemblyCode -ne 0 -or $assemblyResult -match '(?i)\bskipped\b' -or $assemblyResult -notmatch '(?i)found no threats') {
    throw 'Defender did not complete a clean scan of the extracted download'
  }
  if (@(Get-ChildItem -LiteralPath $expanded -Recurse -File).Count -ne $count) { throw 'A ZIP member was removed during scanning' }
  $archiveResult = (& $cli -Scan -ScanType 3 -File $absoluteArchive 2>&1 | Out-String)
  $archiveCode = $LASTEXITCODE
  Write-Output $archiveResult
  if ($archiveCode -ne 0) { throw 'Defender returned an error or found a threat in the archive' }
  if ($archiveResult -match '(?i)\bskipped\b') { Write-Output 'Defender skipped the ZIP container. Every extracted member was checked above.' }
} finally {
  Remove-Item -LiteralPath $review -Recurse -Force
}
$threats = @(Get-MpThreatDetection | Where-Object { $_.InitialDetectionTime -ge $since })
$events = @(Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational';Id=1116,1117;StartTime=$since} -ErrorAction SilentlyContinue)
if ($threats.Count -or $events.Count -or @(Get-ChildItem $Folder -Recurse -File).Count -ne $count) { throw 'Microsoft Defender reported a detection or removed a file' }
Write-Output "Verified and scanned all $count files extracted from the downloaded ZIP. Defender reported zero detections."
Get-FileHash -Algorithm SHA256 $Archive | Format-List

