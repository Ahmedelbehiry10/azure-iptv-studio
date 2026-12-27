/* The room of the app, for a guest who watches in a browser: the same room.js on a phone, a tablet and a computer.
 * It is served by the room itself (public/party/social.js names its files), so it needs nothing that the room does not have. */
import {enter} from './invite.js';
import {room} from './room.js';
import {shell} from './shell.js';
import {appDoor} from './party/lounge.js';
import {el,button,seats,sheet,closeSheet,note,icon} from './ui.js';
const $=s=>document.querySelector(s),body=document.body,html=document.documentElement,film=$('#film'),video=film.querySelector('video'),S={invite:$('.s-invite'),seat:$('.s-seat'),room:$('.s-room')};
const kept=(k,d)=>{try{return {...d,...JSON.parse(localStorage.getItem('infinity.'+k)||'{}')};}catch{return {...d};}},save=(k,v)=>{try{localStorage.setItem('infinity.'+k,JSON.stringify(v));}catch{}};
const me=kept('me',{name:'',avatar:0}),pref=kept('pref',{fit:'whole',text:'normal',chat:'clear'}),pale=l=>['day','gallery'].includes(l);
// The secure page of a home room is given the seat that the guest already has.
const [token,seat]=location.hash.slice(1).split('~'),invite={kind:/^[0-9a-f]{64}$/.test(token)?'wide':'home',base:location.origin,token,seat};if(seat)history.replaceState(null,'','#'+token);
let line=null,live=null,now='seat',about={},moving=false,over=false;

/* ---- the screens ---- */
const wide=()=>innerWidth>innerHeight||innerWidth>=760,bare=()=>body.classList.contains('is-bare');
function go(s){now=s;body.dataset.s=s;live?.wake();}
function wear(look){if(!look||html.dataset.look===look)return;html.dataset.look=look;$('meta[name=theme-color]').content=getComputedStyle(html).getPropertyValue('--night').trim();for(const i of document.querySelectorAll('.logo'))i.src=pale(look)?'/app/logo-day.svg':'/app/logo.svg';}
const fit=()=>{body.dataset.fit=pref.fit;body.classList.toggle('big-text',pref.text==='big');body.dataset.chat=pref.chat;};
const logo=()=>{const i=new Image();i.className='logo';i.alt='Infinity Studio';i.src=pale(html.dataset.look)?'/app/logo-day.svg':'/app/logo.svg';return i;},top=()=>{const b=el('div','bar');b.append(logo());return b;};
/** The picture of the evening comes with the invitation as plain letters. */
function poster(art){if(!art)return;try{const u=URL.createObjectURL(new Blob([Uint8Array.from(atob(art),c=>c.charCodeAt(0))],{type:'image/jpeg'}));html.style.setProperty('--art',`url("${u}")`);body.classList.add('has-art');delete film.querySelector('i').dataset.hall;}catch{}}
/** The end, or a room that is not there. */
function stop(title,text,again='العودة إلى السهرة'){
 if(over)return;over=true;live?.close();live=null;line?.close();line=null;video.srcObject=null;video.hidden=true;shell.awake(false);body.classList.remove('is-bare');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 const low=el('div','low');low.append(el('h1','',title),el('p','soft',text),button('main',again,'',()=>location.reload()));S.invite.replaceChildren(top(),low);go('invite');
}
const lost=()=>stop('انتهت السهرة','أنهاها صاحبها، أو انقطع اتصالك');
function paintSeat(){
 const a=about,f=el('form','tick g'),facts=el('div','facts'),name=el('div','name'),h=el('h1','',a.title||a.place||'سهرة خاصة'),had=S.seat.querySelector('input')?.value;h.dir='auto';name.append(h);
 for(const [k,v] of [['صاحب السهرة',a.host||'صاحب الدعوة'],['الغرفة',a.place||'سهرة خاصة'],['حاضرون',a.count||'']])if(v!==''){const x=el('span','',k),b=el('b','',v);b.dir='auto';x.append(b);facts.append(x);}
 const label=el('label','','اسمك في الغرفة'),input=el('input');Object.assign(input,{value:had??me.name,maxLength:32,placeholder:'اكتب اسمك',autocomplete:'nickname',enterKeyHint:'go'});label.append(input);
 const pick=el('div','pick'),b=button('main','دخول السهرة','',()=>{});pick.append(el('p','soft','اختر مقعدك'),seats(me.avatar,k=>{me.avatar=k;save('me',me);}));b.type='submit';f.noValidate=true;f.append(facts,el('div','cut'),label,pick,b);appDoor(f,token);
 f.onsubmit=async e=>{
  e.preventDefault();me.name=input.value.trim();if(!me.name){input.focus();return note('اكتب اسمك أولا');}save('me',me);b.disabled=true;input.blur();video.muted=false;
  try{await line.join({name:me.name,avatar:me.avatar});}catch(err){b.disabled=false;return note(err.status===429||err.status===409?'طلبك بانتظار الموافقة. أعد المحاولة بعد قليل':'الدعوة غير متاحة، أو انتهت السهرة');}sit();
 };
 S.seat.replaceChildren(top(),name,f);
}

/* ---- the room ---- */
function sit(){
 live=room({root:S.room,video,line,pref,left:()=>stop('غادرت السهرة','دعوتك ما زالت صالحة إن أردت العودة'),keep:(k,v)=>{pref[k]=v;save('pref',pref);fit();},change:(what,v)=>{
  if(what==='full')full();if(what==='chat')chat();if(what==='tall'){const on=now!=='fill'||bare();if(bare())chat(true);go(on?'fill':'room');}if(what==='vote')vote();if(what==='small'){closeSheet();video.requestPictureInPicture?.().catch(()=>note('هذا المتصفح لا يدعم النافذة الصغيرة'));}
  if(what==='state'){if(v.look)wear(v.look);if(v.title||v.place)document.title=v.title||v.place;video.hidden=!(v.film&&video.srcObject&&video.videoWidth);}
 }});shell.awake(true);fit();go('room');
}
function show(s){
 if(video.srcObject!==s)video.srcObject=s;live?.middle();
 // A browser may refuse sound before a touch: the picture starts at once, and the first touch brings the sound.
 video.play().catch(()=>{video.muted=true;video.play().catch(()=>{});const loud=()=>{for(const k of ['pointerdown','keydown'])removeEventListener(k,loud,true);video.muted=false;video.play().catch(()=>{});hear.hidden=true;};hear.hidden=false;for(const k of ['pointerdown','keydown'])addEventListener(k,loud,true);});
}
const hear=button('hear g','المس الشاشة لتشغيل الصوت','',()=>{});hear.hidden=true;$('#tops').append(hear);
video.addEventListener('loadedmetadata',()=>{if(live?.state?.film)video.hidden=false;live?.middle();});
function chat(on=bare()){body.classList.toggle('is-bare',!on);if(!on)document.activeElement?.blur?.();live?.chatMoved();live?.wake();}
/* Full screen. The whole page goes, so the room stays round the film. An iPhone lets only the film itself go. */
const phone=()=>matchMedia('(pointer:coarse)').matches&&Math.min(innerWidth,innerHeight)<600;let hid=false;
async function full(){
 if(document.fullscreenElement)return void document.exitFullscreen().catch(()=>{});
 if(!html.requestFullscreen){
  if(html.webkitRequestFullscreen){if(document.webkitFullscreenElement)document.webkitExitFullscreen();else html.webkitRequestFullscreen();return;}
  // Held upright the film goes alone, by the player of the phone. On its side the room already has the whole screen.
  if(innerWidth>innerHeight)return chat();try{video.webkitEnterFullscreen();}catch{chat(false);}return void note('لإبقاء المحادثة ظاهرة، أدر الهاتف أفقيا دون الضغط هنا');
 }
 try{await html.requestFullscreen({navigationUI:'hide'});}catch{return note('رفض المتصفح ملء الشاشة');}
 if(phone()){if(now==='fill')go('room');if(!bare()){hid=true;chat(false);}await screen.orientation?.lock?.('landscape').catch(()=>{});}
}
for(const k of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(k,()=>{
 const on=!!(document.fullscreenElement||document.webkitFullscreenElement),b=S.room.querySelector('.line .full');if(b){b.innerHTML=icon(on?'less':'full');b.setAttribute('aria-label',on?'إنهاء ملء الشاشة':'ملء الشاشة');}
 if(!on){screen.orientation?.unlock?.();if(hid){hid=false;if(bare())chat(true);}}live?.wake();
});
// The player of an iPhone stops the film when it is shut.
video.addEventListener('webkitendfullscreen',()=>setTimeout(()=>{if(live?.state?.clock?.playing)video.play().catch(()=>{});},300));
addEventListener('resize',()=>{if(now==='fill'&&wide())go('room');});
/** A moderator writes the names that the room votes on. */
function vote(){
 sheet('ماذا نشاهد بعده؟',box=>{const f=el('form','ask-link'),b=button('main','بدء التصويت','',()=>{}),all=Array.from({length:5},(_,k)=>{const i=el('input');i.maxLength=80;i.dir='auto';i.placeholder=k<2?'اسم فيلم أو مسلسل':'خيار آخر إن أردت';i.setAttribute('aria-label',`الاختيار ${k+1}`);return i;}),names=()=>[...new Set(all.map(i=>i.value.trim()).filter(Boolean))];
  b.type='submit';b.disabled=true;f.noValidate=true;f.oninput=()=>{b.disabled=names().length<2;};f.append(...all,b);f.onsubmit=e=>{e.preventDefault();line.social({op:'openVote',options:names()}).then(()=>note('بدأ التصويت'),()=>note('تعذر الإرسال. أعد المحاولة'));closeSheet();};box.append(el('p','soft','اكتب من ٢ إلى ٥'),f);});
}

/* ---- the mouse and the keys of a computer ---- */
let moved=0;addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&e.timeStamp-moved>200){moved=e.timeStamp;live?.wake();}});
S.room.addEventListener('dblclick',e=>{if(e.target===S.room||e.target.matches('.keys,.mid,.fly'))void full();});
addEventListener('keydown',e=>{
 if(!live||e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='Escape')return void(document.querySelector('.view')?.remove()??closeSheet());if($('.back')||e.target.closest?.('input:not([type=range]),textarea'))return;
 const act={' ':()=>live.toggle(),ArrowRight:()=>live.jump(10),ArrowLeft:()=>live.jump(-10),f:full,c:()=>chat(),m:()=>live.pressMic(),Enter:()=>{chat(true);S.room.querySelector('.box input').focus();}}[e.key.length===1?e.key.toLowerCase():e.key];
 if(!act||e.target.closest?.('button')&&[' ','Enter'].includes(e.key))return;e.preventDefault();live.wake();act();
});

/* ---- the light of the film, behind everything ---- */
const air=$('#aura').getContext('2d');let breathed=0;
(function breathe(at=0){requestAnimationFrame(breathe);if(at-breathed<100||document.hidden||video.hidden||video.paused||!video.videoWidth)return;breathed=at;air.globalAlpha=.28;air.drawImage(video,0,0,32,18);})();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!video.hidden&&video.paused&&live?.state?.clock?.playing)video.play().catch(()=>{});});

/* ---- in and out ---- */
addEventListener('pagehide',()=>{if(!moving&&live){line?.close();over=true;}});addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
if(token)line=enter(invite,{film:show,lost,move:()=>{moving=true;}});
fit();paintSeat();
if(!line)stop('هذا الرابط ناقص','اطلب من صديقك إرساله مجددا','أعد المحاولة');
else if(seat)line.resume().then(()=>{sit();note('الرابط آمن. شغل الميكروفون من الغرفة');},()=>stop('لا توجد سهرة هنا','افتح الرابط الذي وصلك وادخل منه','أعد المحاولة'));
else line.peek().then(a=>{if(live)return;about=a;wear(a.look);poster(a.art);if(a.away)return stop('تعذر الوصول إلى السهرة','تحقق من الإنترنت، ومن أن السهرة ما زالت مفتوحة','أعد المحاولة');if(!S.seat.contains(document.activeElement))paintSeat();});
