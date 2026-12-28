/* A television often keeps the browser that it was sold with. What that one does not know yet is told here, before anything else runs. */
(()=>{
 const put=(on,name,value)=>{if(on&&!(name in on))Object.defineProperty(on,name,{value,writable:true,configurable:true});};
 const at=function(n){n=Math.trunc(n)||0;return this[n<0?this.length+n:n];};
 for(const x of [Array,String,Object.getPrototypeOf(Int8Array)])put(x.prototype,'at',at);
 put(Array.prototype,'findLast',function(f){for(let k=this.length-1;k>=0;k--)if(f(this[k],k,this))return this[k];});
 put(Array.prototype,'toReversed',function(){return [...this].reverse();});
 put(Array.prototype,'toSorted',function(f){return [...this].sort(f);});
 put(Object,'hasOwn',(o,k)=>Object.prototype.hasOwnProperty.call(o,k));
 put(AbortSignal,'timeout',ms=>{const c=new AbortController();setTimeout(()=>{let e;try{e=new DOMException('timeout','TimeoutError');}catch{}c.abort(e);},ms);return c.signal;});
 put(AbortSignal,'any',all=>{const c=new AbortController();for(const s of all){if(s.aborted){c.abort(s.reason);break;}s.addEventListener('abort',()=>c.abort(s.reason),{once:true});}return c.signal;});
 put(URL,'canParse',(u,b)=>{try{return !!new URL(u,b);}catch{return false;}});
 put(Element.prototype,'checkVisibility',function(){return this.getClientRects().length>0;});
 if(globalThis.crypto)put(Object.getPrototypeOf(crypto),'randomUUID',function(){const b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');});
 put(globalThis,'structuredClone',x=>x===undefined?x:JSON.parse(JSON.stringify(x)));
})();
