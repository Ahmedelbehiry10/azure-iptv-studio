/* What a page cannot do by itself: reach a room on the home network, read a code, keep the screen awake. The Android shell does it.
 * Without the shell (a browser, while the app is being made) the server of mobile/dev.mjs stands in for the first one. */
import {onTv} from './set.js';
const port=globalThis.InfinityShell,waiting=new Map(),ears=new Map();let serial=0;
if(port)port.onmessage=({data})=>{
 const m=JSON.parse(data);if(m.event)return void ears.get(m.event)?.(m);
 const w=waiting.get(m.id);waiting.delete(m.id);if(w)m.error?w.no(Error(m.error)):w.ok(m);
};
const ask=(op,data={})=>port?new Promise((ok,no)=>{const id=++serial;waiting.set(id,{ok,no});port.postMessage(JSON.stringify({...data,id,op}));}):Promise.reject(Error('no shell'));
ears.set('edges',({text})=>{const [top,low]=text.split(' '),s=document.documentElement.style;s.setProperty('--it',top+'px');s.setProperty('--ib',low+'px');});
const quiet=(op,data)=>void ask(op,data).catch(()=>{});
export const shell={
 native:!!port,/** A browser that plays the shell while the app is being made. */dev:!!port?.sent,
 on(event,go){ears.set(event,go);},
 /** Whether the phone has a part of its own that makes H.264. One that does it with its processor stands still under it. */card:()=>ask('card').then(m=>m.card!==false,()=>true),
 /** The shell answers with what waited for the page to be ready: the invitation that opened the app. */
 ready:()=>ask('ready').then(m=>{shell.small=!!m.small;if(m.begin)ears.get('begin')?.({text:m.begin});return m.link||'';},()=>''),
 /** The first page stands: what a television showed until now may go. */
 opened(){if(onTv)quiet('opened');},
 /** Whether this phone can keep the film in a small window over other apps. */
 small:false,
 /** What the small window would show, so that the phone can open it by itself when the person goes away. */
 float:what=>quiet('float',what),shrink:()=>ask('shrink').then(m=>!!m.ok,()=>false),
 async signal(base,seat,body,ms=9000){
  if(port)return ask('signal',{base,seat,body,ms});
  const r=await fetch('/__signal',{method:'POST',body:JSON.stringify({base,seat,body}),signal:AbortSignal.timeout(ms)});return {status:r.status,text:await r.text()};
 },
 code:(gray,width,height)=>ask('code',{gray,width,height}).then(m=>m.text||''),
 paste:()=>port?ask('paste').then(m=>m.text||''):navigator.clipboard.readText(),
 awake:on=>quiet('awake',{on}),
 /** `lying`: the phone is turned on its side, whatever its own lock says. */
 turn:(lying,up=false)=>quiet('turn',{lying,up}),/** The keys at the side of the phone are the page's while a film fills it. */loudKeys(on){on=!!on;if(on!==this.loudOn){this.loudOn=on;quiet('loud-keys',{on});}},
 /* ---- the subscription, and the film that the phone plays under the page ---- */
 accounts:()=>ask('accounts').then(m=>m.list||[]),
 join:x=>ask('join',x).then(m=>m.account),part:account=>ask('part',{account}),
 play:x=>ask('play',x),film:(cmd,x={})=>quiet('film',{...x,cmd}),stop:()=>quiet('stop'),
 /** Where the film shows through the page. Nothing means everywhere. */
 place:(at,ground)=>quiet('place',{...at,ground}),
 /* ---- the televisions of the home ---- */
 tvs:()=>ask('tvs').then(m=>m.list||[]),tv:x=>ask('tv',x),tvDo:(cmd,v=0)=>quiet('tv-do',{cmd,v}),tvStop:()=>quiet('tv-stop'),mirror:()=>ask('mirror').then(m=>!!m.ok,()=>false),
 /* ---- an evening from this phone ---- */
 cloud:(cmd,x={})=>ask('cloud',{...x,cmd}).then(m=>m.cloud),shareFilm:x=>ask('share-film',x),shareStop:()=>quiet('share-stop'),studio:(cmd,t=0,x={})=>quiet('studio',{...x,cmd,t}),send:text=>quiet('send',{text}),copy:text=>port?quiet('copy',{text}):navigator.clipboard.writeText(text).catch(()=>{}),steps:()=>quiet('steps'),
 /** The key of the assistant: read, or written when one is given. */
 mind:key=>ask('mind',key===undefined?{}:{key}).then(m=>m.key||''),
 /** The ears and the voice of the phone itself, for when Google's are not there. `listen` ends with what was said. */
 listen:(tongue,names=[])=>ask('listen',{tongue,names}),deaf:()=>quiet('deaf'),speak:(text,tongue,man=false)=>ask('speak',{text,tongue,man}),hush:()=>quiet('hush'),
 /* ---- the films that are kept on the phone ---- */
 save:x=>ask('save',x),saveOffers:x=>ask('save-offers',x).then(m=>m.offers||null,()=>null),saves:()=>ask('saves').then(m=>m.list||[],()=>[]),saveDo:(save,cmd)=>ask('save-do',{save,cmd}),
 follow:list=>quiet('follow',{list}),/** Each part of the app has a list of its own, and the phone is given all of them. */
 remind(list,of='matches'){let all={};try{all=JSON.parse(localStorage.getItem('infinity.bells')||'{}');}catch{}all[of]=list;try{localStorage.setItem('infinity.bells',JSON.stringify(all));}catch{}quiet('remind',{list:Object.values(all).flat().filter(x=>x?.at>Date.now()-60000).sort((a,b)=>a.at-b.at)});},web:url=>quiet('web',{url}),
 /** How the television itself stands: its room and its line. `clean` lets the pictures go that were kept, and `speed` tries the line for a few seconds. */box:cmd=>ask('box',{cmd:cmd||''}).then(m=>m.box||{}),
 level:(kind,by)=>ask('level',{kind,by}).then(m=>m.v>=0?m.v:null,()=>null),
 /* ---- the television: its phones, its first screen and its other apps ---- */
 hub:pairing=>ask('hub',pairing===undefined?{}:{pairing}).then(m=>m.hub),hubSay:text=>quiet('hub-say',{text}),hubPart:phone=>quiet('hub-part',{phone}),hubName:name=>quiet('hub-name',{name}),apps:()=>ask('apps').then(m=>m.list||[]),launch:app=>quiet('launch',{app}),appsPage:()=>quiet('apps-page'),/** A page of the first screen of the television. */door:cmd=>quiet('door',{cmd}),rest:m=>ask('rest',{m}).then(()=>true),/** What the person chose for the first screen of the television. */homeOwn:text=>ask('home-own',text===undefined?{}:{text}).then(m=>m.text||''),order:(list,hidden)=>quiet('order',{list,...(hidden?{hidden}:{})}),power:()=>quiet('power'),hand:()=>quiet('hand'),shelf:text=>quiet('shelf',{text}),typeHere:()=>quiet('type-here'),
 /* ---- the phone: its televisions ---- */
 gift:cmd=>ask('gift',{cmd}).then(m=>m.gift||{}),homes:look=>ask('homes',{look:!!look}).then(m=>m.list||[]),homePair:(x,code)=>ask('home-pair',{...x,code}).then(m=>m.home),homeOpen:home=>quiet('home-open',{home}),homeKeys:on=>quiet('home-keys',{on}),homeClose:()=>quiet('home-close'),homePart:home=>quiet('home-part',{home}),homeTell:x=>quiet('home-tell',{text:JSON.stringify(x)}),homeGive:what=>ask('home-give',{what}),buzz:(k='tick')=>quiet('buzz',{k}),
 /** A newer version of the app: `state`, `check` or `take`. */
 renewal:cmd=>ask('renewal',{cmd}).then(m=>({...m.renewal,heard:m.heard})),
 /** A piece of the side of the screen where Android is not to take the finger for "back". */edge:at=>quiet('edge',at||{}),
 /** What a television shows, as it is told to the views of Android (stage.js). */stage:x=>quiet('stage',x),stageState:()=>ask('stage').then(m=>m.state),
 bars:(on,pale)=>quiet('bars',{on,pale}),leave:()=>quiet('leave')
};
