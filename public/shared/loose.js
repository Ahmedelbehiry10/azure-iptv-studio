/* Two small things of the assistant: a button that goes where the finger puts it, and the part of an answer that is on the screen. */
const EDGE=8,within=(v,a,b)=>Math.max(a,Math.min(b,v));
/** The place is kept as a share of the screen, so that it holds when the phone is turned.
 * With `box`, the button takes along what it stands in, and the words in there open to the side that has room. */
export function loose(b,name,box=b){
 let spot=null,hold=null,dragged=false;try{const s=JSON.parse(localStorage.getItem(name));if(s&&[s.x,s.y].every(n=>n>=0&&n<=1))spot=s;}catch{}
 const inset=k=>parseFloat(getComputedStyle(b).getPropertyValue(k))||0,room=()=>{const top=EDGE+inset('scroll-padding-top'),low=EDGE+inset('scroll-padding-bottom');return {x:innerWidth-(b.offsetWidth||60)-2*EDGE,y:innerHeight-(b.offsetHeight||60)-top-low,top};};
 const put=()=>{if(!spot)return;const r=room();box.style.inset='auto';if(box===b){b.style.left=Math.round(EDGE+spot.x*r.x)+'px';b.style.top=Math.round(r.top+spot.y*r.y)+'px';return;}
  const right=spot.x>.5;box.classList.toggle('is-right',right);box.style[right?'right':'left']=Math.round(EDGE+(right?1-spot.x:spot.x)*r.x)+'px';box.style.top=Math.round(r.top+spot.y*r.y+(b.offsetHeight||60)/2)+'px';box.style.translate='0 -50%';};
 b.onpointerdown=e=>{if(e.button)return;const r=b.getBoundingClientRect();hold={id:e.pointerId,x:e.clientX,y:e.clientY,dx:e.clientX-r.left-(r.width-b.offsetWidth)/2,dy:e.clientY-r.top-(r.height-b.offsetHeight)/2};dragged=false;b.setPointerCapture?.(e.pointerId);};
 b.onpointermove=e=>{if(hold?.id!==e.pointerId)return;if(!dragged&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)<9)return;dragged=true;b.classList.add('is-held');const r=room();spot={x:within((e.clientX-hold.dx-EDGE)/r.x,0,1),y:within((e.clientY-hold.dy-r.top)/r.y,0,1)};put();};
 b.onpointerup=b.onpointercancel=e=>{if(hold?.id!==e.pointerId)return;hold=null;b.classList.remove('is-held');if(dragged){try{localStorage.setItem(name,JSON.stringify(spot));}catch{}setTimeout(()=>{dragged=false;},60);}};
 b.addEventListener('click',e=>{if(dragged){e.stopImmediatePropagation();e.preventDefault();}},true);
 addEventListener('resize',put);put();
}
/** The sentence that is being said, in pieces short enough to be read at once. The pieces are cut from its beginning, so they stay the same while it grows. */
export function partAt(words,to,most=84){
 const text=String(words),ends=[...text.matchAll(/[.!؟?…]+(?=\s|$)|[.!؟?](?=[^\s.!؟?\d…])|\n+/g)].map(m=>m.index+m[0].length);let from=0;for(const e of ends)if(e<=to&&text.slice(e).trim())from=e;
 while(/\s/.test(text[from]||''))from++;const stop=ends.find(e=>e>Math.max(to,from))??text.length;
 for(;;){if(stop-from<=most*1.25)return {text:text.slice(from,stop).trimEnd(),from};let k=text.lastIndexOf(' ',from+most);if(k<=from)k=from+most;if(to<k)return {text:text.slice(from,k),from};from=k;while(text[from]===' ')from++;}
}
