/* The evening of the person who holds this phone. The film of their own subscription plays here, goes up once to their own server, and from there to every guest.
 * To room.js this is a line like the one of a guest; what only the host may do is beside it. */
import {lined} from './party/lounge.js';
import {onlineParty} from './party/online.js';
import {cloudCall} from './party/call.js';
import {shell} from './shell.js';
import {lib,pic} from './library.js';
import {drawn} from './drawn.js';
import {note} from './ui.js';
import {studio} from './studio.js';
import {titleOf} from './lists.js';
const WHY={line:'انقطع الاتصال أو الخادم لا يستجيب',refused:'رفض الخادم التشغيل. قد يكون الاشتراك مستخدما على جهاز آخر',gone:'هذا الملف غير موجود على الخادم',server:'توجد مشكلة في الخادم الآن',format:'لا يمكن مشاركة هذا النوع من الهاتف. جرب نسخة أخرى',locked:'هذا الفيديو محمي ولا يمكن مشاركته'},HLS='application/vnd.apple.mpegurl';
export const CLOUD={refused:'مفتاح الخادم غير صحيح',busy:'توجد غرفة مفتوحة بالفعل. انتظر لحظات ثم أعد المحاولة',full:'انتهت الحصة المجانية لهذا الشهر',server:'خادم السهرة لا يستجيب الآن',line:'تعذر الوصول إلى الخادم. تحقق من الإنترنت والعنوان',address:'يجب أن يبدأ العنوان بـ https دون أي إضافة بعده',key:'المفتاح ٦٤ حرفا ورقما. انسخه كاملا',none:'اكتب بيانات الخادم أولا',keep:'تعذر حفظ البيانات على الهاتف'};
export const cloudWhy=e=>CLOUD[e?.message]||CLOUD.line;
let maker=null;
/** Channels come in a list of parts, and this reads it. It is only fetched when a channel is shared. */
const parts=()=>maker??=new Promise((ok,no)=>{const s=document.createElement('script');s.src='party/hls.js';s.onload=()=>ok(globalThis.Hls);s.onerror=()=>{maker=null;no(Error('format'));};document.head.append(s);});

export async function hostRoom({video,face,crop=()=>false,name,look,wait=false,level='mid',door='ask',changed,over,words=()=>{}}){
 let film=null,stream=null,shown=false,busy=false,error='',turn=0,hls=null,closed=false,social=null,members=[],timer,misses=0,said=null,waiting=wait,held=false,onBreak=false,again=false,answered=0,stay=0,stayed=0,leaving,kept=0,heard=0,deck=null,begun=0,queue=[],settled=0,saves=0,saved=0,stood=0,where=-1,jumping=0,lack=0,sends=false;
 const net=onlineParty({card:await shell.card(),playing:()=>place().playing,open:()=>shell.cloud('open'),film:()=>shown?stream:null,steady:()=>!!deck,video,level,failed:end,notice:note}),{owner,url}=await net.api('create');
 const act=data=>net.api('social',owner,{data}),say=data=>act(data).catch(()=>{});
 function end(text){if(closed)return;close(false);over(text);}

 /* ---- the film ---- */
 const place=()=>deck?{t:shown?deck.t:0,length:shown&&!film?.live?deck.state.length:0,playing:shown&&deck.state.playing}:{t:shown?video.currentTime||0:0,length:shown&&!film?.live&&Number.isFinite(video.duration)?video.duration:0,playing:shown&&!video.paused&&!video.ended&&video.readyState>2};
 // The player of the app stops and goes on by itself. The page then shows what comes, and its own player is left alone.
 const halt=()=>{if(deck)deck.pause();else video.pause();},going=()=>{if(deck)deck.play();return deck&&!video.paused?undefined:video.play().catch(()=>{});};
 async function clock(now=false){
  if(!shown)return;const n=place(),at=performance.now(),due=said&&(said.playing?said.t+(at-said.at)/1000:said.t);
  if(!now&&said&&said.playing===n.playing&&said.length===Math.round(n.length)&&Math.abs(due-n.t)<1.5&&at-said.at<15000)return;
  said={t:n.t,at,playing:n.playing,length:Math.round(n.length)};await act({op:'clock',...n});
 }
 function keep(whole=false){const n=place();if(!film||film.live||!shown||!(n.length>60))return;kept=Date.now();lib.mark(film.row,whole?n.length:n.t,n.length,film.ep||null);}
 /** Takes the film off. The guests are told only when no other one follows at once. */
 function off(quick=false){
  keep();begun=0;hls?.destroy();hls=null;deck?.close();deck=null;face.close();words('');if(video.srcObject)video.srcObject=null;stream=null;said=null;const had=shown;shown=false;video.hidden=true;video.removeAttribute('src');video.load();net.sync();
  clearTimeout(leaving);if(had)leaving=setTimeout(()=>{if(!shown)say({op:'film',on:false});},quick?0:1800);
 }
 /** A copy for a friend is worth less than the film of the host: when the page cannot make one, the film goes back to the player that played it. */
 function alone(){if(!film?.copy||film.alone)return false;note('تعذر إرسال صورة الفيلم إلى من ليس لديه');void share({...film,alone:true,studio:false,at:film.live?0:(shown?place().t:0)||film.at||0});return true;}
 function fail(why){if(closed||alone())return;off();busy=false;error=WHY[why]||WHY.line;changed();}
 /** The player of the app comes first where it can. A film that the page plays is copied for the guests by the page itself, and a phone that also carries a call
  * does not keep up with it: the film stands although all of it is there. */
 const by=localStorage.getItem('host-by')||'',own=()=>shell.native&&!!globalThis.VideoDecoder&&!!globalThis.MediaStreamTrackGenerator&&by==='studio';
 /** The player of the app did not begin: the page tries, once for each film. */
 const lost=why=>{if(!film)return;if(film.studio&&!shown&&!film.tried)void share({...film,studio:false,tried:true});else fail(why);};
 async function share(next){
  if(next.studio===undefined)next={...next,studio:own()};const mine=++turn;off();film=next;busy=true;error='';changed();const x=next.ep||next.row,what={account:lib.now.id,type:next.row.k,i:x.i,e:next.ep?x.x||'':x.e||'',u:x.u||'',ua:x.ua||'',rf:x.rf||'',live:!!next.live};
  try{
   // The player of the app plays it, under the page. The page plays it only for a guest who needs a copy of the picture.
   if(shell.native&&!next.studio&&(!sends||next.alone)&&by!=='page'){video.srcObject=null;video.muted=false;begun=performance.now();const {live}=what;await face.open({...what,live},{at:next.at||0,crop:crop()});return;}
   if(next.studio){
    let d=null;d=await studio({...what,at:next.at||0},{changed:e=>{if(!d||deck!==d)return;if(e==='ended')ended();else if(e==='tracks')changed('tracks');else if(e==='words')words(d.words);else{if(d.state.playing&&video.paused&&!onBreak&&!held)video.play().catch(()=>{});clock().catch(()=>{});}},failed:e=>{if(mine===turn&&!(e!=='format'&&rescue()))lost(e);}});
    if(mine!==turn||closed)return d.close();deck=d;stream=d.stream;begun=performance.now();video.removeAttribute('crossorigin');video.srcObject=d.stream;video.muted=false;await video.play().catch(e=>{if(mine===turn&&e.name==='NotAllowedError')note('المس زر التشغيل لبدء الفيلم');});return;
   }
   const {url:from,mime}=await shell.shareFilm(what);if(mine!==turn||closed)return;begun=performance.now();
   video.srcObject=null;video.crossOrigin='anonymous';video.muted=false;
   if(mime===HLS){
    const Hls=await parts();if(mine!==turn||closed)return;if(!Hls.isSupported())return fail('format');let tries=0;hls=new Hls({enableWorker:true,liveSyncDurationCount:3,maxBufferLength:20,backBufferLength:20});const own=hls;
    own.on(Hls.Events.ERROR,(_,e)=>{if(!e.fatal||own!==hls)return;if(++tries>4)return fail(e.type===Hls.ErrorTypes.NETWORK_ERROR?'line':'format');if(e.type===Hls.ErrorTypes.NETWORK_ERROR)setTimeout(()=>own===hls&&own.startLoad(),1200);else if(e.type===Hls.ErrorTypes.MEDIA_ERROR)own.recoverMediaError();else fail('format');});own.loadSource(from);own.attachMedia(video);
   }else video.src=from;
   // The first picture comes before the jump: some phones never show one when they are sent on at once.
   if(next.at>0){jumping=mine;video.addEventListener('loadeddata',()=>{if(mine!==turn)return;video.addEventListener('seeked',()=>{if(mine===turn){jumping=0;attach();}},{once:true});video.currentTime=Math.min(next.at,Math.max(0,(video.duration||next.at)-5));},{once:true});}
   video.play().catch(e=>{if(mine===turn&&e.name==='NotAllowedError')note('المس زر التشغيل لبدء الفيلم');});
  }catch(e){console.warn('share',e);if(mine===turn&&e.message!=='other')lost(e.message);}
 }
 /** The page copies the film only while somebody in the room needs the copy. Whoever plays it from their own subscription does not. */
 function give(){
  if(!shown||deck)return;if(face.on){if(sends&&!film.alone){const n=place();void share({...film,copy:true,rest:!n.playing,at:film.live?0:n.t||film.at||0});}return;}if(!sends){if(stream){for(const t of stream.getTracks())t.stop();stream=null;net.sync();}return;}if(stream)return;
  try{stream=video.captureStream();}catch{return fail('locked');}net.sync();
 }
 /** Who has just come in gets a moment to say that they have the film. */
 function needs(s){
  const all=s.phase==='live'&&s.people.some(p=>!p.own),now=performance.now();if(!all)lack=0;else lack||=now;
  const on=all&&(sends||now-lack>2500);if(on!==sends){sends=on;give();}return on;
 }
 function attach(){
  if(closed||shown||!film||jumping===turn||video.srcObject&&!deck||video.readyState<2||!video.videoWidth)return;
  if(!deck&&!face.on&&!video.captureStream)return fail('locked');begun=0;
  clearTimeout(leaving);shown=true;give();busy=false;error='';video.hidden=false;heard=performance.now()+5000;
  say({op:'title',title:film.row.t.slice(0,80),sub:film.ep?`الموسم ${film.ep.s}، الحلقة ${film.ep.e}`:film.live?'بث مباشر':film.row.y||''});say({op:'film',on:true});void hang();
  if(waiting&&!film.live){held=true;halt();}if(film.rest){film.rest=false;halt();}stood=performance.now();where=-1;clock(true).catch(()=>{});changed();
 }
 /** The picture of the invitation is the poster. Taking one out of the film that plays can hold the whole page of a phone for half a minute. */
 async function hang(){const own=film;if(!own||own.live||!own.row.l)return;const file=(await drawn(pic(own.row.l,720),720).catch(()=>'')).split(',')[1];if(file&&film===own&&!closed)say({op:'art',file});}
 const run=on=>{if(!shown)return;stay=0;if(on)going();else halt();},seek=t=>{if(!shown||film.live)return;const n=place();if(!n.length)return;t=Math.max(0,Math.min(n.length-1,t));if(deck)deck.seek(t);else video.currentTime=t;};
 /** The page could not take the film apart: the player of the app tries, once for each film. */
 const other=why=>{if(!film)return;if(!film.studio&&!film.tried&&shell.native&&globalThis.VideoDecoder){const n=place();share({...film,studio:true,tried:true,at:film.live?0:n.t||film.at||0});}else fail(why);};
 /** A film that broke off or stands still for no reason is opened again where it was, a few times and not for ever. */
 function rescue(){
  if(!film||!shown||closed)return false;const now=performance.now();if(now-saved>90000)saves=0;if(saves>2)return false;saves++;saved=now;
  const at=deck?deck.state.t:video.currentTime,rest=deck?!deck.state.want:video.paused&&!video.error;console.warn('opened again at',Math.round(at));void share({...film,rest,at:film.live?0:at||film.at||0});return true;
 }
 function watch(){
  const now=performance.now(),t=deck?deck.state.t:video.currentTime,wants=shown&&!onBreak&&!held&&(deck?deck.state.want&&!deck.state.ended:!video.paused&&!video.ended);
  if(!wants||t!==where){where=t;stood=now;}else if(now-stood>20000){stood=now;if(!rescue())alone();}
 }
 /* ---- what comes after this film ---- */
 const told=()=>{say({op:'queue',items:queue.map(x=>({t:titleOf(x).slice(0,100)}))});changed('queue');};
 /** The rest of a show that came from the line is played first. Otherwise the line goes before the next episode. */
 function after(){const {eps,ep,row,run}=film||{},k=eps?eps.indexOf(ep):-1;if(k>=0&&k<eps.length-1&&(run||!queue.length))return void share({row,eps,ep:eps[k+1],at:0,run});if(queue.length)return void take(0);off(true);film=null;busy=false;error='';changed();}
 async function take(n){
  const [x]=queue.splice(n,1);told();if(!x)return;if(x.row.acc&&x.row.acc!==lib.now?.id){note('من اشتراك آخر');return queue.length?take(0):undefined;}
  if(x.row.k!=='series'||x.ep)return share({row:x.row,ep:x.ep||null,live:x.row.k==='live',at:0});
  const all=((await lib.about(x.row).catch(()=>null))?.seasons||[]).flatMap(s=>s.list);if(closed)return;if(all.length)return share({row:x.row,ep:all[0],eps:all,at:0,run:true});note(`حلقات «${x.row.t}» لم تصل من الخادم`);if(queue.length)return take(0);
 }
 function put(rows){const was=queue.length,first=!film&&!busy;queue.push(...rows.slice(0,60-was));if(first)void take(0);else told();return queue.length-was;}
 function steer({act:what,t,who}){
  if(what==='play'||what==='pause')run(what==='play');
  if(what==='seek'&&t!=null)seek(t);
  // Back to where a friend stopped, and on again when they are there.
  if(what==='wait'){const p=social?.people.find(p=>p.number===who);if(p?.late){seek(p.late.from);halt();stay=who;stayed=performance.now();}}
 }
 const moved=()=>{if(video.srcObject&&!deck)return;clock(true).catch(()=>{});},ended=()=>{if(!shown)return;keep(true);after();},broke=()=>{if(film&&face.on){if(!(video.error.code===2&&shown&&rescue()))fail(face.why);return;}if(film&&video.error&&video.getAttribute('src')){if(video.error.code===2){if(!rescue())fail('line');}else other('format');}},ruled=()=>{attach();if(onBreak||held)halt();};
 const EARS=[['playing',ruled],['loadeddata',ruled],['play',ruled],['pause',moved],['playing',moved],['seeked',moved],['ended',ended],['error',broke]];for(const [e,f] of EARS)video.addEventListener(e,f);

 /* ---- the pulse of the room ---- */
 function took(s){
  if(!s?.people)return s;social=s;if(s.result&&s.result.id!==settled){settled=s.result.id;changed('result');}
  if(s.paused&&!onBreak){onBreak=true;again=deck?deck.state.want:!video.paused;halt();}else if(!s.paused&&onBreak){onBreak=false;if(again)run(true);}
  if(waiting&&s.phase==='live'){waiting=false;if(held){held=false;run(true);}}
  for(const a of s.asks||[])if(a.seq>answered){answered=a.seq;const p=s.people.find(p=>p.number===a.number);steer(a);if(p)note(p.name+' '+({play:'شغل الفيلم',pause:'أوقف الفيلم',wait:'طلب الانتظار'}[a.act]||'غير موضع الفيلم'));}
  if(stay&&performance.now()-stayed>2500){const p=s.people.find(p=>p.number===stay);if(!p||p.here)run(true);}return s;
 }
 async function beat(){
  try{
   await clock();watch();
   // A film whose size is known is on its way, and a slow phone gets its time: another player would only begin from nothing again.
   // Nothing to see after a while: a picture that the page has no eyes for, or a server that says nothing.
   if(begun&&!shown&&performance.now()-begun>(video.readyState&&!video.videoWidth?6000:!deck&&!face.on&&video.videoWidth?60000:22000))face.on?fail('line'):deck?lost('format'):video.readyState?other('format'):other('line');if(shown&&Date.now()-kept>10000)keep();
   if(shown&&heard&&performance.now()>heard&&!video.paused){heard=0;if(!deck&&!face.on&&(video.webkitAudioDecodedByteCount===0)){if(shell.native&&!film.studio){note('جار تجهيز صوت الفيلم');other('format');}else note('نوع الصوت في هذه النسخة غير مدعوم على الهاتف. جرب نسخة أخرى');}}
   const r=await net.api('poll',owner);if(closed)return;misses=0;took(r.social);const before=members.map(m=>m.id+m.admitted).join();members=r.members;
   if(door==='open')for(const m of members)if(!m.admitted)admit(m.id);
   if(before!==members.map(m=>m.id+m.admitted).join())changed('members');net.cast(needs(r.social));
  }catch(e){if(closed)return;if(e.status===410||e.status===403||++misses>3)return end('انتهت السهرة بسبب انقطاع اتصالك');}
  if(!closed)timer=setTimeout(beat,1000);
 }
 const admit=id=>say({op:'admit',id}),refuse=id=>net.api('remove',owner,{id}).catch(()=>{});
 function close(tell=true){
  if(closed)return;off(true);clearTimeout(leaving);closed=true;turn++;clearTimeout(timer);for(const [e,f] of EARS)video.removeEventListener(e,f);video.removeAttribute('crossorigin');shell.shareStop();if(tell)net.api('stop').catch(()=>{});else net.close();
 }
 const line={online:true,call:()=>cloudCall({ask:(action,data)=>net.api(action,owner,data),social:line.social}),close,async social(data){if(data.op==='ask'){steer(data);await clock(true);data={op:'see'};}return took(await act(data));}};
 for(const d of [{op:'look',look},...(wait?[{op:'lobby'}]:[]),{op:'film',on:false},{op:'me',name}])await act(d);
 beat();
 return {line,url,share,admit,refuse,
  /** Whether the film is meant to run. It is so too while it only waits for its next part, and the key of the host must stop it then. */
  get wants(){return shown&&(deck?deck.state.want&&!deck.state.ended:!video.paused&&!video.ended);},get film(){return film;},get shown(){return shown;},get busy(){return busy;},get error(){return error;},get door(){return door;},set door(v){door=v;},get level(){return level;},
  get asking(){return members.filter(m=>!m.admitted);},id:number=>members.find(m=>m.admitted&&m.number===number)?.id,
  retry:()=>film&&share({...film,studio:undefined,tried:false,at:film.live?0:lib.seen(film.row)?.t||film.at||0}),quality(v){level=v;net.quality(v);},
  get queue(){return queue;},put,take,next(){if(shown)keep();after();},get result(){return social?.result||null;},
  /** The result of a vote goes into the playlist. Gives the names that were not found. */
  settle(names,more){const out=lined(queue,names,titleOf,n=>more.get(n)),free=!film&&!busy;queue=out.list.slice(0,60);if(free&&queue.length)void take(0);else told();return out.missing;},move(n,to){if(to<0||to>=queue.length)return;queue.splice(to,0,...queue.splice(n,1));told();},drop(n){queue.splice(n,1);told();},clear(){queue=[];told();},
  /** The languages inside the film. The page cannot see them: the player of the app reads them, and the film begins again at the same place. */
  get tracks(){return deck?deck.tracks:face.tracks;},readTracks(){if(film&&!film.studio&&!face.on)share({...film,studio:true,at:film.live?0:place().t||film.at||0});},track(kind,k){(deck||face).track(kind,k);}};
}
