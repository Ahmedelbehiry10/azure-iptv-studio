/* The head of the first page of a television, and of a phone that wears one of the eight colours: the poster of the film that is lit, the next two of its row behind it,
 * and their light over the page. The light is a picture of a few dots made large, so a change of it costs hardly anything. */
import {el} from './ui.js';
import {pic} from './library.js';
export function deck(){
 const box=el('div','posts'),glow=el('div','glow'),held=new Map();box.setAttribute('aria-hidden','true');let hung='';
 const drop=(k,c)=>{held.delete(k);c.dataset.d=c.dataset.d==='0'?'gone':'far';setTimeout(()=>c.remove(),300);};
 const card=r=>{const c=el('i','po'),src=pic(r.l,340);c.dataset.d='far';if(src){const i=new Image();i.alt='';i.decoding='async';i.onload=()=>i.decode().catch(()=>{}).then(()=>c.classList.add('is-in'));i.src=src;c.append(i);}box.append(c);return c;};
 return {box,glow,
  /** The film in front, and what stands behind it. */
  show(rows){
   const key=r=>r.k+r.i,now=new Set(rows.map(key));for(const [k,c] of [...held])if(!now.has(k))drop(k,c);
   const fresh=[];rows.forEach((r,d)=>{const k=key(r);let c=held.get(k);if(!c){c=card(r);held.set(k,c);fresh.push([c,d]);}else c.dataset.d=d;});
   if(fresh.length){void box.offsetWidth;for(const [c,d] of fresh)c.dataset.d=d;}
  },
  /** Its light comes when the eye rests on it. */
  light(r){
   const src=pic(r?.l,340);if(src===hung)return;hung=src;if(!src)return glow.replaceChildren();const i=new Image();i.onload=()=>{
    if(hung!==src)return;const of=(w,h)=>{const c=el('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];},[s,p]=of(8,5),[c,g]=of(48,27),k=Math.max(8/i.naturalWidth,5/i.naturalHeight),w=i.naturalWidth*k,h=i.naturalHeight*k;g.imageSmoothingQuality='high';
    p.drawImage(i,(8-w)/2,(5-h)*.3,w,h);g.drawImage(s,-4,-3,56,33);glow.append(c);const old=[...glow.children].slice(0,-1);setTimeout(()=>old.forEach(x=>x.remove()),420);};i.src=src;
  }};
}
