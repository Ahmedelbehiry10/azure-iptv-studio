// The server of the internet evenings on this computer: the real room and the real page of the guest, with a page of Chrome in the place of the SFU.
import {guestFile} from '../../public/party/social.js';
import http from 'node:http';
import {createHash,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {cloudRoom,digest} from '../../cloud/room.js';
/** What Chrome does for it: takes the film of one, and hands it to every other. Give `run(f,...args)` of any page of Chrome. */
function inside(what,id,sdp,tracks){
 const all=window.sfu??=new Map(),quiet=pc=>new Promise(ok=>{if(pc.iceGatheringState==='complete')return ok();const t=setTimeout(ok,1500);pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);ok();}};});
 return (async()=>{
  if(what==='answer'){await all.get(id).pc.setRemoteDescription({type:'answer',sdp});return {};}
  const {pc,named}=all.get(id)||{pc:new RTCPeerConnection(),named:{}};all.set(id,{pc,named});
  if(what==='publish'){await pc.setRemoteDescription({type:'offer',sdp});for(const t of pc.getTransceivers()){t.direction='recvonly';const x=tracks.find(x=>x.mid===t.mid);if(!x)continue;const track=named[x.trackName]=t.receiver.track;
   // Chrome only takes the sound of a line in while somebody listens to it.
   if(track.kind==='audio'){const a=new Audio();a.srcObject=new MediaStream([track]);a.play().catch(()=>{});(window.kept??=[]).push(a);}}await pc.setLocalDescription(await pc.createAnswer());await quiet(pc);return {sdp:pc.localDescription.sdp,tracks};}
  const made=tracks.map(x=>[x,pc.addTransceiver(all.get(x.sessionId).named[x.trackName],{direction:'sendonly'})]);await pc.setLocalDescription(await pc.createOffer());await quiet(pc);return {sdp:pc.localDescription.sdp,tracks:made.map(([x,t])=>({trackName:x.trackName,sessionId:x.sessionId,mid:t.mid}))};
 })();
}
const frame=text=>{const b=Buffer.from(text),h=b.length<126?Buffer.from([129,b.length]):b.length<65536?Buffer.from([129,126,b.length>>8,b.length&255]):Buffer.concat([Buffer.from([129,127,0,0,0,0]),(()=>{const n=Buffer.alloc(4);n.writeUInt32BE(b.length);return n;})()]);return Buffer.concat([h,b]);};
/** Reads the words of a page out of its open line. */
function words(socket,hear){
 let had=Buffer.alloc(0),whole=[];
 socket.on('data',d=>{had=Buffer.concat([had,d]);
  for(;;){if(had.length<2)return;let n=had[1]&127,at=2;if(n===126){if(had.length<4)return;n=had.readUInt16BE(2);at=4;}else if(n===127){if(had.length<10)return;n=Number(had.readBigUInt64BE(2));at=10;}
   if(had.length<at+4+n)return;const op=had[0]&15,end=had[0]&128,mask=had.subarray(at,at+4),b=Buffer.from(had.subarray(at+4,at+4+n));for(let i=0;i<n;i++)b[i]^=mask[i&3];had=had.subarray(at+4+n);
   if(op===8)return socket.end();if(op>2)continue;whole.push(b);if(end){const text=Buffer.concat(whole).toString();whole=[];hear(text);}}});
 socket.on('error',()=>{});
}
export async function cloudHere(run,{host='127.0.0.1',port=0}={}){
 const key=randomBytes(32).toString('hex'),store=new Map(),TYPES={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',woff2:'font/woff2',webp:'image/webp',svg:'image/svg+xml'};let n=0,last='';
 const room=cloudRoom({hash:await digest(key),store:{get:async k=>store.get(k),put:async(k,v)=>void store.set(k,v)},async sfu(path,body){
  if(path==='/sessions/new')return {sessionId:'s'+(++n)};const id=path.split('/')[2],sdp=body?.sessionDescription?.sdp,what=path.endsWith('renegotiate')?'answer':body.tracks[0].location==='local'?'publish':'pull';
  try{const r=await run(inside,what,id,sdp||'',body.tracks||[]);return {sessionDescription:{type:what==='pull'?'offer':'answer',sdp:r.sdp},tracks:r.tracks};}catch(e){console.log('sfu',what,e.message);return null;}
 }});
 const server=http.createServer(async(req,res)=>{
  const path=new URL(req.url,'http://x').pathname;
  try{
   if(req.method==='POST'){const r=await room[path==='/create'?'create':'usage']((req.headers.authorization||'').slice(7));last=r.invite||last;res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(r));}
   const name=guestFile(path)||'public/party'+path;if(!/^[a-z/-]+\.[a-z0-9]+$/.test(name))throw Object.assign(Error('name'),{status:404});
   const file=await readFile(new URL('../../'+name,import.meta.url)).catch(()=>{throw Object.assign(Error('name'),{status:404});});res.writeHead(200,{'Content-Type':TYPES[name.split('.').pop()]});res.end(file);
  }catch(e){res.writeHead(e.status||500);res.end('{}');}
 });
 server.on('upgrade',(req,socket)=>{
  let token=req.headers['sec-websocket-protocol']||'';if(!room.who(token))return socket.end('HTTP/1.1 410 Gone\r\n\r\n');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Protocol: ${token}\r\nSec-WebSocket-Accept: ${createHash('sha1').update(req.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
  words(socket,async text=>{let id=0;const say=x=>socket.writable&&socket.write(frame(JSON.stringify({n:id,...x})));try{if(text.length>room.size(token))return say({error:413});const m=JSON.parse(text);id=m.n;const result=await room.call(token,m.action,m.data);if(m.action==='join')token=result.id;say({result});}catch(e){say({error:e.status||400});}});
 });
 await new Promise(ok=>server.listen(port,host,ok));return {url:`http://127.0.0.1:${server.address().port}`,port:server.address().port,key,room,invitation:()=>`http://127.0.0.1:${server.address().port}/#${last}`,close:()=>{server.close();server.closeAllConnections();}};
}
