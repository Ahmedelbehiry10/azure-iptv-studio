/* A page of the open internet. The shell asks for it, and only at the few places that it knows. */
/** Wikipedia and its sisters ask for few questions at once, and say how long to wait when there were too many. */
const lines=new Map(),nap=ms=>new Promise(ok=>setTimeout(ok,ms)),house=h=>/wiki(?:pedia|data)\.org$/.test(h)?'wiki':h;
async function turn(key,most,go){const l=lines.get(key)||{n:0,wait:[]};lines.set(key,l);if(l.n>=most)await new Promise(ok=>l.wait.push(ok));else l.n++;try{return await go();}finally{const next=l.wait.shift();if(next)next();else l.n--;}}
/** The time that the asker gives counts from when the question goes out, and not while it stands in the line. */
export async function net(url){
 const h=house(new URL(url).host);
 return turn(h,h==='wiki'?2:4,async()=>{for(let k=0;;k++){const r=await one(url,{signal:AbortSignal.timeout(15000)});if(![429,503].includes(r.status)||k>1||h!=='wiki')return r;await r.body?.cancel().catch(()=>{});await nap(Math.min(8,Number(r.headers.get('retry-after'))||2*(k+1))*1000);}});
}
async function one(url,{signal}={}){
 const r=await fetch('net?u='+encodeURIComponent(url),{signal});if(!r.ok||!r.body)throw TypeError('line');
 const from=r.body.getReader(),parts=[];let head=null,rest=null;
 while(!head){const {done,value}=await from.read();if(done)throw TypeError('line');const k=value.indexOf(10);if(k<0){parts.push(...value);continue;}head=JSON.parse(new TextDecoder().decode(new Uint8Array([...parts,...value.subarray(0,k)])));rest=value.subarray(k+1);}
 if(head.status<200||head.status>599)throw TypeError('line');
 return new Response([204,205,304].includes(head.status)?null:new ReadableStream({start(c){if(rest.length)c.enqueue(rest);},async pull(c){const {done,value}=await from.read();if(done)c.close();else c.enqueue(value);},cancel:e=>from.cancel(e)}),{status:head.status,headers:head.wait?{'retry-after':String(head.wait)}:{}});
}
