import { normalizeSearchText,remembered } from './nova-search.js';
const quality = /\b(?:2160p|1080[pi]|720p|480p|4k|uhd|fhd|full\s*hd|hd|sd|hdr10\+?|hdr|bluray|blu[- ]ray|web[- ]?dl|web[- ]?rip|hevc|x26[45]|h\.?26[45])\b/gi;
const digits=s=>String(s||'').replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
export function titleYear(item){
  return String(item?.year||'').match(/(?:19|20)\d{2}/)?.[0]||String(item?.name||'').match(/[(\[]((?:19|20)\d{2})[)\]]/)?.[1]||'';
}
export const cleanTitle=remembered(name=>normalizeSearchText(digits(name).replace(quality,' ').replace(/[(\[](?:19|20)\d{2}[)\]]/g,' ')));
export function workIdentity(item,type=item?.type){
  const name=cleanTitle(item?.name),year=titleYear(item);
  return type&&name&&(year||type==='live')?[type,name,year].join('|'):'';
}
export function advertisedHeight(name){
  const n=String(name||'');
  if(/\b(?:4k|2160p|uhd)\b/i.test(n))return 2160;
  if(/\b(?:fhd|1080[pi]|full\s*hd)\b/i.test(n))return 1080;
  if(/\b(?:hd|720p)\b/i.test(n))return 720;
  return /\b(?:480p|sd)\b/i.test(n)?480:0;
}
export function familyKey(item){
  const n=cleanTitle(item.name);
  const match=item.type==='series'?n.match(/^(.*?)\s+(?:season|s|الموسم)\s*(\d+)\b/iu):n.match(/^(.*?)\s+(?:part|chapter|الجزء|جزء)\s*(\d+|i{1,3}|iv|v)\b/iu);
  return match?.[1]||n;
}
const ignore=new Set(normalizeSearchText('عاوز عايز عاوزة هات اعرض وريني اقترح لي فيلم افلام مسلسل مسلسلات عن فيه فيها من the a an show me find movie movies film series about where with من فضلك').split(' '));
const translations=['أكشن action','مغامرة adventure','كوميدي كوميديا comedy','دراما drama','جريمة crime','سرقة سطو robbery heist','سجن prison','فضاء space','رعب horror','غموض mystery','عائلي family','رومانسي romance','وثائقي documentary','تحقيق detective investigation','سيارات cars','محامي lawyer','سفر travel'].map(x=>normalizeSearchText(x).split(' '));
export function queryTerms(query){
  const tokens=normalizeSearchText(query).split(' ').filter(Boolean),meaningful=tokens.filter(t=>!ignore.has(t));
  return (meaningful.length?meaningful:tokens.filter(t=>!ignore.has(t))).map(t=>translations.find(x=>x.includes(t))||[t]);
}
