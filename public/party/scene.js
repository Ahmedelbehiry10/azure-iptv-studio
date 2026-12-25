/* The place in which the room sees the film. Every theme has its own: the hall with its curtain, the gallery, the gate, the hologram of the
 * workshop. A picture of the place is moved like a camera until its screen lies exactly under the film. */
const file=n=>new URL('./scenes/'+n+'.webp',import.meta.url).href;
// [width, height, x, y, width, height] : the picture, and the screen inside it.
const PLACES={
 gold:{live:['gold',1920,768,1040,110,790,444]},day:{live:['day',1920,1080,156,139,960,540]},
 grid:{live:['grid-live',1920,1080,460,150,1000,562],rest:['grid-rest',1920,1080,100,120,1000,562]},
 stark:{live:['stark-live',1920,1080,430,205,960,540],rest:['stark-rest',1920,1080,470,190,1000,562]},
 gate:{live:['gate-live',1920,1080,213,323,900,506],rest:['gate-rest',1920,1080,243,187,900,506]},
 cinema:{live:['cinema-live',1920,1080,94,173,966,589],rest:['cinema-rest',1920,1080,94,130,966,543]},
 gallery:{live:['gallery-live',1920,1080,156,224,958,540],rest:['gallery-rest',1920,1080,154,139,961,539]}};
export function place(root){
 const el=document.createElement('div');el.className='pr-scene';el.setAttribute('aria-hidden','true');el.innerHTML='<div class="cam"></div><div class="cam"></div><div class="pr-light"></div>';root.prepend(el);
 const cams=[...el.querySelectorAll('.cam')];let turn=0,shown='',box='';
 /** `film`: where the film stands on the screen of the viewer; `area`: what the place has to cover. */
 function set(look,live,film,area){
  const all=PLACES[look]||PLACES.gold,[name,w,h,x,y,sw,sh]=(live?all.live:all.rest)||all.live;
  if(shown!==name){const first=!shown;shown=name;turn^=1;cams[turn].style.setProperty('--shot',`url("${file(name)}")`);cams[turn].classList.add('is-on');cams[turn^1].classList.toggle('is-on',false);if(first)el.classList.add('is-in');box='';}
  el.dataset.look=look;const s=film.width/sw,cx=film.left+film.width/2,cy=film.top+film.height/2,gap=left=>Math.max(0,left-area.left)+Math.max(0,area.right-left-w*s);
  const plain=cx-(x+sw/2)*s,turned=cx-(w-x-sw/2)*s,flip=gap(turned)<gap(plain)-1,left=flip?turned:plain,top=cy-(y+sh/2)*s,key=[left,top,s,flip].map(v=>+Number(v).toFixed(2)).join();
  if(box!==key){box=key;const c=cams[turn].style;c.width=w*s+'px';c.height=h*s+'px';c.transform=`translate(${left}px,${top}px)`;cams[turn].classList.toggle('is-turned',flip);}
  el.style.setProperty('--lx',cx-area.left+'px');el.style.setProperty('--ly',cy-area.top+'px');el.style.setProperty('--lw',film.width+'px');
 }
 return {el,set,remove(){el.remove()}};
}
/** The colour that the film throws on the room. */
export function glow(video,tell){
 const c=document.createElement('canvas');c.width=8;c.height=5;const ctx=c.getContext('2d',{willReadFrequently:true});let off=false;
 return ()=>{
  if(off||!video?.videoWidth||document.hidden)return;
  try{
   ctx.drawImage(video,0,0,8,5);const d=ctx.getImageData(0,0,8,5).data;let r=0,g=0,b=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];}
   const n=d.length/4;tell([r/n,g/n,b/n].map(v=>Math.round(v)).join());
  }catch{off=true;tell('');}
 };
}
