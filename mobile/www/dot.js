/* The assistant while it is not called, and while it listens over a film: one dot. The finger puts it anywhere. Pushed against a side of the screen it goes into it
 * and leaves a thin line there, and pulled from that line it comes back. It keeps one place for the pages and one for the film. */
import {el,button} from './ui.js';
import {lens} from './lens.js';
import {shell} from './shell.js';
const EDGE=8,SIZE=58,PLACES={page:'infinity.summon',film:'infinity.summon-film'},within=(v,a,b)=>Math.max(a,Math.min(b,v));
const read=name=>{try{const s=JSON.parse(localStorage.getItem(name));return s&&[s.x,s.y].every(n=>n>=0&&n<=1)?{x:s.x,y:s.y,away:['l','r'].includes(s.away)?s.away:''}:null;}catch{return null;}};
/** Where a hand lets go of it: `x` runs beyond both ends of the room when it was pushed past them, and a quick push counts further than it went. */
export function letGo(x,speed,room,most=14){const to=x+within(speed,-3,3)*90;return x<-most||to<-most*2.5?'l':x>room+most||to>room+most*2.5?'r':'';}
export function dot({tap,hold}){
 const b=button('summon','استدعاء المساعد','',()=>tap()),canvas=el('canvas'),edge=button('dot-edge','إظهار المساعد','',()=>back()),said=el('div','dot-said'),ball=lens(canvas,300),spots={page:read(PLACES.page),film:read(PLACES.film)};
 b.setAttribute('aria-label','استدعاء المساعد');edge.setAttribute('aria-label','إظهار المساعد');b.textContent=edge.textContent='';canvas.setAttribute('aria-hidden','true');b.append(canvas);edge.append(el('i'));
 let where='page',on=false,live=false,low=0,high=0,grip=null,moved=false,still=0,breath=0,press=0,at={x:0,y:0};
 const inset=k=>parseFloat(getComputedStyle(b).getPropertyValue(k))||0,room=()=>{const l=EDGE+inset('scroll-padding-left'),r=EDGE+inset('scroll-padding-right'),t=EDGE+inset('scroll-padding-top')+high,d=EDGE+inset('scroll-padding-bottom')+low;return {l,t,w:Math.max(1,innerWidth-SIZE-l-r),h:Math.max(1,innerHeight-SIZE-t-d)};};
 const spot=()=>spots[where]||{x:0,y:where==='film'?.24:high?0:1,away:''},keep=()=>{try{localStorage.setItem(PLACES[where],JSON.stringify(spots[where]));}catch{}};
 function draw(x,y){at={x,y};b.style.translate=`${Math.round(x)}px ${Math.round(y)}px`;const right=x+SIZE/2>innerWidth/2;said.classList.toggle('is-right',right);said.style.setProperty('--x',Math.round(right?innerWidth-x+4:x+SIZE+4)+'px');said.style.top=Math.round(y+SIZE/2)+'px';}
 function put(){
  if(grip)return;const s=spot(),r=room(),y=r.t+s.y*r.h;b.classList.toggle('is-away',!!s.away);edge.classList.toggle('is-on',on&&!!s.away);edge.classList.toggle('is-right',s.away==='r');edge.style.top=Math.round(y+SIZE/2)+'px';b.inert=!!s.away;edge.inert=!on||!s.away;
  if(!s.away)draw(r.l+s.x*r.w,y);else{draw(s.away==='l'?-SIZE*1.3:innerWidth+SIZE*.3,y);said.style.setProperty('--x','20px');said.classList.toggle('is-right',s.away==='r');}reach();
 }
 /** At the side of the screen Android takes a finger that moves inwards for "back". Where the dot or its line stands, the finger is meant for them. */
 function reach(){const s=spot();if(!on)return shell.edge();const y=s.away?parseFloat(edge.style.top)-56:at.y-8;shell.edge({x:s.away==='r'?innerWidth-40:s.away?0:at.x-24,y,w:s.away?40:SIZE+48,h:s.away?112:SIZE+16});}
 /** Left alone over a film it grows small and dim. */
 function rest(){clearTimeout(still);b.classList.remove('is-rest');edge.classList.remove('is-rest');if(on&&!live&&!grip)still=setTimeout(()=>{b.classList.add('is-rest');edge.classList.add('is-rest');},where==='film'?2600:9000);}
 const breathe=()=>{clearTimeout(breath);if(!on)return;breath=setTimeout(()=>{if(!live&&!document.hidden&&!spot().away)ball.pass();breathe();},14000);};
 function away(side){spots[where]={...spot(),away:side};keep();b.classList.add('is-gliding');put();rest();}
 function back(){const s=spot();if(!s.away)return;spots[where]={x:s.away==='r'?1:0,y:s.y,away:''};keep();b.classList.add('is-gliding');put();ball.pass();rest();}
 const down=(e,from)=>{if(e.button)return;moved=false;b.classList.remove('is-gliding');grip={id:e.pointerId,x:e.clientX,y:e.clientY,from,dx:from===b?e.clientX-at.x:SIZE/2,dy:from===b?e.clientY-at.y:SIZE/2,last:[[e.timeStamp,e.clientX]]};from.setPointerCapture?.(e.pointerId);clearTimeout(press);if(from===b)press=setTimeout(()=>{if(!grip||moved)return;moved=true;grip=null;b.classList.remove('is-held');hold();},520);rest();ball.pass();};
 const move=e=>{
  if(grip?.id!==e.pointerId)return;if(!moved){if(Math.hypot(e.clientX-grip.x,e.clientY-grip.y)<9)return;moved=true;clearTimeout(press);b.classList.add('is-held');b.classList.remove('is-away');edge.classList.remove('is-on');}
  grip.last.push([e.timeStamp,e.clientX]);if(grip.last.length>5)grip.last.shift();const r=room(),x=e.clientX-grip.dx,y=within(e.clientY-grip.dy,r.t,r.t+r.h);draw(within(x,-SIZE*.6,innerWidth-SIZE*.4),y);
  // It yields a little as it is pressed against the side.
  const over=Math.max(0,r.l-x,x-r.l-r.w);b.style.setProperty('--thin',String(1-Math.min(.34,over/120)));
 };
 const up=e=>{
  if(grip?.id!==e.pointerId)return;clearTimeout(press);const g=grip;grip=null;b.classList.remove('is-held');b.style.removeProperty('--thin');if(!moved){rest();return;}
  const r=room(),x=e.type==='pointercancel'?at.x:e.clientX-g.dx,[t0,x0]=g.last[0],[t1,x1]=g.last.at(-1),speed=t1>t0?(x1-x0)/(t1-t0):0,side=e.type==='pointercancel'?'':letGo(x-r.l,speed,r.w);
  spots[where]={x:within((at.x-r.l)/r.w,0,1),y:within((at.y-r.t)/r.h,0,1),away:''};b.classList.add('is-gliding');if(side)away(side);else{keep();put();rest();}setTimeout(()=>{moved=false;},60);
 };
 for(const x of [b,edge]){x.onpointerdown=e=>down(e,x);x.onpointermove=move;x.onpointerup=x.onpointercancel=up;x.addEventListener('click',e=>{if(moved){e.stopImmediatePropagation();e.preventDefault();}},true);x.oncontextmenu=e=>e.preventDefault();}
 // A keyboard and a screen reader have no long press.
 b.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.shiftKey){e.preventDefault();hold();}});
 addEventListener('resize',()=>{b.classList.remove('is-gliding');put();});document.body.append(b,edge,said);
 // It wears whatever the app wears, from the moment that this changes.
 const dress=()=>ball.look(document.documentElement.dataset.look,where==='film');new MutationObserver(dress).observe(document.documentElement,{attributes:true,attributeFilter:['data-look','data-tone']});dress();
 return {said,ball,get place(){return {where,...spot(),...at};},
  /** `film`: over a film. `low` and `high`: what of the screen belongs to the bars of the page. `busy`: it listens, thinks or speaks. */
  set(now){const was=on,film=where;on=now.on;live=now.live;where=now.film?'film':'page';low=now.low||0;high=now.high||0;if(film!==where){b.classList.remove('is-gliding');dress();}edge.classList.toggle('is-film',where==='film');b.classList.toggle('is-on',on);b.classList.toggle('is-film',where==='film');said.classList.toggle('is-film',where==='film');for(const x of [b,edge])x.classList.toggle('is-live',live);
   b.setAttribute('aria-label',live?'إيقاف المساعد':'استدعاء المساعد');put();live?ball.on():ball.off();if(on&&(!was||film!==where))ball.pass();rest();breathe();},
  aside(yes){b.classList.toggle('is-aside',yes);}};
}
