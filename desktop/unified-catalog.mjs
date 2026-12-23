import {filmMinutes} from '../public/shared/film-length.js';
import {eased} from './breathe.mjs';
const details=new WeakMap();
let lastPage,lastGroups,revision=0;
function invalidatePage(){lastPage=null;lastGroups=null;revision++;}
function pageOf(result,offset,limit){
  const {groups,...rest}=result,page=groups.slice(offset,offset+limit);
  return {...rest,groups:page,total:groups.length,next:offset+page.length<groups.length?offset+page.length:null};
}
export function rememberFilm(provider,id,data){
  invalidatePage();
  if(!details.has(provider))details.set(provider,new Map());
  const map=details.get(provider);
  const info=data?.info||{},movie=data?.movie_data||{};
  map.set(String(id),{minutes:filmMinutes(info)||filmMinutes(movie),genre:String(info.genre||movie.genre||'').slice(0,160)});
  if(map.size>10000)map.delete(map.keys().next().value);
}
import {filterWorks,factTags,readFilters} from './library-filters.mjs';
import {tasteGenres,matchTaste} from '../public/shared/taste.js';
import {tagsFor,classify} from '../public/shared/collections.js';
import {compileSearch} from '../public/shared/search-plan.js';
import {groupSeasonCards,seasonKey} from '../public/shared/series-seasons.js';
import {externalIds,sanitizeUnifiedItem,groupUnifiedResults} from '../public/shared/unified-library.js';
import {normalizeSearchText} from '../public/shared/nova-search.js';
import {queryTerms,cleanTitle,familyKey} from '../public/shared/media-identity.js';

const cache=new Map();
export function clearUnified(profileId){
  invalidatePage();
  for(const [k,v] of cache)if(!profileId||v.profile===profileId)cache.delete(k);
}
/** Reads the names once, in small parts, so that the grouping afterwards finds them ready. */
function readNames(r){if(r?.type==='live')return;seasonKey({name:r?.name});cleanTitle(r?.name);}
function sourceCatalog(p,type,load){
  const key=p.id+':'+type,hit=cache.get(key);
  if(hit?.until>Date.now()&&hit.provider===p)return hit.promise;
  const current={profile:p.id,provider:p,until:Date.now()+300000};
  current.promise=load(p,type,'').then(async items=>{
   if(type==='series')await eased(items,readNames);
   const out=[];await eased(type==='series'?groupSeasonCards(items):items,raw=>{const row=entry(raw);if(row)out.push(row);});return out;
   function entry(raw){
    const item=sanitizeUnifiedItem(raw,p,type);
    if(!item)return null;
    const genre=String(raw.genre||'').slice(0,160);
    return {taste:tasteGenres({genre}),tags:tagsFor(raw,type),own:{story:String(raw.plot||raw.description||'').trim().length>=16,poster:Boolean(raw.logo||raw.cover),cast:raw.cast||''},raw,item:{...item,genre},search:normalizeSearchText([raw.name,raw.genre,raw.category,raw.plot,raw.cast,raw.year].filter(Boolean).join(' '))};
   }
  }).catch(error=>{if(cache.get(key)===current)cache.delete(key);throw error;});
  cache.set(key,current);return current.promise;
}
/** `facts(profile,type)` answers with what the library scan knows; the side filters need it. */
export async function browseWorks(profiles,params,load,facts=null,pick=null){
  const scope=params.get('profiles')?.split(',').filter(Boolean);
  const type=params.get('type')||'all';
  if(!['all','movie','series','live'].includes(type))throw Error('نوع المحتوى غير صالح');
  const budget=Math.min(1440,Math.max(0,Number(params.get('minutes'))||0)),unchecked=[];
  const selected=profiles.filter(p=>!scope||scope.includes(p.id));
  const offset=Math.max(0,Math.trunc(Number(params.get('offset'))||0)),limit=Math.min(96,Math.max(1,Math.trunc(Number(params.get('limit'))||48)));
  const stamp=revision,base=new URLSearchParams(params);
  base.delete('offset');base.delete('limit');
  const key=base.toString(),hit=lastPage;
  if(offset&&hit&&hit.key===key&&hit.until>Date.now()&&hit.load===load&&selected.length===hit.selected.length&&selected.every((p,i)=>p===hit.selected[i]))return pageOf(hit.result,offset,limit);
  if(!offset&&hit?.key===key)lastPage=null;
  // Every type is read when the filters are shown, so that each one can say how many titles it holds.
  const filtering=params.get('facets')==='1'&&facts,wanted=filtering?'all':type;
  const work=selected.flatMap(p=>(wanted==='all'?['movie','series','live']:[type]).filter(t=>!budget||t==='movie').map(t=>({p,t})));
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
  const known=new Map();
  if(filtering)await Promise.all(work.filter(w=>w.t!=='live').map(async({p,t})=>known.set(p.id+'|'+t,await facts(p.id,t).catch(()=>new Map()))));
  const factOf=s=>known.get(s.profile+'|'+s.type)?.get(String(s.id))||null;
  function answer(built){
    if(pick)return pick(built.allGroups,{factOf,ownOf:s=>built.own.get(s.profile+'|'+s.type+'|'+s.id)});
    const {unchecked,rawTotal,sources,own}=built;let {allGroups,byItem}=built,extra={};
    if(filtering){
      const tagged=new Map();byItem={get:key=>tagged.get(key)};
      for(const g of allGroups)for(const s of g.sources){const key=s.profile+'|'+s.type+'|'+s.id;tagged.set(key,[...built.byItem.get(key)||[],...factTags(factOf(s),s.type)]);}
      const found=filterWorks(allGroups,{type,filters:readFilters(params),factOf,ownOf:s=>own.get(s.profile+'|'+s.type+'|'+s.id)});
      allGroups=found.chosen;extra={facets:found.facets,health:found.health};
    }
    const {chosen:groups,counts}=classify(allGroups,params.get('collection'),byItem);
    return {unchecked,counts,groups,rawTotal,sources,...extra};
  }
  function keep(result,size){if(!offset&&stamp===revision&&!taste.size&&result.groups.length>limit&&size<=80000&&!result.sources.some(s=>s.error))lastPage={key,selected,load,until:Date.now()+30000,result};}
  // Changing a filter does not read and group the whole library again.
  const groupKey=JSON.stringify([query,exact,family,ids,genres,budget,params.get('collapse')]);
  if(filtering&&lastGroups?.key===groupKey&&lastGroups.until>Date.now()&&lastGroups.load===load&&selected.length===lastGroups.selected.length&&selected.every((p,i)=>p===lastGroups.selected[i])){
    const result=answer(lastGroups.built);if(pick)return result;keep(result,result.rawTotal);return pageOf(result,offset,limit);
  }
  const byItem=new Map(),own=new Map();
  const lists=new Array(work.length),sources=new Array(work.length);let cursor=0;
  async function scan(){
    while(cursor<work.length){
      const i=cursor++,{p,t}=work[i];
      try{
        const rows=await sourceCatalog(p,t,load);const matches=[];
        await eased(rows,row=>{
          if(taste.size&&!row.taste.some(k=>taste.has(k)))return;
          if(exact&&cleanTitle(row.item.name)!==title&&
             !(ids.imdb&&row.item.imdb===ids.imdb)&&!(ids.tmdb&&row.item.tmdb===ids.tmdb))return;
          if(family&&familyKey(row.item)!==family)return;
          if(genres.length&&!genres.some(g=>normalizeSearchText(row.item.genre).includes(g)))return;
          if(!query||plan.match(row.raw,t)||(!plan.actor&&!plan.meaning&&plan.accepts(row.item,t)&&terms.length&&terms.every(words=>words.some(word=>row.search.includes(word))))){
            const info=t==='movie'?details.get(p)?.get(String(row.item.id)):null;
            const minutes=t==='movie'?(info?.minutes||filmMinutes(row.raw)):0;
            const genre=row.item.genre||info?.genre||'';
            const tags=genre===row.item.genre?row.tags:tagsFor({...row.raw,genre},t);
            if(t==='movie'&&p.kind!=='m3u'&&!info&&unchecked.length<12&&
              budget&&!minutes)
              unchecked.push({profile:p.id,id:row.item.id});
            if(budget&&(!minutes||minutes>budget))return;
            const place=row.item.profile+'|'+row.item.type+'|'+row.item.id,fact=factOf(row.item);
            // Two names of one work meet on one card when the scan is certain about both.
            const same=fact&&!row.item.imdb&&!row.item.tmdb?{...(fact.imdb?{imdb:fact.imdb}:{}),...(fact.tmdb?{tmdb:fact.tmdb}:{})}:{};
            matches.push({...row.item,genre,...same,...(minutes?{minutes}:{})});
            byItem.set(place,tags);if(filtering)own.set(place,row.own);
          }
        });
        lists[i]=matches;sources[i]={profile:p.id,name:p.name,type:t,found:matches.length};
      }catch{lists[i]=[];sources[i]={profile:p.id,name:p.name,type:t,found:0,error:'تعذر تحميل المصدر'};}
    }
  }
  await Promise.all(Array.from({length:Math.min(3,work.length)},scan));
  const matches=lists.flat();await eased(matches,readNames);const allGroups=groupUnifiedResults(matches,{collapse:params.get('collapse')!=='0'});
  const built={unchecked,rawTotal:matches.length,sources,allGroups,byItem,own};
  if(filtering&&stamp===revision&&!taste.size&&matches.length<=80000&&!sources.some(s=>s.error))lastGroups={key:groupKey,selected,load,until:Date.now()+300000,built};
  const result=answer(built);if(pick)return result;const {groups}=result;
  if(taste.size){
    const scores=new Map(groups.map(g=>[g,matchTaste(g.sources,taste).score]));
    groups.sort((a,b)=>scores.get(b)-scores.get(a));
  }

  keep(result,matches.length);
  return pageOf(result,offset,limit);
}
