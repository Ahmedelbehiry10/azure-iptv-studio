// Once a day the app looks itself over: what is new in the library, what is still missing, and what needs the person's attention.
export const DAY=864e5,KEY='azure.daily.v1';
/** Whether the day's look is due. A few hours less than a day, so that it does not wander later and later. */
export const isDue=(at,now)=>!(at>0)||at>now||now-at>=20*36e5;
/** The report in one or two sentences, or nothing when there is nothing to tell. */
export function dayWords(r,{text,number}){
  if(!r)return '';const n=v=>number(v),said=[];const {movies=0,series=0}=r.fresh?.count||{};
  if(movies||series)said.push(text('جديد اليوم: ','New: ')+[movies?text(movies===1?'فيلم واحد':n(movies)+(movies<11?' أفلام':' فيلم'),n(movies)+(movies===1?' film':' films')):'',series?text(series===1?'مسلسل واحد':n(series)+(series<11?' مسلسلات':' مسلسل'),n(series)+' series'):''].filter(Boolean).join(text(' و',' and ')));
  if(r.episodes?.length)said.push(text('حلقات جديدة من ','New episodes of ')+r.episodes.slice(0,2).join(text(' و',' and ')));
  if(r.ending?.length)said.push(text(`اشتراك ${r.ending[0].name} متبقي له ${n(r.ending[0].days)} يوم`,`${r.ending[0].name} ends in ${r.ending[0].days} days`));
  if(r.down?.length)said.push(text(`اشتراك ${r.down[0]} لا يستجيب`,`${r.down[0]} does not answer`));
  return said.join('. ');
}
export function dailyCheck({request,store=localStorage,extra=()=>({}),onNews,clock=Date.now}){
  let kept={};try{kept=JSON.parse(store.getItem(KEY)||'{}')||{};}catch{}
  let report=null,unread=Boolean(kept.unread),working=null;
  const save=()=>store.setItem(KEY,JSON.stringify(kept));
  /** `since` stays where the last look was, so that nothing between two looks is missed. */
  async function look(since=kept.at){
    const r=await request('/api/library/day?since='+Math.max(clock()-14*DAY,Number(since)||clock()-DAY));report={...r,...await extra(r)};return report;
  }
  const check=()=>working??=(async()=>{
    if(!isDue(kept.at,clock()))return;const since=kept.at||clock()-DAY,r=await look(since);
    // A library that is still being read for the first time has nothing "new" in it.
    if(!r.ready)return;kept={at:clock(),since,unread:true};unread=true;save();await onNews(r);
  })().catch(()=>{}).finally(()=>{working=null;});
  return {check,start(){setTimeout(check,40000);setInterval(check,30*60000);},read(){unread=false;kept.unread=false;save();},get unread(){return unread;},report:async()=>report||look(kept.since)};
}
