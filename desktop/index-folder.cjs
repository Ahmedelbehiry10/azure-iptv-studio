'use strict';
/** Where the library index lives. A copy of the app that was unzipped somewhere keeps it in its own folder,
 *  `Azure-Index`; an installed one keeps it with the rest of the data, because an update empties its folder.
 *  The data folder keeps a second copy, so a newer app in a new folder carries on from there. */
const fs = require('node:fs'), path = require('node:path');
const FOLDER = 'Azure-Index', POINTER = 'index-home.json', MAIN = 'library-works-v1.sqlite';
const FILES = [MAIN, 'discovery-v1.sqlite', 'catalog-ratings-v1.sqlite', 'library-metadata-v1.sqlite', 'catalog-v44.sqlite'];
// The slow ones to make again. The others are lists that are downloaded in a minute.
const KEPT = [MAIN, 'discovery-v1.sqlite'];

const age = file => { let at = 0; for (const f of [file, file + '-wal']) try { at = Math.max(at, fs.statSync(f).mtimeMs); } catch {} return at; };
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
/** The folder of the app itself, when it is one that belongs to the person and stays. */
function ownFolder({ exe, packaged, env = process.env }) {
  if (!packaged) return '';
  // The one-file edition unpacks itself into a temporary folder: its own folder is where that file stands.
  if (env.PORTABLE_EXECUTABLE_DIR) return env.PORTABLE_EXECUTABLE_DIR;
  const dir = path.dirname(exe);
  try { if (fs.readdirSync(dir).some(n => /^uninstall .*\.exe$/i.test(n))) return ''; } catch { return ''; }
  return dir;
}
/** Copies a database with its unfinished writes, under other names until all of it is there. */
function copyDatabase(from, to) {
  const parts = ['-wal', ''].filter(end => fs.existsSync(from + end));
  try {
    for (const end of parts) fs.copyFileSync(from + end, to + '.new' + end);
    for (const end of ['-wal', '-shm']) fs.rmSync(to + end, { force: true });
    for (const end of parts) fs.renameSync(to + '.new' + end, to + end);
  } finally { for (const end of ['-wal', '']) fs.rmSync(to + '.new' + end, { force: true }); }
}
/** Gives the folder to use, filled from the newest index there is. Any trouble means the data folder, as before. */
function indexFolder({ exe, packaged, data, env = process.env, room = dir => { const s = fs.statfsSync(dir); return s.bavail * s.bsize; } }) {
  const own = ownFolder({ exe, packaged, env }); if (!own) return data;
  const dir = path.join(own, FOLDER), pointer = path.join(data, POINTER);
  try {
    fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(data, { recursive: true });
    const probe = path.join(dir, '.write'); fs.writeFileSync(probe, ''); fs.rmSync(probe);
    let before = ''; try { before = String(JSON.parse(fs.readFileSync(pointer, 'utf8')).dir || ''); } catch {}
    const places = [data, before].filter(p => p && !same(p, dir) && fs.existsSync(p)), jobs = [];
    for (const name of FILES) {
      if (fs.existsSync(path.join(dir, name))) continue;
      const from = places.map(p => path.join(p, name)).filter(f => fs.existsSync(f)).sort((a, b) => age(b) - age(a))[0];
      if (from) jobs.push([from, path.join(dir, name)]);
    }
    const need = jobs.reduce((n, [from]) => n + ['', '-wal'].reduce((m, end) => { try { return m + fs.statSync(from + end).size; } catch { return m; } }, 0), 0);
    if (need && room(dir) < need + 200 * 1024 * 1024) return data;
    for (const [from, to] of jobs) copyDatabase(from, to);
    fs.writeFileSync(pointer, JSON.stringify({ dir }));
    return dir;
  } catch (error) { console.warn('[AZURE] The index stays in the data folder:', error.message); return data; }
}
/** After the databases are closed: refreshes the second copy, so deleting the app's folder loses nothing slow. */
function keepCopy(dir, data) {
  if (!dir || !data || same(dir, data)) return 0;
  let done = 0;
  for (const name of KEPT) try {
    const from = path.join(dir, name), to = path.join(data, name);
    if (!fs.existsSync(from) || age(from) <= age(to)) continue;
    copyDatabase(from, to); done++;
  } catch (error) { console.warn('[AZURE] Could not refresh the index copy:', error.message); }
  return done;
}
module.exports = { FILES, FOLDER, POINTER, indexFolder, ownFolder, copyDatabase, keepCopy };
