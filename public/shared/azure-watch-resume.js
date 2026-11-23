/** Pure helpers for watch progress and guarded resume; no stream URL is stored. */
export function watchKey(profile,type,id){
  return `${String(profile||'')}:${String(type||'')}:${String(id||'')}`;
}
export function resumeTarget(saved,manual,duration){
  const choice=Number(manual)>5?Number(manual):Number(saved)||0;
  if(!Number.isFinite(choice)||!Number.isFinite(duration)||duration<=0||choice<=5||choice>=duration-8)return 0;
  return choice;
}
export function mayCheckpoint({position,duration,target,resumeApplied=true,ended=false}){
  if(ended||!Number.isFinite(position)||position<1||!Number.isFinite(duration)||duration<=0)return false;
  // The new video initially reports 0 seconds. Never overwrite the saved point
  // while the old point is still being restored/while the seek is pending.
  if(target>5&&!resumeApplied&&position<target-3)return false;
  return true;
}

/**
 * Normalized visual state used by poster and episode progress bars.
 * 95% (or <=15 seconds remaining) is treated as watched to avoid a tiny
 * unfinished tail when credits/end padding are left in the source.
 */
export function progressVisual(record){
  const position=Number(record?.position),duration=Number(record?.duration);
  if(!Number.isFinite(position)||!Number.isFinite(duration)||duration<=0||position<=0){
    return {visible:false,percent:0,complete:false,position:0,duration:0};
  }
  const raw=Math.min(1,Math.max(0,position/duration));
  const complete=raw>=0.95 || duration-position<=15;
  return {
    visible:true,
    percent:complete?100:Math.max(1,Math.min(99,Math.round(raw*100))),
    complete,
    position:Math.min(position,duration),
    duration
  };
}

/** Aggregate all known episode positions into a whole-series percentage. */
export function seriesProgressVisual(state){
  if(!state||typeof state!=='object')return {visible:false,percent:0,complete:false,completedEpisodes:0,totalEpisodes:0,startedEpisodes:0};
  const episodeStates=state.episodes&&typeof state.episodes==='object'&&!Array.isArray(state.episodes)?Object.values(state.episodes):[];
  const total=Math.max(Number(state.totalEpisodes)||0,episodeStates.length);
  if(total>0){
    let units=0,completed=0,started=0;
    for(const row of episodeStates){
      const visual=progressVisual(row);
      if(!visual.visible)continue;
      started++;
      if(visual.complete){completed++;units+=1;}
      else units+=visual.percent/100;
    }
    const raw=Math.min(1,Math.max(0,units/total));
    const percent=raw>0?Math.max(1,Math.min(100,Math.round(raw*100))):0;
    return {visible:percent>0,percent,complete:total>0&&completed>=total,completedEpisodes:completed,totalEpisodes:total,startedEpisodes:started};
  }
  // Backward compatibility with Azure 5.5 records that only stored the last episode.
  const fallback=progressVisual(state);
  return {...fallback,completedEpisodes:fallback.complete?1:0,totalEpisodes:fallback.visible?1:0,startedEpisodes:fallback.visible?1:0};
}
