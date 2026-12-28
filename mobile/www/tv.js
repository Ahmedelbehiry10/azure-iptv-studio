/* The app on a television: one thing is always lit, and four arrows, OK and back go everywhere. The keys come from the remote of the television,
 * from the phone of the person (far.js), or from a keyboard while the app is being made. */
import {shell} from './shell.js';
import {lib} from './library.js';
import {watch,wakeKeys} from './watch.js';
import {headline,number,openTitle,openNow} from './pages.js';
import {el,button,icon,closeSheet,note} from './ui.js';
export {onTv} from './set.js';
import {onTv} from './set.js';
import {tongue} from './tongue.js';
const body=document.body,FIND='button:not(:disabled),input:not(:disabled),select,[tabindex="0"]:not(:empty)',held=new Map();
/** Where a page begins, best first. */
const FIRST={home:'.rail .begun,.rail .poster,.lead .main,.ways button',movies:'.grid .poster',series:'.grid .poster',live:'.chan.is-on .chan-go,.chan-go',sports:'.start .main,.s-sports [aria-checked=true],.s-sports .scroll button',title:'.acts .main',watch:'.keys .play',find:'.seek',join:'.s-join .link-phone,.s-join input',empty:'.start button',room:'.s-room .ask button:not(.no),.s-room .play,.s-room .main,.s-room .vote button',fill:'.s-room button'};
let app,dock,ticking=0,wish=false;
const shown=e=>e.checkVisibility({visibilityProperty:true,opacityProperty:true})&&!e.closest('[hidden]'),page=()=>app.S[app.now()==='fill'?'room':app.now()];
/** What the arrows may reach now: a sheet that is open, the assistant, or the page. */
function scope(){const s=document.querySelector('.back.is-on .sheet');if(s)return s;const v=document.querySelector('.view');if(v)return v;const m=document.querySelector('.mind.is-on:not(.is-small)');return m||page();}
const all=root=>[...root.querySelectorAll(FIND)].filter(e=>shown(e)||e.type==='range'&&shown(e.parentNode)),lit=()=>{const a=document.activeElement;return a&&a!==body&&!a.matches('.sheet')&&a.isConnected&&(shown(a)||a.type==='range'&&shown(a.parentNode))?a:null;};
const name=e=>(e.getAttribute('aria-label')||e.textContent||e.placeholder||'').trim();

/* ---- the light goes from one thing to the next ---- */
let brought=0;
/** Puts a row where the card that is lit stands in the middle. The row is moved as one picture, so the page has nothing to draw on the way. */
function shift(row,card,soft){
 const w=row.clientWidth,last=row.lastElementChild,pad=14,mid=w/2-card.offsetLeft-card.offsetWidth/2,x=rtl()?Math.max(0,Math.min(mid,pad-last.offsetLeft)):Math.min(0,Math.max(mid,w-pad-last.offsetLeft-last.offsetWidth));
 row.style.transitionDuration=soft?'':'0s';row.style.translate=Math.round(x)+'px';
}
const following=what=>what?.rolling?.playState==='running'?parseFloat(getComputedStyle(what).translate.split(' ')[1])||0:0;
/** Goes down a page at once, and lets what is on it follow as one picture. */
function roll(s,top,soft){
 const what=s.querySelector(':scope>:is(.stack,.grid,.chans)');if(!what)return s.scrollTo({top,behavior:soft?'smooth':'auto'});
 if(!soft){what.rolling?.cancel();s.scrollTop=top;return;}
 const rest=following(what),was=s.scrollTop;s.scrollTop=top;const d=s.scrollTop-was+rest;what.rolling?.cancel();
 if(soft&&d&&!matchMedia('(prefers-reduced-motion:reduce)').matches)what.rolling=what.animate([{translate:`0 ${d}px`},{translate:'0 0'}],{duration:210,easing:'cubic-bezier(.2,.75,.25,1)'});
}
/** A page of rows of one height goes on by whole rows, so none of them is ever cut by the edge of the screen. */
function whole(s,e,soft){
 const box=e.closest('.grid,.chans');let c=e;while(c.parentNode!==box)c=c.parentNode;
 const pitch=box.pitch||62,at=c.at??[...box.children].indexOf(c),n=box.shows||=Math.max(1,Math.floor((s.clientHeight-box.offsetTop+pitch-c.offsetHeight)/pitch)),now=Math.round(s.scrollTop/pitch),to=at<now?at:at>=now+n?at-n+1:now;
 if(Math.abs(to*pitch-s.scrollTop)>1){roll(s,to*pitch,soft);box.draw?.();}
}
function bring(e){
 // While an arrow is held down the page keeps up with it, and glides again after.
 const t=performance.now(),soft=t-brought>170,behavior=soft?'smooth':'auto';brought=t;
 const row=e.closest('.reel,.chips,.faces,.dock');if(row?.matches('.reel')){let card=e;while(card.parentNode!==row)card=card.parentNode;shift(row,card,soft);}else if(row&&row!==dock){const r=e.getBoundingClientRect(),b=row.getBoundingClientRect(),d=(r.left+r.right-b.left-b.right)/2;row.scrollBy({left:d,behavior});}
 const s=e.closest('.scroll,.list,.sheet,.finds,.cats');if(!s||s===row)return;const rail=e.closest('.rail');
 if(rail&&app.now()==='home')return roll(s,(rail.closest('.stack')?.offsetTop||0)+rail.offsetTop-14,soft);
 if(['movies','series'].includes(app.now())&&e.closest('.grid')||app.now()==='live'&&e.closest('.chans'))return whole(s,e,soft);
 if(app.now()==='title'&&e.closest('.acts'))return roll(s,0,soft);
 const on=following(s.querySelector(':scope>:is(.stack,.grid,.chans)')),q=e.getBoundingClientRect(),r={top:q.top-on,bottom:q.bottom-on,height:q.height},b=s.getBoundingClientRect(),top=e.closest('.sheet')?70:90,low=60;let d=0;
 if(r.height>b.height*.6)d=r.top-b.top-top;else if(r.top<b.top+top)d=r.top-b.top-b.height*.32;else if(r.bottom>b.bottom-low)d=r.bottom-b.bottom+b.height*.3;if(d)roll(s,s.scrollTop+d,soft);
}
export function light(e){if(!e)return false;e.focus({preventScroll:true});if(document.activeElement!==e)return false;bring(e);if(!e.closest('.dock,.sheet,.mind'))held.set(app.now(),{e,cls:e.className,name:name(e)});if(e.row)headline(e.row,e);shell.farSoon?.();if(!dock.contains(e))wish=false;return true;}
/** The place where the person was on this page, or where it begins. */
function start(){
 const root=scope();if(root!==page()){const c=all(root),on=c.find(e=>e.getAttribute('aria-checked')==='true'||e.getAttribute('aria-current')==='true');return light(on||c.find(e=>!e.closest('header'))||c[0]);}
 if(app.now()==='watch'&&!app.S.watch.classList.contains('has-error')){const e=held.get('watch')?.e;return !app.S.watch.classList.contains('is-idle')&&light(e?.isConnected?e:app.S.watch.querySelector('.keys .play'));}
 const h=held.get(app.now());if(h){if(h.e.isConnected&&shown(h.e)&&root.contains(h.e))return light(h.e);const same=all(root).find(e=>name(e)===h.name&&e.className===h.cls);if(same)return light(same);}
 for(const q of (FIRST[app.now()]||'').split(',').filter(Boolean)){const e=[...root.querySelectorAll(q)].find(e=>shown(e)&&!e.disabled);if(e)return light(e);}
 const c=all(root);return light(c.find(e=>!e.closest('.bar'))||c[0])||(dock.classList.contains('is-on')&&light(dock.querySelector('[aria-current]')||dock.querySelector('button'))&&/* A page that is still empty: the light goes in as soon as there is something. */(wish=true));
}
const rtl=()=>document.documentElement.dir==='rtl',toRail=dir=>dir===(rtl()?'right':'left');
function go(dir){
 const now=lit(),root=scope();if(now?.matches('.mind-card')&&(dir==='left'||dir==='right'))return light(app.turnCards(dir==='left'?1:-1));if(now?.matches('.mind-card')&&dir==='down')return light(document.querySelector('.mind-acts .round'));if(!now||!root.contains(now)&&!(root===page()&&dock.contains(now)))return start();
 const flat=dir==='left'||dir==='right',on=dir==='right'||dir==='down'?1:-1;
 // The rail beside the page goes up and down. The search, the assistant and the hour stand on top: down leads from them into the page, and the end of them into the rail.
 if(dock.contains(now)){
  const top=now.closest('.tops'),b=[...dock.querySelectorAll('button')].filter(e=>shown(e)&&!!e.closest('.tops')===!!top),k=b.indexOf(now);
  if(!top)return flat?!toRail(dir)&&start():light(b[k+on])||on<0&&light(dock.querySelector('.tops button'));
  if(!flat)return on>0&&start();return light(b[k+(on>0===rtl()?-1:1)])||toRail(dir)&&light(here());}
 // The rows of the first page are gone through in their order, however far one of them has been pushed.
 const rail=now.closest('.rail');
 if(rail&&!flat){const rows=[...rail.closest('.scroll').querySelectorAll('.rail')].filter(shown),x=now.getBoundingClientRect(),to=rows[rows.indexOf(rail)+on];
  if(to){const cards=[...to.querySelectorAll('.reel button')],mid=(x.left+x.right)/2,near=cards.map(c=>{const r=c.getBoundingClientRect();return [Math.abs((r.left+r.right)/2-mid),c];}).sort((a,b)=>a[0]-b[0])[0];if(near)return light(to.last?.isConnected?to.last:near[1]);}
  else if(on>0)return false;}
 // In a row or a grid of cards the neighbour is known by its place, and nothing else has to be measured.
 const wall=now.parentNode.beside;if(wall){const to=wall(now,flat?0:on,flat?on>0===rtl()?-1:1:0);if(to&&to!==now)return light(to);}
 const line=!flat&&now.parentNode.closest('.chan');if(line){const to=(on>0?line.nextElementSibling:line.previousElementSibling)?.querySelector('.chan-go');if(to)return light(to);}
 const cards=wall?null:now.closest('.reel,.grid');
 if(cards&&now.parentNode===cards){
  const l=[...cards.children].filter(e=>e.matches('button')),k=l.indexOf(now),grid=cards.matches('.grid'),y=now.offsetTop,to=flat?l[k+(on>0===rtl()?-1:1)]:null;
  if(to&&(!grid||to.offsetTop===y))return light(to);
  if(grid&&!flat){let n=l.findIndex(e=>e.offsetTop!==l[0].offsetTop);if(n>0){const last=l.length-1,at=k+on*n;if(l[at])return light(l[at]);if(on>0&&Math.floor(k/n)<Math.floor(last/n))return light(l[last]);}}
 }
 const a=now.getBoundingClientRect(),W=innerWidth;let best=null,least=Infinity;
 for(const e of all(root)){
  if(e===now||e.matches('.mind-card:not(.is-lit)'))continue;const r=e.getBoundingClientRect();if(!r.width)continue;let far,off;
  if(flat){far=on>0?r.left-a.right:a.left-r.right;if(on>0?r.left+r.right<=a.left+a.right+4:r.left+r.right>=a.left+a.right-4)continue;off=Math.max(0,r.top-a.bottom,a.top-r.bottom);const both=Math.min(r.bottom,a.bottom)-Math.max(r.top,a.top);if(both<Math.min(r.height,a.height)*.3)off+=60;if(off>=60&&(now.closest('.reel,.chips,.grid,.keys,.s-watch')||e.closest('.chips,.reel')))continue;}
  else{if(r.right<0||r.left>W)continue;far=on>0?r.top-a.bottom:a.top-r.bottom;if(on>0?r.top+r.bottom<=a.top+a.bottom+6:r.top+r.bottom>=a.top+a.bottom-6)continue;if(far<-Math.min(r.height,a.height)*.5)continue;off=Math.max(0,r.left-a.right,a.left-r.right);}
  const score=Math.max(0,far)+off*(flat?4:.6)+Math.abs((r.left+r.right-a.left-a.right)/2)*(flat?0:.08);if(score<least){least=score;best=e;}
 }
 if(rail)rail.last=now;if(best)return light(best);
 if(root===page()&&dock.classList.contains('is-on')){if(flat&&toRail(dir))return light(here());if(dir==='up')return light(dock.querySelector('.tops button'));}return false;
}
/** The sign of the page that is open, on the rail. */
const here=()=>dock.querySelector(':scope>[aria-current]')||dock.querySelector(':scope>button');

/* ---- the keys while a film fills the screen ---- */
let pushed=0,pushAt=0;
/** Held down, the arrow goes faster through the film. */
const stride=()=>{const t=Date.now();pushed=t-pushAt<400?pushed+1:0;pushAt=t;return pushed>30?120:pushed>14?60:pushed>5?30:10;};
function film(k){
 const s=app.S.watch,idle=s.classList.contains('is-idle'),live=watch.live;if(s.classList.contains('has-error')||document.querySelector('.back.is-on'))return false;
 if(watch.loud){if(k==='up'||k==='down'){void watch.louder(k==='up'?.05:-.05);return true;}if(k==='left'||k==='right')watch.quiet();}
 if(idle){if(k==='left'||k==='right'){if(live){wakeKeys();start();}else{watch.jump((k==='right'?1:-1)*stride());wakeKeys();}return true;}if(live&&(k==='up'||k==='down')){void watch.act(k==='up'?'next_channel':'previous_channel');return true;}
  if(k==='ok'){if(!live)watch.toggle();wakeKeys();light(s.querySelector('.keys .play'));return true;}if(k==='up'||k==='down'){wakeKeys();light(s.querySelector('.keys .play'));return true;}return false;}
 wakeKeys();const at=lit();if((k==='left'||k==='right')&&at?.type==='range'){watch.jump((k==='right'?1:-1)*stride());return true;}if(k==='ok'&&at?.type==='range'){watch.toggle();return true;}
 // Two rows: the line of the film, and the bar of keys under it.
 if((k==='up'||k==='down')&&at&&s.contains(at)){const line=s.querySelector('.track input');if(k==='up'&&at!==line&&!live)light(line);else if(k==='down'&&at===line)light(s.querySelector('.keys .play'));return true;}return false;
}
/* A number that is typed is a channel. */
const typed=el('div','typed');typed.hidden=true;let digits='',dialling;
function digit(d){if(!['live','watch'].includes(app.now())||app.now()==='watch'&&!watch.live)return;digits=(digits+d).slice(-5);typed.textContent=digits;typed.hidden=false;clearTimeout(dialling);dialling=setTimeout(()=>{const n=+digits;digits='';typed.hidden=true;if(!number(n))note(`لا توجد قناة برقم ${n} هنا`);},1300);}

/** An arrow that is held goes on only after the last step has been drawn. On a slow box the steps would otherwise wait for one another, and the page would stand and then jump. A key that is pressed anew always counts. */
let drawing=false;
function hold(k){
 if(drawing&&app.now()!=='watch')return;drawing=true;const on=()=>{clearTimeout(late);drawing=false;},late=setTimeout(on,400);requestAnimationFrame(()=>setTimeout(on));press(k);
}
/** One key, wherever it was pressed. */
export function press(k){
 if(k.endsWith('+'))return hold(k.slice(0,-1));
 wish&&=k==='ok';if(/^\d$/.test(k))return digit(k);body.classList.remove('is-resting');clearTimeout(ticking);
 if(k==='play'||k==='pause'||k==='toggle')return void(watch.on?watch.toggle():app.S.room&&['room','fill'].includes(app.now())&&app.S.room.querySelector('.play')?.click());
 if(k==='forward'||k==='rewind')return void(watch.on&&!watch.live&&(watch.jump((k==='forward'?1:-1)*stride()),wakeKeys()));if(k==='next'||k==='previous')return void watch.act(k);if(k==='channel_up'||k==='channel_down')return void watch.act(k==='channel_up'?'next_channel':'previous_channel');
 if(k==='home')return void(app.now()==='watch'&&watch.leave(),app.home());if(k==='menu')return void(dock.classList.contains('is-on')&&light(dock.querySelector('[aria-current]')||dock.querySelector('button')));
 if(k==='back'&&watch.loud)return void watch.quiet();
 if(k==='back'){if(app.now()==='watch'&&!document.querySelector('.back.is-on')&&watch.playing&&!app.S.watch.classList.contains('is-idle')&&!app.S.watch.classList.contains('has-error')){app.S.watch.classList.add('is-idle');return;}return void app.back();}
 if(app.now()==='watch'&&film(k))return;
 if(k==='ok'){const e=lit();if(!e||!scope().contains(e)&&!dock.contains(e))return void start();if(e.matches('input:not([type=range])')){e.focus();return void shell.typeHere?.();}return void e.click();}
 if(k==='hold'){const e=lit();e?.onpointerdown?.(new PointerEvent('pointerdown'));return;}
 if(['up','down','left','right'].includes(k)){const e=lit();if(e?.matches('input:not([type=range])')&&(k==='left'||k==='right')&&e.value)return;go(k);}
}
/** Words from the phone go into the line that is lit, or start a search. */
export function write(text,done){
 let i=lit();if(!i?.matches?.('input:not([type=range])')){app.go('find');i=app.S.find.querySelector('.seek');}if(!i)return;i.focus({preventScroll:true});i.value=String(text).slice(0,2000);i.dispatchEvent(new Event('input',{bubbles:true}));if(done){if(i.form?.requestSubmit)i.form.requestSubmit();else i.blur();if(app.now()==='find')setTimeout(()=>light(app.S.find.querySelector('.scroll button')),500);}
}
/** What is lit and what stands beside it, for the phone. */
export function around(){
 const e=lit(),row=e?.row,box=e?.closest('.reel,.grid'),near=row&&box?[...box.children].filter(c=>c.row):[],k=near.indexOf(e),from=Math.max(0,k-4);
 const open=!row&&app.now()==='title'&&openNow();if(open)return {name:e?name(e).slice(0,80):'',field:false,row:{t:open.t,l:open.l||'',k:open.k},at:0,row_of:[{t:open.t,l:open.l||''}]};
 return {name:e?name(e).slice(0,80):'',field:!!e?.matches('input:not([type=range])'),row:row?{t:row.t,l:row.l||'',k:row.k}:null,at:k-from,row_of:near.slice(from,k+6).map(c=>({t:c.row.t,l:c.row.l||''}))};
}

export function television(x){
 app=x;dock=document.querySelector('.dock');body.append(typed);
 const label=(k,i,t,go)=>{const b=button('',t,'',go);b.dataset.k=k;b.innerHTML=icon(i)+`<b>${t}</b>`;return b;};
 // The light goes into the page that was chosen on the rail.
 dock.addEventListener('click',()=>{wish=true;setTimeout(()=>wish&&start(),90);});
 // The pages stand on the rail. On top, as on the first screen of the television: the search, the assistant beside it, and the hour.
 const mindKey=label('mind','spark','المساعد',()=>app.ask()),clock=el('time','dock-time'),hour=el('b'),day=el('small'),tops=el('div','tops');mindKey.innerHTML='<i class="ball"></i><b>المساعد</b>';clock.append(hour,day);
 tops.append(app.logo(),label('find','find','بحث',()=>app.go('find')),mindKey,clock);dock.append(label('mine','heart','قوائمي',()=>app.go('lists')),label('me','gear','مركز التحكم',()=>app.go('me')),tops);
 const tick=()=>{const t=Date.now(),h=new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit'}).format(t).replace(/\s?[AP]M/i,''),d=new Intl.DateTimeFormat(tongue.now==='ar'?'ar-EG-u-nu-latn':tongue.place,{weekday:'long',day:'numeric',month:'long'}).format(t).replace('،','');if(hour.textContent!==h)hour.textContent=h;if(day.textContent!==d)day.textContent=d;};tick();setInterval(tick,5000);
 // The light never goes out: when a page is drawn anew, it comes back to where it was.
 let due=0;const back=(tries=20)=>{clearTimeout(due);due=setTimeout(()=>{const e=lit(),r=scope();if(!e||!(r.contains(e)||r===page()&&dock.contains(e))||wish&&dock.contains(e))start();/* A page that is still fading in has nothing to light yet. */if(wish&&tries&&dock.contains(document.activeElement))back(tries-1);},tries===20?60:180);};new MutationObserver(()=>back()).observe(body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-s','class','hidden']});
 let up=false;new MutationObserver(()=>{const on=app.now()==='watch'&&!app.S.watch.classList.contains('is-idle');if(on!==up){up=on;shell.film('lift',{on});}}).observe(app.S.watch,{attributes:true,attributeFilter:['class','hidden']});
 shell.on('key',m=>press(m.text));
 const KEYS={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'ok',Escape:'back',Backspace:'back',' ':'toggle',Home:'home',ContextMenu:'menu',PageUp:'channel_up',PageDown:'channel_down'};
 addEventListener('keydown',e=>{const k=/^\d$/.test(e.key)?e.key:KEYS[e.key],field=document.activeElement?.matches?.('input:not([type=range])');if(!k||field&&!/^Arrow(?:Up|Down)$|^Escape$|^Enter$/.test(e.key))return;if(shell.native&&!shell.dev)return void(!field&&e.preventDefault());if(field&&e.key==='Enter')return;e.preventDefault();press(e.repeat&&/^Arrow/.test(e.key)?k+'+':k);},true);
 back();
}
