/** The side filters of the library. Every filter counts what it would leave when the others stay as they are. */
import {advertisedHeight} from '../public/shared/media-identity.js';
import {tagsFor} from '../public/shared/collections.js';

const list=(value,ok)=>new Set(String(value||'').split(',').filter(v=>ok.test(v)).slice(0,12));
const year=value=>{const n=Number(value);return Number.isInteger(n)&&n>=1880&&n<=2100?n:0;};
export function readFilters(params){
  return {rating:Math.min(10,Math.max(0,Number(params.get('rating'))||0)),quality:list(params.get('quality'),/^(?:2160|1080|720|480|0)$/),
    from:year(params.get('from')),to:year(params.get('to')),lang:list(params.get('lang'),/^(?:[a-z]{2,3}|unknown)$/),country:list(params.get('country'),/^(?:[A-Z]{2}|unknown)$/),missing:list(params.get('missing'),/^(?:story|rating)$/)};
}
const score=value=>{const n=Number(String(value||'').replace(',','.'));return n>0&&n<=10?n:0;};
/** One answer for all the copies of a work: what the scan found first, then what the subscription wrote. */
export function workFacts(group,factOf,ownOf){
  const out={rating:0,story:false,poster:false,lang:'',country:[],year:Number(String(group.year||'').match(/(?:18|19|20)\d{2}/)?.[0])||0,heights:new Set()};let own=0;
  for(const s of group.sources){
    out.heights.add(advertisedHeight(s.name)||0);const note=ownOf(s),fact=factOf(s);
    own||=score(s.rating);out.story||=Boolean(note?.story||fact?.story);out.poster||=Boolean(note?.poster);
    if(!fact)continue;
    out.rating||=fact.rating;out.lang||=fact.lang;if(!out.country.length)out.country=fact.country;out.year||=Number(fact.year)||0;
  }
  out.rating||=own;return out;
}
const tagCache=new WeakMap();
export function factTags(fact,type){
  if(!fact)return [];if(!tagCache.has(fact))tagCache.set(fact,tagsFor({genre:fact.genre,rating:fact.rating},type));return tagCache.get(fact);
}
export function filterWorks(groups,{type='all',filters:f,factOf=()=>null,ownOf=()=>null}){
  const chosen=[],facets={type:{all:0,movie:0,series:0,live:0},quality:{},lang:{},country:{},missing:{story:0,rating:0}},health={works:0,story:0,rating:0,poster:0};
  const add=(map,key)=>{map[key]=(map[key]||0)+1;};
  for(const group of groups){
    const w=workFacts(group,factOf,ownOf),live=group.type==='live';
    if(!live){health.works++;for(const k of ['story','rating','poster'])if(w[k])health[k]++;}
    const langs=w.lang||'unknown',countries=w.country.length?w.country:['unknown'],bad=[];
    if(type!=='all'&&group.type!==type)bad.push('type');
    if(f.rating&&(live||w.rating<f.rating))bad.push('rating');
    if(f.quality.size&&![...w.heights].some(h=>f.quality.has(String(h))))bad.push('quality');
    if((f.from||f.to)&&(live||!w.year||f.from&&w.year<f.from||f.to&&w.year>f.to))bad.push('year');
    if(f.lang.size&&(live||!f.lang.has(langs)))bad.push('lang');
    if(f.country.size&&(live||!countries.some(c=>f.country.has(c))))bad.push('country');
    if(f.missing.size&&(live||[...f.missing].some(k=>w[k])))bad.push('missing');
    if(bad.length>1)continue;
    const open=k=>!bad.length||bad[0]===k;
    if(open('type')){add(facets.type,group.type);facets.type.all++;}
    if(open('quality'))for(const h of w.heights)add(facets.quality,h);
    if(!live){
      if(open('lang'))add(facets.lang,langs);
      if(open('country'))for(const c of countries)add(facets.country,c);
      if(open('missing'))for(const k of ['story','rating'])if(!w[k])facets.missing[k]++;
    }
    if(!bad.length)chosen.push({...group,...(live?{}:{facts:{rating:w.rating,story:w.story,lang:w.lang,country:w.country,...(w.year?{year:w.year}:{})}})});
  }
  return {chosen,facets,health};
}
