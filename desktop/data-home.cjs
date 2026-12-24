'use strict';
/** One folder for everything personal: subscriptions, keys, settings, history and the index of the library. It stands in
 *  the person's own folder on C:, outside the app and outside AppData, so every version of the app reads the same one.
 *  `App` is what Electron keeps, with the lock that opens the keys; `Library` is the rest. They only work together. */
const fs = require('node:fs'), path = require('node:path');
const { FILES: INDEX, copyDatabase } = require('./index-folder.cjs');
// One earlier version kept the index beside the app, and noted where.
const FOLDER = 'Azure-Index', POINTER = 'index-home.json';
const NAME = 'Infinity Studio Data', NOTE = 'infinity-data.json', MINUTE = 60000;
// The folder of the time when the app was called Azure IPTV Studio. It is laid out in the same way.
const BEFORE = 'Azure IPTV Data', BEFORE_NOTE = 'azure-data.json';
const USER = ['Local State', 'Preferences', 'azure-ui-state-v1.json', 'azure-watch-progress-v1.json', 'nova-desktop.json', 'download-queue.json', 'Local Storage', 'IndexedDB', 'yt-dlp', 'updates/settings.json'];
// Made again when needed, or only good where they were.
const LEFT = new Set(['LOCK', 'airplay-venv', POINTER, 'restore-pending', 'restore-ready.json', 'before-restore', 'backup-pending', ...INDEX.flatMap(n => ['', '-wal', '-shm'].map(end => n + end))]);

const age = file => { let at = 0; for (const f of [file, file + '-wal']) try { at = Math.max(at, fs.statSync(f).mtimeMs); } catch {} return at; };
const weight = p => { try { const s = fs.statSync(p); return s.isDirectory() ? fs.readdirSync(p).reduce((n, f) => n + weight(path.join(p, f)), 0) : s.size; } catch { return 0; } };
const problem = (code, message) => Object.assign(Error(message), { code });
/** The app holds this file while it runs: others may read it, and asking to write is refused. */
function running(user) { try { fs.closeSync(fs.openSync(path.join(user, 'lockfile'), 'r+')); return false; } catch (error) { return error.code !== 'ENOENT'; } }

/** Where earlier versions kept things, the latest first. */
function earlier({ home, appData }) {
  const old = path.join(appData, 'NOVA IPTV Studio'), last = path.join(home, BEFORE);
  let sound = true; try { sound = JSON.parse(fs.readFileSync(path.join(last, BEFORE_NOTE), 'utf8')).checked !== false; } catch {}
  return [...(sound ? [{ user: path.join(last, 'App'), data: path.join(last, 'Library') }] : []), { user: path.join(appData, 'Azure IPTV Studio Preview'), data: path.join(home, '.nova-iptv-preview') }, { user: fs.existsSync(old) ? old : path.join(appData, 'Azure IPTV Studio'), data: path.join(home, '.nova-iptv') }]
    .find(p => ['local.key', 'local.key.protected', 'profiles.enc.json'].some(n => fs.existsSync(path.join(p.data, n)))) || null;
}
const note = root => { try { return JSON.parse(fs.readFileSync(path.join(root, NOTE), 'utf8')); } catch { return null; } };
/** The latest change to what was copied from there. */
const touched = from => Math.max(0, ...USER.map(n => path.join(from.user, n)).concat((() => { try { return fs.readdirSync(from.data).map(n => path.join(from.data, n)); } catch { return []; } })()).map(f => { try { const s = fs.statSync(f); return s.isFile() ? s.mtimeMs : 0; } catch { return 0; } }));
/** Gives the folder to use. The first time, what earlier versions kept is copied into it; the originals stay as they are. */
function dataHome({ home, appData, exe = '', room = dir => { const s = fs.statfsSync(dir); return s.bavail * s.bsize; }, busy = running, clock = Date.now }) {
  const root = path.join(home, NAME), at = dir => ({ root: dir, user: path.join(dir, 'App'), data: path.join(dir, 'Library') });
  const here = note(root), old = 'فيه نسخة قديمة من التطبيق شغالة (ممكن تكون جنب الساعة). اقفلها وافتح النسخة دي تاني علشان ننقل بياناتك.';
  // Copied but not opened yet, and the earlier app was used since: the copy is made anew, so that nothing is left behind.
  const waiting = here?.checked === false && here.from && fs.existsSync(here.from.data);
  if (waiting && busy(here.from.user)) throw problem('running', old);
  if (here?.again || waiting && touched(here.from) > here.at && !busy(at(root).user)) fs.rmSync(root, { recursive: true, force: true }); else if (here) return at(root);
  if (fs.existsSync(root) && fs.readdirSync(root).length) throw problem('taken', 'الفولدر ' + root + ' فيه ملفات مش بتاعة Infinity Studio. انقلها وافتح التطبيق تاني.');
  const from = earlier({ home, appData });
  if (from && busy(from.user)) throw problem('running', old);
  const temp = root + '.new', next = at(temp);
  try { fs.mkdirSync(temp); } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    if (clock() - fs.statSync(temp).mtimeMs < 2 * MINUTE) throw problem('moving', 'بننقل بياناتك دلوقتي. افتح التطبيق تاني بعد دقيقة.');
    fs.rmSync(temp, { recursive: true, force: true }); fs.mkdirSync(temp);
  }
  try {
    fs.mkdirSync(next.user); fs.mkdirSync(next.data);
    if (from) {
      const jobs = [], bases = [];
      for (const n of USER) if (fs.existsSync(path.join(from.user, n))) jobs.push([path.join(from.user, n), path.join(next.user, n)]);
      for (const n of fs.readdirSync(from.data)) if (!LEFT.has(n) && !/\.(?:tmp|new)$/.test(n)) jobs.push([path.join(from.data, n), path.join(next.data, n)]);
      let beside = ''; try { beside = String(JSON.parse(fs.readFileSync(path.join(from.data, POINTER), 'utf8')).dir || ''); } catch {}
      const places = from.user.startsWith(path.join(home, BEFORE) + path.sep) ? [from.data] : [from.data, beside, exe && path.join(path.dirname(exe), FOLDER)].filter(p => p && fs.existsSync(p));
      for (const n of INDEX) { const best = places.map(p => path.join(p, n)).filter(f => fs.existsSync(f)).sort((a, b) => age(b) - age(a))[0]; if (best) bases.push([best, path.join(next.data, n)]); }
      const need = jobs.reduce((n, [f]) => n + weight(f), 0) + bases.reduce((n, [f]) => n + weight(f) + weight(f + '-wal'), 0);
      if (room(home) < need + 200 * 1024 * 1024) throw problem('space', 'محتاجين ' + Math.ceil(need / 1e6 + 200) + ' ميجا فاضية على ' + path.parse(home).root + ' علشان ننقل بياناتك.');
      for (const [a, b] of jobs) fs.cpSync(a, b, { recursive: true, filter: src => path.basename(src) !== 'LOCK' });
      for (const [a, b] of bases) copyDatabase(a, b);
    }
    // `checked` turns true once the keys were opened from here.
    fs.writeFileSync(path.join(temp, NOTE), JSON.stringify({ about: 'Infinity Studio: كل بياناتك. متمسحش الفولدر ده.', at: clock(), checked: !from, ...(from ? { from } : {}) }));
    if (fs.existsSync(root)) fs.rmdirSync(root);
    fs.renameSync(temp, root);
  } catch (error) { fs.rmSync(temp, { recursive: true, force: true }); throw error; }
  return at(root);
}
/** The keys opened: this folder is good. */
function settled(root) { const n = note(root); if (n && !n.checked) fs.writeFileSync(path.join(root, NOTE), JSON.stringify({ ...n, checked: true })); }
/** A copy whose keys never opened is made anew at the next start, when nothing holds it open. The originals were not touched. */
function takeBack(root) { const n = note(root); if (n?.checked !== false) return false; fs.writeFileSync(path.join(root, NOTE), JSON.stringify({ ...n, again: true })); return true; }
/** Where this folder was copied from. */
const origin = root => note(root)?.from || null;
module.exports = { NAME, origin, dataHome, settled, takeBack };
