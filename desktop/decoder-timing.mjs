import {fragmentSample} from '../public/shared/live-quality.js';

// Only completed media segments contribute. Keep the URLs inside this session.
export function decoderTiming(now=()=>performance.now()){
  const lengths=new Map(),completed=new Set(),state={};
  let updated=-Infinity;
  function playlist(text,base){
    let duration=0;
    for(const raw of text.split('\n')){
      const line=raw.trim();
      if(line.startsWith('#EXTINF:'))duration=Number(line.slice(8).split(',')[0]);
      if(line.startsWith('#EXT-X-BYTERANGE'))duration=0;
      if(!line||line.startsWith('#'))continue;
      if(duration>0&&duration<=120&&line.length<=8000){
        try{
          const key=new URL(line,base).href;
          lengths.set(key,duration);
          if(lengths.size>128)lengths.delete(lengths.keys().next().value);
        }catch{}
      }
      duration=0;
    }
  }
  function begin(url){
    const duration=lengths.get(url);
    if(!duration||completed.has(url))return;
    const start=now();
    return ()=>{
      if(completed.has(url))return;
      completed.add(url);
      if(completed.size>128)completed.delete(completed.keys().next().value);
      const end=now();
      if(end-updated>30000)state.slow=0;
      fragmentSample(state,{type:'main',sn:++sequence,duration,stats:{loading:{start,end}}});
      updated=end;
    };
  }
  let sequence=0;
  function sample(){
    return now()-updated>30000?{slow:0,ratio:0}:{slow:state.slow||0,ratio:state.ratio||0};
  }
  return {playlist,begin,sample};
}
