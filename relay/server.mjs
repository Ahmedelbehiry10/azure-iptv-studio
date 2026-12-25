import {socialRoom,SCENES,MEDIA} from '../public/party/social.js';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const key=()=>randomBytes(32).toString('hex');
const assets=new Map(['guest.html','guest.js'].map(f=>[f==='guest.html'?'/':'/'+f,readFileSync(new URL(f,import.meta.url))]));
for(const f of ['lounge.js','media.js','lounge.css','voice.js','mic.js','gate.js','alexandria.woff2','alexandria-ar.woff2','scene.js',...SCENES])assets.set('/'+f,readFileSync(new URL('../public/party/'+f,import.meta.url)));
const maxPart=2*1024*1024;
export function relay(secret,now=Date.now){
 if(typeof secret!=='string'||secret.trim().length<32)throw Error('Set a random PARTY_KEY of at least 32 characters');
 let room;
 function sweep(){
  if(!room)return;
  if(now()>room.expires||now()-room.last>30000){room=null;return}
  for(const [id,g] of room.guests)if(now()-g.last>25000)room.guests.delete(id);
 }
 const timer=setInterval(sweep,2000);timer.unref();
 const server=http.createServer(async(req,res)=>{
  const path=req.url,origin=req.headers.origin||'';
  const local=/^http:\/\/127\.0\.0\.1:\d+$/.test(origin);
  if(local){
   res.setHeader('Access-Control-Allow-Origin',origin);
   res.setHeader('Vary','Origin');
   res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, X-Generation, X-Sequence');
   res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
  }
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; media-src blob:; frame-ancestors 'none'; base-uri 'none'");
  const send=(code,data={})=>{
   if(!req.complete)res.setHeader('Connection','close');
   res.writeHead(code,{'Content-Type':Buffer.isBuffer(data)?'application/octet-stream':'application/json'});
   res.end(Buffer.isBuffer(data)?data:JSON.stringify(data));
  };
  try{
   if(req.method==='OPTIONS'&&local)return send(204);
   if(req.method==='GET'&&path==='/health')return send(200,{ok:true});
   if(req.method==='GET'&&assets.has(path)){
    res.setHeader('Content-Type',path==='/'?'text/html; charset=utf-8':path.endsWith('.css')?'text/css':path.endsWith('.woff2')?'font/woff2':path.endsWith('.webp')?'image/webp':'text/javascript; charset=utf-8');
    return res.end(assets.get(path));
   }
   if(req.method!=='POST')return send(404);
   const token=req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
   sweep();
   if(path==='/create'){
    if(token!==secret)return send(403);
    if(room)return send(409);
    const owner=key(),invite=key();
    room={owner,invite,expires:now()+14400000,last:now(),guests:new Map(),gen:0,next:0,chunks:new Map()};
    room.social=socialRoom(room.guests,now);
    return send(200,{owner,invite});
   }
   const r=room;
   if(!r)return send(410);
   const guest=r.guests.get(token);
   if(token!==r.owner&&!guest&&!(path==='/join'&&token===r.invite))return send(403);
   const upload=path==='/part';
   if(upload&&token!==r.owner)return send(403);
   const chunks=[];let size=0;
   for await(const c of req){
    size+=c.length;
    if(size>(upload?maxPart:path==='/social'?token===r.owner||guest?.admitted?MEDIA.body:30000:2048))return send(413);
    chunks.push(c);
   }
   sweep();
   if(!room||room!==r||(guest&&!r.guests.has(token)))return send(410);
   const data=Buffer.concat(chunks),body=upload||!size?{}:JSON.parse(data.toString());
   if(token===r.owner){
    r.last=now();
    if(path==='/stop'){room=null;return send(200)}
    if(path==='/social')return send(200,r.social.act(body.data||{}));
    if(path==='/poll')return send(200,{social:r.social.view(),members:[...r.guests].map(([id,g])=>({id,name:g.name,approved:g.approved,admitted:g.admitted}))});
    if(path==='/remove'){r.guests.delete(body.id);return send(200)}
    if(path==='/approve'){
     const g=r.guests.get(body.id);
     if(!g)return send(404);
     if(!r.social.live())return send(409);
     r.social.admit(g);
     g.approved=true;g.gen=++r.gen;
     r.next=0;r.chunks.clear();
     return send(200,{generation:g.gen});
    }
    if(upload){
     const gen=Number(req.headers['x-generation']),seq=Number(req.headers['x-sequence']);
     if(!size||!Number.isSafeInteger(gen)||gen<1)return send(400);
     if(gen!==r.gen||seq!==r.next)return send(409);
     r.chunks.set(r.next++,data);r.chunks.delete(r.next-16);
     return send(200);
    }
    return send(404);
   }
   if(path==='/join'&&token===r.invite){
    // No limit on viewers. Only requests that the host has not answered yet are bounded, so a leaked link cannot fill the memory.
    if([...r.guests.values()].filter(g=>!g.approved&&!g.admitted).length>=200)return send(409);
    const id=key();
    r.guests.set(id,{avatar:body.avatar,name:String(body.name||'ضيف').slice(0,32),last:now(),approved:false});
    return send(200,{id});
   }
   if(!guest)return send(403);
   guest.last=now();
   if(path==='/leave'){r.guests.delete(token);return send(200)}
   if(path==='/social')return send(200,r.social.act(body.data||{},guest));
   if(path!=='/read')return send(403);
   if(!guest.approved||r.gen<guest.gen||!r.next)return send(204);
   if(body.generation!==r.gen)return send(200,{generation:r.gen});
   if(body.seq===r.next)return send(204);
   if(!r.chunks.has(body.seq))return send(409);
   return send(200,r.chunks.get(body.seq));
  }catch{if(!res.headersSent)send(400)}
 });
 server.requestTimeout=30000;server.headersTimeout=10000;
 server.once('close',()=>clearInterval(timer));
 return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 relay(process.env.PARTY_KEY).listen(Number(process.env.PORT||8080),process.env.BIND||'127.0.0.1');
}
