/** Export helper used in NOVA Playlist Studio. Exported Xtream URLs may include account credentials. */
export function sanitizeM3uField(input) { return String(input ?? '').replace(/[\r\n\u0000-\u001f]/g, ' ').replace(/"/g, "'").trim(); }
export function playlistText(entries, format='m3u') {
  const items = entries.filter(x => {
    try { const u = new URL(x.url); return ['http:','https:'].includes(u.protocol); } catch { return false; }
  });
  if (format === 'txt') return items.map(x => x.url).join('\r\n') + '\r\n';
  if (format !== 'm3u') throw new Error('صيغة التصدير غير معروفة');
  const lines = ['#EXTM3U'];
  for (const x of items) {
    const label = sanitizeM3uField(x.name || 'Video');
    const group = sanitizeM3uField(x.group || 'NOVA');
    lines.push(`#EXTINF:-1 tvg-id="${sanitizeM3uField(x.tvgId)}" tvg-name="${label}" tvg-logo="${sanitizeM3uField(x.logo)}" group-title="${group}",${label}`);
    lines.push(x.url);
  }
  return lines.join('\r\n')+'\r\n';
}
