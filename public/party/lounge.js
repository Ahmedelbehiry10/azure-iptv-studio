import {place as scenery} from './scene.js';
import {picture,recorder,shelf,calling,named,EMOJI} from './media.js';
/* The room of the watch party. The film fills it, the chat stands beside it, and everybody has a face on the line of the film, at the place
 * that they have reached. The host and the guests see the same room; `film` and `host` are only there for the host. */
const arabic=()=>(document.documentElement.lang||'ar').startsWith('ar');
const say=(ar,en)=>arabic()?ar:en;
const ICON={
 home:'<path d="M5 12h14M13 6l6 6-6 6"/>',play:'<path class="fill" d="M7 4.2v15.6a.8.8 0 0 0 1.2.7l12.4-7.8a.8.8 0 0 0 0-1.4L8.2 3.5A.8.8 0 0 0 7 4.2z"/>',pause:'<path class="fill" d="M6 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM15 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/>',
 back:'<path d="M4 12a8 8 0 1 0 2.6-5.9L4 8.5M4 4v4.5h4.5"/><text x="12" y="15">10</text>',next:'<path d="M20 12a8 8 0 1 1-2.6-5.9L20 8.5M20 4v4.5h-4.5"/><text x="12" y="15">10</text>',
 mic:'<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4"/>',image:'<rect x="4" y="5" width="16" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M5 17l4.500-4 3 2.500 3.500-3.500 3.500 3.500"/>',smile:'<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14a4.200 4.200 0 0 0 7 0M9 9.800v.2M15 9.800v.2"/>',bin:'<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.300 10.500v5.500M13.700 10.500v5.500"/>',
 send:'<path d="M12 19V5M6 11l6-6 6 6"/>',up:'<path d="M6 15l6-6 6 6"/>',down:'<path d="M6 9l6 6 6-6"/>',list:'<path d="M4 6h15M4 11h9M4 16h6M14.500 12.500v7l5.500-3.500z"/>',panel:'<rect x="4" y="4" width="6.500" height="6.500" rx="2"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="2"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="2"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="2"/>',vote:'<path d="M5 20V11M12 20V4M19 20v-6"/>',words:'<rect x="3.500" y="5" width="17" height="14" rx="3"/><path d="M7 11h4M14 11h3M7 15h7"/>',cup:'<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10.500h1.500a2.500 2.500 0 0 1 0 5H16M8 3v2.500M12 3v2.500"/>',hand:'<circle cx="12" cy="12" r="8"/><path d="M10 8.800v6.400l5.200-3.200z"/>',more:'<path class="fill" d="M12 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM12 16a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/>',
 call:'<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>',full:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',gear:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',globe:'<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17"/>',people:'<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.500M15.5 6.200a3 3 0 0 1 0 5.600M17 14.800c2 .5 3.2 1.9 3.6 4.2"/>',chat:'<path d="M5 5h14v10h-8l-4.5 4v-4H5z"/>',heart:'<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',close:'<path d="M6 6l12 12M18 6L6 18"/>',film:'<path d="M4 5h16v14H4zM8 5v14M16 5v14M4 9.7h4M4 14.3h4M16 9.7h4M16 14.3h4"/>'
};
const svg=name=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`;
export const clockText=s=>{s=Math.max(0,Math.floor(s||0));const p=n=>String(n).padStart(2,'0'),h=Math.floor(s/3600);return (h?h+':'+p(Math.floor(s/60)%60):p(Math.floor(s/60)))+':'+p(s%60)};
/** "4 minutes" as it is said: one, two, three to ten, and more than ten differ in Arabic. */
export function lateText(seconds,ar=true){
 const m=Math.round(seconds/60);
 if(seconds<55)return ar?Math.round(seconds)+' ثانية':Math.round(seconds)+' seconds';
 if(!ar)return m===1?'1 minute':m+' minutes';
 return m===1?'دقيقة':m===2?'دقيقتان':m+(m<=10?' دقائق':' دقيقة');
}
/** Where the faces stand on a line of `width` points. Those who watch together stand side by side round the place of the film. */
export function faceSpots(rows,width,size=34,gap=6){
 const step=size+gap,max=Math.max(0,width-size),out=new Map(),together=rows.filter(r=>!r.apart),span=(together.length-1)*step;
 const middle=together.length?together[0].part*width-size/2:0,first=Math.min(Math.max(0,middle-span/2),Math.max(0,max-span));
 together.forEach((r,i)=>out.set(r.id,Math.min(max,first+i*step)));
 let edge=together.length?first-step:max;
 for(const r of rows.filter(r=>r.apart).sort((a,b)=>b.part-a.part)){const x=Math.max(0,Math.min(max,edge,r.part*width-size/2));out.set(r.id,x);edge=x-step;}
 return out;
}
const initial=name=>Array.from(String(name).trim())[0]?.toUpperCase()||'؟';

/** For a phone without the app: where it is, and that the page works as well. */
function door(){const get=document.createElement('a'),or=document.createElement('span');get.className='seat-get';get.textContent='تنزيل التطبيق';get.href='https://github.com/Ahmedelbehiry10/azure-iptv-studio/releases/download/tv/Infinity_Phone.apk';or.textContent=' أو تابع من هذه الصفحة';return [get,or];}
/** On an Android phone the page of the invitation can hand it to the app. The app reads the link again by its own rules. */
export function appDoor(form,invite,{agent=navigator.userAgent,origin=location.origin,go=url=>{location.href=url;}}={}){
 const home=/^[0-9a-f]{48}$/.test(invite)&&origin.startsWith('http://'),wide=/^[0-9a-f]{64}$/.test(invite);
 if(!/Android/.test(agent)||!home&&!wide)return null;
 const a=document.createElement('a'),p=document.createElement('p');a.className='seat-app';a.textContent='فتح في تطبيق Infinity Studio';a.href='infinity-studio://open?link='+encodeURIComponent(origin+'/#'+invite);p.className='seat-word';p.hidden=true;p.setAttribute('role','status');p.append(...door());
 // Nothing tells a page that an app is missing, but a phone that opened one hides the page.
 const wait=()=>setTimeout(()=>{if(globalThis.document?.hidden===false)p.hidden=false;},1600);a.onclick=wait;form.append(a,p);
 // The first time the page goes to the app by itself. Whoever comes back to the page wants the page.
 try{const key='app:'+invite.slice(0,12);if(!sessionStorage.getItem(key)){sessionStorage.setItem(key,'1');setTimeout(()=>{go(a.href);wait();},60);}}catch{}return a;
}
/** How long a message takes over the film: long enough to be read while it is wholly in sight, and never a crawl. */
export const crossTime=(length,width)=>Math.round(Math.min(15000,Math.max(6500,5200+length*62)*Math.min(1.25,Math.max(.9,width/1440))));
/** The first of three lines that is free: the one before has come in, and will not be caught up with. */
const cut=s=>String(s??'').replace(/\s+/g,' ').trim().slice(0,80);
/** The playlist after a vote: the voted names first in their order, then the rest as it was. `more` gives what is not in the list yet. */
export function lined(list,names,nameOf,more=()=>null){
 const rest=[...list],first=[],missing=[];
 for(const n of names){const k=rest.findIndex(x=>cut(nameOf(x))===cut(n)),x=k>=0?rest.splice(k,1)[0]:more(n);if(x)first.push(x);else missing.push(n);}
 return {list:[...first,...rest],missing};
}
export function laneFor(lanes,{now,last,count=3}){
 let best={lane:0,wait:Infinity};for(let i=0;i<count;i++){const b=lanes[i],wait=b?Math.max(0,b.clear-now,b.end-now-last):0;if(wait<best.wait)best={lane:i,wait};if(!wait)break;}return best;
}
export function lounge({root,video,request,online=false,call=null,film=null,host=null,leave=null,status=null}){
 const box=document.createElement('section');box.className='pr'+(host?' is-host':' is-guest');box.setAttribute('aria-label',say('غرفة المشاهدة','Watch room'));
 box.innerHTML=`<canvas class="pr-air" width="48" height="27" aria-hidden="true"></canvas><div class="pr-stage"><img class="pr-art" alt="" hidden><div class="pr-frame" aria-hidden="true"></div><div class="pr-shade" aria-hidden="true"></div>
 <header class="pr-top"><button type="button" class="pr-home">${svg('home')}<span>${host?say('مكتبتي','My library'):say('مغادرة','Leave')}</span></button><div>
  ${host?`<button type="button" class="pr-round pr-quiet pr-small-only" data-open="more" aria-label="${say('المزيد','More')}" title="${say('المزيد','More')}">${svg('more')}</button>`:''}${host?`<button type="button" class="pr-pill pr-white" data-open="door">${say('دعوة','Invite')}</button>`:''}</div></header>
 <div class="pr-mid"><p class="pr-big" role="status"></p><p class="pr-small"></p><div class="pr-mid-acts"></div></div>
 <div class="pr-low"><div class="pr-line"><div class="pr-asks"></div></div>
  <div class="pr-way" dir="ltr"><b class="pr-at"></b><div class="pr-time"><div class="pr-faces"></div><input class="pr-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="${say('موضع الفيلم','Place in the film')}"><div class="pr-track"><i></i></div><span class="pr-peek" aria-hidden="true"></span></div><b class="pr-end"></b></div>
  <div class="pr-keys" dir="ltr"><div class="pr-tools"><span class="pr-mic"></span><button type="button" class="pr-round pr-quiet" data-open="call" aria-label="${say('المكالمة والصوت','Call and sound')}" title="${say('المكالمة والصوت','Call and sound')}">${svg('call')}</button><button type="button" class="pr-round pr-quiet pr-chat-toggle">${svg('chat')}</button>${host?.next?`<button type="button" class="pr-round pr-quiet pr-next-key" data-open="next" aria-label="${say('قائمة التشغيل','Playlist')}" title="${say('قائمة التشغيل','Playlist')}">${svg('list')}</button>`:''}<button type="button" class="pr-round pr-quiet pr-full" aria-label="${say('ملء الشاشة','Full screen')}" title="${say('ملء الشاشة','Full screen')}">${svg('full')}</button><button type="button" class="pr-pill pr-quiet pr-panel-key" data-open="more">${svg('panel')}<span>${say('الغرفة','Room')}</span></button></div>
   <div class="pr-mid-keys"><button type="button" class="pr-round pr-quiet pr-jump" data-jump="-10" aria-label="${say('رجوع 10 ثوان','Back 10 seconds')}">${svg('back')}</button><button type="button" class="pr-play"></button><button type="button" class="pr-round pr-quiet pr-jump" data-jump="10" aria-label="${say('تقديم 10 ثوان','Forward 10 seconds')}">${svg('next')}</button></div>
   <div class="pr-title"><h1 dir="auto"><bdi></bdi></h1><p dir="auto"><bdi></bdi></p></div></div></div>
 <div class="pr-pop" data-pop="call" hidden><h3>${say('المكالمة والصوت','Call and sound')}</h3><div class="micArea"></div></div>
 ${host?`<div class="pr-pop" data-pop="door" hidden></div><div class="pr-pop" data-pop="tracks" hidden></div><div class="pr-pop" data-pop="next" hidden></div>`:''}<div class="pr-pop pr-panel" data-pop="more" hidden></div><div class="pr-pop pr-menu" data-pop="face" hidden></div><div class="pr-pop" data-pop="set" hidden></div><div class="pr-pop pr-menu" data-pop="people" hidden></div><div class="pr-pop pr-map" data-pop="map" hidden><h3>${say('أين نحن؟','Where we are')}</h3></div>
 <p class="pr-note" role="alert" hidden></p></div>
 <aside class="pr-side" aria-label="${say('المحادثة','Chat')}"><header><h2 dir="auto"></h2><button type="button" class="pr-count" data-open="people"></button></header><div class="pr-votes"></div><div class="pr-log" role="log" tabindex="0"></div>
 <div class="pr-moods"></div><div class="pr-write"><div class="pr-names" role="listbox" aria-label="${say('اختر اسما','Choose a name')}" hidden></div><div class="pr-emoji" hidden></div>
 <form><button type="button" class="pr-tool" data-do="emoji" aria-expanded="false" aria-label="${say('الرموز التعبيرية','Emoji')}" title="${say('الرموز التعبيرية','Emoji')}">${svg('smile')}</button><button type="button" class="pr-tool" data-do="image" aria-label="${say('إرسال صورة','Send a picture')}" title="${say('إرسال صورة','Send a picture')}">${svg('image')}</button><input class="pr-text" maxlength="240" autocomplete="off" aria-label="${say('رسالة إلى الغرفة','Message to the room')}" placeholder="${say('اكتب إلى الغرفة','Write to the room')}"><button class="pr-send"></button><input type="file" accept="image/*" hidden></form>
 <div class="pr-record" hidden><button type="button" class="pr-tool" data-do="drop" aria-label="${say('حذف التسجيل','Delete the recording')}" title="${say('حذف التسجيل','Delete the recording')}">${svg('bin')}</button><i class="dot"></i><b dir="ltr">0:00</b><span class="wave" aria-hidden="true"></span><button type="button" class="pr-send" data-do="done" aria-label="${say('إرسال الرسالة الصوتية','Send the voice message')}" title="${say('إرسال الرسالة الصوتية','Send the voice message')}">${svg('send')}</button></div></div>
 <nav class="pr-tabs"><button type="button" class="pr-heart" aria-expanded="false">${svg('heart')}<span>${say('تفاعل','React')}</span></button>${[['chat','المحادثة','Chat'],['people','الحاضرون','People'],['call','الصوت','Sound'],['set','الإعدادات','Settings']].map(([k,a,e])=>`<button type="button" ${k==='chat'?'data-tab':'data-open="'+k+'"'}>${svg(k==='set'?'gear':k)}<span>${say(a,e)}</span></button>`).join('')}</nav></aside>`;
 root.append(box);
 const find=s=>box.querySelector(s),stage=find('.pr-stage'),log=find('.pr-log'),input=find('.pr-text'),mid=find('.pr-mid'),seek=find('.pr-seek');
 if(!host&&video){video.controls=false;stage.prepend(video);}
 const scene=scenery(host?document.body:box);if(host)document.body.insertBefore(scene.el,box);
 const PREF='infinity.party.view',pref={view:'crop',seat:'over',text:'normal',fly:true,door:'ask',send:'high'};try{Object.assign(pref,JSON.parse(localStorage.getItem(PREF)||'{}'))}catch{}if(pref.view!=='fill')pref.view='crop';
 // While somebody types on a phone the keyboard takes half of the window, so the shape of the window says nothing then.
 const typing=()=>document.activeElement===input,phone=()=>innerWidth<700&&(innerHeight>innerWidth||typing()&&box.classList.contains('is-phone')),lying=()=>!phone()&&innerHeight<=560&&matchMedia('(pointer:coarse)').matches,over=()=>!phone()&&(pref.seat==='over'||lying());
 let state=null,members=[],last=0,serial=0,rendered=0,disposed=false,timer,idle,noteTimer,chat=true,drag=null,frames=0,held=false,answered=0,blocked,voice,seen={},winner=null,waiting=0,opened='',word='';
 /** The room wears the theme of the host. */
 function wear(){
  const d=document.documentElement.dataset,look=host?d.world||(d.theme==='light'?'day':'gold'):state?.look||document.body.dataset.look||'gold';if(box.dataset.look!==look){box.dataset.look=look;layout();}
  if(!host&&document.body.dataset.look!==look)document.body.dataset.look=look;
  if(host&&state&&state.look!==look&&seen.look!==look){seen.look=look;void send({op:'look',look});}
 }
 const send=async data=>{
  const n=++serial;
  try{
   const s=await request(data);if(disposed||n<rendered)return;
   rendered=n;if(s.error)note(s.error);else if(data.op==='chat'&&input.value===data.text){input.value='';key();}
   render(s);return s;
  }catch{if(!disposed)note(say('تعذر تحديث الغرفة','The room could not be updated'));}
 };
 function note(text){const el=find('.pr-note');clearTimeout(noteTimer);el.hidden=!text;el.textContent=text||'';if(text){wake();noteTimer=setTimeout(()=>{el.hidden=true},4200);}}
 if(online||call)import('./voice.js').then(({voiceControls,relayCall})=>{
  if(disposed)return;
  voice=voiceControls(find('.micArea'),call?.transport||relayCall(request),video,{stage:find('.pr-mic'),move:call?.move});voice.restrict(!!state?.blocked);
 }).catch(()=>{find('.micArea').textContent=say('المحادثة الصوتية غير متاحة','Voice is not available')});

 /* ---- the film ---- */
 const base={at:performance.now()};
 function place(){
  if(film)return film.now();
  const c=state?.clock;if(!c)return {t:0,length:0,playing:false};
  const t=c.t+(c.playing?(performance.now()-base.at)/1000:0);
  return {t:c.length?Math.min(t,c.length):t,length:c.length,playing:c.playing};
 }
 const steer=(act,t)=>{
  if(!state?.control||!state.film||state.phase!=='live')return;
  if(film){if(act==='seek')film.seek(t);else film.toggle(act==='play');setTimeout(tick,60);}
  else send({op:'ask',act,...(t===undefined?{}:{t})});
 };
 function play(){
  const now=place();
  if(!film&&!state?.control){if(!video||video.hidden)return;if(video.paused)video.play().catch(()=>{});else video.pause();return setTimeout(tick,60);}
  if(state?.paused&&state.manager)return void send({op:'break',paused:false});
  steer(now.playing?'pause':'play');
 }
 const jump=d=>{const n=place();if(n.length)steer('seek',Math.min(n.length-1,Math.max(0,n.t+d)));};
 find('.pr-play').onclick=play;for(const b of box.querySelectorAll('[data-jump]'))b.onclick=()=>jump(Number(b.dataset.jump));
 seek.oninput=()=>{drag=seek.value/1000;tick();};seek.onchange=()=>{const n=place(),t=drag*n.length;drag=null;if(n.length)steer('seek',t);};
 /* A tall screen shows a third of a wide film. A finger moves that third to where the scene is. */
 let tapped=0,slid=false,pan=50,grip=null;
 stage.addEventListener('pointerdown',ev=>{slid=false;grip=box.classList.contains('is-reel')&&pref.view==='crop'&&video?.videoWidth&&!opened&&!ev.target.closest('button,input,.pr-pop,.pr-asks')?{x:ev.clientX,pan,id:ev.pointerId}:null;});
 stage.addEventListener('pointermove',ev=>{
  if(!grip||grip.id!==ev.pointerId)return;const by=ev.clientX-grip.x;if(!slid&&Math.abs(by)<12)return;slid=true;
  const spare=video.videoWidth*Math.max(stage.clientHeight/video.videoHeight,stage.clientWidth/video.videoWidth)-stage.clientWidth;if(spare<2)return;
  pan=Math.max(0,Math.min(100,grip.pan-by/spare*100));video.style.setProperty('--pan',pan+'%');
 });
 for(const k of ['pointerup','pointercancel'])stage.addEventListener(k,()=>{grip=null;});
 let clicks;stage.addEventListener('click',ev=>{
  if(opened){if(!ev.target.closest('.pr-pop,[data-open],.pr-face')&&ev.target.isConnected)show('');return;}
  if(ev.target.closest('button,input,a,.pr-pop,.pr-asks')||!state?.film)return;
  if(phone()&&!host){
   // Twice on the film of a phone: the whole picture, or a picture as tall as the phone.
   if(slid){slid=false;return;}const at=performance.now();if(at-tapped<320){tapped=0;pref.view=pref.view==='crop'?'fill':'crop';keep();note(pref.view==='crop'?say('ملء الشاشة','Fills the screen'):say('الصورة كاملة','Whole picture'));}else tapped=at;return;
  }
  if(ev.detail===2){clearTimeout(clicks);return full();}
  if(matchMedia('(pointer:coarse)').matches)return;clicks=setTimeout(play,230);
 });
 async function full(){
  if(phone()&&video&&!host){
   // The whole room turns with the film, so the chat stays on it as glass. Where a page cannot do that, the film goes alone.
   try{if(document.fullscreenElement)return await document.exitFullscreen();await document.documentElement.requestFullscreen();await screen.orientation?.lock?.('landscape').catch(()=>{});}catch{video.webkitEnterFullscreen?.()}return;}
  const el=host?document.documentElement:box;
  try{if(document.fullscreenElement)await document.exitFullscreen();else if(el.requestFullscreen)await el.requestFullscreen();else video?.webkitEnterFullscreen?.();}catch{video?.webkitEnterFullscreen?.();}
 }
 find('.pr-full').onclick=full;

 /* ---- the air of a phone: the film itself, far out of focus, behind the glass of the chat ---- */
 const air=find('.pr-air').getContext('2d');let breath=0;
 function breathe(at=0){
  if(disposed)return;breath=requestAnimationFrame(breathe);if(at-breathe.last<90||document.hidden||!box.classList.contains('is-phone')||!video?.videoWidth||video.paused&&breathe.done===video.currentTime)return;
  breathe.last=at;breathe.done=video.currentTime;try{air.globalAlpha=.3;air.drawImage(video,0,0,48,27);}catch{}
 }
 breathe.last=0;if(!host&&video)breathe();

 /* ---- where the film stands ---- */
 let area=null,spot='',wasReel=false;
 function layout(){
  if(disposed||!stage.clientWidth)return;
  const s=stage.getBoundingClientRect(),small=phone(),live=!!state?.film,inside=!live,reel=small&&live&&!host;let f;
  if(small&&!reel)f={left:s.left,top:s.top,width:s.width,height:s.width*9/16};
  else if(!inside)f={left:s.left,top:s.top,width:s.width,height:s.height};
  else{
   const low=find('.pr-low').offsetHeight,top=s.height>640?84:58,room={w:s.width-(s.width>900?96:28),h:Math.max(120,s.height-top-low-(s.height>640?40:16))},ratio=box.dataset.look==='cinema'?966/589:16/9,w=Math.min(room.w,room.h*ratio);
   f={left:s.left+(s.width-w)/2,top:s.top+top+(room.h-w/ratio)/2,width:w,height:w/ratio};
  }
  area=f;const whole=small?{left:0,right:innerWidth}:{left:0,right:innerWidth};
  scene.set(box.dataset.look,live,f,whole);scene.el.classList.toggle('is-off',!inside);
  box.classList.toggle('in-place',inside);box.classList.toggle('is-phone',small);if(box.classList.toggle('is-reel',reel)!==wasReel){wasReel=reel;if(!reel&&small&&!chat)setChat(true);log.scrollTop=log.scrollHeight;}box.classList.toggle('chat-over',over()&&(live||lying()));box.classList.toggle('is-lying',lying());box.classList.toggle('is-typing',small&&typing());box.classList.toggle('big-text',pref.text==='big');
  for(const [k,v] of [['--fx',f.left-s.left],['--fy',f.top-s.top],['--fw',f.width],['--fh',f.height]])box.style.setProperty(k,v+'px');
  const key=[f.left,f.top,f.width,f.height,pref.view].map(String).join();if(key!==spot){spot=key;(host?document.documentElement:box).classList.toggle('party-crop',pref.view==='crop');box.dispatchEvent(new CustomEvent('party-frame',{detail:f}));}
 }
 const keep=()=>{try{localStorage.setItem(PREF,JSON.stringify(pref))}catch{}layout();};
 function choice(parent,title,key,rows,note='',go=()=>{}){
  const g=document.createElement('div');g.className='pr-choice';g.setAttribute('role','radiogroup');const h=document.createElement('span');h.textContent=title;g.setAttribute('aria-label',title);const line=document.createElement('div');
  for(const [v,t] of rows){const b=document.createElement('button');b.type='button';b.setAttribute('role','radio');b.textContent=t;b.setAttribute('aria-checked',String(pref[key]===v));b.onclick=()=>{pref[key]=v;for(const x of line.children)x.setAttribute('aria-checked',String(x===b));keep();go(v);};line.append(b);}
  g.append(h,line);if(note){const n=document.createElement('small');n.textContent=note;g.append(n);}parent.append(g);
 }
 function flip(parent,title,key){const l=document.createElement('label');l.className='pr-switch';const s=document.createElement('span'),i=document.createElement('input'),k=document.createElement('i');s.textContent=title;i.type='checkbox';i.setAttribute('role','switch');i.checked=pref[key];i.onchange=()=>{pref[key]=i.checked;keep();};l.append(s,i,k);parent.append(l);}
 function settings(){
  const pop=find('[data-pop=set]');pop.replaceChildren();const h=document.createElement('h3');h.textContent=say('إعدادات الغرفة','Room settings');pop.append(h);
  choice(pop,say('الفيلم','The film'),'view',[['crop',say('ملء المساحة','Fills the space')],['fill',say('الصورة كاملة','Whole picture')]]);
  if(!phone()&&!lying())choice(pop,say('المحادثة','Chat'),'seat',[['over',say('شفاف فوق الفيلم','Clear, over the film')],['side',say('بجانب الفيلم','Beside')]]);
  choice(pop,say('حجم النص','Text size'),'text',[['normal',say('عادي','Normal')],['big',say('كبير','Large')]]);
  if(!phone())flip(pop,say('إظهار الرسائل على الفيلم عند إخفاء المحادثة','Show messages over the film when chat is hidden'),'fly');
  if(host){
   const line=document.createElement('h4');line.textContent=say('للمضيف فقط','Only for the host');pop.append(line);
   choice(pop,say('باب الغرفة','The door'),'door',[['ask',say('بموافقتي','Ask me')],['open',say('مفتوح','Open')],['shut',say('متوقف','Closed')]],say('«مفتوح» يدخل كل من لديه الدعوة مباشرة','Open lets in anybody who has the invitation'),asks);
   choice(pop,say('جودة البث للضيوف','Quality for the guests'),'send',[['high',say('أعلى جودة','Best')],['mid',say('متوازن','Balanced')],['low',say('شبكة ضعيفة','Weak network')]],'',v=>host.quality?.(v));
  }else if(document.pictureInPictureEnabled&&video){const b=act(pop,say('الفيلم في نافذة صغيرة','Film in a small window'),()=>video.requestPictureInPicture().catch(()=>note(say('رفض المتصفح','The browser refused'))),'pr-pill pr-wide');b.disabled=video.hidden;}
 }
 /** The country that somebody watches from, as the network of the internet room gives it. Nothing nearer than that is known. */
 const SHORT={SA:'السعودية',AE:'الإمارات',US:'أمريكا',GB:'بريطانيا'};
 const land=code=>{try{return code?(arabic()&&SHORT[code]||new Intl.DisplayNames([document.documentElement.lang||'ar'],{type:'region'}).of(code)):'';}catch{return '';}};
 function people(){
  const pop=find('[data-pop=people]');pop.replaceChildren();const h=document.createElement('h3');h.textContent=say(`${state.people.length+1} في الغرفة`,`${state.people.length+1} in the room`);pop.append(h);
  for(const p of [person(0),...state.people]){
   const b=document.createElement('button'),f=document.createElement('i'),t=document.createElement('span'),n=document.createElement('bdi'),w=document.createElement('small');b.type='button';b.className='pr-person';f.dataset.tint=p.avatar;f.textContent=initial(p.name);n.textContent=p.name;
   w.textContent=[!p.number?say('صاحب الغرفة','Host'):state.moderator===p.number?say('مشرف','Moderator'):'',p.self?say('أنت','You'):'',state.inside?.includes(p.number)?say('في المكالمة','In the call'):'',land(p.country),p.late?say('متأخر ','Behind ')+lateText(p.late.by,arabic()):''].filter(Boolean).join(' ');
   t.append(n,w);b.append(f,t);b.onclick=()=>about(p.number);pop.append(b);
  }
  if(phone()||lying())act(pop,say('أماكننا على الخريطة','See us on the map'),()=>map(),'pr-pill pr-wide');
 }
 /** The map is made when it is first asked for, and follows the room while it is open. */
 let atlas=null;
 function map(){show('map');atlas||=import('./map.js').then(m=>m.roomMap(find('[data-pop=map]'),{say,land,initial,online})).catch(()=>{atlas=null;note(say('تعذر فتح الخريطة','The map could not be opened'));});mapped();}
 const mapped=()=>{if(opened==='map'&&atlas)void atlas.then(m=>m&&!disposed&&m.update([person(0),...state.people]));};

 let span=0;const peek=find('.pr-peek');
 find('.pr-time').addEventListener('pointermove',ev=>{const r=ev.currentTarget.getBoundingClientRect(),k=Math.max(0,Math.min(1,(ev.clientX-r.left)/r.width));peek.style.left=k*100+'%';peek.textContent=span?clockText(k*span):'';});
 /** The line, the clock and the faces. Runs four times a second. */
 function tick(){
  if(disposed||!state)return;layout();
  const now=place(),part=drag??(now.length?now.t/now.length:0),mine=!film&&!state.control,running=mine?!!video&&!video.paused&&now.playing:now.playing,line=find('.pr-time');
  box.classList.toggle('is-live',!!state.film&&!now.length);box.classList.toggle('is-playing',running&&state.film!==false);
  const key=find('.pr-play'),shape=running?'pause':'play';if(key.dataset.is!==shape){key.dataset.is=shape;key.innerHTML=svg(shape);}
  key.setAttribute('aria-label',mine?running?say('إيقاف لدي فقط','Pause only for me'):say('متابعة','Continue'):running?say('إيقاف','Pause'):say('تشغيل','Play'));key.title=key.getAttribute('aria-label');
  key.disabled=!state.film||state.phase!=='live';
  if(drag===null)seek.value=Math.round(part*1000);seek.disabled=!state.control||!now.length||state.phase!=='live';for(const b of box.querySelectorAll('.pr-jump'))b.disabled=seek.disabled;
  find('.pr-track i').style.clipPath=`inset(-12px ${(100-part*100).toFixed(2)}% -12px -12px)`;find('.pr-low').style.setProperty('--at',(part*100).toFixed(2)+'%');find('.pr-at').textContent=!state.film?'':now.length?clockText(part*now.length):say('مباشر','Live');find('.pr-end').textContent=now.length?clockText(now.length):'';span=now.length;
  const width=line.clientWidth,size=box.classList.contains("is-phone")?30:34,rows=[...line.querySelectorAll('.pr-face')].map(el=>{const p=person(Number(el.dataset.seat)),l=p?.late;return {id:el,apart:!!l?.away&&now.length>0,part:now.length?(l?.away?l.from:part*now.length)/now.length:0};});
  for(const [el,x] of faceSpots(rows,width,size))el.style.transform=`translateX(${x.toFixed(1)}px)`;
 }
 const person=n=>n?state?.people.find(p=>p.number===n):{number:0,name:state?.host?.name||'',avatar:'h',self:!!host,country:state?.host?.country};

 /* ---- the faces and what can be done with one ---- */
 function faces(){
  const row=find('.pr-faces'),want=[person(0),...state.people],have=new Map([...row.children].map(el=>[el.dataset.seat,el]));
  for(const p of want){
   const id=String(p.number);let el=have.get(id);have.delete(id);
   if(!el){el=document.createElement('button');el.type='button';el.className='pr-face';el.dataset.seat=id;el.innerHTML='<b></b>';el.onclick=()=>about(p.number);row.append(el);}
   el.dataset.tint=p.avatar;el.firstChild.textContent=initial(p.name);const talks=state.speaking?.includes(p.number),inside=state.inside?.includes(p.number);
   el.classList.toggle('is-talking',!!talks);el.classList.toggle('in-call',!!inside);el.classList.toggle('is-late',!!p.late?.away);
   el.title=p.name+(p.self?' ('+say('أنت','you')+')':'')+(p.late?' '+say('متأخر ','behind by ')+lateText(p.late.by,arabic()):'')+(talks?' '+say('يتحدث','talking'):'');el.setAttribute('aria-label',el.title);
  }
  for(const el of have.values())el.remove();
 }
 const act=(parent,title,go,cls='')=>{const b=document.createElement('button');b.type='button';b.textContent=title;b.className=cls;b.onclick=ev=>{show('');go(ev)};parent.append(b);return b;};
 function about(n){
  const p=person(n);if(!p)return;const pop=find('[data-pop=face]');pop.replaceChildren();const h=document.createElement('h3');h.dir='auto';h.textContent=p.name+(state.moderator===n&&n?' '+say('مشرف','moderator'):!n?' '+say('صاحب الغرفة','host'):'');pop.append(h);
  if(p.late)act(pop,say('العودة إلى موضعه','Go back to them'),()=>bring(p));
  if(n&&state.manager&&!p.self&&(online||call))act(pop,p.blocked?say('السماح بالتحدث','Allow to speak'):say('كتم الصوت','Mute'),()=>send({op:'restrict',number:n,blocked:!p.blocked}));
  if(host&&n){act(pop,state.moderator===n?say('سحب الإشراف','Remove as moderator'):say('إضافة كمشرف','Make moderator'),()=>send({op:'delegate',number:state.moderator===n?0:n}));
   const m=members.find(m=>m.number===n||m.name===p.name&&m.admitted);if(m)act(pop,say('إخراج من الغرفة','Remove from the room'),()=>host.remove(m.id),'is-bad');}
  if(pop.childElementCount===1){const s=document.createElement('p');s.textContent=p.late?say('متأخر ','Behind by ')+lateText(p.late.by,arabic()):state.film?say('يشاهد معك','Watching with you'):say('في الغرفة','In the room');pop.append(s);}
  opened='';const f=find(`.pr-face[data-seat="${n}"]`).getBoundingClientRect(),s=stage.getBoundingClientRect();show('face',f.left+f.width/2-s.left,s.bottom-f.top+10);
 }
 /** The film waits: it goes back to where the friend stopped, and goes on by itself once their picture is there. */
 function bring(p){if(film){waiting=p.number;held=performance.now();film.toggle(false);film.seek(p.late.from);}else send({op:'ask',act:'wait',who:p.number});send({op:'forget',number:p.number});}
 function show(name,x,up){
  opened=opened===name&&name!=='face'?'':name;for(const p of box.querySelectorAll('.pr-pop'))p.hidden=p.dataset.pop!==opened;
  for(const b of box.querySelectorAll('[data-open]'))b.setAttribute('aria-expanded',String(b.dataset.open===opened));
  if(x!==undefined){const p=find('[data-pop=face]');p.style.left=Math.min(stage.clientWidth-p.offsetWidth-12,Math.max(12,x-p.offsetWidth/2))+'px';p.style.bottom=up+'px';}
  box.dispatchEvent(new CustomEvent('party-pop',{detail:opened}));wake();
 }
 find('[data-tab]').onclick=()=>{const was=opened;show('');if(!was&&box.classList.contains('is-reel'))setChat(!chat);};find('.pr-heart').onclick=ev=>ev.currentTarget.setAttribute('aria-expanded',String(box.classList.toggle('is-moody')));for(const b of box.querySelectorAll('[data-open]'))b.onclick=()=>{if(b.dataset.open==='more')more();if(b.dataset.open==='next')nexts();if(b.dataset.open==='set')settings();if(b.dataset.open==='people')people();if(b.dataset.open==='door'&&opened!=='door')host.copy().then(ok=>{if(!ok)return;b.textContent=say('نسخ الرابط بنجاح','Link copied');setTimeout(()=>{b.textContent=say('دعوة','Invite')},1800);});show(b.dataset.open);};
 /** Sound, subtitles and quality of the film, chosen here without leaving the room. */
 function tracks(){
  const pop=find('[data-pop=tracks]'),{groups,file}=host.tracks();pop.replaceChildren();const h=document.createElement('h3');h.textContent=say('الترجمة والجودة','Subtitles and quality');pop.append(h);
  for(const g of groups){
   const box=document.createElement('div'),line=document.createElement('h4');line.textContent=g.title;box.className='pr-list';box.setAttribute('role','radiogroup');box.setAttribute('aria-label',g.title);
   for(const o of g.rows){const b=document.createElement('button');b.type='button';b.dir='auto';b.setAttribute('role','radio');b.setAttribute('aria-checked',String(o.id===g.value));b.textContent=o.label;b.onclick=()=>{g.set(o.id);for(const x of box.children)x.setAttribute('aria-checked',String(x===b));};box.append(b);}
   pop.append(line,box);
  }
  act(pop,say('حمل ملف ترجمة من جهازك','Load a subtitle file'),()=>file(),'pr-pill pr-wide');
  const small=document.createElement('small');small.textContent=say('تظهر الترجمة لديك وحدك. وتتغير الجودة والصوت لدى الجميع.','Subtitles show only for you. Quality and sound change for everybody.');pop.append(small);
 }
 const busy=()=>!!(state?.votes&&!state.votes.closed||state?.order&&!state.order.closed);
 /** What comes after this film: the host puts it in order, takes out, or plays one now. */
 function nexts(){
  const pop=find('[data-pop=next]'),n=host.next,rows=n.list,top=pop.scrollTop;pop.replaceChildren();const h=document.createElement('h3');h.textContent=say('قائمة التشغيل','Playlist');pop.append(h);
  if(!rows.length){const p=document.createElement('p');p.textContent=say('أضف أفلاما ومسلسلات، ليبدأ كل منها تلقائيا بعد انتهاء ما قبله.','Add films and series. Each starts by itself when the one before it ends.');pop.append(p);}
  const list=document.createElement('ol');list.className='pr-line';
  rows.forEach((name,k)=>{const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.dir='auto';b.className='pr-line-name';b.textContent=name;b.title=say('عرض الآن','Play it now');b.onclick=()=>{show('');n.play(k);};li.append(b);
   for(const [i,t,go,off] of [['up',say('تقديم','Move up'),()=>n.move(k,k-1),!k],['down',say('تأخير','Move down'),()=>n.move(k,k+1),k===rows.length-1],['close',say('إزالة','Take it out'),()=>n.drop(k)]]){const x=document.createElement('button');x.type='button';x.innerHTML=svg(i);x.title=t;x.setAttribute('aria-label',t+': '+name);x.disabled=!!off;x.onclick=go;li.append(x);}
   list.append(li);});
  pop.append(list);if(rows.length>1&&state&&'order' in state&&!busy())act(pop,say('التصويت على الترتيب','Vote on the order'),()=>{show('');send({op:'openOrder'});},'pr-pill pr-wide');act(pop,say('إضافة من المكتبة','Add from the library'),()=>{show('');n.add();},'pr-pill pr-wide');
  const saved=n.saved;if(saved.length){const g=document.createElement('h4');g.textContent=say('من قوائم التشغيل','From your playlists');pop.append(g);const box=document.createElement('div');box.className='pr-list';for(const p of saved.slice(0,12)){const b=document.createElement('button');b.type='button';b.dir='auto';b.textContent=p.name+' '+p.count;b.onclick=()=>p.go();box.append(b);}pop.append(box);}
  pop.scrollTop=top;
 }
 /** Everything of the room that is not needed every minute, in one place, by name. */
 function more(){
  const pop=find('[data-pop=more]');pop.replaceChildren();let grid;
  const group=title=>{const h=document.createElement('h4');h.textContent=title;grid=document.createElement('div');grid.className='pr-tiles';pop.append(h,grid);};
  const tile=(icon,title,small,go,off=false)=>{const b=document.createElement('button'),t=document.createElement('span'),w=document.createElement('small');b.type='button';b.innerHTML=svg(icon);t.textContent=title;w.textContent=small;t.append(w);b.append(t);b.disabled=off;b.onclick=()=>{show('');go();};grid.append(b);};
  const poll=state?.votes,open=busy();
  if(host){
   group(say('الفيلم','The film'));
   tile('film',state?.film?say('تغيير الفيلم','Change the film'):say('اختيار الفيلم','Choose the film'),state?.film?'':say('من مكتبتك','From your library'),()=>host.pick());
   if(state?.film)tile('words',say('الترجمة والجودة','Subtitles and quality'),'',()=>{if(!host.tracks)return host.player();tracks();show('tracks');});
   if(host.next)tile('list',say('قائمة التشغيل','Playlist'),host.next.list.length?String(host.next.list.length):'',()=>{nexts();show('next');});
   if(open)tile('vote',say('إنهاء التصويت','Close the vote'),say('يعرض الآن','Open now'),()=>send(poll&&!poll.closed?{op:'closeVote',vote:poll.id}:{op:'closeOrder',order:state.order.id}));else if(host.vote)tile('vote',say('تصويت على التالي','Vote on what comes next'),'',()=>host.vote());
   if(state?.film&&state.phase==='live')tile(state.paused?'hand':'cup',state.paused?say('متابعة الفيلم','Continue'):say('استراحة جماعية','Take a break'),'',()=>send({op:'break',paused:!state.paused}));
  }
  group(say('الغرفة','The room'));
  tile('people',say('الحاضرون','People'),say(`${(state?.people.length||0)+1} في الغرفة`,`${(state?.people.length||0)+1} in the room`),()=>{people();show('people');});
  tile('globe',say('الخريطة','The map'),say('أماكن الحاضرين','Where each one is'),()=>map());
  tile('hand',say('التحكم في الفيلم','Who controls the film'),state?.shared?say('الجميع يتحكم','Everybody controls'):host?say('أنت وحدك تتحكم','Only you control'):state?.control?say('أنت مشرف ويمكنك التحكم','You control as moderator'):say('المضيف وحده يتحكم','Only the host controls'),()=>send({op:'share',all:!state.shared}),!host);
  tile('gear',say('إعدادات الغرفة','Room settings'),'',()=>{settings();show('set');});
  if(!host){wish(pop);return;}
  act(pop,say('إنهاء الغرفة','End the room'),()=>{pop.replaceChildren();const h=document.createElement('h3');h.textContent=say('إغلاق الغرفة لدى الجميع؟','Close the room for everybody?');pop.append(h);act(pop,say('نعم، أغلقها','Yes, close it'),()=>host.stop(),'pr-end-room is-bad');act(pop,say('متابعة','No, go on'),()=>{},'pr-end-room');setTimeout(()=>show('more'));},'pr-end-room is-bad');
 }
 /** A guest names a film for later, or asks for a vote. */
 function wish(pop){
  const h=document.createElement('h4'),form=document.createElement('form'),input=document.createElement('input'),b=document.createElement('button'),told=text=>r=>{show('');if(r&&!r.error)note(text);};
  h.textContent=say('ماذا تود أن تشاهد بعده؟','What would you like next?');form.className='pr-wish';input.maxLength=80;input.dir='auto';input.placeholder=say('اسم فيلم أو مسلسل','Name of a film or a series');input.setAttribute('aria-label',input.placeholder);b.className='pr-pill';b.textContent=say('طلبه','Ask');form.append(input,b);
  form.onsubmit=ev=>{ev.preventDefault();const text=input.value.trim();if(!text)return input.focus();Promise.resolve(send({op:'wish',text})).then(told(say('وصل طلبك إلى صاحب السهرة','The host got your request')));};pop.append(h,form);
  act(pop,say('طلب تصويت على الفيلم التالي','Ask for a vote on the next film'),()=>{Promise.resolve(send({op:'wish',text:''})).then(told(say('وصل طلب التصويت إلى صاحب السهرة','The host got your request for a vote')));},'pr-pill pr-wide');
 }
 const toggle=find('.pr-chat-toggle');
 function setChat(on){if(phone()&&!box.classList.contains('is-reel'))on=true;chat=on;box.classList.toggle('no-chat',!on);toggle.title=on?say('إخفاء المحادثة','Hide chat'):say('إظهار المحادثة','Show chat');toggle.setAttribute('aria-label',toggle.title);toggle.setAttribute('aria-pressed',String(on));if(on){toggle.classList.remove('has-new');queue=[];lanes=[];clearTimeout(passing);layer.replaceChildren();log.scrollTop=log.scrollHeight;}tick();}
 toggle.onclick=()=>setChat(!chat);
 const layer=document.createElement('div');layer.className='pr-bubbles';layer.setAttribute('aria-hidden','true');stage.append(layer);

 /* ---- what somebody has to answer ---- */
 function asks(){
  const area=find('.pr-asks'),rows=[];
  if(host&&pref.door!=='ask')for(const m of members.filter(m=>!m.admitted&&!seen['door'+m.id])){seen['door'+m.id]=1;if(pref.door==='open')send({op:'admit',id:m.id});else host.remove(m.id);}
  if(host&&pref.door==='ask')for(const m of members.filter(m=>!m.admitted).slice(0,3))rows.push({id:'in'+m.id,text:say('طلب دخول: ','Wants to come in: ')+m.name,go:[[say('قبول','Let in'),()=>send({op:'admit',id:m.id}),'is-yes'],[say('رفض','No'),()=>host.remove(m.id),'']]});
  if(waiting&&host){const p=person(waiting);rows.push({id:'wait',text:say('بانتظار ','Waiting for ')+(p?.name||''),go:[[say('المتابعة بدونه','Go on'),()=>{waiting=0;film.toggle(true);},'']]});}
  else if(state.control&&state.film)for(const p of state.people.filter(p=>p.late&&p.late.by>=15&&!p.self).slice(0,2))rows.push({id:'late'+p.number,text:p.name+' '+say('متأخر ','is behind by ')+lateText(p.late.by,arabic()),go:[[p.late.away?say('انتظاره','Wait'):say('العودة إليه','Go back'),()=>bring(p),'is-yes']]});
  // What the guests would like next stands with the host until it is seen to.
  if(host)for(const w of (state.wishes||[]).slice(0,2))rows.push({id:'wish'+w.id,text:w.name+' '+(w.text?say('يقترح: ','would like: ')+w.text:say('يطلب التصويت على الفيلم التالي','wants a vote on the next film')),go:[[w.text?say('البحث عنه','Find it'):say('إنشاء تصويت','Make a vote'),()=>{send({op:'granted',wish:w.id});if(w.text)host.pick(w.text);else host.vote?.();},'is-yes'],[say('ليس الآن','Not now'),()=>send({op:'granted',wish:w.id}),'']]});
  if(winner)rows.push({id:'win',text:say('اختيار الضيوف: ','The guests chose: ')+winner.name,go:[[say('تشغيل للجميع','Play for all'),()=>{const w=winner;winner=null;w.play();},'is-yes'],[say('ليس الآن','Not now'),()=>{winner.skip();winner=null;asks();},'']]});
  const have=new Map([...area.children].map(el=>[el.dataset.id,el]));
  for(const r of rows){let el=have.get(r.id);have.delete(r.id);if(!el){el=document.createElement('div');el.dataset.id=r.id;el.innerHTML='<span dir="auto"></span>';for(const [title,go,cls] of r.go){const b=document.createElement('button');b.type='button';b.textContent=title;b.className='pr-pill '+cls;b.dataset.go='';b.go=go;b.onclick=()=>{b.disabled=true;b.go();setTimeout(()=>{b.disabled=false},1500);};el.append(b);}area.append(el);}
   else r.go.forEach((g,i)=>{const b=el.children[i+1];if(b){b.go=g[1];if(b.textContent!==g[0])b.textContent=g[0];}});
   if(el.firstChild.textContent!==r.text)el.firstChild.textContent=r.text;}
  for(const el of have.values())el.remove();
  if(rows.length&&area.dataset.n!==String(rows.length))wake();area.dataset.n=rows.length;
 }
 function votes(){
  const poll=state.votes,area=find('.pr-votes'),key=JSON.stringify([poll,state.order,state.result,state.manager]);if(seen.votes===key)return;seen.votes=key;area.replaceChildren();if(ranks(area)||!poll||seen.hide===poll.id)return;
  // The vote stands in the chat, so a hidden chat comes back for it, once.
  if(!poll.closed&&seen.asked!==poll.id){seen.asked=poll.id;if(!chat)setChat(true);}
  const all=poll.many?poll.voters:poll.options.reduce((n,o)=>n+o.count,0),top=Math.max(...poll.options.map(o=>o.count)),h=document.createElement('h3');h.textContent=poll.closed?say('نتيجة التصويت','The result'):poll.many?(poll.steps===2?say('المرحلة 1: اختاروا كل ما يعجبكم','Round 1: mark everything you like'):say('اختاروا كل ما يعجبكم','Mark everything you like')):say('ماذا نشاهد بعده؟','What do we watch next?');area.append(h);
  poll.options.forEach((o,choice)=>{const b=document.createElement('button');b.type='button';b.className='pr-vote'+(o.mine?' is-mine':'')+(poll.closed&&top&&o.count===top?' is-top':'');b.disabled=poll.closed;b.style.setProperty('--part',all?o.count/all:0);b.setAttribute('aria-pressed',String(o.mine));const s=document.createElement('span'),n=document.createElement('b');s.dir='auto';s.textContent=o.text;n.textContent=o.count;b.append(s,n);b.onclick=()=>send({op:'vote',vote:poll.id,choice});area.append(b);});
  if(state.manager&&!poll.closed)act(area,poll.many?poll.steps===2?say('إنهاء الاختيار وبدء الترتيب','End the choosing and start the order'):say('إنهاء التصويت وتنفيذ النتيجة','Close the vote and use the result'):say('إنهاء التصويت','Close the vote'),()=>send({op:'closeVote',vote:poll.id}),'pr-text');
  else if(poll.closed)act(area,say('إخفاء','Hide'),()=>{seen.hide=poll.id;area.replaceChildren();},'pr-text');
 }
 /** The vote on the order, and what came out of a vote. True when one of them has the place. */
 function ranks(area){
  const o=state.order,r=state.result,head=(big,small)=>{const h=document.createElement('h3'),p=document.createElement('p');h.textContent=big;p.textContent=small;area.append(h,p);};
  if(o&&!o.closed){
   if(seen.asked!==o.id){seen.asked=o.id;if(!chat)setChat(true);}
   head(o.second?say('المرحلة 2: رتبوا ما اخترتموه','Round 2: put your choices in order'):say('ترتيب قائمة التشغيل','Put the playlist in order'),say('اضغطها بالترتيب الذي تفضله','Press them in the order you want'));
   const mine=o.items.map((x,k)=>[x.rank,k]).filter(x=>x[0]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]),best=Math.max(1,...o.items.map(x=>x.points)),tell=picks=>send({op:'order',order:o.id,picks});
   o.items.forEach((x,k)=>{const b=document.createElement('button'),s=document.createElement('span'),n=document.createElement('b');b.type='button';b.className='pr-vote'+(x.rank?' is-mine':'');b.style.setProperty('--part',x.points/best);b.setAttribute('aria-pressed',String(!!x.rank));s.dir='auto';s.textContent=x.t;n.textContent=x.rank||'';b.append(s,n);b.onclick=()=>tell(x.rank?mine.filter(y=>y!==k):[...mine,k]);area.append(b);});
   if(state.manager)act(area,say('إنهاء التصويت وتنفيذ الترتيب','Close the vote and use the order'),()=>send({op:'closeOrder',order:o.id}),'pr-text');return true;
  }
  if(r&&seen.hide!==r.id&&!(state.votes&&!state.votes.closed)){
   head(say('رتبت قائمة التشغيل بتصويتكم','Your vote put the playlist in order'),r.items.slice(0,3).join('، '));act(area,say('إخفاء','Hide'),()=>{seen.hide=r.id;area.replaceChildren();},'pr-text');return true;
  }
  return !!(state.votes?.many&&state.votes.closed&&state.votes.voters);
 }
 /** The middle of the picture speaks only when there is no film to see. */
 let ends=0,counting;
 function middle(){
  const {people,phase}=state,ready=people.filter(p=>p.ready).length,acts=find('.pr-mid-acts');let big='',small='',go=[];
  clearInterval(counting);counting=0;
  if(phase==='countdown'){ends=performance.now()+state.remaining;const beat=()=>{const n=Math.max(1,Math.ceil((ends-performance.now())/1000)),el=find('.pr-big');if(el.textContent!==String(n)){el.textContent=n;el.classList.remove('is-beat');void el.offsetWidth;el.classList.add('is-beat');}};if(seen.phase!=='countdown')find('.pr-big').textContent='';beat();counting=setInterval(beat,120);if(state.manager)go=[[say('إلغاء العد التنازلي','Cancel'),{op:'cancel'}]];small=say('سيبدأ الفيلم لدى الجميع معا','The film starts for everybody at once');}
  else if(!state.film){big=host?say('ماذا نشاهد؟','What are we watching?'):say('المضيف يختار الفيلم','The host is choosing the film');small=people.length?say('الحاضرون في الغرفة: ','In the room: ')+[state.host.name,...people.map(p=>p.name)].join('، '):host?say('أرسل الدعوة، واختر الفيلم حتى يصلوا','Send the invitation, and choose the film while they come'):'';if(host)go=[[say('اختيار الفيلم','Choose the film'),host.pick]];}
  else if(phase==='lobby'){big=!people.length?say('بانتظار الضيوف','Waiting for the guests'):ready===people.length?say('الجميع جاهز','Everybody is ready'):say(`${ready} جاهزون من ${people.length}`,`${ready} of ${people.length} ready`);const mine=state.ready;if(!host)go.push([mine?say('لست جاهزا بعد','Wait, not yet'):say('أنا جاهز','I am ready'),{op:'ready',ready:!mine}]);if(state.canStart&&state.manager)go.push([say('بدء العرض','Start the film'),{op:'start'}]);if(host&&!people.length)small=say('أرسل إليهم الدعوة، وابدؤوا معا عند دخولهم','Send them the invitation, and start together once they are in');}
  else if(state.paused){big=say('استراحة','A break');small=say('الفيلم بانتظاركم','The film is waiting for you');if(state.manager)go=[[say('متابعة العرض','Continue'),{op:'break',paused:false}]];}
  else if(word&&!host)big=word;
  const on=!!(big||phase==='countdown');mid.classList.toggle('is-on',on);if(phase!=='countdown')find('.pr-big').textContent=big;find('.pr-small').textContent=small;box.classList.toggle('is-waiting',on);
  const key=JSON.stringify(go.map(g=>g[0]));if(acts.dataset.key!==key){acts.dataset.key=key;acts.replaceChildren();for(const [title,what] of go){const b=document.createElement('button');b.type='button';b.className='pr-pill pr-white';b.textContent=title;b.onclick=()=>typeof what==='function'?what():send(what);acts.append(b);}}
 }
 function message(m,first){
  const el=document.createElement('div'),head=document.createElement('p'),name=document.createElement('b'),text=document.createElement('p'),p=person(m.number);
  const mine=host?!m.number:!!p?.self;name.textContent=mine?say('أنت','You'):m.name;name.dir='auto';head.append(name);el.dataset.tint=p?p.avatar:'x';text.dir='auto';el.dataset.seq=m.seq;const me=host?state.host.name:p?.self?p.name:state.people.find(p=>p.self)?.name;
  if(!m.media&&!m.reaction){for(const part of named(m.text,[state.host.name,...state.people.map(p=>p.name)])){if(!part.name){text.append(part.text);continue;}const to=document.createElement('mark');to.textContent=part.text;text.append(to);if(part.name===me&&!mine){el.dataset.me='';if(!first)note(m.name+say(' يناديك',' is calling you'));}}}else text.textContent=m.text;
  if(m.at!=null){const at=document.createElement(state.control?'button':'span');at.textContent=clockText(m.at);if(state.control){at.type='button';at.title=say('الانتقال إلى هذه اللحظة','Go to this moment');at.onclick=()=>steer('seek',Math.max(0,m.at-2));}head.append(at);}
  el.className=m.reaction?'is-mood':'';if(mine||state.manager){const x=document.createElement('button');x.type='button';x.className='pr-erase';x.innerHTML=svg('close');x.title=say('حذف الرسالة','Delete the message');x.setAttribute('aria-label',x.title);x.onclick=()=>send({op:'erase',seq:m.seq});head.append(x);}el.append(head,m.media?m.media.kind==='voice'?voiceNote(m):photo(m):text);log.append(el);while(log.childElementCount>120)log.firstChild.remove();
 }
 /** A reaction rises from the face of the one who sent it. */
 function rise(m){
  const f=find(`.pr-face[data-seat="${m.number}"]`),s=stage.getBoundingClientRect();if(!f||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const r=f.getBoundingClientRect();for(let i=0;i<3;i++){const up=document.createElement('span');up.className='pr-rise';up.textContent=m.text;up.style.left=r.left-s.left+r.width/2+'px';up.style.bottom=s.bottom-r.top+'px';up.style.setProperty('--sway',(Math.random()*90-45).toFixed(0)+'px');up.style.animationDelay=i*140+'ms';up.style.fontSize=[38,26,30][i]+'px';stage.append(up);setTimeout(()=>up.remove(),3400);}
 }
 /** While the chat is hidden, each message crosses the film once, first word first, at the pace of its length. */
 let lanes=[],queue=[],passing;
 function pass(){
  clearTimeout(passing);if(disposed||!queue.length)return;const now=performance.now(),{el,length}=queue[0],still=matchMedia('(prefers-reduced-motion:reduce)').matches||document.documentElement.dataset.motion==='off';
  if(!el.isConnected){el.style.visibility='hidden';layer.append(el);}const W=layer.clientWidth,w=el.offsetWidth,last=crossTime(length,W),turn=laneFor(lanes,{now,last});
  if(turn.wait>0){passing=setTimeout(pass,turn.wait);return;}queue.shift();lanes[turn.lane]={clear:now+last*(w+40)/(W+w),end:now+last};el.style.top=turn.lane*54+'px';el.style.visibility='';
  if(still){el.style.left='24px';setTimeout(()=>el.remove(),last);}else{const way=[{transform:`translateX(${-w}px)`},{transform:`translateX(${W}px)`}];el.animate(document.documentElement.dir==='rtl'?way:way.reverse(),{duration:last,fill:'both'}).finished.then(()=>el.remove(),()=>{});}
  if(queue.length)passing=setTimeout(pass,60);
 }
 function bubble(m){
  const el=document.createElement('div'),name=document.createElement('b'),text=m.media?m.media.kind==='voice'?say('أرسل رسالة صوتية','sent a voice message'):say('أرسل صورة','sent a picture'):m.text;el.dir='auto';el.dataset.tint=person(m.number)?.avatar??'x';name.textContent=m.name;el.append(name,' ',text);queue.push({el,length:m.name.length+text.length});for(const x of queue.splice(0,Math.max(0,queue.length-12)))x.el.remove();pass();toggle.classList.add('has-new');
 }

 function render(next,list){
  if(list)members=list;if(disposed||!next||next.pending)return;
  const first=!state;state=next;mapped();wear();base.at=performance.now();box.classList.add('is-in');box.classList.toggle('can-steer',!!state.control);
  if(blocked!==state.blocked){blocked=state.blocked;voice?.restrict(!!blocked);}
  if(find('h1 bdi').textContent!==state.title)find('h1 bdi').textContent=state.title||'';find('.pr-title p bdi').textContent=state.sub||'';box.classList.toggle('no-film',!state.film);
  find('.pr-side h2').textContent=state.place||say('سهرتنا','Our evening');find('.pr-count').textContent=say(`${state.people.length+1} يشاهدون`,`${state.people.length+1} watching`);
  faces();votes();middle();asks();
  const low=log.scrollHeight-log.scrollTop-log.clientHeight<60;let fresh=false;
  for(const m of state.messages){if(m.seq<=last)continue;last=m.seq;fresh=true;message(m,first);if(!first){if(m.reaction)rise(m);else if(pref.fly&&(!chat||pref.seat==='over'&&phone()))bubble(m);}}
  for(const seq of state.erased||[]){const el=log.querySelector(`[data-seq="${seq}"]`);if(el){el.querySelector('.pr-voice')?.stop();el.remove();}}
  if(fresh&&low)log.scrollTop=log.scrollHeight;
  if(film){
   for(const a of state.asks||[])if(a.seq>answered){answered=a.seq;if(first)continue;const p=person(a.number);if(a.act==='seek'&&a.t!==null)film.seek(a.t);else if(a.act==='play'||a.act==='pause'){waiting=0;film.toggle(a.act==='play');}else if(a.act==='wait'){const w=person(a.who);if(w?.late)bring(w);}
    if(p)note(p.name+' '+(a.act==='play'?say('شغل الفيلم','played the film'):a.act==='pause'?say('أوقف الفيلم','paused the film'):a.act==='wait'?say('طلب الانتظار','asked to wait'):say('غير موضع الفيلم','moved the film')));}
   // The friend is back once the picture can run there again.
   if(waiting&&performance.now()-held>2500){const p=state.people.find(p=>p.number===waiting);if(!p||p.here){waiting=0;film.toggle(true);asks();}}
  }
  if(seen.phase==='countdown'&&state.phase==='live')wake();seen.phase=state.phase;tick();
 }

 /* ---- the picture alone, while nobody touches anything ---- */
 function wake(){box.classList.remove('is-idle');clearTimeout(idle);idle=setTimeout(()=>{if(box.classList.contains('is-playing')&&!opened&&state?.phase==='live'&&!state.paused&&!stage.matches(':has(:focus-visible)')&&!find('.pr-asks').childElementCount)box.classList.add('is-idle');else wake();},3400);}
 for(const ev of ['pointermove','pointerdown','focusin'])stage.addEventListener(ev,wake);
 const keys=ev=>{
  if(!box.isConnected||!box.checkVisibility()||ev.ctrlKey||ev.metaKey||ev.altKey||host?.away?.())return;const typing=ev.target.closest?.('input:not([type=range]),textarea,select');
  if(ev.key==='Escape'&&opened){ev.preventDefault();ev.stopImmediatePropagation();return show('');}
  if(typing||ev.target.closest?.('.pr-pop'))return;const pressed=ev.target.closest?.('button');
  const go={' ':()=>play(),ArrowRight:()=>jump(10),ArrowLeft:()=>jump(-10),m:()=>find('.pr-mic .callMic')?.click(),f:full,c:()=>setChat(!chat),Enter:()=>{setChat(true);input.focus();}}[ev.key.length===1?ev.key.toLowerCase():ev.key];
  if(!go||pressed&&(ev.key===' '||ev.key==='Enter'))return;ev.preventDefault();ev.stopImmediatePropagation();wake();go();
 };
 addEventListener('keydown',keys,true);
 /* ---- writing: words, names, faces, pictures and voice ---- */
 const files=shelf(request),emoji=find('.pr-emoji'),names=find('.pr-names'),picker=find('form [type=file]'),bar=find('.pr-record'),faceKey=find('[data-do=emoji]');let tape=null,starting=false,sending=false,ducks=null;
 function key(){const b=find('form .pr-send'),on=!!input.value.trim(),label=on?say('إرسال','Send'):say('تسجيل رسالة صوتية','Record a voice message');b.type=on?'submit':'button';b.innerHTML=svg(on?'send':'mic');b.setAttribute('aria-label',label);b.title=label;b.dataset.is=on?'send':'mic';}
 function openEmoji(on){emoji.hidden=!on;faceKey.setAttribute('aria-expanded',String(on));}
 function put(text,from=input.selectionStart??input.value.length,to=input.selectionEnd??from){input.setRangeText(text,from,to,'end');if(input.value.length>240)input.value=input.value.slice(0,240);key();}
 for(const e of EMOJI){const b=document.createElement('button');b.type='button';b.textContent=e;b.onclick=()=>{put(e);if(!phone())input.focus();};emoji.append(b);}
 faceKey.onclick=()=>openEmoji(emoji.hidden);
 function suggest(){
  const c=calling(input.value,input.selectionStart),self=host?0:state?.people.find(p=>p.self)?.number,rows=!c||!state?[]:[person(0),...state.people].filter(p=>p.number!==self&&p.name.toLowerCase().includes(c.word.toLowerCase())).slice(0,5);
  names.replaceChildren(...rows.map((p,i)=>{const b=document.createElement('button'),f=document.createElement('i'),n=document.createElement('bdi');b.type='button';b.setAttribute('role','option');b.setAttribute('aria-selected',String(!i));f.dataset.tint=p.avatar;f.textContent=initial(p.name);n.textContent=p.name;b.append(f,n);b.onclick=()=>{put('@'+p.name+' ',c.from,input.selectionStart);names.hidden=true;input.focus();};return b;}));names.hidden=!rows.length;
 }
 input.oninput=()=>{key();suggest();};input.onblur=()=>setTimeout(()=>{if(document.activeElement!==input)names.hidden=true;},180);
 input.onkeydown=ev=>{if(ev.key==='Escape'&&(!names.hidden||!emoji.hidden)){ev.stopPropagation();names.hidden=true;openEmoji(false);}else if((ev.key==='Enter'||ev.key==='Tab')&&!names.hidden){ev.preventDefault();names.firstChild.click();}};
 find('form').onsubmit=ev=>{ev.preventDefault();if(input.value.trim()){send({op:'chat',text:input.value});openEmoji(false);}};
 async function post(make,words=say('تعذر إرسال هذه الصورة. جرب صورة أخرى','This picture could not be sent. Try another one')){
  if(sending)return;sending=true;box.classList.add('is-sending');
  try{const what=await make();if(what&&!disposed)await send({op:'send',...what});}catch{note(words);}
  finally{sending=false;box.classList.remove('is-sending');}
 }
 find('[data-do=image]').onclick=()=>picker.click();picker.onchange=()=>{const f=picker.files[0];picker.value='';if(f)post(()=>picture(f));};
 const imageOf=t=>[...t?.files||[]].find(f=>f.type.startsWith('image/')),side=find('.pr-side');
 input.addEventListener('paste',ev=>{const f=imageOf(ev.clipboardData);if(f){ev.preventDefault();post(()=>picture(f));}});
 side.addEventListener('dragover',ev=>{if([...ev.dataTransfer.items].some(i=>i.kind==='file')){ev.preventDefault();side.classList.add('is-over');}});side.addEventListener('dragleave',ev=>{if(!side.contains(ev.relatedTarget))side.classList.remove('is-over');});
 side.addEventListener('drop',ev=>{side.classList.remove('is-over');ev.preventDefault();const f=imageOf(ev.dataTransfer);if(f)post(()=>picture(f));});
 function recording(on){bar.hidden=!on;find('form').hidden=on;if(!on)tape=null;}
 async function record(){
  if(tape||starting)return;if(state?.blocked)return note(say('كتم المشرف صوتك','The moderator muted you'));
  // The browser gives the microphone only to a secure page: the sheet of the call has the way there.
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){if(call?.move){show('call');voice?.join(true);}else note(say('لا يدعم هذا المتصفح الميكروفون','This browser cannot open the microphone'));return;}
  starting=true;openEmoji(false);playing?.pause();ducks?.lower(4000,0);const quiet=!video||video.paused||video.muted||video.volume<.01,wave=bar.querySelector('.wave'),time=bar.querySelector('b');wave.replaceChildren();time.textContent='0:00';
  try{const got=await recorder((s,loud)=>{ducks?.lower(500,0);time.textContent=Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');const i=document.createElement('i');i.style.height=Math.max(3,loud*26)+'px';wave.append(i);while(wave.childElementCount>60)wave.firstChild.remove();},()=>done(),quiet);if(disposed)return got.cancel();tape=got;recording(true);}
  catch{note(say('الميكروفون غير متاح. راجع الإذن','The microphone is not available. Check the permission'));}finally{starting=false;}
 }
 function done(){const t=tape;if(!t)return;recording(false);const made=t.finish();post(()=>made,say('تعذر إرسال الرسالة الصوتية. أعد المحاولة','The voice message was not sent. Try again'));}
 find('form .pr-send').addEventListener('click',ev=>{if(ev.currentTarget.type==='button')record();});
 find('[data-do=done]').onclick=done;find('[data-do=drop]').onclick=()=>{tape?.cancel();recording(false);input.focus();};
 import('./voice.js').then(v=>{if(video&&!disposed)ducks=v.ducking(video);});key();
 /** One voice message plays at a time, and the film is lowered under it. */
 let playing=null;
 function voiceNote(m){
  const el=document.createElement('div'),b=document.createElement('button'),line=document.createElement('span'),t=document.createElement('small'),sound=new Audio();el.className='pr-voice';el.dir='ltr';b.type='button';line.className='wave';
  const length=m.media.length,bars=[...m.media.wave||'3'.repeat(36)].map(h=>{const i=document.createElement('i');i.style.height=4+h*2.400+'px';line.append(i);return i;});
  const paint=()=>{const on=!sound.paused&&!sound.ended,at=sound.currentTime/length;b.innerHTML=svg(on?'pause':'play');b.setAttribute('aria-label',on?say('إيقاف','Pause'):say('تشغيل الرسالة الصوتية','Play the voice message'));bars.forEach((x,i)=>x.classList.toggle('is-on',sound.currentTime>0&&i/bars.length<=at));t.textContent=clockText(sound.currentTime>0?sound.currentTime:length);if(on)ducks?.lower(600);};
  b.onclick=async()=>{if(!sound.paused)return sound.pause();try{if(!sound.src)sound.src=await files.get(m.media.id);if(playing&&playing!==sound)playing.pause();playing=sound;await sound.play();}catch{note(say('الرسالة الصوتية غير متاحة على هذا الجهاز','This voice message is not available on this device'));}};
  for(const ev of ['play','pause','timeupdate'])sound.addEventListener(ev,paint);sound.onended=()=>{sound.currentTime=0;paint();};
  line.onclick=ev=>{const r=line.getBoundingClientRect();if(sound.src)sound.currentTime=Math.max(0,Math.min(1,(ev.clientX-r.left)/r.width))*length;};
  paint();el.append(b,line,t);el.stop=()=>sound.pause();return el;
 }
 function photo(m){
  const b=document.createElement('button'),img=new Image();b.type='button';b.className='pr-photo';b.style.aspectRatio=Math.min(2.2,Math.max(.6,m.media.width/m.media.height));b.setAttribute('aria-label',say('تكبير الصورة','Open the picture'));img.alt=say('صورة من ','Picture from ')+m.name;
  files.get(m.media.id).then(u=>{img.src=u;b.append(img);},()=>{b.textContent=say('لم تعد الصورة متاحة','The picture is no longer available');b.disabled=true;});
  b.onclick=()=>{if(!img.src)return;const big=document.createElement('button'),i=new Image();big.type='button';big.className='pr-view';big.setAttribute('aria-label',say('إغلاق الصورة','Close the picture'));i.src=img.src;i.alt=img.alt;big.append(i);const shut=()=>{big.remove();removeEventListener('keydown',esc,true);if(b.isConnected)b.focus();},esc=ev=>{if(ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();shut();}};big.onclick=shut;addEventListener('keydown',esc,true);box.append(big);big.focus();};
  return b;
 }
 for(const text of ['❤️','😂','👏','🔥','😮']){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>send({op:'react',text});find('.pr-moods').append(b);}
 find('.pr-home').onclick=()=>host?host.home():leave?.();
 if(status){status.classList.add('pr-hidden');word=status.textContent;new MutationObserver(()=>{word=status.textContent;if(state)middle();else early();}).observe(status,{childList:true,characterData:true,subtree:true});}
 /** Before the host lets a guest in there is no room to draw yet, only a word. */
 function early(){layout();mid.classList.add('is-on');box.classList.add('is-waiting','no-film');find('.pr-big').textContent=word;}
 async function refresh(){
  const q=video?.getVideoPlaybackQuality?.().totalVideoFrames||0,moving=!!video&&!video.hidden&&!video.paused&&(document.hidden?true:q!==frames);frames=q;
  await send({op:'view',moving,here:!!video&&!video.hidden&&!video.paused});
  if(!disposed)timer=setTimeout(refresh,950);
 }
 const vv=window.visualViewport;
 // The keyboard of an iPhone lies over the page: the room is made as tall as what is left, so that the film stays in sight.
 const fit=()=>{const cut=!host&&typing()&&vv&&vv.scale<1.05&&innerHeight-vv.height>80;box.style.height=cut?vv.height+'px':'';box.style.top=cut?vv.offsetTop+'px':'';box.style.bottom=cut?'auto':'';layout();log.scrollTop=log.scrollHeight;};
 vv?.addEventListener('resize',fit);input.addEventListener('focus',fit);input.addEventListener('blur',()=>setTimeout(fit,60));
 addEventListener('resize',fit);
 wear();setChat(true);wake();const clock=setInterval(tick,250),grow=new ResizeObserver(()=>{layout();tick();});grow.observe(stage);grow.observe(find('.pr-low'));addEventListener('resize',layout);layout();
 if(!host){early();refresh();}
 return {el:box,stage,get frame(){layout();return area;},show(on){box.hidden=scene.el.hidden=!on;if(on)layout();},render,note,pop:show,next(){const k=find('.pr-next-key');if(k)k.dataset.n=host.next.list.length||'';if(opened==='next')nexts();},find,offer(w){winner=w;if(state)asks();},art(src){const i=find('.pr-art');i.hidden=!src;if(src&&i.src!==src)i.src=src;},call:speak=>voice?.join(speak),
  dispose(){disposed=true;void atlas?.then(m=>m?.stop());clearTimeout(passing);cancelAnimationFrame(breath);vv?.removeEventListener('resize',fit);removeEventListener('resize',fit);tape?.cancel();playing?.pause();ducks?.restore();files.close();scene.remove();document.documentElement.classList.remove('party-crop');removeEventListener('resize',layout);removeEventListener('keydown',keys,true);voice?.dispose();grow.disconnect();clearTimeout(timer);clearTimeout(idle);clearTimeout(noteTimer);clearInterval(clock);clearInterval(counting);if(!host&&video)root.append(video);box.remove();}};
}
