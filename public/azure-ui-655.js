// Azure 6.5.5 interface additions: subscription connection test, settings search,
// and a visible current-language badge. Loaded after app.js; touches no app state.
(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const make = (tag, props = {}, text = '') => { const el = Object.assign(document.createElement(tag), props); if (text) el.textContent = text; return el; };

  // ---- Connection test inside the subscription dialog ----
  function installConnectionTest() {
    const form = $('#profileForm');
    if (!form || $('#profileTestBtn', form)) return;
    const submit = $('button[type=submit]', form);
    const button = make('button', { type: 'button', id: 'profileTestBtn', className: 'btn btn-secondary' }, 'اختبار الاتصال');
    const result = make('p', { id: 'profileTestResult', className: 'profile-test-result' });
    result.setAttribute('role', 'status');
    result.hidden = true;
    submit.before(button);
    submit.after(result);
    const show = (state, text) => { result.hidden = false; result.dataset.state = state; result.textContent = text; };
    form.addEventListener('reset', () => { result.hidden = true; });
    button.addEventListener('click', async () => {
      const payload = { kind: $('#profileKind')?.value, url: $('#profileUrl')?.value.trim(), username: $('#profileUser')?.value, password: $('#profilePassword')?.value, profile: form.dataset.editId || '' };
      if (!payload.url && !payload.profile) { show('error', 'اكتب رابط السيرفر الأول'); $('#profileUrl')?.focus(); return; }
      button.disabled = true; show('pending', 'جارٍ الاتصال بالسيرفر…');
      try {
        const res = await fetch('/api/profiles/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(25000) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'تعذّر الاتصال');
        if (!data.ok) return show('error', data.message || 'الاتصال فشل');
        if (data.kind === 'm3u') return show('ok', `✓ القائمة شغالة · ${data.entries}${data.partial ? '+' : ''} عنصر · ${data.ms} ms`);
        const parts = ['✓ الاتصال ناجح', data.status && `الحالة: ${data.status}`, data.unlimited ? 'بدون تاريخ انتهاء' : data.expires && `ينتهي: ${data.expires}`, data.max != null && `الاتصالات: ${data.active ?? 0} من ${data.max}`, `${data.ms} ms`].filter(Boolean);
        show(data.status === 'Disabled' ? 'error' : 'ok', parts.join(' · '));
        const expiry = $('#profileExpiry');
        if (expiry && !expiry.value && data.expires) expiry.value = data.expires;
      } catch (error) {
        show('error', error.name === 'TimeoutError' ? 'السيرفر ما ردش في الوقت المحدد' : error.message);
      } finally { button.disabled = false; }
    });
  }

  // ---- Search box for the Control Center ----
  function installSettingsSearch() {
    const view = $('#mainView'), jump = $('.settings-jump', view);
    if (!jump || $('#settingsSearch', view)) return;
    const wrap = make('div', { className: 'settings-search' });
    const input = make('input', { type: 'search', id: 'settingsSearch', placeholder: 'ابحث في الإعدادات… (مثلًا: ترجمة، صوت، بوستر)', autocomplete: 'off' });
    input.setAttribute('aria-label', 'بحث في الإعدادات');
    const empty = make('p', { className: 'settings-search-empty', hidden: true }, 'مفيش إعداد بالاسم ده');
    wrap.append(input, empty);
    jump.before(wrap);
    const normalize = s => s.toLowerCase().replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u065F]/g, '');
    input.addEventListener('input', () => {
      const q = normalize(input.value.trim());
      let shown = 0;
      for (const section of view.querySelectorAll('.studio-groups > .studio-section, .studio-groups > *')) {
        const head = normalize($('.studio-section-head', section)?.textContent || '');
        const rows = [...section.querySelectorAll('.setting-row')];
        let visible = 0;
        for (const row of rows) { const hit = !q || head.includes(q) || normalize(row.textContent).includes(q); row.hidden = !hit; if (hit) visible++; }
        const keep = !q || visible > 0 || (!rows.length && normalize(section.textContent).includes(q));
        section.hidden = !keep; if (keep) shown++;
      }
      jump.hidden = Boolean(q);
      empty.hidden = !q || shown > 0;
      // A search looks through every setting, advanced ones included.
      view.classList.toggle('azure-searching', Boolean(q));
    });
    installSettingsMode(view, wrap);
  }

  // ---- Navigation: content stays in the bar, tools go into one menu ----
  // The tool buttons are moved, not copied, so app.js keeps handling them: views via its
  // document-level [data-view] listener, and #manageBtn via its own click listener.
  const TOOLS_LABEL = { ar: 'الأدوات', en: 'Tools', fr: 'Outils', it: 'Strumenti', es: 'Herramientas' };
  function installToolsMenu() {
    const nav = $('#sidebar .nav');
    if (!nav || $('#toolsNavToggle')) return;
    const tools = ['downloads', 'playlist', 'settings'].map(v => $(`.nav-item[data-view="${v}"]`, nav)).concat($('#manageBtn', nav)).filter(Boolean);
    if (!tools.length) return;
    const toggle = make('button', { type: 'button', className: 'nav-item', id: 'toolsNavToggle' });
    toggle.setAttribute('popovertarget', 'toolsNavPanel');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-haspopup', 'menu');
    toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg><span></span><svg class="tools-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
    const panel = make('div', { id: 'toolsNavPanel', className: 'more-nav-panel' });
    panel.setAttribute('popover', '');
    panel.setAttribute('aria-label', 'الأدوات');
    panel.append(...tools);
    nav.append(toggle);
    nav.after(panel);
    const label = () => { $('span', toggle).textContent = TOOLS_LABEL[$('#interfaceLanguage')?.value] || TOOLS_LABEL.ar; };
    label();
    $('#interfaceLanguage')?.addEventListener('change', () => setTimeout(label));
    toggle.addEventListener('click', () => {
      const r = toggle.getBoundingClientRect(), width = panel.getBoundingClientRect().width || 236;
      panel.style.top = Math.round(r.bottom + 6) + 'px';
      panel.style.left = Math.max(8, Math.min(innerWidth - width - 8, r.right - width)) + 'px';
    });
    panel.addEventListener('toggle', () => toggle.setAttribute('aria-expanded', String(panel.matches(':popover-open'))));
    // Close after choosing; app.js's own handlers run first because they listen on document/buttons.
    panel.addEventListener('click', ev => { if (ev.target.closest('button')) setTimeout(() => { if (panel.matches(':popover-open')) panel.hidePopover(); }); });
    // Show the menu as "current" while one of its pages is open.
    const sync = () => toggle.classList.toggle('in-section', Boolean(panel.querySelector('.nav-item.active')));
    new MutationObserver(sync).observe(panel, { subtree: true, attributes: true, attributeFilter: ['class'] });
    sync();
  }

  // ---- Basic / all settings ----
  // Everyday options stay visible; tuning, cache, keys and diagnostics move behind "كل الإعدادات".
  const ADVANCED_ROWS = new Set(['images', 'animations', 'motionPreview', 'cardPreview', 'posterShape', 'showBadges', 'pageSize', 'catalogCacheMinutes', 'seekStep', 'hlsQuality', 'buffer', 'stats', 'pauseOnBlur', 'playerTips', 'alwaysOnTop']);
  const ADVANCED_SECTIONS = new Set(['speechOptions', 'azureRatingsSettings', 'control-section-7', 'control-section-8']);
  const MODE_KEY = 'azure.settings.mode';
  function applySettingsMode(view) {
    const groups = $('.studio-groups', view), jump = $('.settings-jump', view);
    if (!groups) return;
    const basic = (localStorage.getItem(MODE_KEY) || 'basic') === 'basic';
    const sections = [...groups.children];
    sections.forEach((section, index) => {
      const rows = [...section.querySelectorAll('.setting-row')];
      for (const row of rows) row.classList.toggle('azure-advanced', ADVANCED_ROWS.has($('[data-setting]', row)?.dataset.setting));
      const advancedSection = ADVANCED_SECTIONS.has(section.id) || (rows.length > 0 && rows.every(r => r.classList.contains('azure-advanced')));
      section.classList.toggle('azure-advanced', advancedSection);
      jump?.children[index]?.classList.toggle('azure-advanced', advancedSection);
    });
    view.classList.toggle('azure-basic-mode', basic);
    for (const b of view.querySelectorAll('.settings-mode button')) b.setAttribute('aria-pressed', String((b.dataset.mode === 'basic') === basic));
    const hiddenCount = basic ? view.querySelectorAll('.studio-groups .setting-row.azure-advanced').length + sections.filter(s => s.classList.contains('azure-advanced')).length : 0;
    const note = $('.settings-mode small', view);
    if (note) note.textContent = basic ? `${hiddenCount} إعداد متقدم مخفي` : 'كل الإعدادات ظاهرة';
  }
  function installSettingsMode(view, wrap) {
    const mode = make('div', { className: 'settings-mode' });
    mode.setAttribute('role', 'group'); mode.setAttribute('aria-label', 'عرض الإعدادات');
    for (const [key, text] of [['basic', 'أساسي'], ['all', 'كل الإعدادات']]) {
      const b = make('button', { type: 'button' }, text); b.dataset.mode = key;
      b.addEventListener('click', () => { localStorage.setItem(MODE_KEY, key); applySettingsMode(view); });
      mode.append(b);
    }
    mode.append(make('small'));
    wrap.prepend(mode);
    applySettingsMode(view);
  }

  // ---- Language badge next to the globe ----
  function syncLanguageBadge() {
    const select = $('#interfaceLanguage'), label = select?.closest('.interface-language');
    if (!label) return;
    const codes = { ar: 'ع', en: 'EN', fr: 'FR', it: 'IT', es: 'ES' };
    label.dataset.lang = codes[select.value] || select.value.toUpperCase();
    label.title = select.selectedOptions[0]?.textContent || '';
    if (!select.dataset.badge) { select.dataset.badge = '1'; select.addEventListener('change', () => setTimeout(syncLanguageBadge)); }
  }

  // The settings section bar sticks right under the (now sticky) top bar.
  const bar = $('#sidebar');
  if (bar && 'ResizeObserver' in window) new ResizeObserver(() => document.documentElement.style.setProperty('--azure-bar-height', Math.round(bar.getBoundingClientRect().height) + 'px')).observe(bar);

  const run = () => { installToolsMenu(); installConnectionTest(); installSettingsSearch(); syncLanguageBadge(); };
  run();
  const view = $('#mainView');
  if (view) new MutationObserver(() => { installSettingsSearch(); syncLanguageBadge(); }).observe(view, { childList: true });
})();
