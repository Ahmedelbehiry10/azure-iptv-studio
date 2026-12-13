import {aliasKey,localMeaning} from './multilingual.js';
import {discoveryIntent,allowsWork} from './discovery-intent.js';
import {castNames,castMatch} from './cast-search.js';

const cache=new WeakMap();
function title(row){
 const old=cache.get(row);
 if(old&&old.name===row.name)return old.key;
 const key=aliasKey(row.name);
 cache.set(row,{name:row.name,key});
 return key;
}
function near(a,b){
 if(a.length<6||Math.abs(a.length-b.length)>1)return false;
 if(a.length>b.length)return near(b,a);
 let i=0;
 while(i<a.length&&a[i]===b[i])i++;
 if(i===a.length)return true;
 if(a.length!==b.length)return a.slice(i)===b.slice(i+1);
 return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
export function compileSearch(raw){
 const intent=discoveryIntent(raw),meaning=localMeaning(raw);
 const actor=meaning?.mode==='actor'||(!meaning&&intent.actor);
 const terms=[...new Set((meaning?.aliases||[intent.text]).map(aliasKey).filter(Boolean))];
 const words=aliasKey(raw).split(' ').filter(Boolean);
 const bounded=intent.filters.from||intent.filters.to!==9999;
 const exactTitle=meaning?.mode==='title';
 function accepts(row,type){
   if(type&&intent.type!=='all'&&intent.type!==type)return false;
   if(!bounded)return true;
   const year=row.year||String(row.name).match(/[(\[]((?:19|20)\d{2})[)\]]/)?.[1];
   return allowsWork({...intent.filters,genres:[],exclude:[]},{year});
 }
 function match(row,type=row.type){
   if(!row||!words.length)return null;
   const name=actor?null:title(row);
   if(!actor&&!meaning&&name===words.join(' '))return {score:110};
   if(!accepts(row,type))return null;
   if(actor){
     const credits=castNames(row.cast||row.actors);
     const hit=credits.find(x=>terms.includes(aliasKey(x)))||(!meaning&&castMatch(intent.text,credits)?.name);
     return hit?{score:100,matchedCast:hit}:null;
   }
   const phrase=' '+name+' ';
   if(terms.includes(name))return {score:110};
   if(terms.some(t=>phrase.includes(' '+t+' ')))return {score:95};
   if(exactTitle)return null;
   if(meaning?.mode==='topic'){
     const text=' '+aliasKey([row.genre,row.plot,row.description,row.overview].filter(Boolean).join(' '))+' ';
     return terms.some(t=>text.includes(' '+t+' '))?{score:75}:null;
   }
   if(words.every(w=>name.includes(w)))return {score:85};
   if(words.length<=4&&words.some(w=>w.length>=6)){
     const parts=name.split(' ');
     if(words.every(w=>parts.some(p=>p===w||near(w,p))))return {score:50};
   }
   return null;
 }
 function search(rows,type,limit=Infinity){
   // Scores are discrete. Retain only the first N per tier in catalog order.
   if(limit===0)return [];
   const cap=Number.isFinite(limit)&&limit>0?Math.trunc(limit):Infinity;
   const highest=actor?100:110;
   const tiers=new Map();
   for(const row of rows){
     const hit=match(row,type);
     if(!hit)continue;
     let tier=tiers.get(hit.score);
     if(!tier){tier=[];tiers.set(hit.score,tier);}
     if(tier.length<cap)tier.push({row,...hit});
     if(hit.score===highest&&tier.length===cap)return tier;
   }
   const hits=[];
   for(const score of [...tiers.keys()].sort((a,b)=>b-a)){
     for(const hit of tiers.get(score)){
       hits.push(hit);
       if(hits.length===cap)return hits;
     }
   }
   return hits.slice(0,limit);
 }
 return {match,search,actor,accepts,meaning,intent};
}