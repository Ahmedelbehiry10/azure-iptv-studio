/* The sound and the light of a film, in one tall glass that fills from below. */
import {el,icon} from './ui.js';
import {onTv} from './set.js';
export const signOf=(kind,v)=>kind==='light'?'light':v===0?'muted':v!==null&&v<.4?'soft':'sound';
/** `move(v)` is asked for when a finger sets the sound on the glass itself. `stay` is how long it stands after the last change. */
export function tall(host,{move,stay=2000}){
 const box=el('div','tall g'),fill=el('u'),say=el('b'),sign=el('i'),hint=el('small');box.append(fill,say,sign);host.append(box,hint);hint.className='tall-hint';let key=null,on=false,hush,finger=false;
 const rest=()=>{clearTimeout(hush);hush=setTimeout(()=>finger?rest():it.close(),stay);};
 const it={
  get open(){return on&&!!key;},
  /** Over its key when it was called from there, otherwise at the side where the finger moves. */
  show(kind,v,at=on?key:null,line=null,words=''){
   key=at;on=true;const name=signOf(kind,v),n=Math.round(v*100);fill.style.translate=`0 ${100-v*100}%`;say.textContent=n+'%';if(sign.dataset.n!==name){sign.dataset.n=name;sign.innerHTML=icon(name);}
   box.classList.toggle('is-high',v>.86);box.classList.toggle('is-low',v<.17);box.classList.toggle('is-key',!!key);box.classList.toggle('is-light',!key&&kind==='light');
   if(key){const o=host.getBoundingClientRect(),k=key.getBoundingClientRect(),l=line?.getBoundingClientRect(),top=l?.height?Math.min(l.top,k.top):k.top,x=k.left+k.width/2-o.left;box.style.left=x+'px';box.style.top=top-o.top-12+'px';hint.style.left=x+36+'px';hint.style.top=top-o.top-30+'px';hint.classList.toggle('is-end',x>o.width/2);if(x>o.width/2){hint.style.left='auto';hint.style.right=o.width-x+36+'px';}}else box.style.left=box.style.top='';
   hint.textContent=words;hint.hidden=!words;box.classList.add('is-on');document.body.classList.add('is-tall');rest();
  },
  close(){clearTimeout(hush);on=false;box.classList.remove('is-on');hint.hidden=true;document.body.classList.remove('is-tall');}
 };
 const set=e=>{const r=box.getBoundingClientRect();move(Math.max(0,Math.min(1,(r.bottom-e.clientY)/r.height)));};
 box.onpointerdown=e=>{if(!key)return;finger=true;box.setPointerCapture(e.pointerId);set(e);};box.onpointermove=e=>{if(finger)set(e);};box.onpointerup=box.onpointercancel=()=>{finger=false;};hint.hidden=true;return it;
}
/** The key beside the playlist: a touch opens the glass, a long one takes the sound away and gives it back. */
export function longPress(key,go,long){let t,was=false;key.onpointerdown=()=>{was=false;clearTimeout(t);t=setTimeout(()=>{/* The key of a remote is not lifted from the glass, so no press has to be left out after it. */was=!onTv;long();},480);};key.onpointerup=key.onpointercancel=key.onpointerleave=()=>clearTimeout(t);key.oncontextmenu=e=>e.preventDefault();key.onclick=()=>{clearTimeout(t);if(was)was=false;else go();};}
