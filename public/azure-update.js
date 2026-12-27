// Updates: a section in the Control Center and a small notice when a new version is ready.
const api = window.novaDesktop?.update;
const $ = (s, r = document) => r.querySelector(s);
const make = (tag, props = {}, text) => { const el = Object.assign(document.createElement(tag), props); if (text != null) el.textContent = text; return el; };
let state = null, notified = '';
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
    case 'ready': return `نسخة ${s.latest.version} جاهز. سيثبت عند إعادة تشغيل التطبيق.`;
    case 'installing': return 'جار إغلاق التطبيق لتثبيت التحديث…';
    default: return '';
  }
}
function actionsFor(s) {
  const out = [];
  if (!s.configured) return out;
  if (['idle', 'none', 'error'].includes(s.status)) out.push(['check', 'البحث عن تحديث']);
  if (s.status === 'available') out.push(['download', 'تنزيل التحديث']);
  if (s.status === 'ready') out.push(['install', 'إعادة التشغيل والتثبيت']);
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
  if (state.configured) {
    const auto = make('label', { className: 'renew-check' });
    const box2 = make('input', { type: 'checkbox', checked: state.auto });
    box2.addEventListener('change', () => api.setAuto(box2.checked).then(apply));
    auto.append(box2, ' البحث عن التحديثات تلقائيا (كل 6 ساعات)');
    row.append(auto);
  }
  body.append(row);
}

function renderNotice() {
  let pill = $('#azureUpdateNotice');
  const show = state && ((state.status === 'available' && notified !== 'a' + state.latest.version) || state.status === 'ready' || state.notice);
  if (!show) { pill?.remove(); return; }
  if (!pill) { pill = make('div', { id: 'azureUpdateNotice', className: 'azure-update-notice' }); pill.setAttribute('role', 'status'); document.body.append(pill); }
  pill.replaceChildren();
  const text = state.notice || (state.status === 'ready' ? `نسخة ${state.latest.version} جاهزة للتثبيت` : `يتوفر إصدار جديد: ${state.latest.version}`);
  pill.append(make('span', {}, text));
  if (!state.notice) {
    const go = make('button', { type: 'button', className: 'btn btn-primary' }, state.status === 'ready' ? 'إعادة التشغيل' : 'التفاصيل');
    go.dataset.updateAction = state.status === 'ready' ? 'install' : 'open';
    pill.append(go);
  }
  const close = make('button', { type: 'button', className: 'icon-btn', title: 'إخفاء' }, '×');
  close.setAttribute('aria-label', 'إخفاء');
  close.addEventListener('click', () => { if (state.notice) state.notice = ''; else notified = 'a' + state.latest?.version; pill.remove(); });
  pill.append(close);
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
    if (action === 'open') {
      notified = 'a' + state.latest?.version; $('#azureUpdateNotice')?.remove();
      $('.nav-item[data-view=settings]')?.click();
      setTimeout(() => $('#azureUpdates')?.scrollIntoView({ block: 'start' }), 400);
      return;
    }
    b.disabled = true;
    try { apply(await api[action]()); } catch (error) { apply({ ...state, status: state.status === 'ready' ? 'ready' : 'error', error: String(error.message || error).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }); }
    finally { b.disabled = false; }
  });
  // The Control Center is re-rendered by app.js; fill the section whenever it appears.
  new MutationObserver(() => { const box = $('#azureUpdates'); if (box && !$('.azure-update-body', box)) renderSection(); }).observe(document.body, { childList: true, subtree: true });
}
