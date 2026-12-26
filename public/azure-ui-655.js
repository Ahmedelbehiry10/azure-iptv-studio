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
        if (data.kind === 'm3u') return show('ok', `✓ القائمة شغالة ${data.entries}${data.partial ? '+' : ''} عنصر ${data.ms} ms`);
        const parts = ['✓ الاتصال ناجح', data.status && `الحالة: ${data.status}`, data.unlimited ? 'بدون تاريخ انتهاء' : data.expires && `ينتهي: ${data.expires}`, data.max != null && `الاتصالات: ${data.active ?? 0} من ${data.max}`, `${data.ms} ms`].filter(Boolean);
        show(data.status === 'Disabled' ? 'error' : 'ok', parts.join(' '));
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

  // ---- Basic / all settings ----
  // Everyday options stay visible; tuning, cache, keys and diagnostics move behind "كل الإعدادات".
  const ADVANCED_ROWS = new Set(['images', 'animations', 'motionPreview', 'cardPreview', 'posterShape', 'showBadges', 'pageSize', 'catalogCacheMinutes', 'seekStep', 'hlsQuality', 'buffer', 'stats', 'pauseOnBlur', 'playerTips', 'alwaysOnTop']);
  const ADVANCED_SECTIONS = new Set(['azureRatingsSettings', 'control-section-7', 'control-section-8', 'control-section-9']);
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
    if (note) note.textContent = basic ? `${hiddenCount} إعداد تاني في «كل الإعدادات»` : 'كل الإعدادات ظاهرة';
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

  const run = () => { installConnectionTest(); installSettingsSearch(); syncLanguageBadge(); };
  run();
  const view = $('#mainView');
  if (view) new MutationObserver(() => { installSettingsSearch(); syncLanguageBadge(); }).observe(view, { childList: true });
})();
