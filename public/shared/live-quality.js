// Match only explicit provider rate labels. Never infer a bitrate from an HD badge.
export function liveLabel(name){
  const text=String(name||'').normalize('NFKC').replace(/\s+/g,' ').trim().toUpperCase();
  const hit=text.match(/^(.+?) ((?:(?:H[.]?26[45]|HEVC|POWER|MINI|NANO|LOW|SD|HD|HQ|FHD|UHD|PURE|4K) )*(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?([KM])(?:BPS)?)$/);
  if(!hit||!/[\p{L}]/u.test(hit[1]))return null;
  const scale=hit[5]==='M'?1000:1;
  const min=Number(hit[3])*scale,max=Number(hit[4]||hit[3])*scale;
  if(!min||max<min||max>100000)return null;
  return {family:hit[1],label:hit[2],min,max,hevc:/H[.]?265|HEVC/.test(hit[2])};
}
export function channelOptions(list,id,categories=[]){
  const current=list.find(x=>String(x.id)===String(id));
  const key=liveLabel(current?.name);
  if(!key)return [];
  const categoryLabels=new Map(categories.map(c=>[String(c.id),liveLabel(c.name)]));
  const base=categoryLabels.get(String(current.categoryId));
  const options=new Map();
  for(const item of list){
    const quality=liveLabel(item.name);
    if(quality?.family!==key.family||!item.id)continue;
    const sameGuide=current.epgId&&item.epgId&&current.epgId===item.epgId;
    if(!sameGuide&&String(item.categoryId||'')!==String(current.categoryId||'')){
      const other=categoryLabels.get(String(item.categoryId));
      // Some providers organise each bitrate as its own category.
      if(!base||!other||base.family!==other.family||base.min!==key.min||base.max!==key.max||
         other.min!==quality.min||other.max!==quality.max)continue;
    }
    if(current.epgId&&item.epgId&&!sameGuide)continue;
    options.set(String(item.id),{...quality,item});
  }
  return [...options.values()].sort((a,b)=>b.max-a.max);
}
export function lowerChannel(rows,id){
  const current=rows.find(x=>String(x.item.id)===String(id));
  if(!current)return null;
  const lower=rows.filter(x=>x.family===current.family&&x.max<current.min);
  return lower.find(x=>x.hevc===current.hevc)||lower.find(x=>!x.hevc)||null;
}
export function fragmentSample(state,frag){
  const load=frag?.stats?.loading;
  const duration=frag?.duration,seconds=(load?.end-load?.start)/1000;
  if(frag?.type!=='main'||!Number.isFinite(duration)||duration<=0||!Number.isFinite(seconds)||seconds<=0||frag.sn==='initSegment')return;
  const tag=[frag.level,frag.cc,frag.sn].join(':');
  if(state.tag===tag)return;
  state.tag=tag;
  state.ratio=seconds/duration;
  state.slow=state.ratio>1.1?(state.slow||0)+1:0;
  state.fast=state.ratio<.75?(state.fast||0)+1:0;
  if(state.slow>=2)state.reserve=true;
  if(state.fast>=4)state.reserve=false;
}
export function downgradeAllowed(state,prefs){
  return Boolean(prefs.enabled&&!prefs.manual&&!prefs.paused&&!prefs.casting&&!prefs.reopening&&
    prefs.singleLevel&&state.slow>=2&&prefs.buffer<1&&
    (prefs.played?prefs.waitingMs>=1500:prefs.decoderStart&&prefs.waitingMs>=8000));
}
