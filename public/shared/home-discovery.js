export function latestAdditions(lists,skip=new Set(),limit=12,now=Date.now()){
  const result=[];
  for(const type of ['movie','series']){
    for(const item of lists[type]||[]){
      if(!item?.id||skip.has(type+':'+item.id))continue;
      const raw=String(item.added||'').trim();
      if(!raw)continue;
      const date=/^\d{9,13}$/.test(raw)?Number(raw)*(raw.length<=10?1000:1):/^\d{4}-\d\d-\d\d/.test(raw)?Date.parse(raw):NaN;
      if(!Number.isFinite(date)||date<=0||date>now)continue;
      if(result.length>=limit&&date<=result.at(-1).date)continue;
      const index=result.findIndex(x=>x.date<date);
      result.splice(index<0?result.length:index,0,{item,type,date});
      if(result.length>limit)result.pop();
    }
  }
  return result;
}
export function suggestions(first,lists,skip){
  if(!first)return [];
  const deck=[first],seen=new Set([first.type+':'+first.item.id]);
  const names=new Set([first.item.name]);
  for(let n=0;n<24&&deck.length<5;n++){
    for(const type of ['movie','series']){
      const item=lists[type]?.[n],key=type+':'+item?.id;
      if(!item?.id||!item.name||seen.has(key)||skip.has(key)||names.has(item.name))continue;
      deck.push({item,type});seen.add(key);names.add(item.name);
      if(deck.length===5)break;
    }
  }
  return deck;
}
export function seasonCounts(list,completed){
  const rows=Array.isArray(list)?list:[];
  return {total:rows.length,done:rows.reduce((sum,row)=>sum+Number(Boolean(row?.id&&completed(row.id))),0)};
}
