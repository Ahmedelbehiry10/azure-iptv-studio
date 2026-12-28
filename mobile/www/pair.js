/* A guest whose own subscription has the film plays it here, and the room only keeps the time, as Syncplay does. Nothing is copied from the phone of the host for them.
 * Whoever does not have the film, or has another cut of it, sees the picture of the host as before. */
const same=x=>String(x??'').replace(/\s+/g,' ').trim().slice(0,80),EPISODE=/الموسم\s*(\d+)\s*،\s*الحلقة\s*(\d+)/;
/** What the player does to stand where the room stands: a jump when it is far, a slightly other speed when it is near. */
export function step(t,to){
 const off=t-to;if(Math.abs(off)>1.6)return {jump:true,rate:1};
 return {jump:false,rate:Math.abs(off)<.12?1:Math.round((1-Math.max(-.08,Math.min(.08,off*.2)))*1000)/1000};
}
/** The film of the room in the library of this person, or null. */
export async function own(lib,{title,sub}){
 const part=EPISODE.exec(sub||''),year=/^(?:19|20)\d{2}$/.exec(String(sub||'').trim())?.[0],name=same(title);if(!lib.now||!name)return null;
 const r=await lib.seek({type:part?'series':'movie',titles:[name],people:[],genres:[],from:0,to:0,rating:0,sort:'',n:12}),rows=(r?.rows||[]).filter(x=>x.k===(part?'series':'movie')&&!(year&&x.y&&Math.abs(x.y-year)>1)),row=rows.find(x=>same(x.t)===name)||(r?.near?null:rows[0]);
 if(!row||!part)return row?{row,ep:null}:null;
 const ep=(await lib.about(row)).seasons.flatMap(s=>s.list).find(e=>+e.s===+part[1]&&+e.e===+part[2]);return ep?{row,ep}:null;
}
/** `hold` tells the line to the room whether the picture of the host is wanted. `shown` is called when the film of this person stands on the glass, `back` when it left it. */
export function pair({video,lib,shell,hold,shown,back,wanted=()=>true}){
 let key='',on=false,ready=false,turn=0,state=null,base=0,rest=false,ours=false,moved=0,since=0,began=0,closed=false;const bad=new Set();
 const place=()=>{const c=state.clock,t=c.t+(c.playing?(performance.now()-base)/1000:0);return {t:Math.min(t,c.length),on:c.playing&&!state.paused&&t<c.length-.5};};
 function off(tell=true){
  turn++;const was=on;on=ready=rest=false;if(!was)return;
  video.playbackRate=1;video.removeAttribute('src');video.removeAttribute('crossorigin');video.load();shell.shareStop();if(tell){hold(false);back();}
 }
 function fail(why){if(!on)return;console.warn('own copy',why);bad.add(key);off();}
 async function begin(){
  const mine=++turn;on=true;ready=rest=false;began=performance.now();
  try{
   const got=await own(lib,state);if(mine!==turn)return;if(!got)return fail('not here');const x=got.ep||got.row;
   const {url,mime}=await shell.shareFilm({account:lib.now.id,type:got.row.k,i:x.i,e:got.ep?x.x||'':x.e||'',u:x.u||'',ua:x.ua||'',rf:x.rf||'',live:false});if(mine!==turn)return;if(/mpegurl/i.test(mime||''))return fail('parts');
   hold(true);video.srcObject=null;video.crossOrigin='anonymous';video.src=url;began=performance.now();
  }catch(e){if(mine===turn)fail(e.message);}
 }
 const go=()=>video.play().catch(e=>{if(e.name==='NotAllowedError'&&!video.muted){video.muted=true;addEventListener('pointerdown',()=>{video.muted=false;},{once:true,capture:true});video.play().catch(()=>{});}}),
  jump=t=>{moved=performance.now();video.currentTime=Math.max(0,t);};
 function sync(){
  if(!on||closed||!state?.clock)return;const now=performance.now();
  if(!ready){if(now-began>15000)fail('late');return;}
  if(video.readyState>2||video.seeking&&now-moved<15000||!state.clock.playing)since=now;else if(now-since>15000)return fail('stands');
  const to=place();
  if(!to.on){if(!video.paused){ours=true;video.pause();}video.playbackRate=1;if(Math.abs(video.currentTime-to.t)>.4&&!video.seeking)jump(to.t);return;}
  if(rest)return;if(video.paused)void go();if(video.seeking||video.readyState<3||now-moved<1500)return;
  // The film runs and its sound cannot be read here: the host's has one.
  if(now-began>9000&&video.webkitAudioDecodedByteCount===0)return fail('sound');
  const s=step(video.currentTime,to.t);if(s.jump&&now-moved>4000)jump(to.t+.3);if(video.playbackRate!==s.rate)video.playbackRate=s.rate;
 }
 const EARS=[['loadedmetadata',()=>{
  if(!on||video.srcObject)return;if(!video.videoWidth)return fail('format');if(Math.abs(video.duration-state.clock.length)>3)return fail('another cut');
  ready=true;since=began=performance.now();jump(place().t);shown();sync();
 }],['error',()=>{if(on&&video.getAttribute('src'))fail('error '+video.error?.code);}],
 // Stopped by the person and not by the room: it stays so until they let it go on.
 ['pause',()=>{if(ours||video.ended||!on){ours=false;return;}rest=true;}],['play',()=>{if(on&&rest){rest=false;moved=0;sync();}}]];
 for(const [e,f] of EARS)video.addEventListener(e,f);const beat=setInterval(sync,400);
 return {sync,get on(){return on;},
  take(s){
   if(closed)return;state=s;base=performance.now();const c=s.clock,k=s.film&&s.phase==='live'&&c?.length>60?[s.title,s.sub,Math.round(c.length/4)].join('|'):'';
   if(!wanted()||!k){if(on)off();if(!k)key='';return;}if(k!==key){if(on)off();key=k;}
   if(!on&&!bad.has(k)&&lib.now)void begin();else sync();
  },
  close(){if(closed)return;off(false);closed=true;clearInterval(beat);for(const [e,f] of EARS)video.removeEventListener(e,f);}};
}
