import { cleanTitle,titleYear } from './media-identity.js';
/** Safe metadata matching: never includes playable URLs or account credentials. */
export function canonicalYear(value) {
  return String(value||'').match(/(?:19|20)\d{2}/)?.[0]||'';
}
export function sourceKey(row){
  return `${String(row?.profile||'')}:${String(row?.type||'')}:${String(row?.id||'')}`;
}
export function matchingSources(rows, original, {allowTentative=true}={}){
  if(!original?.profile || !original?.id || !['live','movie','series'].includes(original.type))return [];
  const target=cleanTitle(original.name);
  const year=titleYear(original);
  const chosen=new Map();
  for(const raw of [original,...(Array.isArray(rows)?rows:[])]){
    if(!raw||raw.type!==original.type||!raw.profile||!raw.id)continue;
    if(cleanTitle(raw.name)!==target)continue;
    const otherYear=titleYear(raw);
    if(year&&otherYear&&year!==otherYear)continue;
    const tentative=raw.type!=='live'&&(!year||!otherYear);
    if(tentative&&!allowTentative)continue;
    const row={profile:String(raw.profile),profileName:String(raw.profileName||raw.profile),
      id:String(raw.id),type:raw.type,name:String(raw.name||''),year:otherYear,
      extension:String(raw.extension||''),logo:String(raw.logo||''),tentative};
    chosen.set(sourceKey(row),row);
  }
  const selected=sourceKey(original);
  const first=chosen.get(selected);
  if(first){chosen.delete(selected);return [first,...chosen.values()];}
  return [...chosen.values()];
}
export function nextVerifiedSource(sources,active,alreadyTried=new Set()){
  const found=(Array.isArray(sources)?sources:[]).find(s=>!s.tentative&&sourceKey(s)!==active&&!alreadyTried.has(sourceKey(s)));
  return found||null;
}
/** A different provider's series IDs and episode IDs are NEVER interchangeable. */
export function findMatchingEpisode(originalEpisodes,currentId,alternateEpisodes){
  const origin=originalEpisodes?.find(ep=>String(ep.id)===String(currentId));
  if(!origin)return null;
  const sn=Number(origin.season||origin.season_number),en=Number(origin.episode_num);
  if(!Number.isInteger(sn)||!Number.isInteger(en)||en<1)return null;
  const matches=(alternateEpisodes||[]).filter(ep=>Number(ep.season||ep.season_number)===sn&&Number(ep.episode_num)===en);
  return matches.length===1 ? matches[0] : null;
}
