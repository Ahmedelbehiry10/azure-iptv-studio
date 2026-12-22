// The side bar: every section is one button; the person orders and hides them. Kept on this computer.
import { translateLabel } from './shared/azure-i18n.js';
const KEY = 'azure.nav.v1', FIXED = 'settings';
const $ = (s, r = document) => r.querySelector(s);
const label = text => translateLabel(text, document.documentElement.lang || 'ar');
const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const nameOf = b => b.dataset.view || 'accounts';

/** A saved order meets the sections this version has: unknown ones go, new ones join at the end. */
export function navLayout(saved, all) {
  const known = Array.isArray(saved?.order) ? saved.order.filter((k, i, list) => all.includes(k) && list.indexOf(k) === i) : [];
  return { order: [...known, ...all.filter(k => !known.includes(k))], hidden: (Array.isArray(saved?.hidden) ? saved.hidden : []).filter(k => all.includes(k) && k !== FIXED) };
}
export function moveKey(order, key, to) {
  const next = order.filter(k => k !== key); next.splice(Math.max(0, Math.min(next.length, to)), 0, key); return next;
}
const nav = typeof document === 'undefined' ? null : $('#sidebar .nav');
if (nav) {
  const buttons = new Map([...nav.querySelectorAll('.nav-item')].map(b => [nameOf(b), b])), all = [...buttons.keys()];
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  let layout = navLayout(read(), all);
  const edit = Object.assign(document.createElement('button'), { type: 'button', id: 'navEdit' });
  const paint = () => {
    for (const key of layout.order) { const b = buttons.get(key); b.hidden = layout.hidden.includes(key); nav.append(b); }
    edit.innerHTML = icon('i-grip') + '<span></span>'; $('span', edit).textContent = label('رتّب الشريط'); edit.setAttribute('aria-label', label('رتّب الشريط'));
    nav.append(edit); nav.style.setProperty('--nav-count', layout.order.length - layout.hidden.length);
  };
  const save = next => { layout = navLayout(next, all); try { localStorage.setItem(KEY, JSON.stringify(layout)); } catch {} paint(); };
  paint();
  edit.addEventListener('click', () => {
    const dialog = document.createElement('dialog'); dialog.className = 'nav-editor'; dialog.setAttribute('aria-labelledby', 'navEditorTitle');
    dialog.innerHTML = `<header><h2 id="navEditorTitle"></h2><button type="button" class="icon-btn" data-nav="close">×</button></header><p></p><ul></ul><footer><button type="button" class="btn btn-primary" data-nav="close"></button><button type="button" class="btn btn-secondary" data-nav="reset"></button></footer>`;
    $('h2', dialog).textContent = label('رتّب الشريط'); $('p', dialog).textContent = label('اسحب القسم لمكانه، أو استخدم الأسهم. والمفتاح بيخفيه أو يظهره.');
    $('header .icon-btn', dialog).setAttribute('aria-label', label('إغلاق')); $('footer .btn-primary', dialog).textContent = label('تم'); $('[data-nav=reset]', dialog).textContent = label('الترتيب الأصلي');
    const list = $('ul', dialog); let dragged = '';
    const draw = focus => {
      list.replaceChildren(...layout.order.map((key, i) => {
        const li = document.createElement('li'), hidden = layout.hidden.includes(key), name = buttons.get(key).querySelector('span').textContent;
        li.dataset.key = key; li.draggable = true; li.classList.toggle('is-off', hidden);
        li.innerHTML = `${icon('i-grip')}<strong></strong><button type="button" data-nav="up" ${i ? '' : 'disabled'}>${icon('i-chevrondown')}</button><button type="button" data-nav="down" ${i < layout.order.length - 1 ? '' : 'disabled'}>${icon('i-chevrondown')}</button>` +
          (key === FIXED ? '<small></small>' : `<input type="checkbox" role="switch" data-nav="show" ${hidden ? '' : 'checked'}>`);
        $('strong', li).textContent = name; $('[data-nav=up]', li).setAttribute('aria-label', label('لأعلى') + ' · ' + name); $('[data-nav=down]', li).setAttribute('aria-label', label('لأسفل') + ' · ' + name);
        $('[data-nav=show]', li)?.setAttribute('aria-label', label('إظهار') + ' · ' + name); if (key === FIXED) $('small', li).textContent = label('ثابت');
        return li;
      }));
      if (focus) { const row = list.querySelector(`[data-key="${focus.key}"]`), b = row?.querySelector(`[data-nav=${focus.what}]`); (b && !b.disabled ? b : row?.querySelector('button:not(:disabled)'))?.focus(); }
    };
    dialog.addEventListener('click', ev => {
      if (ev.target === dialog) return dialog.close();
      const b = ev.target.closest('[data-nav]'); if (!b) return; const what = b.dataset.nav, key = b.closest('li')?.dataset.key;
      if (what === 'close') return dialog.close();
      if (what === 'reset') { save({}); return draw(); }
      if (what === 'show') { save({ ...layout, hidden: b.checked ? layout.hidden.filter(k => k !== key) : [...layout.hidden, key] }); return draw({ key, what }); }
      save({ ...layout, order: moveKey(layout.order, key, layout.order.indexOf(key) + (what === 'up' ? -1 : 1)) }); draw({ key, what });
    });
    list.addEventListener('dragstart', ev => { dragged = ev.target.closest('li')?.dataset.key || ''; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('application/x-azure-nav', dragged); });
    list.addEventListener('dragover', ev => { const li = ev.target.closest('li'); if (!dragged || !li) return; ev.preventDefault(); for (const x of list.children) x.classList.toggle('is-target', x === li); });
    list.addEventListener('drop', ev => { const li = ev.target.closest('li'); if (!dragged || !li) return; ev.preventDefault(); save({ ...layout, order: moveKey(layout.order, dragged, layout.order.indexOf(li.dataset.key)) }); dragged = ''; draw(); });
    list.addEventListener('dragend', () => { dragged = ''; for (const x of list.children) x.classList.remove('is-target'); });
    dialog.addEventListener('close', () => { dialog.remove(); edit.focus(); });
    document.body.append(dialog); draw(); dialog.showModal();
  });
  $('#interfaceLanguage')?.addEventListener('change', () => setTimeout(paint));
}
