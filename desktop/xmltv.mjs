// XMLTV guide reader for M3U subscriptions.
// Streams the file (plain or gzip) and keeps only programmes for the playlist's channels,
// inside a time window, so even very large guides stay cheap in memory.
import {createGunzip} from 'node:zlib';

const ENTITIES = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'"};
export const decodeXml = s => String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? (() => { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; })() : ENTITIES[e.toLowerCase()] ?? m).trim();
// "20241220193000 +0200" (offset optional; without one the time is taken as UTC).
export function xmltvTime(value) {
  const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+-])?(\d\d)?:?(\d\d)?/.exec(String(value || '').trim());
  if (!m) return null;
  const utc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
  const offset = m[7] ? (m[7] === '-' ? -1 : 1) * ((+m[8] || 0) * 60 + (+m[9] || 0)) * 60000 : 0;
  return utc - offset;
}
// Names are matched loosely: case, spaces, punctuation and quality tags (HD, FHD, 4K…) are ignored.
export const channelKey = s => String(s || '').toLowerCase().normalize('NFKC').replace(/\b(?:fhd|uhd|hd|sd|4k|hevc|h265|1080p?|720p?)\b/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
const attr = (tag, name) => { const m = new RegExp('\\s' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')', 'i').exec(tag); return m ? decodeXml(m[2] ?? m[3]) : ''; };
const firstText = (xml, name) => { const m = new RegExp('<' + name + '\\b[^>]*>([\\s\\S]*?)</' + name + '>', 'i').exec(xml); return m ? decodeXml(m[1].replace(/<[^>]+>/g, '')) : ''; };

/**
 * @param stream   Node readable with the raw response body.
 * @param wanted   {ids:Set<string>, names:Set<string>} from the playlist (tvg-id, channelKey(name)).
 * @returns {Map<string, Array>} guide id -> programmes, plus `.names` (channelKey -> guide id).
 */
export async function readXmltv(stream, wanted, {from = Date.now() - 3 * 3600e3, to = Date.now() + 30 * 3600e3, maxBytes = 400e6, perChannel = 60} = {}) {
  const guide = new Map(), names = new Map(), byName = new Set();   // byName: guide ids whose name is in the playlist
  let buffer = '', size = 0, first = true, source = stream;
  // Decide on gzip from the first bytes, not from headers (servers often mislabel it).
  const chunks = (async function* () {
    for await (const chunk of source) yield chunk;
  })();
  let head = await chunks.next();
  if (head.done) return Object.assign(guide, {names});
  const isGzip = head.value[0] === 0x1f && head.value[1] === 0x8b;
  let body;
  if (isGzip) {
    const gunzip = createGunzip();
    (async () => { try { gunzip.write(head.value); for await (const c of chunks) if (!gunzip.write(c)) await new Promise(r => gunzip.once('drain', r)); gunzip.end(); } catch (e) { gunzip.destroy(e); } })();
    body = gunzip;
  } else body = (async function* () { yield head.value; yield* chunks; })();
  const decoder = new TextDecoder('utf-8');
  const want = id => wanted.ids.has(id) || byName.has(id);
  for await (const chunk of body) {
    size += chunk.length;
    if (size > maxBytes) throw Error('ملف دليل البرامج أكبر من الحد المسموح');
    buffer += decoder.decode(chunk, {stream: true});
    if (first) { if (!/<tv[\s>]/i.test(buffer) && buffer.length > 4096) throw Error('الرابط ليس ملف XMLTV'); if (/<tv[\s>]/i.test(buffer)) first = false; }
    let cut = 0;
    // <channel id="x"><display-name>Name</display-name>…</channel>
    for (const m of buffer.matchAll(/<channel\b([^>]*)>([\s\S]*?)<\/channel>/gi)) {
      const id = attr(m[1], 'id');
      if (id) for (const d of m[2].matchAll(/<display-name\b[^>]*>([\s\S]*?)<\/display-name>/gi)) { const k = channelKey(decodeXml(d[1])); if (k && !names.has(k)) names.set(k, id); if (k && wanted.names.has(k)) byName.add(id); }
      cut = Math.max(cut, m.index + m[0].length);
    }
    // <programme start="" stop="" channel="">…</programme>
    for (const m of buffer.matchAll(/<programme\b([^>]*)>([\s\S]*?)<\/programme>/gi)) {
      cut = Math.max(cut, m.index + m[0].length);
      const id = attr(m[1], 'channel');
      if (!id || !want(id)) continue;
      const start = xmltvTime(attr(m[1], 'start')), stop = xmltvTime(attr(m[1], 'stop'));
      if (start == null || stop == null || stop <= from || start >= to || stop <= start) continue;
      const list = guide.get(id) || [];
      if (list.length < perChannel * 2) list.push({title: firstText(m[2], 'title').slice(0, 300), description: firstText(m[2], 'desc').slice(0, 1500), start, stop});
      guide.set(id, list);
    }
    if (cut) buffer = buffer.slice(cut);
    // Guard against a malformed file growing the buffer forever.
    if (buffer.length > 4e6) buffer = buffer.slice(-1e6);
  }
  for (const [id, list] of guide) guide.set(id, list.sort((a, b) => a.start - b.start).slice(0, perChannel));
  return Object.assign(guide, {names});
}

// Looks up a playlist channel in a parsed guide: tvg-id first, then the channel name.
export function programmesFor(guide, item) {
  if (!guide) return [];
  if (item.epgId && guide.has(item.epgId)) return guide.get(item.epgId);
  const byName = guide.names?.get(channelKey(item.name));
  return (byName && guide.get(byName)) || [];
}
