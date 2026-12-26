// Cloudflare: one Durable Object keeps the room, the SFU carries the film, and the pages of the guests come from this repository.
import {cloudRoom} from './room.js';
// The last three are this program itself: reading them puts them in KV, from where an update can be sent without a computer.
const PAGES={'/':'cloud/guest.html','/guest.js':'cloud/guest.js','/w':'cloud/watch.html','/watch.js':'cloud/watch.js','/_/worker.js':'cloud/worker.js','/_/room.js':'cloud/room.js','/_/social.js':'public/party/social.js'},FILES=/^\/(?:(?:lounge|media|voice|mic|gate|scene|map|world|wire|rtc)\.js|lounge\.css|alexandria(?:-ar)?\.woff2|scenes\/[a-z-]+\.webp)$/;
const TYPES={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',woff2:'font/woff2',webp:'image/webp'},memory=new Map();
/** A file of the guest page, of the one commit that SOURCE names. It is kept here after the first time. */
async function page(path,env){
 const name=PAGES[path]||(FILES.test(path)?'public/party'+path:'');if(!name)return new Response('',{status:404});
 const id=env.SOURCE+'/'+name;let body=memory.get(id)||await env.PAGES.get(id,'arrayBuffer');
 if(!body){
  const r=await fetch('https://raw.githubusercontent.com/'+env.REPO+'/'+id);if(!r.ok)return new Response('',{status:502});
  body=await r.arrayBuffer();await env.PAGES.put(id,body);
 }
 memory.set(id,body);const kind=name.split('.').pop();
 return new Response(body,{headers:{'Content-Type':TYPES[kind],'Cache-Control':['woff2','webp'].includes(kind)?'public, max-age=86400':'no-cache'}});
}
const answer=(code,data={})=>new Response(JSON.stringify(data),{status:code,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
export default {async fetch(req,env){
 const {pathname,host}=new URL(req.url),room=()=>env.ROOM.get(env.ROOM.idFromName('main'),{locationHint:env.PLACE||undefined});
 if(req.method==='GET'&&pathname==='/room')return req.headers.get('Upgrade')==='websocket'&&/^[0-9a-f]{64}$/.test(req.headers.get('Sec-WebSocket-Protocol')||'')?room().fetch(req):answer(400);
 if(req.method==='POST'&&['/create','/usage'].includes(pathname))return /^Bearer [0-9a-f]{64}$/.test(req.headers.get('Authorization')||'')?room().fetch(req):answer(403);
 if(req.method!=='GET')return answer(404);
 const r=await page(pathname,env);
 for(const [k,v] of [['Referrer-Policy','no-referrer'],['X-Content-Type-Options','nosniff'],['X-Robots-Tag','noindex'],['Content-Security-Policy',`default-src 'self'; connect-src 'self' wss://${host}; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'`]])r.headers.set(k,v);
 return r;
}};
export class Room{
 constructor(ctx,env){
  this.room=cloudRoom({hash:env.KEY_HASH,store:ctx.storage,sfu:async(path,body,method='POST')=>{
   const r=await fetch(`https://rtc.live.cloudflare.com/v1/apps/${env.SFU_APP}${path}`,{method,headers:{Authorization:'Bearer '+env.SFU_SECRET,...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)});
   const data=await r.json().catch(()=>null);if(!r.ok||data?.errorCode)console.log('sfu',r.status,data?.errorCode,data?.errorDescription);return r.ok?data:null;
  }});
 }
 async fetch(req){
  const {pathname}=new URL(req.url),{room}=this;
  if(pathname!=='/room')try{return answer(200,await room[pathname==='/create'?'create':'usage'](req.headers.get('Authorization').slice(7)));}catch(e){return answer(e.status||500);}
  // Cloudflare itself writes the country of the connection. Only its two letters are used, and they go with the room.
  const from=req.headers.get('CF-IPCountry')||'';let token=req.headers.get('Sec-WebSocket-Protocol');if(!room.who(token))return answer(410);
  const [mine,theirs]=Object.values(new WebSocketPair());theirs.accept();
  theirs.addEventListener('message',async({data})=>{
   let n=0;const say=what=>{try{theirs.send(JSON.stringify({n,...what}));}catch{}};
   try{
    if(typeof data!=='string'||data.length>room.size(token))return say({error:413});
    const m=JSON.parse(data);n=Number(m.n)||0;const result=await room.call(token,m.action,m.data,from);
    if(m.action==='join')token=result.id;say({result});
   }catch(e){say({error:e.status||400});}
  });
  return new Response(null,{status:101,webSocket:mine,headers:{'Sec-WebSocket-Protocol':token}});
 }
}
