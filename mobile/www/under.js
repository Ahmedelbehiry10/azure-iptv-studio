/* The film of the room, played by the player of the app under the page. The page's own player stands on many phones while a call is on, and does not know every kind of film.
 * While it plays, the `video` of the room speaks for it: the same names, the same events. So the room, the call and the guests need not know which of the two it is. */
let serial=0;
export function under(video,shell,{frame=()=>null,seen=()=>false}={}){
 let token='',f=null,want=true,acted=0,at=0,goal=null,meta=false,rate=1,loud=1,mute=false,error=null,frames=0,tracks=null,watching=0,spot='',ended=false;
 const say=e=>video.dispatchEvent(new Event(e)),later=e=>queueMicrotask(()=>token&&say(e)),level=()=>shell.film('loud',{v:mute?0:loud});
 const now=()=>goal??(f?Math.min(f.d||Infinity,f.t+(f.playing?(performance.now()-at)/1000*rate:0)):0);
 const turn=(on,tell)=>{if(tell){acted=performance.now();shell.film(on?'play':'pause');}if(want===on)return;want=on;if(on)ended=false;later(on?'play':'pause');};
 const face={
  paused:{get:()=>!want||ended},ended:{get:()=>ended},seeking:{get:()=>goal!==null},error:{get:()=>error},duration:{get:()=>f?.d||(meta?Infinity:NaN)},
  currentTime:{get:now,set(t){goal=Math.max(0,+t||0);acted=performance.now();ended=false;shell.film('seek',{t:goal});later('seeking');}},
  readyState:{get:()=>error||!meta?0:f.wait||goal!==null?2:4},videoWidth:{get:()=>meta?f.w||16:0},videoHeight:{get:()=>meta?f.h||9:0},
  volume:{get:()=>loud,set(v){loud=Math.max(0,Math.min(1,v));level();later('volumechange');}},muted:{get:()=>mute,set(v){if(mute===!!v)return;mute=!!v;level();later('volumechange');}},
  playbackRate:{get:()=>rate,set(v){if(rate===v)return;f&&(f.t=now(),at=performance.now());rate=v;shell.film('speed',{v});}},
  play:{value(){turn(true,true);return Promise.resolve();}},pause:{value(){turn(false,true);}},load:{value(){}},webkitAudioDecodedByteCount:{value:1},getVideoPlaybackQuality:{value:()=>({totalVideoFrames:frames})}
 };
 /** Keeps the film under the place that the page leaves for it. */
 function place(){
  const on=!!token&&seen();document.body.classList.toggle('is-under',on);if(!on)return void(spot='');const r=frame()?.getBoundingClientRect(),all=!r||r.width>=innerWidth-1&&r.height>=innerHeight-1,s=all?'all':[r.x,r.y,r.width,r.height].map(Math.round).join();
  if(s!==spot&&(all||r.width>0)){spot=s;shell.place(all?{}:{x:r.x,y:r.y,w:r.width,h:r.height},'#080605');}
 }
 return {
  get on(){return !!token;},get tracks(){return tracks;},get why(){return f?.error||'line';},place,
  open(what,{at:t=0,crop=false}={}){
   const v=video.volume,m=video.muted;this.close();loud=v;mute=m;token='room-'+(++serial);f=error=goal=tracks=null;want=true;meta=ended=false;rate=1;at=acted=performance.now();shell.shareStop();
   for(const [k,x] of Object.entries(face))Object.defineProperty(video,k,{configurable:true,...x});
   const mine=token;watching=setInterval(place,120);place();
   return shell.play({...what,token,room:true,at:Math.round(t)}).then(()=>{if(mine===token){level();this.fit(crop);if(!want)shell.film('pause');}});
  },
  fit:crop=>{if(token)shell.film('fit',{fill:false,crop});},
  track(kind,k){shell.film('track',{kind,k});},
  /** What the phone tells of its player. */
  hear(n){
   if(!token||n.token!==token)return;const was=f,sure=performance.now()-acted>900;f=n;at=performance.now();if(n.playing)frames+=12;
   if(goal!==null&&(n.t>goal-2.5&&n.t<goal+2.5+(performance.now()-acted)/1000*rate&&!n.wait||performance.now()-acted>12000)){goal=null;say('seeked');if(!token)return;}
   if(n.error){if(!error){error={code:['line','server','refused'].includes(n.error)?2:4,message:n.error};say('error');}return;}error=null;
   if(!meta&&n.started&&(n.w>0||n.d>0)){meta=true;say('loadedmetadata');if(!token)return;say('loadeddata');if(!token)return;}
   if(n.ended&&!was?.ended){ended=true;return say('ended');}
   // Stopped or let go by the phone itself: the headphones came out, or another app plays.
   if(sure&&n.want!==want)turn(n.want,false);if(n.playing&&!was?.playing&&meta)say('playing');
  },
  told(n){if(token&&n.token===token){tracks=n;return true;}return false;},
  close(){
   if(!token)return;token='';clearInterval(watching);document.body.classList.remove('is-under');spot='';for(const k of Object.keys(face))delete video[k];video.volume=loud;video.muted=mute;shell.stop();shell.place({});
  }
 };
}
