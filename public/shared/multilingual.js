import {normalizeSearchText} from './nova-search.js';
import {discoveryIntent} from './discovery-intent.js';
export const aliasKey=s=>normalizeSearchText(String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)-(c>='۰'?1776:1632)));
const aliases=new Map();
for(const [mode,canonical,...names] of [
 ['actor','Adel Emam','Adel Imam','Adil Imam','عادل إمام','عادل امام','عادل الأمام'],
 ['title','7 Dogs','Seven Dogs','٧ دوجز','7 دوجس','سبعة كلاب','سفن دوجز','Sept chiens','Siete perros','Sette cani'],
 ['topic','outer space','space','الفضاء','فضاء','الفضاء الخارجي','espace','espacio','spazio','Weltraum','uzay','космос','宇宙','太空','우주','espaço','अंतरिक्ष'],
 ['topic','time travel','السفر عبر الزمن','سفر عبر الزمن','voyage dans le temps','viaje en el tiempo','Zeitreise'],
 ['topic','bank robbery','سرقة بنك','سطو على بنك','braquage de banque','robo de banco'],
 ['topic','amnesia','فقدان الذاكرة','فقد الذاكرة','amnésie','pérdida de memoria'],
 ['topic','comedy','كوميديا','كوميدي','comédie','comedia','Komödie'],['topic','horror','رعب','الرعب','horreur','terror'],
 ['topic','science fiction','خيال علمي','الخيال العلمي','science-fiction','ciencia ficción']]){
 const item={mode,canonical,aliases:[canonical,...names]};for(const n of item.aliases)aliases.set(aliasKey(n),item);}
export function localMeaning(raw){const i=discoveryIntent(raw),s=i.text.replace(/^(?:(?:des |un |je cherche |busca |suche )?(?:films?|películas|filme) (?:avec |sur |sobre |mit |über |con )?|電影|电影)/iu,'');return aliases.get(aliasKey(s))||aliases.get(aliasKey(raw));}
export function canon(m,type){return (type==='movie'?'movies ':type==='series'?'series ':'')+(m.mode==='actor'?'starring ':m.mode==='topic'?'about ':'')+m.canonical;}
export function languages(s,ui){const scripts=[['ar',/\p{Script=Arabic}/u],['ru',/\p{Script=Cyrillic}/u],['ja',/[\p{Script=Hiragana}\p{Script=Katakana}]/u],['zh',/\p{Script=Han}/u],['hi',/\p{Script=Devanagari}/u],['ko',/\p{Script=Hangul}/u],['de',/[ßäö]|\b(?:mit|über|filme)\b/i],['fr',/[œèêç]|\b(?:avec|des|une)\b/i],['es',/[ñ¿í]|\b(?:peliculas|sobre)\b/i],['it',/\b(?:consiglia|sulla|vorrei)\b/i]];return [...new Set([scripts.find(([,r])=>r.test(s))?.[0],ui,'en','mul'].filter(Boolean))];}
