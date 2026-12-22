import {filmMinutes} from './film-length.js';
import {castNames} from './cast-search.js';
/** NOVA shared content contract: works in Node.js and the Electron renderer. */
export const MEDIA_TYPES = Object.freeze(['live', 'movie', 'series']);
export const DIRECT_DOWNLOAD_EXTENSIONS = Object.freeze(['mp4', 'mkv', 'avi', 'mov', 'ts', 'm4v', 'webm']);
export function isDirectDownloadExtension(ext) {
  return DIRECT_DOWNLOAD_EXTENSIONS.includes(String(ext || '').toLowerCase().replace(/^\./, ''));
}
export function isHlsExtension(ext) { return /^(m3u8|m3u)$/i.test(String(ext || '')); }
export function normalizeXtreamItems(items, type) {
  if (!Array.isArray(items)) return [];
  return items.slice(0, 50000).map(item => ({
    id: String(type === 'series' ? item.series_id : item.stream_id),
    name: String(item.name || item.title || 'Untitled'),
    imdb:/^tt\d{5,12}$/i.test(item.imdb_id||item.imdb||'')?String(item.imdb_id||item.imdb).toLowerCase():'',
    tmdb:/^[1-9]\d{0,9}$/.test(item.tmdb_id||item.tmdb||'')?String(item.tmdb_id||item.tmdb):'',
    categoryId: String(item.category_id ?? ''),
    logo: String(item.stream_icon || item.cover || item.cover_big || ''),
    rating: String(Number(item.rating)>0?item.rating:Number(item.rating_5based)>0?Math.min(10,Number(item.rating_5based)*2):''),
    year: String(item.releaseDate || item.release_date || item.year || item.first_air_date || ''),
    genre: String(item.genre||'').slice(0,160), plot:String(item.plot||item.description||'').slice(0,16000), cast:castNames(item.cast||item.actors).join(', ').slice(0,1500),
    ...(type==='movie'&&filmMinutes(item)?{filmMinutes:filmMinutes(item)}:{}),
    added: String(item.added || ''),
    extension: String(item.container_extension || (type === 'live' ? 'm3u8' : 'mp4')),
    epgId: String(item.epg_channel_id || '')
  })).filter(item => item.id && item.id !== 'undefined');
}
export function flattenEpisodes(episodes) {
  if (!episodes || typeof episodes !== 'object') return [];
  return Object.entries(episodes).sort(([a], [b]) => Number(a) - Number(b)).flatMap(([season, list]) =>
    Array.isArray(list) ? list.map(ep => ({ ...ep, season: String(season) })) : []);
}
export function safeFilename(name, fallback = 'NOVA') {
  const cleaned = String(name ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');
  return (cleaned || fallback).slice(0, 110);
}
export function episodeFilename(seriesName, ep) {
  const season = String(ep.season || ep.season_number || 1).padStart(2, '0');
  const episode = String(ep.episode_num || 1).padStart(2, '0');
  const ext = String(ep.container_extension || 'mp4').toLowerCase();
  return `${safeFilename(seriesName)} - S${season}E${episode}.${/^[a-z0-9]{2,5}$/.test(ext) ? ext : 'mp4'}`;
}
