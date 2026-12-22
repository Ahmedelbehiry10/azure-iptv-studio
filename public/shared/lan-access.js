// Shows, inside the Watch Party and Cast panels, whether Windows lets other devices on the network reach this program,
// with a button that asks Windows (UAC) to allow it on private networks only.
const TEXT = {
  ar: {
    blocked: 'جدار حماية ويندوز يمنع الهاتف والتلفزيون من الوصول إلى البرنامج، فلن يفتح رابط الدعوة ولن يبدأ العرض.',
    allow: 'السماح على الشبكة الخاصة', working: 'وافق على طلب ويندوز…',
    done: 'تم السماح. أعد المحاولة من الجهاز الآخر.', declined: 'لم تتم الموافقة، فلم يتغير شيء.', failed: 'تعذّر إضافة الإذن. أضفه من إعدادات جدار الحماية.',
    publicNet: 'شبكة الإنترنت الحالية مضبوطة كشبكة «عامة»، وويندوز يمنع فيها وصول الأجهزة الأخرى. اجعلها «خاصة» إذا كانت شبكة منزلك.',
    openNet: 'فتح إعدادات الشبكة'
  },
  en: {
    blocked: 'Windows Firewall stops your phone and TV from reaching the app, so the invite link will not open and casting will not start.',
    allow: 'Allow on private networks', working: 'Approve the Windows prompt…',
    done: 'Allowed. Try again from the other device.', declined: 'Not approved, nothing changed.', failed: 'Could not add the rule. Add it in Firewall settings.',
    publicNet: 'This network is set to Public, where Windows blocks other devices. Set it to Private if it is your home network.',
    openNet: 'Open network settings'
  }
};

export async function lanAccessNotice(host, language = document.documentElement.lang) {
  const api = window.novaDesktop?.lanAccess;
  host.querySelector(':scope > .lan-access')?.remove();
  if (!api) return;
  let state;
  try { state = await api.status(); } catch { return; }
  if (!host.isConnected || !state?.supported || state.allowed) return;
  const t = TEXT[String(language).startsWith('en') ? 'en' : 'ar'];
  const box = document.createElement('div');
  box.className = 'lan-access';
  box.setAttribute('role', 'alert');
  const text = document.createElement('p'), button = document.createElement('button'), note = document.createElement('small');
  button.type = 'button';
  if (state.publicNetwork) {
    text.textContent = t.publicNet; button.textContent = t.openNet;
    button.onclick = () => api.network().catch(() => {});
  } else {
    text.textContent = t.blocked; button.textContent = t.allow;
    button.onclick = async () => {
      button.disabled = true; note.textContent = t.working;
      const result = await api.allow().catch(() => ({ok: false}));
      const after = result.ok ? await api.status().catch(() => null) : null;
      if (after?.allowed) { box.classList.add('ok'); text.textContent = t.done; button.remove(); note.textContent = ''; return; }
      note.textContent = result.declined ? t.declined : t.failed; button.disabled = false;
    };
  }
  box.append(text, button, note);
  host.querySelector(':scope > .lan-access')?.remove();
  host.prepend(box);
}
