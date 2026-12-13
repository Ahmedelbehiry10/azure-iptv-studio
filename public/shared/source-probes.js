import {advertisedHeight} from './media-identity.js';

export async function probeSource(request,row,episode){
  const payload={profile:row.profile,type:row.type,id:row.id,ext:row.extension||'mp4',
    season:episode?.season,episode:episode?.episode_num};
  return request('/api/library/probe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
}

export function bestSource(rows,policy){
  const height=row=>row.probe.height||advertisedHeight(row.name);
  let best=null;
  for(const row of rows){
    if(!row.probe?.ok)continue;
    if(!best){best=row;continue;}
    const difference=policy==='quality'?height(row)-height(best):0;
    if(difference>0||(!difference&&row.probe.ms<best.probe.ms))best=row;
  }
  return best;
}

export async function measureCandidates(rows,{request,episode,active,manual,policy,now=Date.now}){
  let cursor=0;
  async function worker(){
    while(cursor<rows.length&&active()){
      const row=rows[cursor++];
      if(row.probeUntil>now()&&!(manual&&!row.probe?.ok))continue;
      try{
        row.probe=await probeSource(request,row,episode);
        row.probeUntil=now()+30000;
      }catch{
        row.probe={ok:false};row.probeUntil=now()+5000;
      }
    }
  }
  await Promise.all(Array.from({length:Math.min(2,rows.length)},worker));
  return active()?bestSource(rows,policy):null;
}
