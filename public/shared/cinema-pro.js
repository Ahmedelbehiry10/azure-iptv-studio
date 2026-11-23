// Pure helpers for NOVA's Cinema Pro playback UI. No URLs or credentials are persisted.
export function seekTarget(value, duration){
  if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(Number(value))) return null;
  return Math.max(0,Math.min(duration,Number(value)/1000*duration));
}
export function seekSliderValue(position,duration){
  if(!Number.isFinite(position)||!Number.isFinite(duration)||duration<=0)return 0;
  return Math.round(1000*Math.max(0,Math.min(1,position/duration)));
}
export function bufferFraction(ranges,position,duration){
  if(!Number.isFinite(duration)||duration<=0||!ranges)return 0;
  let end=position;
  try{for(let i=0;i<ranges.length;i++)if(ranges.start(i)<=position&&ranges.end(i)>=position){end=ranges.end(i);break;}}catch{return 0;}
  return Math.max(0,Math.min(1,end/duration));
}
export function queueFromCatalog(type,item,id,episodes=[],catalog=[]){
  const currentId=String(id);
  if(type==='series'){
    const rows=episodes.filter(x=>x?.id!==undefined&&x?.id!==null).map((ep,i)=>({id:String(ep.id),type:'series',item,ext:String(ep.container_extension||ep.extension||'mp4'),label:String(ep.title||ep.name||`الموسم ${ep.season||'?'} • الحلقة ${ep.episode_num||ep.episode||i+1}`),season:Number(ep.season)||0,episode:Number(ep.episode_num||ep.episode)||0}));
    if(rows.length)return rows;
  }
  const candidates=[...(Array.isArray(catalog)?catalog:[])];
  if(!candidates.some(x=>String(x.id)===currentId))candidates.unshift(item);
  const seen=new Set();
  return candidates.filter(x=>x?.id!==undefined&&x?.id!==null&& !seen.has(String(x.id)) && seen.add(String(x.id))).map(x=>({id:String(x.id),type,item:x,ext:String(x.extension|| (type==='live'?'m3u8':'mp4')),label:String(x.name||'بدون عنوان')}));
}
export function shiftQueue(items,from,to){
  if(!Array.isArray(items)||!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=items.length||to>=items.length)return [...(items||[])];
  const out=[...items];out.splice(to,0,out.splice(from,1)[0]);return out;
}
export function nextQueueIndex(items,currentId,delta){
  if(!Array.isArray(items)||!items.length)return -1;
  const index=items.findIndex(x=>String(x.id)===String(currentId));
  if(index<0)return -1;
  const target=index+delta;
  return target>=0&&target<items.length?target:-1;
}
export function normalizedBookmarks(rows){
  if(!Array.isArray(rows))return [];
  const clean=[],seen=new Set();
  for(const item of rows){
    const pos=Number(item?.position);
    if(!Number.isFinite(pos)||pos<0||pos>86400)continue;
    const key=Math.round(pos);
    if(seen.has(key))continue;
    seen.add(key);
    clean.push({position:pos,label:String(item?.label||`عند ${Math.floor(pos/60)} دقيقة`).replace(/[<>\r\n]/g,'').slice(0,64)});
    if(clean.length===30)break;
  }
  return clean.sort((a,b)=>a.position-b.position);
}
