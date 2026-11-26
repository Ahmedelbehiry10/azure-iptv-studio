param([Parameter(Mandatory)] [string]$Folder, [Parameter(Mandatory)] [string]$Archive)
$ErrorActionPreference = 'Stop'
$since = (Get-Date).AddSeconds(-2)
Set-MpPreference -SubmitSamplesConsent NeverSend -PUAProtection Enabled
Update-MpSignature -UpdateSource MMPC
$status = Get-MpComputerStatus
if (-not $status.AntivirusEnabled -or -not $status.RealTimeProtectionEnabled) { throw 'Defender is unavailable' }
Write-Output ("Defender engine " + $status.AMEngineVersion + " definitions " + $status.AntivirusSignatureVersion)
$platform = Get-ChildItem "$env:ProgramData\Microsoft\Windows Defender\Platform\*\MpCmdRun.exe" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
$cli = if ($platform) { $platform.FullName } else { Join-Path $env:ProgramFiles 'Windows Defender\MpCmdRun.exe' }
$count = @(Get-ChildItem -LiteralPath $Folder -Recurse -File).Count
if ($count -lt 20) { throw 'Packaged application incomplete' }
foreach ($target in ($Folder,$Archive)) {
  & $cli -Scan -ScanType 3 -File (Resolve-Path $target).Path
  if ($LASTEXITCODE -ne 0) { throw "Defender failed for $target" }
}
$threats = @(Get-MpThreatDetection | Where-Object { $_.InitialDetectionTime -ge $since })
$events = @(Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational';Id=1116,1117;StartTime=$since} -ErrorAction SilentlyContinue)
if ($threats.Count -or $events.Count -or @(Get-ChildItem $Folder -Recurse -File).Count -ne $count) { throw 'Microsoft Defender reported a detection or removed a file' }
Write-Output "Scanned ZIP and $count application files. Defender reported zero detections."
Get-FileHash -Algorithm SHA256 $Archive | Format-List

