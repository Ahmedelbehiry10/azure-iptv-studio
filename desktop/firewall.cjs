'use strict';
// Windows Firewall blocks every inbound connection that no rule allows. A phone joining Watch Party, or a TV fetching
// the cast stream, connects in to this program, so without a rule both fail silently on another device.
// status() only reads. allow() runs only when the user presses the button, and Windows asks for consent (UAC) itself.
const {execFile} = require('node:child_process');

const RULE = 'Infinity Studio (local network)', OLD_RULE = 'Azure IPTV Studio (local network)';
const quote = s => "'" + String(s).replace(/'/g, "''") + "'";

function powershell(script, timeout = 20000) {
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  return new Promise((ok, bad) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
    {windowsHide: true, timeout}, (error, stdout, stderr) => error ? bad(Object.assign(error, {stderr})) : ok(String(stdout).trim())));
}

/** What the firewall does with inbound connections to this program on the network in use. */
async function status(program = process.execPath) {
  if (process.platform !== 'win32') return {supported: false, allowed: true};
  const script = `$ErrorActionPreference='SilentlyContinue'
$p=${quote(program)}
$nets=@(Get-NetConnectionProfile | Where-Object { $_.IPv4Connectivity -ne 'Disconnected' } | ForEach-Object { [string]$_.NetworkCategory })
$profiles=@{}; Get-NetFirewallProfile | ForEach-Object { $profiles[[string]$_.Name]=@{on=[bool]($_.Enabled -eq 'True' -or $_.Enabled -eq 1); block=([string]$_.DefaultInboundAction -ne 'Allow')} }
$rules=@(Get-NetFirewallApplicationFilter -Program $p | Get-NetFirewallRule | Where-Object { $_.Direction -eq 'Inbound' -and [string]$_.Enabled -eq 'True' } | ForEach-Object { @{action=[string]$_.Action; profile=[string]$_.Profile} })
@{nets=$nets; profiles=$profiles; rules=$rules} | ConvertTo-Json -Depth 4 -Compress`;
  let data;
  try { data = JSON.parse(await powershell(script) || '{}'); } catch { return {supported: true, allowed: true, unknown: true}; }
  const nets = [].concat(data.nets || []), rules = [].concat(data.rules || []), profiles = data.profiles || {};
  const covers = (rule, name) => /Any/i.test(rule.profile) || new RegExp(name, 'i').test(rule.profile);
  const verdict = name => {
    const p = profiles[name];
    if (p && (!p.on || !p.block)) return 'open';
    if (rules.some(r => r.action === 'Block' && covers(r, name))) return 'blocked';
    return rules.some(r => r.action === 'Allow' && covers(r, name)) ? 'open' : 'blocked';
  };
  const publicNetwork = nets.includes('Public') && !nets.includes('Private') && !nets.includes('DomainAuthenticated');
  const category = nets.includes('DomainAuthenticated') ? 'Domain' : nets.includes('Private') ? 'Private' : 'Public';
  const state = verdict(category);
  return {supported: true, allowed: state === 'open', network: category, publicNetwork};
}

/** Adds one inbound allow rule for this program on private networks, after removing earlier block rules for it there. */
async function allow(program = process.execPath) {
  if (process.platform !== 'win32') return {ok: true};
  const inner = `$p=${quote(program)}
Get-NetFirewallApplicationFilter -Program $p -ErrorAction SilentlyContinue | Get-NetFirewallRule | Where-Object { $_.Direction -eq 'Inbound' -and $_.Action -eq 'Block' -and ([string]$_.Profile -match 'Private|Any') } | Remove-NetFirewallRule
Get-NetFirewallRule -DisplayName ${quote(RULE)},${quote(OLD_RULE)} -ErrorAction SilentlyContinue | Remove-NetFirewallRule
New-NetFirewallRule -DisplayName ${quote(RULE)} -Description 'Watch Party guests and TVs on your home network' -Direction Inbound -Action Allow -Program $p -Profile Private | Out-Null`;
  const encoded = Buffer.from(inner, 'utf16le').toString('base64');
  // Start-Process -Verb RunAs shows the Windows consent prompt. Declining it throws, and nothing changes.
  const outer = `try { $r = Start-Process -FilePath 'powershell.exe' -Verb RunAs -Wait -PassThru -WindowStyle Hidden -ArgumentList '-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-EncodedCommand','${encoded}'; exit $r.ExitCode } catch { exit 1223 }`;
  try { await powershell(outer, 120000); return {ok: true}; }
  catch (e) { return {ok: false, declined: e.code === 1223}; }
}

module.exports = {status, allow, RULE};
