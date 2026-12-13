export function reconcile(previous, groups){
  const known=new Set(previous?.known), fresh=new Set(previous?.fresh), rows=[], keys=new Set(), ids=new Set(), added=[];
  const seasons=new Set(previous?.seasons), newSeasons=new Set();
  for(const [season,episodes] of Object.entries(groups||{})){
    if(!Array.isArray(episodes))continue;
    for(const ep of episodes){
      if(!ep?.id||ids.has(String(ep.id)))continue;
      ids.add(String(ep.id));
      const s=String(Number(season)||season), n=Number(ep.episode_num);
      const key=s+':'+(Number.isInteger(n)&&n>0?n:'#'+ep.id);
      if(keys.has(key))continue;
      keys.add(key);
      const row={key,id:String(ep.id),season:s,num:n||ep.id,ext:ep.container_extension||'mp4'};
      rows.push(row);
      if(previous&&!known.has(key)){
        fresh.add(key);added.push(row);
        if(!seasons.has(s))newSeasons.add(s);
      }
      known.add(key);seasons.add(s);
    }
  }
  if(!rows.length)throw Error('No episodes');
  return {record:{...previous,known:[...known],seasons:[...seasons],fresh:[...fresh],rows},added,newSeasons:[...newSeasons]};
}
