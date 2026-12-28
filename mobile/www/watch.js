/* The player. The phone plays the film under the page; here are the keys over it, and what they do. */
import {shell} from './shell.js';
import {lib,pic} from './library.js';
import {saves} from './downloads.js';
import {send} from './share.js';
import {onTv,tv as screen} from './set.js';
import {own} from './choices.js';
import {lists,whichList,putAway,titleOf} from './lists.js';
import {knownHomes,toHome} from './remote.js';
import {named} from './tongue.js';
import {el,button,round,choice,sheet,closeSheet,note,icon} from './ui.js';
import {tall,signOf,longPress} from './tall.js';
const WHY={line:'انقطع الاتصال أو الخادم لا يستجيب',refused:'رفض الخادم التشغيل. قد يكون الاشتراك مستخدما على جهاز آخر',gone:'هذا الملف غير موجود على الخادم',server:'توجد مشكلة في الخادم الآن',format:'لا يدعم هذا الهاتف هذا النوع'},
 FAR={...WHY,format:'لا يدعم هذا التلفاز هذا النوع. جرب «مشاركة الشاشة» أو طريقة أخرى',away:'التلفاز غير ظاهر على الشبكة. تأكد من أنه يعمل',unasked:'لم يفتح التلفاز الفيلم. تأكد من أن الجهازين على الشبكة نفسها',noanswer:'لم يستجب التلفاز. أعد تشغيله ثم حاول مجددا',lost:'انقطع الاتصال بالتلفاز',screen:'تعذر الوصول إلى التلفاز'};
const two=n=>String(n).padStart(2,'0'),clock=s=>{s=Math.max(0,Math.round(s||0));const h=Math.floor(s/3600),m=Math.floor(s/60)%60;return (h?h+':'+two(m):m)+':'+two(s%60);};
let S,app,f={},tracks={},token='',row=null,ep=null,eps=null,live=false,step=null,serial=0,idle,saved=0,want=null,hold=false,lying=false,fast=1,fill=false,tv=null,came='home',said='',chain=null,near=null;
/** What comes after or before this one: in the list that is played, or in the show. */
const beside=d=>chain?chain.list[chain.k+d]||null:eps?.[eps.indexOf(ep)+d]||null;
/** A film alone has the films of the row it was chosen from on both its sides. They come only when they are asked for. */
const film=d=>!chain&&!ep&&near&&row?near[near.findIndex(r=>r.i===row.i)+d]||null:null;
const sides=()=>live?[!!step,!!step]:[!!(beside(-1)||film(-1)),!!(beside(1)||film(1))];
const go=d=>{if(live){step?.(d);wakeKeys();return !!step;}if(beside(d)){next(d);wakeKeys();return true;}const r=film(d);if(!r)return false;keep();begin(r);wakeKeys();return true;};
const begin=r=>{row=r;const s=lib.seen(r);app.poster(pic(r.l,720));start(s&&!s.done&&s.t>30?s.t:0);paint();};
const $=q=>S.watch.querySelector(q),wide=()=>innerWidth>innerHeight;
/** Filled, the picture is stretched to the sides and nothing is cut. Upright that would be no picture any more. */
const fit=()=>{if(row&&!tv)shell.film('fit',{fill:fill&&wide()});},lie=on=>{if(lying!==on||up){lying=on;up=false;shell.turn(on);}};let up=false;
/** The key at the side: onto its side, or upright again, also when it is the hand that holds the phone on its side. */
const turnOver=()=>{if(!wide()){lying=false;return lie(true);}const upright=()=>{if(wide()&&row&&app.now()==='watch'){lying=false;up=true;shell.turn(false,true);}};if(!lying)return upright();lie(false);setTimeout(upright,900);};
/* ---- the sound ---- */
let glass,vol=null,before=.4,spoke=0;
const turnSound=async by=>{if(!tv)return shell.level('sound',by);const v=Math.max(0,Math.min(1,(f.v>=0?f.v:30)/100+by));if(by){spoke=Date.now();f.v=Math.round(v*100);shell.tvDo('louder',by*100);}return v;};
const heard=v=>{if(v===null)return;vol=v;if(v>0)before=v;const k=$('.of-sound'),name=signOf('sound',v);if(k&&k.dataset.n!==name){k.dataset.n=name;k.innerHTML=icon(name);}};
/** The sound by a part of the whole. Where it is somebody else's, as with a sound bar, there is no key for it. */
async function sound(by,show=true,at){const v=await turnSound(by);S.watch.classList.toggle('no-loud',v===null);if(v===null)return null;heard(v);if(show&&app.now()==='watch')glass.show('sound',v,at,$('.line'),onTv&&!app.pref.loudTold?'السهمان لأعلى ولأسفل لضبط الصوت، وموافق لكتمه':'');return v;}
const mute=()=>{wakeKeys();return sound(vol===0?before:-1,true,$('.of-sound'));};
let setting=false,wish=null;/** A finger on the glass: only the last place counts while the phone is still at work. */
const moveTo=async v=>{wish=v;wakeKeys();if(setting)return;setting=true;while(wish!==null){const to=wish;wish=null;await sound(to-(vol??0),true,$('.of-sound'));}setting=false;};
/** What was just done stands in the middle for a moment, when no keys are there to show it. */
function flash(name,side=0,n=10){if(screen.flash)return screen.flash(name,side,n);const s=S.watch;if(tv||app.now()!=='watch'||!s.classList.contains('is-flat')&&!s.classList.contains('is-idle'))return;const w=$('.flash');w.innerHTML=icon(name);const t=w.querySelector('text');if(t)t.textContent=n;w.style.left=50+side*26+'%';w.getAnimations().forEach(a=>a.cancel());w.animate([{opacity:0,scale:.86},{opacity:1,scale:1,offset:.18},{opacity:1,scale:1,offset:.55},{opacity:0,scale:1.08}],{duration:750,easing:'ease-out'});}
/** The keys work on whatever shows the film: this phone or a television. */
const does=(cmd,x={})=>tv?shell.tvDo(cmd,x.t??0):shell.film(cmd,x);

function start(at){
 token=String(++serial);f={wait:true,t:at||0,d:0,whole:0};tracks={};saved=Date.now();want=null;said='';
 const x=ep||row,what={account:lib.now.id,token,type:row.k,i:ep?ep.i:row.i,e:ep?ep.x||'':row.e||'',u:x.u||'',ua:x.ua||'',rf:x.rf||'',live,at:Math.round(at||0),...(live?{}:{save:saves.done(row,ep)})};
 if(tv){const known=ep?(ep.m||0)*60:lib.seen(row)?.d||0;return shell.tv({...what,tv:tv.id,title:ep?`${row.t} ${ep.s}×${ep.e}`:row.t,whole:known}).catch(()=>{f={error:'line'};paint();});}
 return shell.play(what).then(()=>{if(fast!==1&&!live)shell.film('speed',{v:fast});fit();shell.film('words',{v:app.pref.words||1,plate:!!app.pref.plate});},()=>{f={error:'line'};paint();});
}
function keep(end){if(!row||live||!f.started||!(f.d>60))return;saved=Date.now();lib.mark(row,end?f.d:f.t,f.d,ep);}
export const watch={
 clock,jump:d=>jump(d),seek:t=>seek(t),get playing(){return !!f.playing;},/** What plays, for the remote in the hand. */get seen(){return row?{row,ep,live,t:want??f.t??0,d:f.d||0,on:f.want!==false,wait:!!f.wait,error:f.error||'',tracks,sides:sides()}:null;},
 /** What is played one after the other: the playlist, the episodes, the films of the row or the channels. */
 get line(){return line_();},pick:k=>pickLine(k),get row(){return row;},get eps(){return eps;},episode(i){const e=eps?.find(e=>e.i===i);if(!e||e===ep)return;keep();ep=e;start(0);paint();},get live(){return live;},get on(){return !!row;},get tv(){return tv;},
 /** What the small window of the phone would show. */
 get float(){return {seen:!!row&&!tv&&f.started&&!f.error,w:f.w||16,h:f.h||9,playing:!!f.want};},
 set(x){S=x.S;app=x;shell.on('film',m=>{const n=JSON.parse(m.text);if(n.token===token)hear(n);else app.room.hear(n);});shell.on('tv',m=>{const n=JSON.parse(m.text);if(tv&&n.token===token)n.gone&&!n.error?far():hear({...n,error:n.error||''});});shell.on('tv-code',m=>{const n=JSON.parse(m.text);if(tv&&n.token===token){tv.at=n.at.replace('http://','');tv.code=n.code;paint();}});shell.on('loud',m=>{if(row)void sound(+m.text/15,true,S.watch.classList.contains('is-idle')?null:$('.of-sound'));});shell.on('tv-refused',m=>{if(m.text==='stopped')far();else note('لا يدعم هذا التلفاز هذا الأمر');});
  if(onTv)Object.assign(screen,{options,playlist,mute:()=>void mute(),loud:()=>glass.open?void mute():void sound(0)});
  addEventListener('resize',()=>{fit();if(row)paint();});shell.on('tracks',m=>{const n=JSON.parse(m.text);if(app.room.told(n))return;if(n.token===token){const first=!tracks.token;tracks=n;const a=n.audio||[];if(first)own.tracks(n,(kind,k)=>shell.film('track',{kind,k}));if(a.length&&!a.some(t=>t.can))note('لا يدعم هذا الهاتف صوت هذه النسخة. جرب نسخة أخرى');}});build();},
 /** A film or an episode, over the whole screen. */
 open(r,{ep:e=null,eps:all=null,at=0,run=null}={}){if(app.hosting)return app.share({row:r,ep:e,eps:all,at});keep();chain=run;row=r;ep=e;eps=all;near=!e&&!run&&r.k==='movie'?app.beside(r):null;live=false;step=null;fill=app.pref.film==='fill';if(app.now()!=='watch')came=app.now();app.poster(pic(r.l,720));app.go('watch');if(!wide()&&!tv)lie(true);start(at);paint();wakeKeys();},
 tune(r,{step:go,from='live'}){if(app.hosting)return app.share({row:r,live:true});keep();chain=near=null;row=r;ep=eps=null;live=true;step=go;fill=app.pref.film==='fill';came=from;if(tv)app.poster(pic(r.l,720));start(0);paint();},
 toggle(){if(!row)return;if(f.error)return start(live?0:f.t);const on=f.want??true;f.want=!on;does(on?'pause':'play');flash(on?'pause':'play');paint();},
 /** The glass of the sound, for the arrows of a television. */
 get loud(){return !!glass?.open;},louder(by){app.pref.loudTold=1;app.savePref();wakeKeys();return sound(by,true,$('.of-sound'));},quiet(){glass?.close();},
 pause(){if(row&&!tv)shell.film('pause');},
 /** The whole screen, lying down, whatever the lock of the phone says. */
 full(){if(!row)return;if(app.now()!=='watch'){came=app.now();app.go('watch');}if(!wide()&&!tv)lie(true);wakeKeys();},
 stop(){if(!row)return;keep();row=ep=eps=chain=near=null;token='';live=false;if(tv){tv=null;shell.tvStop();}shell.stop();place();app.floatChanged();},
 duck(on){if(row&&!tv)shell.film('duck',{on});},
 /** What the assistant does with the player. */
 async act(cmd,v=0,text=''){
  if(!row)return {ok:false,error:'Nothing is playing.'};const say=()=>({ok:true,playing:row.t,...(ep?{season:ep.s,episode:ep.e}:{}),paused:f.want===false,...(live?{live:true}:{at_minute:Math.floor(f.t/60),minutes:Math.round((f.d||0)/60)}),...(tv?{on_television:tv.name}:{}),...(f.error?{problem:'It does not play.'}:{})}),no=why=>({ok:false,error:why});
  const track=async kind=>{const all=(tracks[kind]||[]).filter(t=>t.can);if(kind==='text'&&/^(off|none|لا|بدون|من غير|اقفل)/i.test(text)){shell.film('track',{kind,k:'off'});return {ok:true};}const w=text.toLowerCase(),want=/عرب|arab/.test(w)?/عرب|^ar/i:/نجليز|engl/.test(w)?/نجليز|^en/i:/فرنس|fren/.test(w)?/فرنس|^fr/i:/ترك|turk/.test(w)?/ترك|^tr/i:null,hit=all.find(t=>want?want.test(t.lang)||want.test(t.name):w&&(t.lang+' '+t.name).toLowerCase().includes(w));if(!hit)return {ok:false,error:all.length?'Not in this copy.':'This copy has none.',there_are:all.map(t=>t.lang||t.name)};shell.film('track',{kind,k:hit.k});return {ok:true,chosen:hit.lang||hit.name};};
  const loud=async by=>{const at=await sound(by,true,null);return at===null?no('This device keeps its volume to itself.'):{ok:true,volume:Math.round(at*100)};};
  switch(cmd){
   case 'status':return say();case 'pause':if(f.want!==false)watch.toggle();return {ok:true};case 'resume':if(f.want===false||f.error)watch.toggle();return {ok:true};
   case 'forward':case 'back':if(live)return no('A live channel cannot be moved.');jump((cmd==='back'?-1:1)*(v||10));return {ok:true};case 'seek':if(live)return no('A live channel cannot be moved.');seek(Math.max(0,v*60));return {ok:true};case 'restart':if(live)return no('A live channel cannot be moved.');seek(0);return {ok:true};
   case 'next':case 'previous':if(live){if(!step)return no('There is no list of channels here.');step(cmd==='next'?1:-1);return {ok:true};}return go(cmd==='next'?1:-1)?say():no('There is nothing there.');
   case 'next_channel':case 'previous_channel':if(!live||!step)return no('No channel is playing from a list.');step(cmd==='next_channel'?1:-1);return {ok:true};
   case 'volume':{const at=await turnSound(0);return at===null?no('Not possible here.'):loud(v/100-at);}case 'louder':return loud(.15);case 'quieter':return loud(-.15);case 'mute':return loud(-1);case 'unmute':return loud(vol===0?before:.2);
   case 'fullscreen':watch.full();return {ok:true};case 'speed':if(live)return no('Not for a live channel.');fast=Math.max(.5,Math.min(2,v||1));shell.film('speed',{v:fast});return {ok:true};case 'captions':return track('text');case 'audio':return track('audio');
   case 'small_window':app.shrink();return {ok:true};case 'television':screens();return {ok:true,note:'The list is open. The person chooses the television.'};case 'close':if(app.now()==='watch')watch.leave();else watch.stop();return {ok:true};
  }return no('Not possible here.');
 },
 /** Leaves the whole screen. A channel goes on in the screen over its list. */
 leave(){closeSheet();lie(false);clearTimeout(idle);if(live&&came==='live'){app.go('live');return;}const to=came==='watch'?'home':came;if(!tv)this.stop();app.go(to);},
 place
};
/** Where the film shows through the page: over the list of the channels, or everywhere. */
export function place(){
 if(!app)return;// The window may be told its size before the pages are there.
 const now=app.now(),here=!!row&&(now==='watch'||now==='live'&&live),ground=getComputedStyle(document.documentElement).getPropertyValue('--night').trim();document.body.classList.toggle('is-native',here&&!tv);document.body.classList.toggle('is-tv',!!row&&!!tv);pill.classList.toggle('is-on',!!row&&!!tv&&now!=='watch'&&!(now==='live'&&live)&&!['room','fill','seat'].includes(now));shell.loudKeys(here&&!tv&&now==='watch');if(now!=='watch')glass?.close();else if(row)void sound(0,false);if(!row||tv)return;
 if(now==='watch'||app.floats())return shell.place({},'#000000');if(screen.hole)return shell.place(screen.hole(),ground);const hole=S.live.querySelector('.tv-hole');if(!hole)return;const r=hole.getBoundingClientRect();if(r.width)shell.place({x:r.x,y:r.y,w:r.width,h:r.height},ground);
}
function hear(n){
 const was=f;f={...n};if(tv&&was.v>=0&&n.v!==was.v){if(Date.now()-spoke<1500)f.v=was.v;else if(n.v>=0){heard(n.v/100);if(app.now()==='watch')glass.show('sound',n.v/100,null);}}if(want!==null){if(Math.abs(n.t-want)<3||Date.now()-hold.at>4000)want=null;else f.t=want;}
 if(!live&&f.playing&&Date.now()-saved>10000)keep();if(n.error&&n.error!==said){said=n.error;wakeKeys();}
 if(n.ended&&!was.ended){keep(true);if(beside(1))return next();if(eps)lib.close(row);watch.leave();return;}
 /* While nothing but the film is on the screen of a television, the page has nothing to draw: each drawing of it goes over the film. */if(!(onTv&&app.now()==='watch'&&S.watch.classList.contains('is-idle')&&was.want===f.want&&was.wait===f.wait&&was.error===f.error&&was.started===f.started&&!(f.d&&f.d-f.t<45)))paint();if(was.want!==f.want||was.w!==f.w||was.started!==f.started)app.floatChanged();
}
function next(d=1){const to=beside(d);if(!to)return;keep();if(chain){chain.k+=d;row=to.row;ep=to.ep||null;live=row.k==='live';app.poster(pic(row.l,720));}else ep=to;start(0);paint();}
function line_(){
 if(!row)return {rows:[],at:-1};if(live){const c=app.channelRows();return {rows:c.map((r,k)=>({t:r.t,l:r.l,sub:String(k+1)})),at:c.findIndex(c=>c.i===row.i)};}
 if(chain)return {rows:chain.list.map(x=>({t:titleOf(x),l:x.ep?.l||x.row.l,sub:''})),at:chain.k};if(eps?.length)return {rows:eps.map(e=>({t:`الموسم ${e.s}، الحلقة ${e.e}`,l:e.l||row.l,sub:''})),at:eps.indexOf(ep)};
 return near?{rows:near.map(r=>({t:r.t,l:r.l,sub:String(r.y||'')})),at:near.findIndex(r=>r.i===row.i)}:{rows:[{t:row.t,l:row.l,sub:String(row.y||'')}],at:0};
}
function pickLine(k){const was=line_();if(k===was.at||!was.rows[k])return;if(live)return app.tuneTo(app.channelRows()[k].i);if(chain)return next(k-chain.k);if(eps?.length)return watch.episode(eps[k].i);if(near?.[k]){keep();begin(near[k]);}}
/** The playlist opens beside the film, and closes with the same key. */
function playlist(){
 if(document.querySelector('.back .in-line'))return closeSheet();const {rows,at}=line_(),title=live?'القنوات':chain?'قائمة التشغيل':eps?.length?'الحلقات':'قائمة التشغيل';
 sheet(title,box=>{
  const g=el('div','pick-list in-line'),from=Math.max(0,at-60);rows.slice(from,from+200).forEach((x,n)=>{const k=n+from,b=el('button','row found-row'),a=el('span','thumb'),t=el('span'),h=el('strong','',named(x.t)),src=pic(x.l,160);b.type='button';h.dir='auto';a.append(el('b','',Array.from(x.t)[0]||''));if(src){const i=new Image();i.alt='';i.loading='lazy';i.onerror=()=>i.remove();i.src=src;a.append(i);}t.append(h,...(k===at||x.sub?[el('small','',k===at?'يعرض الآن':x.sub)]:[]));b.append(a,t);if(k===at)b.setAttribute('aria-current','true');b.onclick=()=>{closeSheet();pickLine(k);wakeKeys();};g.append(b);});box.append(g);
  const mine=[];if(lists.all.some(p=>p.rows.length))mine.push(button('row','تشغيل قائمة محفوظة','',()=>setTimeout(()=>whichList(p=>void lists.play(p.id)),320)));mine.push(button('row',ep?'إضافة هذه الحلقة إلى قائمة':live?'إضافة هذه القناة إلى قائمة':'إضافة هذا الفيلم إلى قائمة','',()=>{const r=row,e=ep;closeSheet();setTimeout(()=>putAway(r,e),320);}));box.append(...mine);requestAnimationFrame(()=>g.querySelector('[aria-current]')?.scrollIntoView({block:'center'}));
 });
}
function jump(d){if(live||!f.d)return;if(Math.abs(d)<=120)flash(d>0?'next':'back',Math.sign(d),Math.abs(d));seek(Math.max(0,Math.min(f.d-2,(want??f.t)+d)));}
function seek(t){want=t;hold={at:Date.now()};f.t=t;does('seek',{t});paint();}

/* ---- the keys ---- */
function build(){
 const s=S.watch,head=el('div','head'),line=el('div','line'),track=el('div','track'),range=el('input'),low=el('div','low');head.append(el('h2'),el('small'));
 const bar=app.bar(round('home','رجوع',()=>watch.leave()),head,el('span','ends'));bar.lastChild.append(round('cast','العرض على التلفاز',()=>screens()),round('small','نافذة صغيرة',()=>app.shrink(),'g on-top'),round('share','إرسال الرابط',()=>{if(row)void send(row,ep);}),round('gear','الصوت والترجمة',()=>options(),'g at-words'));
 const keys=el('div','keys');keys.append(button('round jump zap is-before','السابق','prevch',()=>go(-1)),button('round jump back10','رجوع ١٠ ثوان','back',()=>{jump(-10);wakeKeys();}),button('round g play','تشغيل','play',()=>watch.toggle()),button('round jump next10','تقديم ١٠ ثوان','next',()=>{jump(10);wakeKeys();}),button('round jump zap is-after','التالي','nextch',()=>go(1)));
 Object.assign(range,{type:'range',min:0,step:1,value:0});range.setAttribute('aria-label','موضع الفيلم');range.oninput=()=>{hold=true;f.t=+range.value;paint();wakeKeys();};range.onchange=()=>{hold=false;seek(+range.value);};
 track.append(range,el('i'));line.dir='ltr';line.append(el('span','at'),track,el('span','all'));
 /* The keys that do like things stand together: how the picture stands where a line begins, the film in the middle, the list and the sound at the end. A television has nothing to turn and no small window. */
 const deck=el('div','keybar'),shape=el('div','ends'),rest=el('div','ends'),more=el('div','more');keys.dir='ltr';
 const stretch=round('wide','تمديد الصورة',()=>{fill=!fill;app.pref.film=fill?'fill':'whole';app.savePref();fit();paint();},'fit'),loud=round('sound','مستوى الصوت',()=>{},'of-sound');
 shape.append(...(onTv?[stretch,round('seat','بدء سهرة',()=>{const r=row,x=ep,all=eps,at=f.t||0;if(!r||live)return;watch.leave();app.evening(r,()=>app.share({row:r,ep:x,eps:all,at}));},'of-seat')]:[round('full','تكبير الشاشة',turnOver,'turn'),stretch,round('small','نافذة صغيرة',()=>app.shrink(),'of-small')]));
 rest.append(...(onTv?[round('words','الصوت والترجمة',()=>options(),'of-words')]:[]),loud,round('playlist','قائمة التشغيل',()=>playlist(),'of-line'));deck.append(shape,rest);if(onTv)bar.lastChild.replaceChildren();
 longPress(loud,()=>{wakeKeys();if(glass.open)return onTv?void mute():glass.close();void sound(0,true,loud);},()=>void mute());
 more.append(button('pill','الحلقة التالية','',()=>next()),button('pill home','العودة إلى الهاتف','',()=>home()));low.append(more,line,deck);
 const say=el('div','trouble');say.append(el('strong'),el('p'),button('main','أعد المحاولة','',()=>start(live?0:f.t)),button('pill other','تشغيل على الهاتف','',()=>home()));const where=el('div','where');where.append(el('i'),el('p'),el('div','type'));
 s.replaceChildren(el('div','feel'),el('i','spin'),say,where,bar,low,el('div','flash'));glass=screen.glass||tall(s,{move:moveTo,stay:2000});feel(s.firstChild);
 // Upright, the keys of the film stand in the middle of the picture. Lying down, and on a wide screen, all of them are in one bar under it.
 const flat=matchMedia('(orientation:landscape),(min-width:700px)'),settle=()=>{const one=onTv||flat.matches;s.classList.toggle('is-flat',one);if(one)shape.after(keys);else bar.before(keys);glass.close();if(row)paint();};flat.onchange=settle;settle();
 pill.type='button';pill.innerHTML=icon('cast');pill.append(el('span'));pill.onclick=()=>{came=app.now();app.go('watch');wakeKeys();};document.body.append(pill);
}
function paint(){
 if(!row)return;const s=S.watch,play=$('.play'),name=ep?`الموسم ${ep.s}، الحلقة ${ep.e}`:'';s.classList.toggle('is-live',live);s.classList.toggle('has-error',!!f.error);const stuck=!!f.wait&&!f.error;s.classList.toggle('is-stuck',stuck);S.live.classList.toggle('is-stuck',stuck);S.live.classList.toggle('has-error',!!f.error);
 const h=$('.head h2');if(h.textContent!==row.t){h.textContent=row.t;h.dir='auto';}$('.head small').textContent=name||(live?'بث مباشر':row.y||'');
 const key=f.want===false||f.error?'play':'pause';if(play.dataset.key!==key){play.dataset.key=key;play.innerHTML=icon(key);play.setAttribute('aria-label',key==='play'?'تشغيل':'إيقاف مؤقت');}
 {const [before,after]=sides();s.classList.toggle('has-sides',before||after);$('.is-before').disabled=!before;$('.is-after').disabled=!after;$('.is-before').setAttribute('aria-label',live?'القناة السابقة':'السابق');$('.is-after').setAttribute('aria-label',live?'القناة التالية':'التالي');}
 const r=$('.track input');if(!live){r.max=Math.round(f.d||1);if(hold!==true)r.value=f.t;$('.track>i').style.setProperty('--at',(f.d?f.t/f.d*100:0)+'%');$('.track>i').style.setProperty('--buffer',(f.d?Math.min(100,(f.b||0)/f.d*100):0)+'%');$('.at').textContent=clock(f.t);$('.all').textContent=clock(f.d);}
 const [nextKey]=$('.more').children;nextKey.hidden=!beside(1);nextKey.textContent=chain?'التالي في القائمة':'الحلقة التالية';s.classList.toggle('is-ending',!nextKey.hidden&&f.d>120&&f.d-f.t<40);{const k=$('.fit'),t=$('.turn'),lies=wide()?'shrink':'full';k.setAttribute('aria-label',fill?'الصورة بمقاسها الأصلي':'تمديد الصورة');k.setAttribute('aria-pressed',String(fill));if(t&&t.dataset.n!==lies){t.dataset.n=lies;t.innerHTML=icon(lies);t.setAttribute('aria-label',lies==='full'?'تكبير الشاشة':'تصغير الشاشة');}}
 s.classList.toggle('is-tv',!!tv);S.live.classList.toggle('is-tv',!!tv);if(tv){const w=$('.where'),typed=tv.code&&!f.started&&!f.error;s.classList.toggle('is-typing',!!typed);w.children[1].textContent=typed?'افتح متصفح التلفاز واكتب هذا العنوان':f.started?`يعرض على ${tv.name}`:`جار الاتصال ${tv.name}`;w.lastChild.replaceChildren(...(typed?[el('b','',tv.at),el('span','','ثم الرمز'),el('b','',tv.code)]:[]));pill.lastChild.textContent=`${row.t} على ${tv.name}`;const hole=S.live.querySelector('.tv-hole');if(hole)hole.dataset.tv=w.children[1].textContent;}else s.classList.remove('is-typing');
 if(f.error){$('.trouble strong').textContent='تعذر التشغيل';const why=(tv?FAR:WHY)[f.error]||WHY.line;$('.trouble p').textContent=why;const box=S.live.querySelector('.tv-said small');if(box)box.textContent=why;}
 if(onTv){const why=f.error?(tv?FAR:WHY)[f.error]||WHY.line:'',now=why+stuck;if(app.now()==='live'&&now!==screen.was){screen.trouble=why;screen.stage();}screen.trouble=why;screen.was=now;screen.player();}
}
export function wakeKeys(){const s=S.watch;if(onTv&&s.classList.contains('is-idle'))paint();s.classList.remove('is-idle');clearTimeout(idle);idle=setTimeout(()=>{if(tv)return;if(f.playing&&!document.querySelector('.back')&&hold!==true)s.classList.add('is-idle');else if(row&&app.now()==='watch')wakeKeys();},3600);}
/** One tap shows the keys, two at a side jump, and a finger up or down changes the light or the sound. */
function feel(at){
 let from=null,last=0,lastX=0,single,moved=false,sent=0;
 at.onpointerdown=e=>{from={x:e.clientX,y:e.clientY};moved=false;sent=0;at.setPointerCapture(e.pointerId);};
 at.onpointermove=async e=>{
  if(!from)return;const dy=from.y-e.clientY;if(!moved&&Math.abs(dy)<16)return;if(!moved&&Math.abs(e.clientX-from.x)>Math.abs(dy))return;moved=true;const by=dy/(innerHeight*.8)-sent;if(Math.abs(by)<.02)return;sent+=by;
  if(from.x<innerWidth/2){const v=await shell.level('light',by);if(v!==null)glass.show('light',v,null);}else void sound(by,true,null);
 };
 at.onpointerup=e=>{
  if(!from)return;from=null;if(moved)return;const side=e.clientX/innerWidth,now=Date.now();
  if(!live&&now-last<320&&Math.abs(e.clientX-lastX)<90&&(side<.36||side>.64)){clearTimeout(single);const d=side>.5?10:-10;jump(d);last=now;return;}
  last=now;lastX=e.clientX;const s=S.watch,idleNow=s.classList.contains('is-idle');clearTimeout(single);single=setTimeout(()=>{if(idleNow)wakeKeys();else if(f.playing&&!tv)s.classList.add('is-idle');},live?0:230);
 };at.onpointercancel=()=>{from=null;};
}
/* ---- the television ---- */
const pill=el('button','far g');
/** The film stopped there: somebody pressed a key of the television, or of the notice on this phone. */
function far(){if(!tv||!row)return;keep();const seen=app.now()==='watch';watch.stop();note('توقف العرض على التلفاز');if(seen)app.go(came==='watch'?'home':came);if(app.now()==='live')app.stage();}
/** Back to this phone, at the same place. */
function home(){if(!tv||!row)return;keep();const at=live?0:f.t;tv=null;shell.tvStop();app.poster(pic(row.l,720));if(app.now()==='watch'&&!wide())lie(true);start(at);place();paint();wakeKeys();}
function give(to){closeSheet();keep();const at=live?0:f.t;tv={...to};app.poster(pic(row.l,720));lie(false);start(at);place();paint();wakeKeys();}
function screens(){
 sheet('العرض على التلفاز',box=>{
  const list=el('div','pick-list'),hint=el('p','soft');let mine=0;
  const item=(name,small,i,go)=>{const b=el('button','row tv-row');b.type='button';b.innerHTML=icon(i);const t=el('span');const n=el('strong','',name);n.dir='auto';t.append(n,el('small','',small));b.append(t);b.onclick=go;return b;};
  const look=async()=>{const n=++mine;box.classList.add('is-looking');hint.textContent='جار البحث عن أجهزة التلفاز';list.replaceChildren();const all=await shell.tvs().catch(()=>[]);if(n!==mine||!box.isConnected)return;box.classList.remove('is-looking');
   const real=all.filter(d=>d.kind!=='browser'),page=all.find(d=>d.kind==='browser');hint.textContent=real.length?'اختر التلفاز':all.length?'لم نجد تلفازا متاحا. تأكد من أنه يعمل وعلى الشبكة نفسها، أو جرب إحدى هذه الطرق':'اربط الهاتف بشبكة التلفاز أولا';
   list.append(...real.map(d=>item(d.name,d.kind==='cast'?'Google Cast':'DLNA','tv',()=>give(d))));
   if(page)list.append(item('متصفح التلفاز','لأي تلفاز متصل بالإنترنت: عنوان قصير ورمز','globe',()=>give({...page,name:'متصفح التلفاز'})));};
  const mirror=item('مشاركة الشاشة','Miracast أو Smart View: تظهر شاشة الهاتف كاملة على التلفاز','mirror',async()=>{closeSheet();if(!await shell.mirror())note('لا يدعم هذا الهاتف مشاركة الشاشة');});
  knownHomes().then(all=>{if(box.isConnected)for(const h of all)list.before(item(h.name,'Infinity Studio','far',()=>{const x={row,ep,eps,live,at:live?0:f.t||0};closeSheet();watch.stop();toHome(h,x);}));});
  if(tv)box.append(button('row','إعادته إلى الهاتف','',()=>{closeSheet();home();}));box.append(hint,el('i','spin'),list,mirror,button('row again','إعادة البحث','',look));look();
 });
}
const CODEC={'ac3':'Dolby','eac3':'Dolby+','eac3-joc':'Atmos','vnd.dts':'DTS','vnd.dts.hd':'DTS-HD','true-hd':'TrueHD'};
export const trackName=(t,k,w)=>[t.lang||t.name||`${w} ${k+1}`,t.lang&&t.name&&t.name!==t.lang?t.name:'',CODEC[t.codec]||'',t.ch>2?`${t.ch-1}.1`:''].filter(Boolean).join(', ');
/** A list of tracks, one of them chosen. */
export function trackList(box,title,rows,on,go){const g=el('div','pick-list');g.setAttribute('role','radiogroup');g.setAttribute('aria-label',title);g.append(el('span','soft',title));for(const [k,t,can=true] of rows){const b=el('button','row');b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-checked',String(k===on));b.append(el('span','',t));if(!can)b.append(el('small','','غير مدعوم هنا'));b.onclick=()=>{go(k);for(const x of g.querySelectorAll('.row'))x.setAttribute('aria-checked',String(x===b));};g.append(b);}box.append(g);}
function options(){
 sheet('الصوت والترجمة',box=>{
  const group=(title,kind,rows,on)=>trackList(box,title,rows,on,k=>shell.film('track',{kind,k}));
  const name=trackName,a=tracks.audio||[],x=tracks.text||[],v=(tracks.video||[]).filter(t=>t.h);
  if(a.length>1)group('لغة الصوت','audio',a.map((t,k)=>[t.k,name(t,k,'صوت'),t.can]),a.find(t=>t.on)?.k);
  if(x.length)group('الترجمة','text',[['off','بدون ترجمة'],...x.map((t,k)=>[t.k,name(t,k,'ترجمة'),t.can])],x.find(t=>t.on)?.k||'off');else box.append(el('p','soft','لا تحتوي هذه النسخة على ترجمة منفصلة'));
  if(x.length)box.append(choice('حجم الترجمة',[[.8,'صغير'],[1,'عادي'],[1.35,'كبير']],app.pref.words||1,n=>{app.pref.words=n;app.savePref();shell.film('words',{v:n,plate:!!app.pref.plate});}));
  if(!live)box.append(choice('السرعة',[[.75,'0.75'],[1,'عادية'],[1.25,'1.25'],[1.5,'1.5'],[2,'2']],fast,n=>{fast=n;shell.film('speed',{v:n});}));
  if(v.length>1)group('الجودة','video',[['','تلقائي'],...[...v].sort((p,q)=>q.h-p.h).map(t=>[t.k,t.h+'p',t.can])],v.filter(t=>t.on).length===1&&tracks.fixed?v.find(t=>t.on).k:'');
 });
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)keep();});
