// Library indexing: how far it got, and whether it goes on after the app is closed.
import { translateLabel } from './shared/azure-i18n.js';
const $ = (s, r = document) => r.querySelector(s);
const make = (tag, props = {}, text) => { const el = Object.assign(document.createElement(tag), props); if (text != null) el.textContent = text; return el; };
const label = text => translateLabel(text, document.documentElement.lang || 'ar');
const number = n => new Intl.NumberFormat(document.documentElement.lang || 'ar').format(n || 0);
let timer = null;

function stage(s) {
  if (!s.total) return 'لسه مفيش عناوين. أضف اشتراك الأول.';
  if (s.offline) return 'مستني الإنترنت، وهيكمّل لوحده.';
  if (s.checked < s.total) return 'بيفحص العناوين…';
  if (s.again) return 'بيراجع العناوين اللي ما اتعرّفش عليها…';
  if (s.slow) return 'بيكمّل بيانات العناوين العربية…';
  return 'خلصت. العناوين الجديدة بتتفحص أول ما تنزل.';
}
function build(box) {
  const body = make('div', { className: 'azure-index-body' });
  const bar = make('progress', { max: 1, value: 0 }); bar.setAttribute('aria-label', label('تقدّم الفهرسة'));
  const head = make('p', { className: 'azure-index-stage', role: 'status' });
  const facts = make('dl', { className: 'azure-index-facts' });
  for (const [key, text] of [['checked', 'تم فحصه'], ['sure', 'مؤكد'], ['likely', 'مرجّح'], ['unknown', 'غير متاح']]) {
    const d = make('div'); d.dataset.fact = key; d.append(make('dt', {}, label(text)), make('dd', {}, '—')); facts.append(d);
  }
  body.append(head, bar, facts);
  const keep = window.novaDesktop?.keepIndexing;
  if (keep) {
    const row = make('label', { className: 'setting-row azure-index-keep' }), text = make('span', { className: 'setting-copy' });
    const input = make('input', { type: 'checkbox', disabled: true }); input.setAttribute('role', 'switch');
    text.append(make('strong', {}, label('كمّل بعد ما أقفل التطبيق')), make('small', {}, label('بيشتغل في الخلفية من غير شاشة، ويقف على البطارية، ويقفل لوحده لما يخلص.')));
    row.append(text, input); body.append(row);
    keep().then(on => { input.checked = on; input.disabled = false; }).catch(() => row.remove());
    input.addEventListener('change', async () => { const want = input.checked; input.disabled = true; try { input.checked = await keep(want); } catch { input.checked = !want; } finally { input.disabled = false; } });
  }
  box.append(body);
}
async function refresh() {
  clearTimeout(timer);
  const box = $('#azureIndexing'); if (!box) return;
  try {
    if (!document.hidden) {
      const s = await (await fetch('/api/ratings/coverage')).json(), body = $('.azure-index-body', box);
      if (body && Number.isFinite(s.total)) {
        const part = s.total ? s.checked / s.total : 0;
        $('progress', body).value = part;
        $('.azure-index-stage', body).textContent = (s.total && part < 1 ? number(Math.floor(part * 100)) + '% · ' : '') + label(stage(s));
        for (const [key, value] of Object.entries({ checked: s.checked, sure: s.sure, likely: s.likely, unknown: s.weak + s.missing })) $(`[data-fact=${key}] dd`, body).textContent = number(value) + (key === 'checked' ? ' / ' + number(s.total) : '');
        $('[data-fact=checked] dd', body).dir = 'ltr';
      }
    }
  } catch {}
  timer = setTimeout(refresh, 4000);
}
new MutationObserver(() => { const box = $('#azureIndexing'); if (box && !$('.azure-index-body', box)) { build(box); refresh(); } }).observe(document.body, { childList: true, subtree: true });
