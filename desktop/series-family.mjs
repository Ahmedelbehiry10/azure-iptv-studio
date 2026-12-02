import {groupSeasonCards} from '../public/shared/series-seasons.js';

export async function seriesFamily(profile,id,catalog,info){
  const fetchInfo=source=>info(profile,'get_series_info',{series_id:source});
  let rows;
  try{rows=await catalog(profile,'series','');}catch{return fetchInfo(id);}
  const card=groupSeasonCards(rows).find(r=>String(r.id)===String(id)||r.seasonVariants?.some(v=>String(v.id)===String(id)));
  const members=card?.seasonVariants;
  if(!members?.length)return fetchInfo(id);
  const collected=new Array(members.length),failed=[];let cursor=0,firstError;
  async function next(){
    while(cursor<members.length){
      const index=cursor++,row=members[index];
      try{collected[index]=await fetchInfo(row.id);}catch(error){firstError??=error;failed.push(row.seasonNumber);}
    }
  }
  await Promise.all(Array.from({length:Math.min(3,members.length)},next));
  const base=collected.find(Boolean);if(!base)throw firstError||Error('تعذر تحميل المواسم');
  const seasons=new Map();
  for(const [i,source] of collected.entries()){
    if(!source)continue;
    const groups=Object.entries(source.episodes||{}).filter(([,list])=>Array.isArray(list)&&list.length);
    for(const [key,episodes] of groups){
      for(const ep of episodes){
        if(ep?.id==null)continue;
        const reported=String(ep.season??key);
        const season=groups.length===1&&Number(key)===1&&Number(reported)===1?String(members[i].seasonNumber):/^\d+$/.test(reported)?String(Number(reported)):key;
        if(!seasons.has(season))seasons.set(season,{ids:new Set(),numbers:new Set(),episodes:[]});
        const dest=seasons.get(season),id=String(ep.id),num=Number(ep.episode_num);
        if(dest.ids.has(id)||(num>0&&dest.numbers.has(num)))continue;
        dest.ids.add(id);if(num>0)dest.numbers.add(num);
        dest.episodes.push({...ep,season,sourceSeriesId:members[i].id});
      }
    }
  }
  const episodes=Object.fromEntries([...seasons].map(([n,v])=>[n,v.episodes.sort((a,b)=>(Number(a.episode_num)||Infinity)-(Number(b.episode_num)||Infinity))]));
  return {...base,info:{...base.info,name:card.name},episodes,familyCombined:true,unavailableSeasons:[...new Set(failed)]};
}
