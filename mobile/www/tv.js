/* The app on a television. Its pages are drawn by the views of Android, which move the light themselves (Stage.java); here are the keys that mean something else:
 * those of the player, the numbers of the channels, the way back, and the hand of the person (receive.js). */
import {shell} from './shell.js';
import {watch,wakeKeys} from './watch.js';
import {number,openNow} from './pages.js';
import {note} from './ui.js';
import {tv} from './set.js';
import {skin} from './tones.js';
import * as st from './stage.js';
import {screens,page,plain,facts,factsOf,ask,chrome,HOLE} from './screens.js';
import {arena,gameCard} from './arena.js';
import {theatre,turn,roomKey,awake} from './theatre.js';
export {pen} from './form.js';
let app,big=false,touched='';const watching=()=>app.now()==='watch',inRoom=()=>['room','fill'].includes(app.now());

/* ---- the keys while a film fills the screen ---- */
let pushed=0,pushAt=0;
/** Held down, the arrow goes faster through the film. */
const stride=()=>{const t=Date.now();pushed=t-pushAt<400?pushed+1:0;pushAt=t;return pushed>30?120:pushed>14?60:pushed>5?30:10;};
/** Nothing is lit now: the keys of the film are away, or the glass of the sound is open. */
function film(k){
 const live=watch.live,right=k==='right';
 if(watch.loud){if(k==='up'||k==='down')return void watch.louder(k==='up'?.05:-.05);if(k==='ok')return void tv.mute();if(k==='left'||right)watch.quiet();return;}
 if(k==='left'||right){if(live)return wakeKeys();watch.jump((right?1:-1)*stride());tv.first='line/along';return wakeKeys();}
 if(live&&(k==='up'||k==='down'))return void watch.act(k==='up'?'next_channel':'previous_channel');
 if(k==='ok'&&!live)watch.toggle();wakeKeys();
}
/* A number that is typed is a channel. */
let digits='',dialling;
function digit(d){if(!['live','watch'].includes(app.now())||watching()&&!watch.live)return;digits=(digits+d).slice(-5);st.note(digits);clearTimeout(dialling);dialling=setTimeout(()=>{const n=+digits;digits='';if(!number(n))note(`لا توجد قناة برقم ${n} هنا`);},1300);}

/** What the page that is drawn did not take. */
function rest(key){
 const k=key.replace('+','');if(/^\d$/.test(k))return digit(k);if(inRoom()&&roomKey(k))return;
 if(k==='play'||k==='pause'||k==='toggle')return void(watch.on?watch.toggle():inRoom()&&app.S.room.querySelector('.keys .play')?.click());
 if(k==='forward'||k==='rewind')return void(watch.on&&!watch.live&&(watch.jump((k==='forward'?1:-1)*stride()),wakeKeys()));if(k==='next'||k==='previous')return void watch.act(k);if(k==='channel_up'||k==='channel_down')return void watch.act(k==='channel_up'?'next_channel':'previous_channel');
 if(k==='home')return void(watching()&&watch.leave(),app.home());if(k==='menu')return st.focus('rail');
 if(k==='back'&&watch.loud)return watch.quiet();
 if(k==='back'){const c=app.S.watch.classList;if(watching()&&!st.now().over&&watch.playing&&!c.contains('is-idle')&&!c.contains('has-error'))return void c.add('is-idle');return void app.back();}
 if(watching()&&!st.now().over&&['up','down','left','right','ok'].includes(k))film(k);
}
/** A key from the hand of the person, or from the assistant. */
export const press=k=>st.press(String(k));
/** Words from the phone go into the line that is lit, or start a search. */
export function write(text,done){text=String(text).slice(0,2000);if(st.type(text,done))return;const i=st.now().lit?.i;if(i?.put)return i.put(text,done);ask(text,done);}
/** What is lit and what stands beside it, for the phone. */
export function around(){
 const l=st.now().lit,i=l?.i,row=i?.row,name=String(i?.say||'').slice(0,80),near=row?st.beside(l).filter(c=>c.row):[],k=near.indexOf(i),from=Math.max(0,k-4);
 const open=!row&&app.now()==='title'&&openNow();if(open)return {name,field:false,row:{t:open.t,l:open.l||'',k:open.k},at:0,row_of:[{t:open.t,l:open.l||''}]};
 return {name,field:!!i?.field||st.writes(),row:row?{t:row.t,l:row.l||'',k:row.k}:null,at:k-from,row_of:near.slice(from,k+6).map(c=>({t:c.row.t,l:c.row.l||''}))};
}

/** Before the first page is drawn. */
export async function begin(x){
 app=x;await st.ready();st.dye(day=>skin(document.documentElement.dataset.tone,day));st.begin({key:rest,at(i){/* A page that is only drawn again is not a hand on the remote. */const moved=i?.id!==touched;touched=i?.id;if(moved&&watching())wakeKeys();else if(moved&&inRoom())awake();tv.at(i);}});
 theatre(app,{page,facts,factsOf,HOLE,card:gameCard});screens(app);arena(app,{page,plain});
 const moved=tv.moved,wear=()=>st.wear(document.documentElement.dataset.look==='day');
 Object.assign(tv,{stride,lit:()=>shell.farSoon?.(),mirror:()=>st.mirror(document.querySelector('#ui')),
  moved(s,was){moved(s);turn(s,was);},wear(){wear();void chrome();tv.redraw();},larger(on){if(big===on)return;big=on;st.larger(on);tv.redraw();},
  /** The page once more, with other colours or larger words. */
  redraw(){const n=app.now?.();if(!n||!st.now().page)return;const p={home:tv.home,find:tv.find,live:()=>tv.live(true),title:tv.reTitle,sports:tv.sports,movies:()=>tv.shelf('movie'),series:()=>tv.shelf('series')}[n];p?void p():turn(n,n);}});
 let up=false;new MutationObserver(()=>{const on=watching()&&!app.S.watch.classList.contains('is-idle');if(on!==up){up=on;shell.film('lift',{on});}}).observe(app.S.watch,{attributes:true,attributeFilter:['class','hidden']});
 shell.on('key',m=>rest(m.text));
}
