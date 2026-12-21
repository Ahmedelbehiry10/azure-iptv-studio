// Azure 6.5.6 — TV guide (Xtream short EPG through /api/epg/batch).
//  • "Now" line with progress on live channel cards (only cards that are on screen are asked for).
//  • A strip under the video: what is on now, how far along it is, and what is next.
//  • A guide window: a timeline of the channels on the page for the next hours.
import { nowAndNext, epgClock, normalizeEpgEntries } from '/shared/nova-epg.js';

const $ = (s, root = document) => root.querySelector(s);
const make = (tag, props = {}, text = '') => { const el = Object.assign(document.createElement(tag), props); if (text) el.textContent = text; return el; };
const WORDS = {
  ar: { now: 'الآن', next: 'التالي', guide: 'دليل البرامج', close: 'إغلاق', empty: 'مفيش دليل برامج للقنوات دي من مزوّد الخدمة', loading: 'جاري تحميل دليل البرامج…', unsupported: 'دليل البرامج محتاج اشتراك Xtream، أو رابط XMLTV في بيانات اشتراك الـ M3U (من «الاشتراكات» ← تعديل)', left: 'باقي', min: 'د', hint: 'اضغط على اسم القناة عشان تشغّلها', archive: 'البرامج اللي فاتت', noArchive: 'مفيش برامج متسجلة للقناة دي عند مزوّد الخدمة', today: 'النهارده', yesterday: 'امبارح', recorded: 'مسجّل', backLive: 'رجوع للبث المباشر' },
  en: { now: 'Now', next: 'Next', guide: 'TV guide', close: 'Close', empty: 'The provider has no guide for these channels', loading: 'Loading the TV guide…', unsupported: 'The TV guide needs an Xtream subscription, or an XMLTV link in the M3U subscription (Subscriptions → Edit)', left: 'left', min: 'min', hint: 'Click a channel name to play it', archive: 'Catch-up', noArchive: 'The provider has no recordings for this channel', today: 'Today', yesterday: 'Yesterday', recorded: 'Recorded', backLive: 'Back to live' }
};
const w = key => (WORDS[$('#interfaceLanguage')?.value] || WORDS.ar)[key] ?? WORDS.en[key];
const activeProfile = () => localStorage.getItem('nova.activeProfile') || '';
const currentView = () => document.querySelector('.nav-item.active[data-view]')?.dataset.view || '';
const clock = ms => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(ms);

// ---- Data: batched, cached per profile + channel ----
const TTL = 5 * 60_000, cache = new Map(), guideError = new Map(), noArchive = new Set();   // noArchive: profiles without catch-up (M3U)
// Asked again after a minute, so adding an XMLTV link to a subscription takes effect without a restart.
const unsupported = { seen: new Map(), add(p) { this.seen.set(p, Date.now()); }, has(p) { const t = this.seen.get(p); return t != null && Date.now() - t < 60_000; } };
let queue = new Map(), timer = null;                 // profile -> Set(ids)
const waiters = new Map();                           // key -> [resolve]
const keyOf = (profile, id) => profile + '\u0000' + id;
function fresh(profile, id) { const hit = cache.get(keyOf(profile, id)); return hit && Date.now() - hit.at < TTL ? hit : null; }
function load(profile, id, { refresh = false } = {}) {
  id = String(id);
  if (!profile || profile === 'offline' || unsupported.has(profile)) return Promise.resolve(null);
  const hit = !refresh && fresh(profile, id);
  if (hit) return Promise.resolve(hit.listings);
  return new Promise(resolve => {
    const k = keyOf(profile, id);
    (waiters.get(k) || waiters.set(k, []).get(k)).push(resolve);
    if (!queue.has(profile)) queue.set(profile, new Map());
    queue.get(profile).set(id, queue.get(profile).get(id) || refresh);
    clearTimeout(timer); timer = setTimeout(flush, 120);
  });
}
async function flush() {
  const batches = queue; queue = new Map();
  for (const [profile, ids] of batches) {
    const list = [...ids.keys()];
    for (let i = 0; i < list.length; i += 30) {
      const part = list.slice(i, i + 30), refresh = part.some(id => ids.get(id));
      let channels = [];
      try {
        const res = await fetch('/api/epg/batch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile, ids: part, refresh }) });
        const data = await res.json();
        if (data.supported === false) unsupported.add(profile);
        if (data.error) guideError.set(profile, String(data.error)); else guideError.delete(profile);
        if (data.archive === false) noArchive.add(profile);
        channels = Array.isArray(data.channels) ? data.channels : [];
      } catch { /* network trouble: answer with nothing, try again later */ }
      for (const id of part) {
        const row = channels.find(c => String(c.id) === id);
        const listings = row && !row.unavailable ? row.listings : null;
        if (listings) cache.set(keyOf(profile, id), { at: Date.now(), listings });
        const k = keyOf(profile, id);
        for (const done of waiters.get(k) || []) done(listings);
        waiters.delete(k);
      }
    }
  }
}
function progressOf(p, now = Date.now()) {
  if (!p || p.startMs == null || p.endMs == null || p.endMs <= p.startMs) return null;
  return Math.max(0, Math.min(100, ((now - p.startMs) / (p.endMs - p.startMs)) * 100));
}
const range = p => p?.startMs != null && p?.endMs != null ? `${clock(p.startMs)}–${clock(p.endMs)}` : epgClock(p);

// ---- Live cards ----
const seen = new WeakSet();
const cardObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    cardObserver.unobserve(entry.target);
    fillCard(entry.target);
  }
}, { rootMargin: '300px 0px' });
async function fillCard(card) {
  const profile = activeProfile(), id = card.dataset.id;
  const listings = await load(profile, id);
  if (!listings || !card.isConnected || profile !== activeProfile()) return;
  const { current, isLiveNow } = nowAndNext(listings);
  const meta = $('.media-meta', card);
  if (!current || !meta) return;
  $('.azure-epg-line', meta)?.remove();
  const pct = isLiveNow ? progressOf(current) : null;
  const line = make('div', { className: 'azure-epg-line' });
  line.title = current.title + (current.description ? '\n' + current.description : '');
  line.append(make('span', { className: 'azure-epg-title' }, (isLiveNow ? w('now') + ': ' : '') + current.title), make('span', { className: 'azure-epg-time' }, range(current)));
  if (pct != null) { const bar = make('i', { className: 'azure-epg-bar' }); bar.style.setProperty('--p', pct.toFixed(1) + '%'); line.append(bar); }
  meta.append(line);
}
function scanCards() {
  if (currentView() !== 'live') return;
  for (const card of document.querySelectorAll('#mainView .media-card[data-type="live"]')) {
    if (seen.has(card)) continue;
    seen.add(card); cardObserver.observe(card);
  }
  installGuideButton();
}
// Progress bars move with the clock; refresh what is on screen once a minute.
setInterval(() => {
  if (currentView() !== 'live' || document.hidden) return;
  for (const card of document.querySelectorAll('#mainView .media-card[data-type="live"]')) if ($('.azure-epg-line', card) && card.getBoundingClientRect().bottom > 0 && card.getBoundingClientRect().top < innerHeight) fillCard(card);
}, 60_000);

// ---- Player strip ----
let playing = null, stripTimer = null;
function strip() {
  let el = $('#azureEpgNow');
  if (!el) {
    el = make('section', { id: 'azureEpgNow', className: 'azure-epg-now', hidden: true });
    el.setAttribute('aria-live', 'polite');
    // Floats over the picture; it shows with the player controls and for a few seconds after a change.
    (document.querySelector('#playerModal .video-wrap') || document.querySelector('#playerModal'))?.append(el);
  }
  return el;
}
// ---- Catch-up (provider TV archive) ----
const archiveCache = new Map();                      // profile+channel -> {at, programs}
async function archiveOf(profile, id) {
  const k = keyOf(profile, id), hit = archiveCache.get(k);
  if (hit && Date.now() - hit.at < TTL) return hit.programs;
  try {
    const res = await fetch('/api/catchup/programs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile, id }) });
    const data = await res.json();
    const programs = (Array.isArray(data.programs) ? data.programs : []).map(p => ({ ...p, title: normalizeEpgEntries([{ title: p.title }])[0]?.title || p.title, description: normalizeEpgEntries([{ title: 'x', description: p.description }])[0]?.description || '', startMs: Number(p.start_timestamp) * 1000, endMs: Number(p.stop_timestamp) * 1000 }));
    archiveCache.set(k, { at: Date.now(), programs });
    return programs;
  } catch { return []; }
}
const dayLabel = ms => { const d = new Date(ms), today = new Date(); today.setHours(0, 0, 0, 0); const diff = Math.round((today - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000); return diff === 0 ? w('today') : diff === 1 ? w('yesterday') : new Intl.DateTimeFormat($('#interfaceLanguage')?.value === 'en' ? 'en-GB' : 'ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }).format(d); };
function playRecording(channel, p) {
  window.dispatchEvent(new CustomEvent('azure:catchup', { detail: { channel: String(channel), start: p.start, duration: p.duration, title: p.title, startTs: p.start_timestamp, when: `${dayLabel(p.startMs)} ${clock(p.startMs)}` } }));
}
async function openArchive(channel, name) {
  const profile = activeProfile();
  const dialog = make('dialog', { className: 'azure-guide azure-archive' });
  dialog.setAttribute('aria-label', w('archive'));
  const head = make('header', { className: 'azure-guide-head' });
  const close = make('button', { type: 'button', className: 'btn btn-ghost' }, w('close'));
  close.addEventListener('click', () => dialog.close());
  head.append(make('h2', {}, w('archive')), make('small', { dir: 'auto' }, name || ''), close);
  const body = make('div', { className: 'azure-guide-body azure-archive-body' });
  body.append(make('p', { className: 'azure-guide-status' }, w('loading')));
  dialog.append(head, body);
  dialog.addEventListener('close', () => dialog.remove());
  // Inside the player, the dialog must live in the fullscreen element to be visible.
  (document.fullscreenElement || document.body).append(dialog);
  dialog.showModal();
  const programs = await archiveOf(profile, channel);
  if (!dialog.open) return;
  if (!programs.length) { $('.azure-guide-status', body).textContent = w('noArchive'); return; }
  const list = make('div', { className: 'azure-archive-list' });
  let day = '';
  for (const p of programs) {
    const label = dayLabel(p.startMs);
    if (label !== day) { day = label; list.append(make('h3', { className: 'azure-archive-day' }, label)); }
    const row = make('button', { type: 'button', className: 'azure-archive-item' });
    row.append(make('span', { className: 'azure-epg-time' }, `${clock(p.startMs)}–${clock(p.endMs)}`), make('strong', { dir: 'auto' }, p.title));
    if (p.description) row.append(make('small', { dir: 'auto' }, p.description));
    row.addEventListener('click', () => { dialog.close(); playRecording(channel, p); });
    list.append(row);
  }
  body.replaceChildren(list);
}

async function renderStrip(refresh = false) {
  const el = strip(), current = playing;
  if (!current) { el.hidden = true; return; }
  if (current.catchup) return renderRecordingStrip(el, current, refresh);
  const [listings, archive] = await Promise.all([load(current.profile, current.id, { refresh }), refresh || current.archive === undefined ? archiveOf(current.profile, current.id) : Promise.resolve(current.archive)]);
  if (current !== playing) return;
  current.archive = archive;
  const info = listings ? nowAndNext(listings) : null;
  el.replaceChildren();
  if (info?.current) {
    const { current: now, next, isLiveNow } = info, pct = isLiveNow ? progressOf(now) : null;
    const head = make('div', { className: 'azure-epg-now-head' });
    head.append(make('b', {}, isLiveNow ? w('now') : w('next')), make('strong', { dir: 'auto' }, now.title), make('span', { className: 'azure-epg-time' }, range(now)));
    if (pct != null) head.append(make('span', { className: 'azure-epg-left' }, `${w('left')} ${Math.max(1, Math.round((now.endMs - Date.now()) / 60000))} ${w('min')}`));
    el.append(head);
    if (pct != null) { const bar = make('div', { className: 'azure-epg-progress' }); bar.style.setProperty('--p', pct.toFixed(1) + '%'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuenow', String(Math.round(pct))); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); el.append(bar); }
    if (now.description) el.append(make('p', { className: 'azure-epg-desc', dir: 'auto' }, now.description));
    if (next) { const n = make('div', { className: 'azure-epg-next' }); n.append(make('b', {}, w('next')), make('span', { dir: 'auto' }, next.title), make('span', { className: 'azure-epg-time' }, range(next))); el.append(n); }
    // Fetch again when the current show ends.
    clearTimeout(stripTimer);
    const until = now.endMs ? Math.max(15_000, now.endMs - Date.now() + 5_000) : 120_000;
    stripTimer = setTimeout(() => renderStrip(true), Math.min(until, 30 * 60_000));
  }
  if (archive?.length) {
    const actions = make('div', { className: 'azure-epg-actions' });
    const btn = make('button', { type: 'button', className: 'azure-epg-action' }, '⟲ ' + w('archive'));
    btn.addEventListener('click', () => openArchive(current.id, current.name));
    actions.append(btn); el.append(actions);
  }
  if (!el.childElementCount) { el.hidden = true; return; }
  el.hidden = false;
  if (refresh) { el.classList.add('azure-epg-fresh'); clearTimeout(el.__fresh); el.__fresh = setTimeout(() => el.classList.remove('azure-epg-fresh'), 8000); }
}
function renderRecordingStrip(el, current, refresh) {
  const c = current.catchup;
  el.replaceChildren();
  const head = make('div', { className: 'azure-epg-now-head' });
  head.append(make('b', { className: 'azure-epg-rec' }, w('recorded')), make('strong', { dir: 'auto' }, c.title), make('span', { className: 'azure-epg-time' }, c.when || ''));
  const actions = make('div', { className: 'azure-epg-actions' });
  const live = make('button', { type: 'button', className: 'azure-epg-action' }, '● ' + w('backLive'));
  live.addEventListener('click', () => window.dispatchEvent(new CustomEvent('azure:catchup', { detail: { channel: c.channel, live: true } })));
  const more = make('button', { type: 'button', className: 'azure-epg-action' }, '⟲ ' + w('archive'));
  more.addEventListener('click', () => openArchive(c.channel, c.channelName));
  actions.append(live, more);
  el.append(head, make('small', { className: 'azure-epg-next', dir: 'auto' }, c.channelName || ''), actions);
  el.hidden = false;
  if (refresh) { el.classList.add('azure-epg-fresh'); clearTimeout(el.__fresh); el.__fresh = setTimeout(() => el.classList.remove('azure-epg-fresh'), 8000); }
}
window.addEventListener('azure:play', ev => {
  const d = ev.detail;
  playing = d && (d.type === 'live' || d.catchup) ? { ...d } : null;
  clearTimeout(stripTimer);
  renderStrip(true);
});
setInterval(() => { if (playing && !document.hidden && !$('#azureEpgNow')?.hidden) renderStrip(false); }, 30_000);
new MutationObserver(() => { if ($('#playerModal')?.classList.contains('hidden')) { playing = null; clearTimeout(stripTimer); const el = $('#azureEpgNow'); if (el) el.hidden = true; } })
  .observe(document.querySelector('#playerModal') || document.body, { attributes: true, attributeFilter: ['class'] });

// ---- Guide window ----
const SPAN_MIN = 4 * 60, BEFORE_MIN = 30, PX_PER_MIN = 4;
function installGuideButton() {
  const view = $('#mainView');
  if (!view || $('#azureGuideOpen', view) || !view.querySelector('.media-card[data-type="live"]')) return;
  const bar = make('div', { className: 'azure-epg-toolbar' });
  const btn = make('button', { type: 'button', id: 'azureGuideOpen', className: 'btn btn-secondary' });
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 4v16"/></svg>';
  btn.append(make('span', {}, w('guide')));
  btn.addEventListener('click', openGuide);
  bar.append(btn);
  const firstGrid = view.querySelector('.media-card[data-type="live"]')?.closest('section, .grid, .media-grid') || view.firstElementChild;
  firstGrid?.before(bar);
}
async function openGuide() {
  const profile = activeProfile();
  const cards = [...document.querySelectorAll('#mainView .media-card[data-type="live"]')].slice(0, 90);
  const dialog = make('dialog', { className: 'azure-guide' });
  dialog.setAttribute('aria-label', w('guide'));
  const head = make('header', { className: 'azure-guide-head' });
  const close = make('button', { type: 'button', className: 'btn btn-ghost' }, w('close'));
  close.addEventListener('click', () => dialog.close());
  head.append(make('h2', {}, w('guide')), make('small', {}, w('hint')), close);
  const body = make('div', { className: 'azure-guide-body' });
  body.append(make('p', { className: 'azure-guide-status' }, unsupported.has(profile) ? w('unsupported') : w('loading')));
  dialog.append(head, body);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  if (unsupported.has(profile)) return;
  const rows = await Promise.all(cards.map(async card => ({ card, id: card.dataset.id, name: card.getAttribute('aria-label') || card.dataset.id, logo: $('img', card)?.src || '', listings: await load(profile, card.dataset.id) })));
  if (!dialog.open) return;
  if (unsupported.has(profile)) { $('.azure-guide-status', body).textContent = w('unsupported'); return; }
  const start = Math.floor((Date.now() - BEFORE_MIN * 60_000) / (30 * 60_000)) * 30 * 60_000, end = start + SPAN_MIN * 60_000;
  const withData = rows.map(r => ({ ...r, programs: normalizeEpgEntries(r.listings || [], start).filter(p => p.startMs != null && p.endMs != null && p.endMs > start && p.startMs < end) })).filter(r => r.programs.length);
  if (!withData.length) { $('.azure-guide-status', body).textContent = guideError.get(profile) || w('empty'); return; }
  const width = SPAN_MIN * PX_PER_MIN;
  const grid = make('div', { className: 'azure-guide-grid' });
  grid.style.setProperty('--timeline', width + 'px');
  const ruler = make('div', { className: 'azure-guide-ruler' });
  ruler.append(make('span', { className: 'azure-guide-corner' }));
  const marks = make('div', { className: 'azure-guide-track' });
  for (let t = start; t < end; t += 30 * 60_000) { const m = make('span', { className: 'azure-guide-mark' }, clock(t)); m.style.insetInlineStart = ((t - start) / 60_000) * PX_PER_MIN + 'px'; marks.append(m); }
  ruler.append(marks); grid.append(ruler);
  for (const row of withData) {
    const line = make('div', { className: 'azure-guide-row' });
    const channel = make('div', { className: 'azure-guide-channel' });
    const open = make('button', { type: 'button', className: 'azure-guide-open', title: row.name });
    if (row.logo) open.append(make('img', { src: row.logo, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer' }));
    open.append(make('span', { dir: 'auto' }, row.name));
    open.addEventListener('click', () => { dialog.close(); row.card.isConnected && row.card.click(); });
    const past = make('button', { type: 'button', className: 'azure-guide-archive', title: w('archive') }, '⟲');
    past.setAttribute('aria-label', w('archive') + ' · ' + row.name);
    past.addEventListener('click', () => { dialog.close(); openArchive(row.id, row.name); });
    channel.append(open);
    if (!noArchive.has(profile)) channel.append(past);
    const track = make('div', { className: 'azure-guide-track' });
    for (const p of row.programs) {
      const from = Math.max(p.startMs, start), to = Math.min(p.endMs, end);
      const block = make('div', { className: 'azure-guide-program' + (p.startMs <= Date.now() && p.endMs > Date.now() ? ' is-now' : '') });
      block.style.insetInlineStart = ((from - start) / 60_000) * PX_PER_MIN + 'px';
      block.style.width = Math.max(2, ((to - from) / 60_000) * PX_PER_MIN - 3) + 'px';
      block.title = `${p.title}\n${clock(p.startMs)}–${clock(p.endMs)}${p.description ? '\n\n' + p.description : ''}`;
      block.append(make('strong', { dir: 'auto' }, p.title), make('small', {}, `${clock(p.startMs)}–${clock(p.endMs)}`));
      track.append(block);
    }
    line.append(channel, track); grid.append(line);
  }
  const nowLine = make('i', { className: 'azure-guide-nowline' });
  nowLine.style.setProperty('--x', ((Date.now() - start) / 60_000) * PX_PER_MIN + 'px');
  grid.append(nowLine);
  body.replaceChildren(grid);
  // Start the view at "now".
  const scroller = body;
  requestAnimationFrame(() => { const x = Math.max(0, ((Date.now() - start) / 60_000) * PX_PER_MIN - 120); scroller.scrollLeft = document.dir === 'rtl' || document.documentElement.dir === 'rtl' ? -x : x; });
}

// ---- Wiring ----
new MutationObserver(scanCards).observe(document.querySelector('#mainView') || document.body, { childList: true, subtree: true });
document.addEventListener('click', ev => { if (ev.target.closest('.nav-item[data-view]')) setTimeout(scanCards, 300); });
scanCards();
