// NOVA Studio preferences: explicit schema and safe local-only storage.
export const DEFAULT_SETTINGS = Object.freeze({
  tvMode: false, theme: 'midnight', density: 'comfortable', posterSize: 'medium',
  language: 'ar',
  images: true, animations: true, cardPreview: true, motionPreview: true, personalPicks: true, showBadges: true, homeRecent: true,
  showHero: true, showCategories: true, favoriteFirst: false, posterShape: 'portrait',
  sort: 'default', pageSize: 60, catalogCacheMinutes: 5,
  autoplay: true, autoNext: true, resume: true, volume: 85,
  speed: 1, seekStep: 10, playerEngine: 'auto', mpvEmbed: true, buffer: 'balanced', hlsQuality: 'auto', lowLatency: false,
  stats: false, subtitleSize: 100, confirmDelete: true,
  playerFit: 'contain', pauseOnBlur: false, playerTips: true, alwaysOnTop: false
});
export const ALLOWED = {
  theme: ['midnight', 'light', 'space', 'stark', 'stargate', 'cinema', 'gallery'], language: ['ar','en','fr','it','es'],
  density: ['comfortable', 'compact', 'spacious'], posterSize: ['small', 'medium', 'large'],
  sort: ['default', 'name-asc', 'name-desc', 'newest', 'oldest', 'rating'],
  playerEngine: ['auto', 'web', 'native'], buffer: ['fast', 'balanced', 'stable'], hlsQuality: ['auto','highest','lowest','720','1080'], posterShape: ['portrait', 'square'], playerFit: ['contain','cover','fill']
};
export const RANGES = {pageSize: [24, 120], catalogCacheMinutes: [1, 30], volume: [0, 100], speed: [0.5, 2], seekStep: [5, 60], subtitleSize: [75, 200]};
export function normalizeSettings(candidate = {}) {
  const result = { ...DEFAULT_SETTINGS };
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return result;
  for (const [key, fallback] of Object.entries(DEFAULT_SETTINGS)) {
    const value = candidate[key];
    if (typeof fallback === 'boolean') { if (typeof value === 'boolean') result[key] = value; }
    else if (ALLOWED[key]) { if (ALLOWED[key].includes(value)) result[key] = value; }
    else if (RANGES[key]) { if (typeof value === 'number' && Number.isFinite(value)) result[key] = Math.min(RANGES[key][1], Math.max(RANGES[key][0], value)); }
  }
  return result;
}
export function sortItems(items, mode) {
  if (!Array.isArray(items) || mode === 'default') return items;
  const output = items.slice();
  if (mode === 'name-asc' || mode === 'name-desc') {
    output.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), ['ar', 'en'], { sensitivity: 'base', numeric: true }) * (mode === 'name-desc' ? -1 : 1));
  } else {
    const number = (x, key) => {
      const n = Number(x[key]); return Number.isFinite(n) ? n : 0;
    };
    output.sort((a, b) => mode === 'rating' ? number(b, 'rating') - number(a, 'rating') :
      mode === 'newest' ? (number(b, 'year') || number(b, 'added')) - (number(a, 'year') || number(a, 'added')) :
      (number(a, 'year') || number(a, 'added')) - (number(b, 'year') || number(b, 'added')));
  }
  return output;
}
export function srtToVtt(content) {
  const text = String(content || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (text.startsWith('WEBVTT')) return text;
  return 'WEBVTT\n\n' + text.replace(/(\d\d:\d\d:\d\d),(\d{1,3})/g, (_m, a, b) => `${a}.${b.padEnd(3, '0')}`);
}
export function prettyTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--';
  const s = Math.floor(seconds), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

/** Choose a default HLS quality if a multi-bitrate playlist is available. -1 = ABR. */
export function chooseHlsLevel(levels, preference='auto') {
  if(!Array.isArray(levels)||!levels.length||preference==='auto')return -1;
  const indexed=levels.map((level,i)=>({i,height:Number(level.height)||0,bitrate:Number(level.bitrate)||0}));
  indexed.sort((a,b)=>a.height-b.height||a.bitrate-b.bitrate);
  if(preference==='highest')return indexed[indexed.length-1].i;
  if(preference==='lowest')return indexed[0].i;
  const ceiling=Number(preference);
  if(![720,1080].includes(ceiling))return -1;
  const below=indexed.filter(v=>v.height&&v.height<=ceiling);
  return below.length?below[below.length-1].i:indexed[0].i;
}
