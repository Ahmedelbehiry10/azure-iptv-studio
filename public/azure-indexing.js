// Library indexing: what it is doing now, how far it got, what it could not find, and whether it goes on after the app is closed.
import { translateLabel } from './shared/azure-i18n.js';
import { indexReport } from './shared/index-report.js';
const $ = (s, r = document) => r.querySelector(s);
const make = (tag, props = {}, text) => { const el = Object.assign(document.createElement(tag), props); if (text != null) el.textContent = text; return el; };
const lang = () => document.documentElement.lang || 'ar';
const label = text => translateLabel(text, lang());
const number = n => new Intl.NumberFormat(lang()).format(n || 0);
const put = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };
let timer = null, busy = false, past = [], again = 0;

function retryButton() {
  const button = make('button', { type: 'button', className: 'btn btn-secondary azure-index-retry' }, label('إعادة محاولة الناقص'));
  button.addEventListener('click', async () => { button.disabled = true; past = []; try { await fetch('/api/library/rescan', { method: 'POST' }); } catch {} again = Date.now(); void refresh(); });
  return button;
}
function parts() {
  const head = make('p', { className: 'azure-index-stage', role: 'status' }), now = make('p', { className: 'azure-index-now' });
  const bar = make('progress', { max: 1, value: 0 }); bar.setAttribute('aria-label', label('تقدم الفهرسة'));
  const facts = make('dl', { className: 'azure-index-facts' });
  for (const [key, text] of [['checked', 'تم فحصه'], ['story', 'بقصة'], ['cast', 'بأسماء الممثلين'], ['unknown', 'لم يتم التعرف عليه']]) {
    const d = make('div'); d.dataset.fact = key; d.append(make('dt', {}, label(text)), make('dd', {}, '—')); facts.append(d);
  }
  return { head, now, bar, facts };
}
function build(box) {
  const body = make('div', { className: 'azure-index-body' }), { head, now, bar, facts } = parts();
  const tools = make('div', { className: 'azure-index-tools' }); tools.append(retryButton());
  body.append(head, now, bar, facts, tools);
  const keep = window.novaDesktop?.keepIndexing;
  if (keep) {
    const row = make('label', { className: 'setting-row azure-index-keep' }), text = make('span', { className: 'setting-copy' });
    const input = make('input', { type: 'checkbox', disabled: true }); input.setAttribute('role', 'switch');
    text.append(make('strong', {}, label('المتابعة بعد إغلاق التطبيق')), make('small', {}, label('يعمل في الخلفية بدون نافذة، ويتوقف على البطارية، ويغلق تلقائيا عند الانتهاء.')));
    row.append(text, input); body.append(row);
    keep().then(on => { input.checked = on; input.disabled = false; }).catch(() => row.remove());
    input.addEventListener('change', async () => { const want = input.checked; input.disabled = true; try { input.checked = await keep(want); } catch { input.checked = !want; } finally { input.disabled = false; } });
  }
  box.append(body);
}
function buildLine(line) {
  const { head, now, bar, facts } = parts(), copy = make('div', { className: 'azure-index-copy' });
  copy.append(head, now); line.append(copy, facts, retryButton(), bar);
}
const places = () => [$('#azureIndexing .azure-index-body'), $('#libIndexLine')].filter(Boolean);
function paint(root, s, report) {
  root.dataset.state = report.state;
  put($('.azure-index-stage', root), report.head); put($('.azure-index-now', root), report.now);
  $('.azure-index-now', root).hidden = !report.now;
  const bar = $('progress', root); bar.value = report.part; bar.hidden = !report.working;
  for (const [key, value] of Object.entries({ checked: s.checked, story: s.story, cast: s.cast, unknown: s.weak + s.missing })) put($(`[data-fact=${key}] dd`, root), number(value) + (key === 'checked' ? ' / ' + number(s.total) : ''));
  $('[data-fact=checked] dd', root).dir = 'ltr';
  const button = $('.azure-index-retry', root); button.hidden = report.working || !(s.weak + s.missing); button.disabled = Date.now() - again < 4000;
}
async function refresh() {
  clearTimeout(timer); if (busy) return;
  if (!places().length) return;
  busy = true; let wait = 4000;
  try {
    if (!document.hidden) {
      const s = await (await fetch('/api/ratings/coverage')).json();
      if (Number.isFinite(s.total)) {
        past.push({ at: Date.now(), left: s.left }); past = past.filter(p => p.at > Date.now() - 120000);
        const report = indexReport(s, past, { label, number });
        for (const root of places()) paint(root, s, report);
        const line = $('#libIndexLine'); if (line) line.hidden = !s.total;
        wait = report.working ? 2500 : 15000;
      }
    }
  } catch {} finally { busy = false; }
  timer = setTimeout(refresh, wait);
}
new MutationObserver(() => {
  const box = $('#azureIndexing'), line = $('#libIndexLine'); let fresh = false;
  if (box && !$('.azure-index-body', box)) { build(box); fresh = true; }
  if (line && !line.childElementCount) { buildLine(line); fresh = true; }
  if (fresh) void refresh();
}).observe(document.body, { childList: true, subtree: true });
