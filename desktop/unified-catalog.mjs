import {tasteGenres,matchTaste} from '../public/shared/taste.js';
import {tagsFor,classify} from '../public/shared/collections.js';
import {compileSearch} from '../public/shared/search-plan.js';
import {groupSeasonCards} from '../public/shared/series-seasons.js';
import {externalIds,sanitizeUnifiedItem,groupUnifiedResults} from '../public/shared/unified-library.js';
import {normalizeSearchText} from '../public/shared/nova-search.js';
import {queryTerms,cleanTitle,familyKey} from '../public/shared/media-identity.js';

const cache=new Map();
export function clearUnified(profileId){
  for(const [k,v] of cache)if(!profileId||v.profile===profileId)cache.delete(k);
}
function sourceCatalog(p,type,load){
  const key=p.id+':'+type,hit=cache.get(key);
  if(hit?.until>Date.now()&&hit.provider===p)return hit.promise;
  const current={profile:p.id,provider:p,until:Date.now()+300000};
  current.promise=load(p,type,'').then(items=>(type==='series'?groupSeasonCards(items):items).map(raw=>{
    const item=sanitizeUnifiedItem(raw,p,type);
    if(!item)return null;
    const genre=String(raw.genre||'').slice(0,160);
    return {taste:tasteGenres({genre}),tags:tagsFor(raw,type),raw,item:{...item,genre},search:normalizeSearchText([raw.name,raw.genre,raw.category,raw.plot,raw.cast,raw.year].filter(Boolean).join(' '))};
  }).filter(Boolean)).catch(error=>{if(cache.get(key)===current)cache.delete(key);throw error;});
  cache.set(key,current);return current.promise;
}
export async function browseWorks(profiles,params,load){
  const scope=params.get('profiles')?.split(',').filter(Boolean);
  const type=params.get('type')||'all';
  if(!['all','movie','series','live'].includes(type))throw Error('نوع المحتوى غير صالح');
  const selected=profiles.filter(p=>!scope||scope.includes(p.id));
  const work=selected.flatMap(p=>(type==='all'?['movie','series','live']:[type]).map(t=>({p,t})));
  const query=String(params.get('q')||'').slice(0,160),terms=queryTerms(query),plan=compileSearch(query);
  const exact=params.get('exact'),family=params.get('family');
  const ids=externalIds({imdb:params.get('imdb'),tmdb:params.get('tmdb')});
  const title=exact&&cleanTitle(exact);
  const genres=(params.get('genres')||'').split(',').map(normalizeSearchText).filter(Boolean).slice(0,12);
  const taste=new Map();
  for(const pair of params.getAll('taste').slice(0,8)){
    const i=pair.indexOf(':'),weight=Number(pair.slice(0,i));
    if(i>0&&weight>0&&Number.isFinite(weight))taste.set(pair.slice(i+1, i+41),Math.min(weight,10000));
  }
  const byItem=new Map();
  const lists=new Array(work.length),sources=new Array(work.length);let cursor=0;
  async function scan(){
    while(cursor<work.length){
      const i=cursor++,{p,t}=work[i];
      try{
        const rows=await sourceCatalog(p,t,load);const matches=[];
        for(const row of rows){
          if(taste.size&&!row.taste.some(k=>taste.has(k)))continue;
          if(exact&&cleanTitle(row.item.name)!==title&&
             !(ids.imdb&&row.item.imdb===ids.imdb)&&!(ids.tmdb&&row.item.tmdb===ids.tmdb))continue;
          if(family&&familyKey(row.item)!==family)continue;
          if(genres.length&&!genres.some(g=>normalizeSearchText(row.item.genre).includes(g)))continue;
          if(!query||plan.match(row.raw,t)||(!plan.actor&&!plan.meaning&&plan.accepts(row.item,t)&&terms.length&&terms.every(words=>words.some(word=>row.search.includes(word))))){
            matches.push(row.item);
            byItem.set(row.item.profile+'|'+row.item.type+'|'+row.item.id,row.tags);
          }
        }
        lists[i]=matches;sources[i]={profile:p.id,name:p.name,type:t,found:matches.length};
      }catch{lists[i]=[];sources[i]={profile:p.id,name:p.name,type:t,found:0,error:'تعذر تحميل المصدر'};}
    }
  }
  await Promise.all(Array.from({length:Math.min(3,work.length)},scan));
  const matches=lists.flat(),allGroups=groupUnifiedResults(matches,{collapse:params.get('collapse')!=='0'});
  const {chosen:groups,counts}=classify(allGroups,params.get('collection'),byItem);
  if(taste.size){
    const scores=new Map(groups.map(g=>[g,matchTaste(g.sources,taste).score]));
    groups.sort((a,b)=>scores.get(b)-scores.get(a));
  }
  const offset=Math.max(0,Math.trunc(Number(params.get('offset'))||0)),limit=Math.min(96,Math.max(1,Math.trunc(Number(params.get('limit'))||48)));
  const page=groups.slice(offset,offset+limit);
  return {counts,groups:page,total:groups.length,rawTotal:matches.length,sources,next:offset+page.length<groups.length?offset+page.length:null};
}
