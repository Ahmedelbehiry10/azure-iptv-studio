/* Lists that change while a finger is on them: a part that is as it was stays the very same element, so that nothing under the finger is taken away. */
/** `items` are [key, sign, make, fill?]: a part is made anew only when its sign has changed. `fill` is called for each one, new or kept. */
export function sync(box,items){
 const keys=new Set(items.map(x=>x[0])),had=new Map();for(const c of [...box.children])if(c.dataset.k!==undefined&&keys.has(c.dataset.k)&&!had.has(c.dataset.k))had.set(c.dataset.k,c);else c.remove();
 let at=box.firstElementChild;
 for(const [k,sign,make,fill] of items){
  let c=had.get(k);if(!c||c.sign!==sign){const n=make();n.dataset.k=k;n.sign=sign;if(c){if(at===c)at=n;c.replaceWith(n);}c=n;}
  if(c===at)at=at.nextElementSibling;else box.insertBefore(c,at);fill?.(c);
 }
}
/** Tells whether somebody is moving the page now, and does what waited when they have let go. */
export function hand(box){
 let down=false,moved=0,wait=null,timer=0;const free=()=>!down&&Date.now()-moved>260,see=()=>{clearTimeout(timer);if(!wait)return;if(!free())return void(timer=setTimeout(see,140));const go=wait;wait=null;go();};
 for(const e of ['touchstart','pointerdown'])box.addEventListener(e,()=>{down=true;},{passive:true});
 for(const e of ['touchend','touchcancel','pointerup'])addEventListener(e,()=>{down=false;moved=Date.now();},{passive:true});
 addEventListener('pointercancel',e=>{if(e.pointerType==='mouse')down=false;},{passive:true});box.addEventListener('scroll',()=>{moved=Date.now();},{capture:true,passive:true});
 return go=>{wait=go;see();};
}
