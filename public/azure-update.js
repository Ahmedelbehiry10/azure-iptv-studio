// Updates: a section in the Control Center and a small notice when a new version is ready.
// For three days the person chooses when; after that it goes in by itself, but never into a film or an evening.
import {party} from './party/host.js';
const api = window.novaDesktop?.update;
const LATE = 'azure.update.later', SECONDS = 60;
const $ = (s, r = document) => r.querySelector(s);
const make = (tag, props = {}, text) => { const el = Object.assign(document.createElement(tag), props); if (text != null) el.textContent = text; return el; };
let state = null, hidden = '', count = 0, tried = 0, wants = false;
const must = () => Boolean(state?.latest && state.until && Date.now() >= state.until);
const busy = () => Boolean(window.azurePlays?.() || party.room);
const later = () => { try { return Number(localStorage.getItem(LATE)) || 0; } catch { return 0; } };
const mb = n => (n / 1048576).toFixed(n > 100 * 1048576 ? 0 : 1) + ' MB';
const when = ms => ms ? new Intl.DateTimeFormat(document.documentElement.lang === 'ar' ? 'ar-EG-u-nu-latn' : document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' }).format(ms) : 'لم يحدث بعد';

function statusText(s) {
  if (!s.configured) return 'التحديث التلقائي غير مهيأ في هذا الإصدار.';
  switch (s.status) {
    case 'checking': return 'جار البحث عن تحديث…';
    case 'none': return 'لديك أحدث إصدار.';
    case 'available': return `نسخة ${s.latest.version} متاحة (${mb(s.latest.size)}).`;
    case 'downloading': return `جار تنزيل التحديث… ${Math.round(s.progress * 100)}%`;
    case 'extracting': return 'جار تجهيز ملفات التحديث…';
    case 'ready': return `نسخة ${s.latest.version} جاهزة، وستثبت عند إغلاق التطبيق.`;
    case 'installing': return 'جار إغلاق التطبيق لتثبيت التحديث…';
    default: return '';
  }
}
function actionsFor(s) {
  const out = [];
  if (!s.configured) return out;
  if (['idle', 'none', 'error'].includes(s.status)) out.push(['check', 'البحث عن تحديث']);
  if (s.status === 'available') out.push(['download', 'التحديث الآن']);
  if (s.status === 'ready') out.push(['install', 'إعادة التشغيل الآن']);
  return out;
}

function renderSection() {
  const box = $('#azureUpdates');
  if (!box || !state) return;
  const body = $('.azure-update-body', box) || box.appendChild(make('div', { className: 'azure-update-body' }));
  body.replaceChildren();
  const info = make('dl', { className: 'azure-update-info' });
  for (const [k, v] of [['الإصدار الحالي', state.current + (state.channel === 'preview' ? ' (Preview)' : '')], ['آخر فحص', when(state.lastCheck)]]) { const d = make('div'); d.append(make('dt', {}, k), make('dd', { dir: 'auto' }, v)); info.append(d); }
  body.append(info);
  const status = make('p', { className: 'azure-update-status', role: 'status' }, statusText(state));
  body.append(status);
  if (state.status === 'downloading') { const bar = make('progress', { max: 1, value: state.progress }); bar.setAttribute('aria-label', 'تقدم التنزيل'); body.append(bar); }
  if (state.error) body.append(make('p', { className: 'azure-update-error', role: 'alert' }, state.error));
  if (state.notice) body.append(make('p', { className: 'azure-update-ok' }, state.notice));
  if (state.latest?.notes && ['available', 'downloading', 'extracting', 'ready'].includes(state.status)) {
    const notes = make('details', { className: 'azure-update-notes' });
    notes.append(make('summary', {}, `الجديد في ${state.latest.version}`), make('pre', { dir: 'auto' }, state.latest.notes));
    body.append(notes);
  }
  const row = make('div', { className: 'azure-update-actions' });
  for (const [action, text] of actionsFor(state)) {
    const b = make('button', { type: 'button', className: action === 'check' ? 'btn btn-ghost' : 'btn btn-primary' }, text);
    b.dataset.updateAction = action;
    row.append(b);
  }
  body.append(row);
}

/** What the card says now, or nothing. */
function card() {
  if (!state) return null;
  if (state.notice) return { key: 'n', title: state.notice, acts: [] };
  const v = state.latest?.version, name = `Infinity Studio ${v}`;
  if (!v) return null;
  if (state.status === 'ready') {
    if (must() && count) return { key: 'c' + v, title: name, text: 'سيعاد تشغيل التطبيق لتثبيت التحديث', left: count, acts: [['install', 'إعادة التشغيل الآن']], held: true };
    return { key: 'r' + v, title: name, text: 'جاهز، ويثبت عند إغلاق التطبيق', acts: [['install', 'إعادة التشغيل الآن']] };
  }
  if (['downloading', 'extracting'].includes(state.status) && wants) return { key: 'd' + v, title: name, text: 'جار تنزيل التحديث', part: state.progress, acts: [] };
  if (state.status === 'available' && !must() && Date.now() - later() > 20 * 3600_000) return { key: 'a' + v, title: name, text: 'الأيام المتبقية قبل التحديث التلقائي', left: Math.max(1, Math.ceil((state.until - Date.now()) / 86400_000)), acts: [['download', 'التحديث الآن'], ['later', 'لاحقا']] };
  return null;
}
function renderNotice() {
  let box = $('#azureUpdateNotice');
  const c = card();
  if (!c || hidden === c.key || busy()) { box?.remove(); return; }
  if (!box || box.dataset.key !== c.key) {
    box?.remove(); box = make('div', { id: 'azureUpdateNotice', className: 'azure-update-notice' }); box.dataset.key = c.key; box.setAttribute('role', 'status');
    const head = make('div', { className: 'azure-update-head' }); head.append(make('strong', { dir: 'auto' }, c.title));
    if (!c.held) { const close = make('button', { type: 'button', className: 'icon-btn', title: 'إخفاء' }, '×'); close.setAttribute('aria-label', 'إخفاء'); close.addEventListener('click', () => { if (state.notice) state.notice = ''; else hidden = c.key; box.remove(); }); head.append(close); }
    box.append(head);
    if (c.text) { const line = make('p'); line.append(make('span', {}, c.text)); if (c.left != null) line.append(make('b', {}, String(c.left))); box.append(line); }
    if (c.part != null) { const bar = make('progress', { max: 1 }); bar.setAttribute('aria-label', 'تقدم التنزيل'); box.append(bar); }
    if (c.acts.length) { const row = make('div', { className: 'azure-update-actions' }); c.acts.forEach(([a, t], i) => { const b = make('button', { type: 'button', className: i ? 'btn btn-ghost' : 'btn btn-primary' }, t); b.dataset.updateAction = a; row.append(b); }); box.append(row); }
    document.body.append(box);
  }
  if (c.left != null) $('b', box).textContent = String(c.left);
  if (c.part != null) $('progress', box).value = c.part;
}
/** Once the days are over: it is fetched, and put in after a minute in which nothing is watched. */
function tick() {
  if (!must() || busy() || state.status !== 'ready') count = 0;
  else if (count === 1) { count = 0; hidden = 'c' + state.latest.version; run('install'); }
  else count = count ? count - 1 : SECONDS;
  if (must() && !busy() && state.status === 'available' && Date.now() - tried > 30 * 60_000) { tried = Date.now(); run('download'); }
  renderNotice();
}
async function run(action) {
  try { apply(await api[action]()); } catch (error) { apply({ ...state, status: state.status === 'ready' ? 'ready' : 'error', error: String(error.message || error).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }); }
}

function apply(s) { if (s) { state = s; renderSection(); renderNotice(); } return s; }

if (api) {
  document.documentElement.classList.add('azure-can-update');
  api.onState(apply);
  const ask = (n = 0) => api.state().then(apply).catch(() => { if (n < 10) setTimeout(() => ask(n + 1), 1000); });
  ask();
  document.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-update-action]');
    if (!b) return;
    const action = b.dataset.updateAction;
    if (action === 'later') { try { localStorage.setItem(LATE, String(Date.now())); } catch { hidden = 'a' + state.latest?.version; } renderNotice(); return; }
    if (action === 'download') wants = true;
    b.disabled = true;
    try { await run(action); } finally { b.disabled = false; }
  });
  setInterval(tick, 1000);
  // The Control Center is re-rendered by app.js; fill the section whenever it appears.
  new MutationObserver(() => { const box = $('#azureUpdates'); if (box && !$('.azure-update-body', box)) renderSection(); }).observe(document.body, { childList: true, subtree: true });
}
