// Azure 6.6 "Royal gold" backdrop: a slow starfield with an occasional shooting star.
// It stops drawing while any video plays, while the window is hidden, in the light theme's
// daytime look it only shows faint dust, and it never runs under prefers-reduced-motion.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Nothing decorative is drawn while the page moves: the whole frame belongs to the scroll.
  let scrolledAt = -1e4;
  addEventListener('scroll', () => { scrolledAt = performance.now(); }, { capture: true, passive: true });
  const moving = () => performance.now() - scrolledAt < 180;
  const canvas = document.createElement('canvas');
  canvas.id = 'azureStars';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, dpr = 1, stars = [], shoot = null, last = 0, mx = 0, my = 0;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.width = Math.round(innerWidth * dpr);
    h = canvas.height = Math.round(innerHeight * dpr);
    const count = Math.min(420, Math.round((innerWidth * innerHeight) / 5200));
    stars = Array.from({ length: count }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.2 + 0.25, t: Math.random() * 6.3, s: Math.random() * 0.018 + 0.004 }));
  };
  size();
  addEventListener('resize', size);
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  const playing = () => [...document.querySelectorAll('video')].some(v => !v.paused && !v.ended);
  const calm = () => document.documentElement.classList.contains('azure-calm');
  const frame = now => {
    requestAnimationFrame(frame);
    if (now - last < 33 || document.hidden || moving() || calm() || playing() || document.documentElement.dataset.world) return; // ~30 fps, idle while watching
    last = now;
    const root = getComputedStyle(document.documentElement);
    const rgb = root.getPropertyValue('--star').trim() || '255,238,205';
    const light = document.documentElement.dataset.theme === 'light';
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      s.t += s.s;
      const a = ((Math.sin(s.t) + 1) / 2) * 0.75 + 0.15;
      ctx.fillStyle = `rgba(${rgb},${light ? a * 0.28 : a})`;
      ctx.beginPath();
      ctx.arc(s.x - mx * s.r * 12 * dpr, s.y - my * s.r * 12 * dpr, s.r * dpr, 0, 6.283);
      ctx.fill();
    }
    if (light) return;
    if (!shoot && Math.random() < 0.003) shoot = { x: Math.random() * w, y: Math.random() * h * 0.4, l: 0 };
    if (shoot) {
      shoot.l += 22 * dpr;
      const g = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.l, shoot.y + shoot.l * 0.45);
      g.addColorStop(0, `rgba(${rgb},.9)`); g.addColorStop(1, 'transparent');
      ctx.strokeStyle = g; ctx.lineWidth = 1.3 * dpr;
      ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x - shoot.l, shoot.y + shoot.l * 0.45); ctx.stroke();
      if (shoot.l > 460 * dpr) shoot = null;
    }
  };
  requestAnimationFrame(frame);

  // Posters tilt toward the pointer and carry a soft light where it rests. Rotation only, so the card keeps its place.
  let tilted = null;
  const reset = el => { if (el) { el.style.transform = ''; el.style.removeProperty('--mx'); el.style.removeProperty('--my'); } };
  document.addEventListener('pointermove', e => {
    if (moving()) return;
    if (calm() || e.pointerType === 'touch') return;
    const poster = e.target.closest?.('.media-card .poster');
    if (poster !== tilted) { reset(tilted); tilted = poster; }
    if (!poster) return;
    const r = poster.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    poster.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
    poster.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    poster.style.transform = `perspective(900px) rotateX(${((0.5 - y) * 9).toFixed(2)}deg) rotateY(${((x - 0.5) * 11).toFixed(2)}deg)`;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { reset(tilted); tilted = null; });

  // Home sections fade up the first time they scroll into view.
  document.documentElement.classList.add('royal-motion');
  const seen = new IntersectionObserver(entries => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add('royal-in'); seen.unobserve(en.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  const watch = () => {
    for (const el of document.querySelectorAll('#mainView > :is(section,div):not(.royal-reveal)')) {
      el.classList.add('royal-reveal');
      // Anything already on screen shows at once, so a view never opens blank.
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) requestAnimationFrame(() => el.classList.add('royal-in'));
      else seen.observe(el);
    }
  };
  const main = document.getElementById('mainView');
  if (main) { new MutationObserver(watch).observe(main, { childList: true }); watch(); }
})();

// Layout pieces that run with or without motion: dock ink, menus beside the dock,
// the hero's "up next" panel, the Ctrl K command palette, and the view fade.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const docked = () => matchMedia('(min-width:900px)').matches;
  const rtl = () => getComputedStyle(document.documentElement).direction === 'rtl';

  // Dock: a gold block slides to the current section.
  const nav = $('#sidebar .nav');
  if (nav) {
    const ink = document.createElement('span');
    ink.className = 'royal-ink'; ink.setAttribute('aria-hidden', 'true');
    nav.prepend(ink);
    const place = () => {
      const cur = nav.querySelector(':scope > .nav-item.active:not([hidden])');
      ink.hidden = !cur || !docked();
      if (cur && docked()) ink.style.transform = `translateY(${cur.offsetTop}px)`;
    };
    new MutationObserver(place).observe(nav, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    addEventListener('resize', place);
    setTimeout(place, 300);
  }
  const mainView = $('#mainView');
  // Page change: the new view fades in.
  if (mainView) {
    new MutationObserver(muts => {
      if (muts.some(m => m.target === mainView && m.type === 'childList' && m.addedNodes.length)) {
        mainView.classList.remove('royal-enter'); void mainView.offsetWidth; mainView.classList.add('royal-enter');
      }
    }).observe(mainView, { childList: true });
    mainView.addEventListener('animationend', e => { if (e.target === mainView) mainView.classList.remove('royal-enter'); });
  }

  // Command palette.
  const T = {
    ar: { ph: 'اكتب أمرا أو اسم قناة أو فيلم…', search: 'ابحث عن', go: 'اذهب إلى', theme: 'تبديل المظهر (نهاري / ليلي / فضائي / الرجل الحديدي / بوابة النجوم / قاعة السينما / معرض النور)', add: 'إضافة اشتراك', tv: 'وضع التلفزيون' },
    en: { ph: 'Type a command, channel or title…', search: 'Search for', go: 'Go to', theme: 'Switch theme (day / night / space / Iron Man / Stargate / Cinema / Gallery)', add: 'Add subscription', tv: 'TV mode' },
  };
  const tr = () => T[$('#interfaceLanguage')?.value] || (($('#interfaceLanguage')?.value || 'ar') === 'ar' ? T.ar : T.en);
  const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
  const commands = () => {
    const t = tr(), list = [], seen = new Set();
    for (const b of document.querySelectorAll('#sidebar .nav-item[data-view]')) {
      const label = b.querySelector('span')?.textContent.trim(); const key = b.dataset.view || b.id;
      if (!label || seen.has(key)) continue; seen.add(key);
      list.push({ label, hint: t.go, icon: b.querySelector('use')?.getAttribute('href')?.slice(1) || 'i-arrow', run: () => b.click() });
    }
    list.push({ label: t.theme, icon: 'i-sun', run: () => { const all = [...document.querySelectorAll('#quickTheme [data-theme-choice]')], i = all.findIndex(b => b.getAttribute('aria-pressed') === 'true'); all[(i + 1) % all.length]?.click(); } });
    if ($('#addBtn')) list.push({ label: t.add, icon: 'i-plus', run: () => $('#addBtn').click() });
    if ($('#tvModeButton')) list.push({ label: t.tv, icon: 'i-tv', run: () => $('#tvModeButton').click() });
    return list;
  };
  let dlg, input, ul, items = [], sel = 0;
  const render = () => {
    const q = input.value.trim().toLowerCase(), t = tr();
    items = commands().filter(c => !q || c.label.toLowerCase().includes(q));
    if (q) items.push({ label: `${t.search} «${input.value.trim()}»`, icon: 'i-search', run: () => { const s = $('#searchInput'); s.value = input.value.trim(); s.dispatchEvent(new Event('input', { bubbles: true })); s.focus(); } });
    sel = Math.min(sel, items.length - 1); if (sel < 0) sel = 0;
    ul.innerHTML = '';
    items.forEach((c, i) => {
      const li = document.createElement('li'); li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(i === sel));
      li.innerHTML = icon(c.icon); const s = document.createElement('span'); s.dir = 'auto'; s.textContent = c.label; li.append(s);
      if (c.hint) { const h = document.createElement('small'); h.textContent = c.hint; li.append(h); }
      li.addEventListener('pointermove', () => { if (sel !== i) { sel = i; mark(); } });
      li.addEventListener('click', () => choose(i));
      ul.append(li);
    });
  };
  const mark = () => [...ul.children].forEach((li, i) => { li.setAttribute('aria-selected', String(i === sel)); if (i === sel) li.scrollIntoView({ block: 'nearest' }); });
  const choose = i => { const c = items[i]; if (!c) return; dlg.close(); setTimeout(c.run); };
  const build = () => {
    dlg = document.createElement('dialog'); dlg.id = 'royalPalette'; dlg.setAttribute('aria-label', 'Command palette');
    dlg.innerHTML = `<div class="rp-head">${icon('i-search')}<input type="text" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><ul role="listbox"></ul>`;
    document.body.append(dlg);
    input = $('input', dlg); ul = $('ul', dlg);
    input.addEventListener('input', () => { sel = 0; render(); });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % items.length; mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + items.length) % items.length; mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); choose(sel); }
    });
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  };
  const open = () => {
    if (!dlg) build();
    if (dlg.open) return;
    input.placeholder = tr().ph; input.value = ''; sel = 0; render();
    dlg.showModal(); input.focus();
  };
  const playerOpen = () => { const p = $('#playerModal'); return p && !p.classList.contains('hidden'); };
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k' && !playerOpen()) { e.preventDefault(); e.stopImmediatePropagation(); open(); }
  }, true);
  $('#sidebar .search-wrap kbd')?.addEventListener('click', e => { e.preventDefault(); open(); });
  window.azureRoyalPalette = open;

  // Name tip for icon buttons ([data-royal-tip]). One element on the body, so it never widens the button.
  const tip = document.createElement('div');
  tip.id = 'royalTip'; tip.setAttribute('aria-hidden', 'true');
  document.body.append(tip);
  let tipFor = null;
  const showTip = el => {
    tipFor = el; tip.textContent = el.dataset.royalTip;
    const r = el.getBoundingClientRect();
    tip.style.left = (r.left + r.width / 2) + 'px';
    tip.style.top = Math.max(8, r.top - 40) + 'px';
    tip.classList.add('on');
  };
  const hideTip = () => { tipFor = null; tip.classList.remove('on'); };
  document.addEventListener('pointerover', e => { const el = e.target.closest?.('[data-royal-tip]'); if (el && el !== tipFor) showTip(el); else if (!el && tipFor) hideTip(); });
  document.addEventListener('focusin', e => { const el = e.target.closest?.('[data-royal-tip]'); if (el && el.matches(':focus-visible')) showTip(el); });
  document.addEventListener('focusout', hideTip);
  addEventListener('scroll', hideTip, true);
  // Content re-renders replace the hovered button: drop the tip if its button left the page.
  new MutationObserver(() => { if (tipFor && !tipFor.isConnected) hideTip(); }).observe(document.body, {childList: true, subtree: true});
})();

// Subscription switcher: a designed list in place of the Windows dropdown. The real <select> stays where it is and keeps
// the app's logic: choosing here sets its value and fires the same "change" event.
(() => {
  const select = document.querySelector('#profileSelect');
  if (!select) return;
  const card = select.closest('.profile-select');
  const menu = document.createElement('div');
  menu.id = 'royalProfileMenu'; menu.setAttribute('role', 'listbox'); menu.setAttribute('aria-label', select.getAttribute('aria-label') || '');
  menu.hidden = true;
  document.body.append(menu);
  const check = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  const gear = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  let active = -1;
  const items = () => [...menu.querySelectorAll('[role=option]')];
  const focusItem = i => { const list = items(); if (!list.length) return; active = (i + list.length) % list.length; list.forEach((el, n) => el.classList.toggle('focus', n === active)); list[active].scrollIntoView({block: 'nearest'}); };
  const place = () => {
    const r = (card || select).getBoundingClientRect();
    menu.style.top = (r.bottom + 10) + 'px';
    menu.style.width = Math.max(260, r.width) + 'px';
    menu.style.left = Math.max(12, Math.min(innerWidth - Math.max(260, r.width) - 12, r.left)) + 'px';
  };
  const close = (refocus = false) => { if (menu.hidden) return; menu.hidden = true; card?.classList.remove('royal-open'); select.setAttribute('aria-expanded', 'false'); if (refocus) select.focus(); };
  const choose = value => { close(true); if (value === select.value) return; select.value = value; select.dispatchEvent(new Event('change', {bubbles: true})); };
  const open = () => {
    const opts = [...select.options].filter(o => o.value);
    const letter = name => esc((name.trim()[0] || '•').toUpperCase());
    menu.innerHTML = `<div class="royal-pm-head">${esc(select.getAttribute('aria-label') || '')}</div><div class="royal-pm-list">` +
      (opts.length ? opts.map(o => `<button type="button" role="option" data-value="${esc(o.value)}" aria-selected="${o.value === select.value}" class="${o.value === select.value ? 'on' : ''}"><span class="royal-pm-dot">${letter(o.textContent)}</span><span class="royal-pm-name" dir="auto">${esc(o.textContent)}</span><span class="royal-pm-check">${check}</span></button>`).join('')
        : `<p class="royal-pm-empty">${esc(select.options[0]?.textContent || '')}</p>`) +
      `</div><button type="button" class="royal-pm-manage">${gear}<span>${/^en/i.test(document.documentElement.lang) ? 'Manage subscriptions' : 'إدارة الاشتراكات'}</span></button>`;
    place(); menu.hidden = false; card?.classList.add('royal-open'); select.setAttribute('aria-expanded', 'true');
    active = Math.max(0, opts.findIndex(o => o.value === select.value)); focusItem(active);
  };
  select.addEventListener('mousedown', e => { if (e.button !== 0) return; e.preventDefault(); select.focus(); menu.hidden ? open() : close(); });
  select.addEventListener('keydown', e => {
    if (menu.hidden) { if (['Enter', ' ', 'ArrowDown', 'ArrowUp', 'F4'].includes(e.key) || (e.altKey && e.key === 'ArrowDown')) { e.preventDefault(); open(); } return; }
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close(true); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); focusItem(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusItem(active - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const el = items()[active]; if (el) choose(el.dataset.value); }
  });
  menu.addEventListener('click', e => {
    const opt = e.target.closest('[role=option]');
    if (opt) return choose(opt.dataset.value);
    if (e.target.closest('.royal-pm-manage')) { close(); document.querySelector('#manageBtn')?.click(); }
  });
  menu.addEventListener('pointermove', e => { const opt = e.target.closest('[role=option]'); if (opt) focusItem(items().indexOf(opt)); });
  document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && e.target !== select) close(); }, true);
  addEventListener('resize', () => close());
  addEventListener('scroll', e => { if (!menu.hidden && !menu.contains(e.target)) close(); }, true);
})();

// Settings rail: each section button gets the section's own icon, the section in view is marked (.royal-on), and the rail
// knows the height of the search box above it. The app re-renders #mainView, so this re-applies on every render.
(() => {
  const view = document.querySelector('#mainView');
  if (!view) return;
  let buttons = [];
  const decorate = () => {
    const jump = view.querySelector(':scope > .settings-jump');
    if (!jump) { buttons = []; return; }
    const sections = [...view.querySelectorAll('.studio-groups > section')];
    buttons = [...jump.children].filter(b => b.tagName === 'BUTTON');
    buttons.forEach((b, i) => {
      const section = sections[i];
      if (!section) return;
      b.dataset.royalFor = section.id;
      if (!b.querySelector('.royal-jump-icon')) {
        const icon = document.createElement('span');
        icon.className = 'royal-jump-icon'; icon.setAttribute('aria-hidden', 'true');
        const src = section.querySelector('.studio-section-icon');
        icon.innerHTML = src ? src.innerHTML : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>';
        b.prepend(icon);
      }
    });
    const search = view.querySelector(':scope > .settings-search');
    if (search) view.style.setProperty('--royal-search-h', Math.round(search.getBoundingClientRect().height) + 'px');
    spy();
  };
  const spy = () => {
    if (!buttons.length) return;
    const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--azure-bar-height')) || 100;
    let current = null;
    for (const b of buttons) {
      const sec = document.getElementById(b.dataset.royalFor);
      if (!sec || sec.hidden || !sec.offsetParent) continue;
      if (sec.getBoundingClientRect().top <= bar + 60) current = b; else if (!current) current = b;
    }
    // At the very bottom the last section is current even if it is short.
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) current = [...buttons].reverse().find(b => { const s = document.getElementById(b.dataset.royalFor); return s && !s.hidden && s.offsetParent; }) || current;
    // The one that was pressed stays marked, also when it is too near the end to come to the top.
    const kept = view.querySelector(':scope > .settings-jump')?.dataset.kept;
    if (kept) current = buttons.find(b => b.dataset.royalFor === kept) || current;
    buttons.forEach(b => b.classList.toggle('royal-on', b === current));
  };
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; decorate(); }); }).observe(view, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class']});
  addEventListener('scroll', () => requestAnimationFrame(spy), {passive: true});
  addEventListener('resize', decorate);
  decorate();
})();