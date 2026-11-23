/** Xtream short-EPG normalization without copying URLs or subscription credentials. */
export function decodeEpgText(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  // An Xtream provider may return ordinary text rather than base64.
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(raw) || raw.length < 8 || raw.length % 4 !== 0) return raw;
  try {
    const data = atob(raw);
    const bytes = Uint8Array.from(data, c => c.charCodeAt(0));
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes).trim();
    if (!decoded || /[\u0000-\u0008\u000e-\u001f]/.test(decoded)) return raw;
    return decoded;
  } catch { return raw; }
}
export function epgTime(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value === 'number' || /^\d{10,13}$/.test(String(value))) {
    const n = Number(value);
    const ms = n < 1e11 ? n * 1000 : n;
    return Number.isFinite(ms) && ms > 0 ? ms : null;
  }
  const string = String(value).trim();
  // Xtream frequently returns naive provider-local time, without an offset.
  // We deliberately do not convert those strings into absolute time.
  if (!/[Zz]|[+-]\d\d:?\d\d$/.test(string)) return null;
  const ms = Date.parse(string.replace(' ', 'T'));
  return Number.isFinite(ms) ? ms : null;
}
export function normalizeEpgEntries(raw, now = Date.now()) {
  const entries = Array.isArray(raw) ? raw : (raw?.epg_listings ?? []);
  if (!Array.isArray(entries)) return [];
  return entries.slice(0, 16).map((x, i) => {
    const startMs = epgTime(x.start_timestamp ?? x.start);
    const endMs = epgTime(x.stop_timestamp ?? x.end_timestamp ?? x.end ?? x.stop);
    const title = decodeEpgText(x.title || x.name || '').slice(0, 160);
    const description = decodeEpgText(x.description || '').slice(0, 220);
    const startLabel = String(x.start || '').slice(0, 19);
    const endLabel = String(x.end || x.stop || '').slice(0, 19);
    return { title: title || 'برنامج غير معروف', description, startMs, endMs, startLabel, endLabel, order: i };
  }).filter(x => x.title || x.startLabel).sort((a,b) => (a.startMs ?? Infinity) - (b.startMs ?? Infinity) || a.order-b.order)
    .filter(x => x.endMs === null || x.endMs >= now - 60_000);
}
export function nowAndNext(raw, now = Date.now()) {
  const programs = normalizeEpgEntries(raw, now);
  if (!programs.length) return { current: null, next: null, programs: [] };
  const active = programs.findIndex(x => x.startMs !== null && x.endMs !== null && x.startMs <= now && x.endMs > now);
  const nextFuture = programs.findIndex(x => x.startMs !== null && x.startMs > now);
  const index = active >= 0 ? active : (nextFuture >= 0 ? nextFuture : 0);
  return { current: programs[index], next: programs[index+1] ?? null, programs, isLiveNow: active >= 0 };
}
export function epgClock(program) {
  if (!program) return '—';
  if (program.startMs !== null) return new Intl.DateTimeFormat('en-GB', { hour:'2-digit',minute:'2-digit' }).format(program.startMs);
  return program.startLabel.match(/\d{2}:\d{2}/)?.[0] || '—';
}
