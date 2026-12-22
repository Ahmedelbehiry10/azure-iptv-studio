'use strict';
// Keeps yt-dlp current without touching the copy shipped in the package.
// A copy of the newest yt-dlp updates itself in a staging folder (yt-dlp checks the SHA-256 published with its own
// stable release), must answer --version, and only then becomes the copy that downloads use. The previous one stays as a fallback.
const fs = require('node:fs/promises');
const path = require('node:path');
const { execFile } = require('node:child_process');
const EVERY = 3 * 24 * 3600_000;
const VERSION = /^\d{4}\.\d{2}\.\d{2}(?:\.\d+)?$/;

const newer = (a, b) => a.localeCompare(b, 'en', { numeric: true }) > 0;
function runTool(file, args, timeout = 120000) {
  return new Promise((resolve, reject) => execFile(file, args, { windowsHide: true, timeout, maxBuffer: 1e6 }, (error, out, err) => error ? reject(Error(String(err || error.message).trim().split(/\r?\n/).pop().slice(0, 240))) : resolve(String(out).trim())));
}

class YtdlpUpdater {
  constructor({ dir, bundled, run = runTool, notify = () => {} }) {
    this.dir = dir; this.bundled = bundled; this.run = run; this.notify = notify;
    this.saved = {}; this.loaded = null; this.busy = null; this.timer = null; this.state = { version: '', checked: 0, status: 'idle', error: '' };
  }
  load() {
    return this.loaded ??= (async () => {
      try { this.saved = JSON.parse(await fs.readFile(path.join(this.dir, 'state.json'), 'utf8')) || {}; } catch { this.saved = {}; }
      const base = await this.bundled(); let own = '';
      if (base) own = await this.run(base, ['--version'], 30000).catch(() => '');
      this.bundledFile = base; this.bundledVersion = VERSION.test(own) ? own : '';
      const file = this.savedFile();
      const usable = file && await fs.stat(file).then(s => s.isFile() && s.size > 0, () => false) && (!this.bundledVersion || newer(this.saved.version, this.bundledVersion));
      if (!usable) this.saved = { checked: Number(this.saved.checked) || 0 };
      this.state.version = this.saved.version || this.bundledVersion; this.state.checked = Number(this.saved.checked) || 0;
    })();
  }
  savedFile() { return VERSION.test(this.saved.version || '') ? path.join(this.dir, `yt-dlp-${this.saved.version}.exe`) : null; }
  // What a download should run now.
  async file() {
    await this.load(); const own = this.savedFile();
    if (own && await fs.stat(own).then(s => s.isFile(), () => false)) return own;
    return this.bundledFile;
  }
  view() { return { ...this.state }; }
  set(patch) { Object.assign(this.state, patch); this.notify(this.view()); }
  check() {
    return this.busy ??= this.update().finally(() => { this.busy = null; });
  }
  async update() {
    await this.load();
    const current = await this.file(); if (!current) return this.view();
    this.set({ status: 'checking', error: '' });
    const stage = path.join(this.dir, 'staging'), next = path.join(stage, 'yt-dlp.exe');
    try {
      await fs.rm(stage, { recursive: true, force: true }); await fs.mkdir(stage, { recursive: true });
      await fs.copyFile(current, next);
      await this.run(next, ['--ignore-config', '--update-to', 'stable'], 180000);
      const version = await this.run(next, ['--version'], 30000);
      if (!VERSION.test(version)) throw Error('نسخة yt-dlp الجديدة لم تعمل');
      const before = this.state.version;
      if (!before || newer(version, before)) {
        await fs.rename(next, path.join(this.dir, `yt-dlp-${version}.exe`));
        this.saved.version = version;
        // Keep the new copy and the one before it.
        for (const name of await fs.readdir(this.dir)) if (/^yt-dlp-.+\.exe$/.test(name) && name !== `yt-dlp-${version}.exe` && name !== `yt-dlp-${before}.exe`) await fs.rm(path.join(this.dir, name), { force: true }).catch(() => {});
      }
      this.saved.checked = Date.now();
      await fs.writeFile(path.join(this.dir, 'state.json'), JSON.stringify(this.saved));
      this.set({ status: 'idle', version: this.saved.version || this.bundledVersion, checked: this.saved.checked });
    } catch (error) { this.set({ status: 'error', error: String(error.message).slice(0, 240) }); }
    finally { await fs.rm(stage, { recursive: true, force: true }).catch(() => {}); }
    return this.view();
  }
  async start(firstDelay = 60000) {
    await this.load();
    const next = async () => { if (Date.now() - this.state.checked >= EVERY) await this.check(); this.timer = setTimeout(next, 6 * 3600_000); this.timer.unref?.(); };
    this.timer = setTimeout(next, firstDelay); this.timer.unref?.();
  }
  stop() { clearTimeout(this.timer); }
}
module.exports = { YtdlpUpdater };
