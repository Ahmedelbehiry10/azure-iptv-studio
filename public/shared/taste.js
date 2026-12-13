import {tagsFor} from './collections.js';
export function tasteGenres(item){
  const genres=new Set();
  for(const part of String(item.genre||'').toLowerCase().split(/[,،/|;]/)){
    const value=part.trim();
    if(!value)continue;
    const tags=tagsFor({genre:value},'movie').filter(x=>x!=='uhd');
    if(tags.length)tags.forEach(x=>genres.add(x));
    else if(value.length<=40&&!['unknown','n/a','null','other','غير معروف','-'].includes(value))genres.add(value);
  }
  return [...genres];
}
export function tasteOf(rows){
  const weights=new Map(),examples=new Map();
  for(const {item,favorite,state,index=0} of rows){
    const fraction=state?.duration>0?state.position/state.duration:0;
    const weight=favorite?5:(state?.completed||fraction>=.8?4:fraction>=.2?2:0)/(1+index/15);
    if(!weight)continue;
    for(const genre of tasteGenres(item)){
      weights.set(genre,(weights.get(genre)||0)+weight);
      if(!examples.has(genre)||examples.get(genre).weight<weight)examples.set(genre,{name:item.name,favorite,weight});
    }
  }
  const top=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,8);
  return {weights:new Map(top),examples};
}
export function matchTaste(sources,weights){
  const matches=[...new Set(sources.flatMap(tasteGenres))].filter(k=>weights.has(k)).sort((a,b)=>weights.get(b)-weights.get(a));
  return {genre:matches[0],score:matches.reduce((sum,k)=>sum+weights.get(k),0)};
}
export function diverse(rows,limit=8){
  const sorted=rows.slice().sort((a,b)=>b.rank-a.rank);
  const counts=new Map(),chosen=[],rest=[];
  for(const row of sorted){
    const n=counts.get(row.genre)||0;
    (n<3?chosen:rest).push(row);
    counts.set(row.genre,n+1);
  }
  return [...chosen,...rest].slice(0,limit);
}