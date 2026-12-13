import {seasonParts,groupSeasonCards} from './series-seasons.js';
import {cleanTitle,titleYear,advertisedHeight} from './media-identity.js';

export function externalIds(row){
  const imdb=[row.imdb,row.imdb_id].map(String).find(v=>/^tt\d{5,12}$/.test(v));
  const tmdb=[row.tmdb,row.tmdb_id].map(String).find(v=>/^[1-9]\d{0,11}$/.test(v));
  return {...(imdb?{imdb}:{}),...(tmdb?{tmdb}:{})};
}
// A crosswalk is valid only if both identifiers agree unambiguously.
export function identityIndex(rows){
  const pairs=new Map(), names=new Map();
  const add=(map,k,v)=>{if(!map.has(k))map.set(k,new Set());map.get(k).add(v);};
  const one=(map,k)=>map.get(k)?.size===1?[...map.get(k)][0]:null;
  const ids=row=>{
    const {imdb,tmdb}=externalIds(row);
    return [imdb&&row.type+'|imdb|'+imdb,tmdb&&row.type+'|tmdb|'+tmdb];
  };
  for(const row of rows){
    const [i,t]=ids(row);
    if(i&&t){add(pairs,i,t);add(pairs,t,i);}
  }
  function resolve(row){
    const [i,t]=ids(row);
    if(i&&t&&(one(pairs,i)!==t||one(pairs,t)!==i))return i+'|'+t;
    const other=one(pairs,t);
    return i||(other&&one(pairs,other)===t?other:t);
  }
  const fallback=row=>[row.type,cleanTitle(row.name),titleYear(row)].join('|');
  for(const row of rows){
    const id=resolve(row);
    if(id&&titleYear(row))add(names,fallback(row),id);
  }
  return row=>row.type==='live'?null:resolve(row)||one(names,fallback(row));
}
// Missing years are grouped as *possible* matches, never asserted identical.
export function groupUnifiedResults(rows, { collapse = true } = {}) {
  const groups = [];
  const seasonDates=new Map();
  const series=(Array.isArray(rows)?rows:[]).filter(r=>r?.type==='series');
  for(const card of groupSeasonCards(series)){
    for(const source of card.seasonVariants||[])seasonDates.set(source.profile+'|'+source.id,card.year||'');
  }
  const lookup = new Map();
  const identity=identityIndex((Array.isArray(rows)?rows:[]).filter(r=>r?.profile&&r.id&&r.name&&r.type!=='live'));
  for (const raw of Array.isArray(rows) ? rows : []) {
    if (!raw || !['live','movie','series'].includes(raw.type)) continue;
    const name = String(raw.name || '').trim();
    if (!name || !raw.profile || !raw.id) continue;
    const year = seasonDates.get(raw.profile+'|'+raw.id)??titleYear(raw);
    const part=raw.type==='series'?seasonParts(name):{name,number:null};
    const verified=identity(raw);
    const key=verified||[raw.type,cleanTitle(part.name),year,...(!year&&part.number!==null?[raw.profile]:[])].join('|');
    // Ignore literal identical source IDs, but allow multiple distinct sources.
    const item = { ...raw, name, year:titleYear(raw)||year };
    const existing = collapse ? lookup.get(key) : null;
    if (existing) {
      if(!existing.year&&year)existing.year=year;
      if (!existing.sources.some(s => s.profile===item.profile && s.id===item.id)) existing.sources.push(item);
    } else {
      const group = { key: collapse ? key : `${key}|${groups.length}`, type:item.type,
        name:part.name, year, logo:item.logo||'', rating:item.rating||'', sources:[item], tentative:!verified&&!year && item.type!=='live' };
      groups.push(group);
      if (collapse) lookup.set(key, group);
    }
  }
  // More alternate sources first, then maintain provider result order.
  for(const g of groups)g.sources.sort((a,b)=>advertisedHeight(b.name)-advertisedHeight(a.name));
  groups.sort((a,b)=>b.sources.length-a.sources.length);
  return groups;
}
export function sanitizeUnifiedItem(item, profile, type) {
  if (!item || typeof item!=='object') return null;
  const id=String(item.id||'').slice(0,48);
  const name=String(item.name||'').slice(0,350).trim();
  if (!id||!name||!['live','movie','series'].includes(type)) return null;
  const safeLogo = (()=>{
    try {
      const u=new URL(String(item.logo||''));
      if (!['http:','https:'].includes(u.protocol)||u.username||u.password||
        profile.kind==='m3u'||
        [profile.username,profile.password].some(secret=>secret && secret.length>=3 && u.href.includes(secret))||
        [...u.searchParams.keys()].some(k=>/^(?:username|user|password|pass|token|key|api_?key|auth|signature)$/i.test(k)))return '';
      return u.href.slice(0,1200);
    } catch { return ''; }
  })();
  return {profile:String(profile.id),profileName:String(profile.name).slice(0,60),
    type,id,name,...(type==='live'?{}:externalIds(item)),year:String(item.year||'').slice(0,12),rating:String(item.rating||'').slice(0,20),
    extension:String(item.extension||'').slice(0,12),logo:safeLogo};
}
