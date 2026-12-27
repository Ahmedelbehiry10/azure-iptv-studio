'use strict';
// Self-update from GitHub Releases for the portable Windows build.
//
// A release is accepted only when it carries azure-update.json signed with the
// project's Ed25519 key (azure-update.json.sig). The public key ships inside
// app.asar, the private key never leaves the publisher's machine, so a hijacked
// GitHub account or a tampered download cannot push code to users.
// The ZIP is then checked against the SHA-256 in that signed manifest, unpacked
// to a staging folder, and copied over the install folder by a small PowerShell
// helper after the app has exited (a backup is restored if the copy fails).
const { app, net } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');
const pkg = require('../package.json');

const cfg = pkg.azureUpdate || {};
const REPO = /^[\w.-]+\/[\w.-]+$/.test(String(cfg.repo || '')) ? cfg.repo : '';
const PUBLIC_KEY = String(cfg.publicKey || '');
const CHANNEL = String(pkg.azureChannel || 'stable');
// Local test server only; the signature is still required.
const TEST_BASE = /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(process.env.AZURE_UPDATE_TEST_BASE || '') ? process.env.AZURE_UPDATE_TEST_BASE : '';
const API = TEST_BASE || 'https://api.github.com';
const HOSTS = new Set(['api.github.com', 'github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com', 'github-releases.githubusercontent.com', ...(TEST_BASE ? ['127.0.0.1'] : [])]);
const MANIFEST = 'azure-update.json';
// What the program is called now. A copy that was installed under the earlier name moves on to this one with its update.
const EXE = 'Infinity Studio.exe';
const MAX_ZIP = 900 * 1024 * 1024;
const CHECK_EVERY = 6 * 3600_000;
// For three days the person chooses when. After that a new version is put in place without asking.
const ASKED = TEST_BASE && Number(process.env.AZURE_UPDATE_TEST_WAIT) > 0 ? Number(process.env.AZURE_UPDATE_TEST_WAIT) : 3 * 86400_000;
/** What this computer was told of, and when. A still newer version does not begin the days again. */
function remember(told, current, version, now) {
  const kept = told && told.at > 0 && told.at <= now && compareVersions(told.version, current) > 0 ? told : null;
  return version ? { version, at: kept ? kept.at : now } : kept;
}

function parseVersion(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(String(v || '').trim());
  return m ? { parts: [+m[1], +m[2], +m[3]], pre: m[4] || '', text: `${m[1]}.${m[2]}.${m[3]}${m[4] ? '-' + m[4] : ''}` } : null;
}
function compareVersions(a, b) {
  const x = parseVersion(a), y = parseVersion(b);
  if (!x || !y) return 0;
  for (let i = 0; i < 3; i++) if (x.parts[i] !== y.parts[i]) return x.parts[i] - y.parts[i];
  if (x.pre === y.pre) return 0;
  if (!x.pre) return 1;
  if (!y.pre) return -1;
  return x.pre.localeCompare(y.pre, 'en', { numeric: true });
}
function verifyManifest(bytes, signature, publicKey = PUBLIC_KEY) {
  if (!publicKey) return false;
  try {
    const key = crypto.createPublicKey({ key: Buffer.from(publicKey, 'base64'), format: 'der', type: 'spki' });
    return crypto.verify(null, bytes, key, Buffer.from(String(signature).trim(), 'base64'));
  } catch { return false; }
}

class Updater {
  constructor({ send, quit, again }) {
    this.send = send; this.quit = quit; this.again = again || '';
    this.dir = path.join(app.getPath('userData'), 'updates');
    this.settingsFile = path.join(this.dir, 'settings.json');
    this.installDir = path.dirname(process.execPath);
    this.exeName = path.basename(process.execPath);
    this.settings = { told: null, lastCheck: 0 };
    this.state = { configured: Boolean(REPO && PUBLIC_KEY), current: app.getVersion(), channel: CHANNEL, status: 'idle', latest: null, progress: 0, error: '', notice: '' };
    this.timer = null; this.busy = null;
  }
  view() { return { ...this.state, until: this.state.latest && this.settings.told ? this.settings.told.at + ASKED : 0, lastCheck: this.settings.lastCheck, latest: this.state.latest && { version: this.state.latest.version, notes: this.state.latest.notes, date: this.state.latest.date, size: this.state.latest.size, page: this.state.latest.page } }; }
  set(patch) { Object.assign(this.state, patch); try { this.send(this.view()); } catch {} }
  async start() {
    await fsp.mkdir(this.dir, { recursive: true });
    try { Object.assign(this.settings, JSON.parse(await fsp.readFile(this.settingsFile, 'utf8'))); } catch {}
    this.settings.told = remember(this.settings.told, this.state.current, '', Date.now());
    await this.readLastResult();
    if (!this.state.configured || !(app.isPackaged || TEST_BASE)) return;
    const due = Math.max(30_000, this.settings.lastCheck + CHECK_EVERY - Date.now());
    this.timer = setTimeout(() => this.autoCheck(), TEST_BASE ? 3000 : due);
  }
  async autoCheck() {
    clearTimeout(this.timer);
    await this.check().catch(() => {});
    this.timer = setTimeout(() => this.autoCheck(), CHECK_EVERY);
  }
  async saveSettings() { await fsp.writeFile(this.settingsFile, JSON.stringify(this.settings)); }

  // What the helper left after the last update (shown once).
  async readLastResult() {
    const file = path.join(this.dir, 'result.json');
    let result; try { result = JSON.parse((await fsp.readFile(file, 'utf8')).replace(/^\uFEFF/, '')); } catch { return; }
    await fsp.rm(file, { force: true });
    if (result.ok && compareVersions(app.getVersion(), result.from) > 0) this.state.notice = `تم التحديث إلى الإصدار ${app.getVersion()}`;
    else if (!result.ok) this.state.error = 'لم يكتمل التحديث، وعدنا إلى الإصدار السابق: ' + String(result.error || '').slice(0, 200);
    for (const name of await fsp.readdir(this.dir).catch(() => [])) if (/^staged-|\.zip(\.part)?$/.test(name)) await fsp.rm(path.join(this.dir, name), { recursive: true, force: true }).catch(() => {});
  }

  async get(url, limit) {
    const u = new URL(url);
    if (!HOSTS.has(u.hostname) || (u.protocol !== 'https:' && !TEST_BASE)) throw Error('عنوان تحديث غير مسموح');
    const res = await net.fetch(url, { headers: { 'User-Agent': 'Infinity-Studio-Updater', Accept: url.includes('/repos/') ? 'application/vnd.github+json' : 'application/octet-stream' }, signal: AbortSignal.timeout(limit > 1e6 ? 30 * 60_000 : 20_000) });
    const final = new URL(res.url || url);
    if (!HOSTS.has(final.hostname)) throw Error('تحويل إلى عنوان غير مسموح');
    if (res.status === 403 || res.status === 429) throw Error('رفض GitHub الطلب مؤقتا (حد الطلبات). أعد المحاولة بعد قليل');
    if (!res.ok) throw Error(`استجاب GitHub بـ HTTP ${res.status}`);
    return res;
  }
  async text(url, limit) {
    const res = await this.get(url, limit);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > limit) throw Error('رد أكبر من المتوقع');
    return buf;
  }

  check() {
    if (this.busy) return this.busy;
    this.busy = (async () => {
      if (!this.state.configured) throw Error('التحديث التلقائي غير مهيأ في هذا الإصدار');
      if (['downloading', 'ready'].includes(this.state.status)) return this.view();
      this.set({ status: 'checking', error: '' });
      try {
        const list = JSON.parse((await this.text(`${API}/repos/${REPO}/releases?per_page=20`, 4e6)).toString('utf8'));
        const candidates = (Array.isArray(list) ? list : []).filter(r => !r.draft && parseVersion(r.tag_name) && compareVersions(r.tag_name, this.state.current) > 0)
          .sort((a, b) => compareVersions(b.tag_name, a.tag_name));
        let found = null;
        for (const release of candidates) {
          const assets = Array.isArray(release.assets) ? release.assets : [];
          const meta = assets.find(a => a.name === MANIFEST), sig = assets.find(a => a.name === MANIFEST + '.sig');
          if (!meta || !sig) continue;
          const bytes = await this.text(meta.browser_download_url, 64 * 1024);
          const signature = (await this.text(sig.browser_download_url, 4096)).toString('utf8');
          if (!verifyManifest(bytes, signature)) continue;            // unsigned or wrong key: ignore it
          const m = JSON.parse(bytes.toString('utf8'));
          const zip = assets.find(a => a.name === m.asset);
          if (!zip || m.channel !== CHANNEL || parseVersion(m.version)?.text !== parseVersion(release.tag_name)?.text) continue;
          if (!/^[a-f0-9]{64}$/.test(String(m.sha256)) || !(m.size > 0 && m.size <= MAX_ZIP) || zip.size !== m.size) continue;
          found = { version: parseVersion(m.version).text, notes: String(m.notes || '').slice(0, 6000), date: String(m.date || release.published_at || ''), size: m.size, sha256: m.sha256, asset: m.asset, url: zip.browser_download_url, page: String(release.html_url || '') };
          break;
        }
        this.settings.lastCheck = Date.now(); this.settings.told = remember(this.settings.told, this.state.current, found?.version || '', Date.now()); await this.saveSettings();
        this.set({ status: found ? 'available' : 'none', latest: found });
      } catch (error) {
        this.set({ status: 'error', error: String(error.message || error) });
      }
      return this.view();
    })().finally(() => { this.busy = null; });
    return this.busy;
  }

  nextExe(staged) { return [EXE, this.exeName].find(name => fs.existsSync(path.join(staged, name))) || ''; }
  async canWrite() {
    const probe = path.join(this.installDir, `.azure-update-${process.pid}.tmp`);
    try { await fsp.writeFile(probe, ''); await fsp.rm(probe); return true; } catch { return false; }
  }
  download() {
    if (this.busy) return this.busy;
    const latest = this.state.latest;
    if (this.state.status !== 'available' || !latest) return Promise.resolve(this.view());
    this.busy = (async () => {
      if (!app.isPackaged && !TEST_BASE) throw Error('يعمل التحديث في النسخة المبنية فقط');
      if (!(await this.canWrite())) { this.set({ status: 'error', error: 'تعذرت الكتابة في مجلد التطبيق. انقل التطبيق إلى مجلد آخر، مثل المستندات، أو نزل النسخة من صفحة الإصدار.' }); return this.view(); }
      this.set({ status: 'downloading', progress: 0, error: '' });
      const zip = path.join(this.dir, `${latest.version}.zip`), part = zip + '.part', staged = path.join(this.dir, 'staged-' + latest.version);
      try {
        for (const name of await fsp.readdir(this.dir)) if (/^staged-|\.zip(\.part)?$/.test(name)) await fsp.rm(path.join(this.dir, name), { recursive: true, force: true });
        const res = await this.get(latest.url, MAX_ZIP);
        const hash = crypto.createHash('sha256'), out = fs.createWriteStream(part);
        let got = 0, lastSent = 0;
        for await (const chunk of res.body) {
          got += chunk.length;
          if (got > latest.size) throw Error('حجم الملف أكبر من المذكور في الإصدار');
          hash.update(chunk);
          if (!out.write(chunk)) await new Promise(r => out.once('drain', r));
          if (Date.now() - lastSent > 250) { lastSent = Date.now(); this.set({ progress: got / latest.size }); }
        }
        await new Promise((resolve, reject) => out.end(err => err ? reject(err) : resolve()));
        if (got !== latest.size || hash.digest('hex') !== latest.sha256) throw Error('الملف المنزل لا يطابق التوقيع. ألغي التحديث');
        await fsp.rename(part, zip);
        this.set({ progress: 1, status: 'extracting' });
        await fsp.mkdir(staged, { recursive: true });
        // bsdtar refuses absolute paths and "..", so nothing lands outside the staging folder.
        const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
        await new Promise((resolve, reject) => execFile(tar, ['-xf', zip, '-C', staged], { windowsHide: true, timeout: 10 * 60_000 }, err => err ? reject(Error('فشل فك ضغط التحديث')) : resolve()));
        await fsp.rm(zip, { force: true });
        if (!this.nextExe(staged) || !fs.existsSync(path.join(staged, 'resources', 'app.asar'))) throw Error('ملف التحديث ناقص');
        this.staged = staged;
        this.set({ status: 'ready' });
      } catch (error) {
        await fsp.rm(part, { force: true }).catch(() => {});
        await fsp.rm(staged, { recursive: true, force: true }).catch(() => {});
        this.set({ status: 'available', progress: 0, error: String(error.message || error) });
      }
      return this.view();
    })().finally(() => { this.busy = null; });
    return this.busy;
  }

  async install() {
    await this.apply(true);
    setTimeout(() => this.quit(), 200);
    return this.view();
  }
  /** The app is being closed anyway: what is ready goes in, and the app stays closed. */
  async leave() { if (this.state.status === 'ready' && this.staged) await this.apply(false); }
  async apply(open) {
    if (this.state.status !== 'ready' || !this.staged) throw Error('التحديث غير جاهز');
    const script = path.join(this.dir, 'apply-update.ps1');
    await fsp.writeFile(script, '\uFEFF' + APPLY_SCRIPT, 'utf8');
    await fsp.rm(path.join(this.dir, 'result.json'), { force: true });
    await fsp.rm(path.join(this.dir, 'update.log'), { force: true });
    const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const config = path.join(this.dir, 'apply-args.json');
    await fsp.writeFile(config, JSON.stringify({ ProcessId: process.pid, Source: this.staged, Target: this.installDir, Exe: this.nextExe(this.staged), Old: this.exeName, Open: open, Again: open ? '' : this.again, Backup: path.join(this.dir, 'backup'), Log: path.join(this.dir, 'update.log'), From: this.state.current }), 'utf8');
    // PowerShell started "detached" (no console) exits at once without running anything, and an
    // attached child is killed with the app. "start" gives it its own hidden console instead.
    // Paths go through the JSON file, so only one quoted path is on this command line.
    const cmd = process.env.ComSpec || path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'cmd.exe');
    const child = spawn(cmd, [`/d /c start "" /min "${ps}" -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File "${script}" -Config "${config}"`], { detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true });
    child.on('error', () => {});
    child.unref();
    // Quit only once the helper is really running and waiting for us; otherwise stay open.
    const log = path.join(this.dir, 'update.log'), mark = `waiting for ${process.pid}`;
    let started = false;
    for (let i = 0; i < 60 && !started; i++) {
      await new Promise(r => setTimeout(r, 250));
      started = (await fsp.readFile(log, 'utf8').catch(() => '')).includes(mark);
    }
    if (!started) throw Error('لم تعمل أداة التثبيت. أعد المحاولة، أو نزل النسخة من صفحة الإصدار.');
    this.set({ status: 'installing' });
  }
}

const APPLY_SCRIPT = String.raw`param([string]$Config)
$ErrorActionPreference = 'Stop'
$c = Get-Content -LiteralPath $Config -Raw -Encoding UTF8 | ConvertFrom-Json
$ProcessId = [int]$c.ProcessId; $Source = $c.Source; $Target = $c.Target; $Exe = $c.Exe; $Backup = $c.Backup; $Log = $c.Log; $From = $c.From; $Old = $c.Old
$result = Join-Path (Split-Path -LiteralPath $Log) 'result.json'
function Write-Log($m) { Add-Content -LiteralPath $Log -Value ((Get-Date).ToString('s') + ' ' + $m) -Encoding UTF8 }
function Copy-Tree($from, $to) { & robocopy $from $to /E /R:5 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null; return $LASTEXITCODE }
$ok = $false; $err = ''; $Open = $Old
try {
  Write-Log "update from $From : waiting for $ProcessId"
  try { Wait-Process -Id $ProcessId -Timeout 120 -ErrorAction Stop } catch {}
  # Child processes of this install (GPU, renderer, ffmpeg) may need a moment to exit.
  $busy = $null
  for ($i = 0; $i -lt 120; $i++) {
    $busy = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($Target + '\', [StringComparison]::OrdinalIgnoreCase) }
    if (-not $busy) { break }
    Start-Sleep -Milliseconds 500
  }
  if ($busy) { throw 'التطبيق ما زال مفتوحا' }
  if (Test-Path -LiteralPath $Backup) { Remove-Item -LiteralPath $Backup -Recurse -Force }
  Write-Log 'backup'
  if ((Copy-Tree $Target $Backup) -ge 8) { throw 'فشل إنشاء النسخة الاحتياطية' }
  Write-Log 'copy'
  if ((Copy-Tree $Source $Target) -ge 8) {
    Write-Log 'copy failed, restoring backup'
    Copy-Tree $Backup $Target | Out-Null
    throw 'فشل نسخ الملفات الجديدة'
  }
  # The program has a new name: the file under the earlier one goes, unless the update brings it too.
  if ($Old -ne $Exe -and -not (Test-Path -LiteralPath (Join-Path $Source $Old))) { Remove-Item -LiteralPath (Join-Path $Target $Old) -Force -ErrorAction SilentlyContinue }
  $Open = $Exe
  Remove-Item -LiteralPath $Source -Recurse -Force -ErrorAction SilentlyContinue
  $ok = $true
  Write-Log 'done'
} catch { $err = [string]$_; Write-Log ('error: ' + $err) }
@{ ok = $ok; from = $From; error = $err } | ConvertTo-Json -Compress | Set-Content -LiteralPath $result -Encoding UTF8
$program = Join-Path $Target $Open
if ($c.Open) { Start-Process -FilePath $program } elseif ($c.Again) { Start-Process -FilePath $program -ArgumentList $c.Again }
`;

module.exports = { Updater, remember, ASKED, compareVersions, parseVersion, verifyManifest, APPLY_SCRIPT };
