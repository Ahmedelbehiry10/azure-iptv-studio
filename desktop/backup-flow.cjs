'use strict';
/** What goes into a backup, and how one takes the place of what is here. A restore is prepared beside the present
 *  files and swapped in at the next start, before anything is open; if a swap fails, everything goes back. */
const fs = require('node:fs'), path = require('node:path');
const { FILES: INDEX } = require('./index-folder.cjs');
const CACHES = ['title-aliases-v1.json', 'stories-v1.json', 'public-metadata-v1.json', 'cast-photos-v3.json', 'actor-names-v1.json', 'title-art-v1.json', 'episode-index-v1.json', 'sports-v1.json', 'sports-tables-v1.json'];
const STATE = 'azure-ui-state-v1.json', WATCHED = 'azure-watch-progress-v1.json', CHOICES = ['assistant-v1.json', 'sports-interests-v1.json', 'sports-reminders-v1.json', 'televisions-v1.json'];
const PRIVATE = ['profiles.enc.json', 'ratings.enc.json', 'assistant-keys.enc.json', 'speech.enc.json', 'party-cloud.json'];
const READY = 'restore-ready.json', STAGE = 'restore-pending', BEFORE = 'before-restore';
/** Without the subscriptions only choices are kept: favourites, lists and history belong to a subscription. */
const plainKey = key => ['nova.studio.settings', 'nova.player.autoFallback', 'azure.library.layout', 'azure.settings.mode', 'azure.talk.aloud', 'infinity.talk.place', 'azure.identity.migrated.v1', 'azure.sports.quality', 'infinity.party.name', 'infinity.party.sound', 'infinity.party.view'].includes(key) || /^azure\.(layout\.|voiceLanguage\.v|queue\.autoplay\.v|player\.sidebarPinned\.v|nav\.v)/.test(key);

function allowed({ user, data, index }) {
  const map = new Map();
  for (const n of [STATE, WATCHED]) map.set('user/' + n, { to: path.join(user, n), json: true });
  for (const n of [...CHOICES, ...CACHES]) map.set('data/' + n, { to: path.join(data, n), json: true });
  for (const n of INDEX) map.set('index/' + n, { to: path.join(index, n), db: true });
  return map;
}
async function save({ file, password, subscriptions, keys, dirs, privateParts, version, onProgress = () => {}, signal }) {
  const { writeBackup, copyLive } = await import('./backup.mjs');
  const parts = [], temp = path.join(dirs.index, 'backup-pending'), read = f => { try { return fs.readFileSync(f); } catch { return null; } };
  const add = (name, data) => { if (data?.length) parts.push({ name, data }); };
  fs.rmSync(temp, { recursive: true, force: true });
  try {
    let state = {}; try { state = JSON.parse(read(path.join(dirs.user, STATE)) || '{}'); } catch {}
    if (!subscriptions) state = Object.fromEntries(Object.entries(state).filter(([k]) => plainKey(k)));
    add('user/' + STATE, Buffer.from(JSON.stringify(state)));
    for (const n of CHOICES) add('data/' + n, read(path.join(dirs.data, n)));
    const secret = await privateParts.read({ subscriptions, keys });
    if (Object.keys(secret).length) add('private.json', Buffer.from(JSON.stringify(secret)));
    if (subscriptions) {
      add('user/' + WATCHED, read(path.join(dirs.user, WATCHED)));
      for (const n of CACHES) add('data/' + n, read(path.join(dirs.data, n)));
      fs.mkdirSync(temp, { recursive: true });
      for (const n of INDEX) {
        if (signal?.aborted) throw Object.assign(Error('cancelled'), { name: 'AbortError' });
        const from = path.join(dirs.index, n); if (!fs.existsSync(from)) continue;
        await copyLive(from, path.join(temp, n)); parts.push({ name: 'index/' + n, path: path.join(temp, n) });
      }
    }
    const summary = { app: 'Infinity Studio', version, at: Date.now(), subscriptions: secret.profiles?.map(p => String(p.name || '').slice(0, 80)) || [], keys: keys ? Object.entries({ TMDb: secret.ratings?.tmdbKey, OMDb: secret.ratings?.omdbKey, Gemini: secret.assistant?.gemini, Claude: secret.assistant?.claude, OpenAI: secret.openai, Cloudflare: secret.party }).filter(([, v]) => v).map(([n]) => n) : [], index: parts.some(p => p.name.startsWith('index/')) };
    return { ...await writeBackup({ file, password, summary, parts, onProgress, signal }), summary };
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
}
const stages = ({ data, index }) => [path.join(data, STAGE), path.join(index, STAGE)];
function clear(dirs) { fs.rmSync(path.join(dirs.data, READY), { force: true }); for (const d of stages(dirs)) fs.rmSync(d, { recursive: true, force: true }); }
/** Unlocks everything beside the present files and checks it. Nothing in use has changed when this returns. */
async function prepare({ file, password, dirs, privateParts, onProgress, signal }) {
  const { openBackup, soundDatabase, partPath } = await import('./backup.mjs');
  const backup = await openBackup({ file, password }), map = allowed(dirs), [small, big] = stages(dirs), got = [];
  clear(dirs); for (const d of [small, big]) fs.mkdirSync(d, { recursive: true });
  try {
    const kept = await backup.extract((name, size) => {
      if (name === 'private.json') return 'memory';
      const spot = map.get(name); if (!spot || got.some(g => g.name === name)) return null;
      if (spot.json && size > 64 * 1024 * 1024) return null;
      const at = partPath(spot.db ? big : small, name); got.push({ name, at, ...spot }); return at;
    }, { onProgress, signal });
    for (const g of got) {
      if (g.json) { const v = JSON.parse(fs.readFileSync(g.at, 'utf8')); if (!v || typeof v !== 'object') throw Error('bad part'); }
      else if (!await soundDatabase(g.at)) throw Error('bad part');
    }
    const secret = kept['private.json'] ? JSON.parse(kept['private.json']) : {}, whole = Array.isArray(secret.profiles);
    await privateParts.seal(secret, small);
    // A copy of the choices alone leaves the present favourites and lists where they are.
    const state = got.find(g => g.name === 'user/' + STATE);
    if (state && !whole) { let now = {}; try { now = JSON.parse(fs.readFileSync(state.to, 'utf8')); } catch {} fs.writeFileSync(state.at, JSON.stringify({ ...now, ...JSON.parse(fs.readFileSync(state.at, 'utf8')) })); }
    fs.writeFileSync(path.join(dirs.data, READY), JSON.stringify({ index: dirs.index, whole, names: got.map(g => g.name) }));
    return backup.summary;
  } catch (error) { clear(dirs); throw error.reason || ['AbortError', 'ENOSPC'].includes(error.name) || error.code === 'ENOSPC' ? error : Object.assign(Error('الملف تالف'), { reason: 'damaged' }); }
}
/** At the start of the app. Says whether a restore took place: 'whole' when it replaces the lists as well, or 'choices'. */
function apply(dirs) {
  const flag = path.join(dirs.data, READY); let plan;
  try { plan = JSON.parse(fs.readFileSync(flag, 'utf8')); } catch { return false; }
  // Only one try: a restore that cannot be finished must not stand in the way of every start.
  fs.rmSync(flag, { force: true });
  const map = allowed(dirs), [small, big] = stages(dirs), old = path.join(dirs.data, BEFORE), moves = [], undo = [];
  const stage = path.resolve(String(plan.index || '')) === path.resolve(dirs.index) ? big : path.join(String(plan.index || ''), STAGE);
  for (const name of plan.names || []) { const spot = map.get(name); if (spot) moves.push({ from: path.join(spot.db ? stage : small, name.replace('/', '__')), to: spot.to, db: spot.db }); }
  for (const name of PRIVATE) if (fs.existsSync(path.join(small, name))) moves.push({ from: path.join(small, name), to: path.join(dirs.data, name) });
  try {
    fs.rmSync(old, { recursive: true, force: true }); fs.mkdirSync(old, { recursive: true });
    for (const m of moves) for (const end of m.db ? ['', '-wal', '-shm'] : ['']) {
      if (fs.existsSync(m.to + end)) { const aside = m.db ? m.to + end + '.before' : path.join(old, path.basename(m.to)); move(m.to + end, aside); undo.push([aside, m.to + end]); }
      if (!end) { move(m.from, m.to); undo.push([null, m.to]); }
    }
    for (const [aside] of undo) if (aside?.endsWith('.before')) fs.rmSync(aside, { force: true });
    return plan.whole ? 'whole' : 'choices';
  } catch (error) {
    console.error('[AZURE] Restore failed, keeping what was here:', error.message);
    for (const [aside, at] of undo.reverse()) try { if (aside) move(aside, at); else fs.rmSync(at, { force: true }); } catch {}
    return false;
  } finally { for (const d of [small, big, stage]) try { if (path.basename(d) === STAGE) fs.rmSync(d, { recursive: true, force: true }); } catch {} }
}
/** A move that also works from one drive to another. */
function move(from, to) {
  try { fs.renameSync(from, to); } catch (error) { if (error.code !== 'EXDEV') throw error; fs.copyFileSync(from, to); fs.rmSync(from); }
}
module.exports = { save, prepare, apply, clear, plainKey };
