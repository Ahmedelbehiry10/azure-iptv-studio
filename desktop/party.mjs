import {socialRoom,SCENES,MEDIA} from '../public/party/social.js';
import http from 'node:http';
import https from 'node:https';
import dgram from 'node:dgram';
import {randomBytes} from 'node:crypto';
import {networkInterfaces} from 'node:os';
import {readFile} from 'node:fs/promises';

const key=()=>randomBytes(24).toString('hex');
const privateIP=a=>/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a);
// Overlay and VM adapters (ZeroTier, VPNs, Hyper-V, WSL…) carry private addresses that a phone on the Wi-Fi cannot reach.
const virtualAdapter=/zerotier|tailscale|hamachi|radmin|wireguard|openvpn|\btap\b|tap-|\btun\b|vpn|vmware|virtualbox|vbox|hyper-v|vethernet|wsl|docker|npcap|bluetooth|loopback/i;
/** Private IPv4 networks, the one holding the default route first, then physical adapters before virtual ones. */
export function lanIPs(route,list=networkInterfaces()){
 const rows=Object.entries(list).flatMap(([name,xs])=>(xs||[]).filter(x=>x.family==='IPv4'&&!x.internal&&privateIP(x.address))
  .map(x=>({name,address:x.address,virtual:virtualAdapter.test(name)})));
 return rows.sort((a,b)=>(b.address===route)-(a.address===route)||a.virtual-b.virtual);
}
/** The local address the OS would use to reach the router. A connected UDP socket sends nothing. */
export function routeIP(){
 return new Promise(done=>{
  const s=dgram.createSocket('udp4'),finish=ip=>{clearTimeout(t);try{s.close()}catch{}done(ip)};
  const t=setTimeout(()=>finish(),800);
  s.on('error',()=>finish());
  try{s.connect(53,'192.0.2.1',()=>{try{finish(s.address().address)}catch{finish()}})}catch{finish()}
 });
}
export async function partyNetworks(){return lanIPs(await routeIP())}
export function lanIP(){return lanIPs()[0]?.address}
export async function createParty(ip,certificate){
 if(ip===undefined)ip=(await partyNetworks())[0]?.address;
 if(!ip)throw Error('اتصل بشبكة محلية خاصة أولاً');
 const files=new Map(await Promise.all(['guest.html','guest.js','rtc.js','call.js','voice.js','gate.js','lounge.js','media.js','lounge.css','scene.js','map.js','world.js','alexandria.woff2','alexandria-ar.woff2',...SCENES].map(async f=>
  [f==='guest.html'?'/':'/'+f,await readFile(new URL('../public/party/'+f,import.meta.url))])));
 const guests=new Map(),invite=key(),owner=key(),expires=Date.now()+4*3600000;
 const social=socialRoom(guests);
 let origin,secure,last=Date.now(),closed=false,calls=0;
 const serve=async(req,res)=>{
  const reply=(status,data={})=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))};
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; media-src blob:; frame-ancestors 'none'; base-uri 'none'");
  try{
   const here=req.socket.encrypted?secure:origin;
   if(closed||(req.socket.encrypted?'https://':'http://')+req.headers.host!==here)return reply(403);
   if(req.method==='GET'&&files.has(req.url)){
    res.setHeader('Content-Type',req.url==='/'?'text/html; charset=utf-8':req.url.endsWith('.css')?'text/css':req.url.endsWith('.woff2')?'font/woff2':req.url.endsWith('.webp')?'image/webp':'text/javascript; charset=utf-8');
    if(/\.(woff2|webp)$/.test(req.url))res.setHeader('Cache-Control','private, max-age=3600');
    return res.end(files.get(req.url));
   }
   if(req.method==='GET'&&req.url==='/look')return reply(200,{look:social.look});
   if(req.method!=='POST'||req.url!=='/signal'||req.headers.origin!==here||req.headers['content-type']!=='application/json')return reply(403);
   // Only somebody who is already in the room may send a picture or a voice message.
   const seated=guests.get(req.headers['x-seat']),most=seated?.admitted&&seated.ip===req.socket.remoteAddress?MEDIA.body:65536;
   let raw='';
   req.setEncoding('utf8');
   for await(const chunk of req){raw+=chunk;if(raw.length>most)return reply(413)}
   const {token,action,name,sdp,data,avatar}=JSON.parse(raw);
   const ip=req.socket.remoteAddress;
   if(action==='join'&&token===invite){
    // Any number of guests may come. One device may only have two requests waiting for the host.
    if([...guests.values()].filter(g=>g.ip===ip&&!g.admitted).length>=2)return reply(429);
    const id=key();
    guests.set(id,{epoch:0,avatar,name:String(name||'ضيف').slice(0,32),last:Date.now(),joined:Date.now(),ip});
    return reply(200,{id,secure});
   }
   if(action==='peek'&&token===invite)return reply(200,social.peek());
   const g=guests.get(token);
   // The invite travels over plain HTTP; a guest id only works from the device that joined.
   if(!g||g.ip!==ip)return reply(403);
   if(action==='leave'){guests.delete(token);return reply(200)}
   if(action==='answer'&&g.offer&&!g.answer&&typeof sdp==='string')g.answer=sdp;
   // Going to the secure page shows a warning that takes a while to read: the seat waits for two minutes.
   if(action==='moving'){g.last=Date.now()+120000;return reply(200)}
   if(action==='resume'){g.offer=g.answer=g.voice=undefined;g.epoch++;g.last=Date.now();return reply(200,{secure})}
   g.last=Date.now();
   if(action==='voice'){
    if(!g.admitted)return reply(403);
    if(data?.off)g.voice=undefined;
    else if(typeof sdp==='string'&&sdp.length<30000)g.voice={n:++calls,sdp};
    return reply(200,{n:g.voice?.n,answer:g.voice?.answer});
   }
   if(action==='social'&&data?.op==='voice')return reply(403);
   if(action==='social')return reply(200,social.act(data||{},g));
   reply(200,{offer:g.offer});
  }catch{if(!res.headersSent)reply(400)}
 };
 const server=http.createServer(serve),safe=certificate?https.createServer(certificate,serve):null;
 for(const s of [server,safe])if(s){s.requestTimeout=30000}
 await new Promise((ok,no)=>server.once('error',no).listen(0,ip,ok));
 origin='http://'+ip+':'+server.address().port;
 // Without it the room still works; the guests hear the call but cannot speak.
 if(safe)try{await new Promise((ok,no)=>safe.once('error',no).listen(0,ip,ok));secure='https://'+ip+':'+safe.address().port}catch{}
 function close(){closed=true;clearInterval(timer);guests.clear();for(const s of [server,safe])if(s?.listening){s.close();s.closeAllConnections()}}
 const timer=setInterval(()=>{
  const now=Date.now();
  if(now>expires||now-last>30000)return close();
  for(const [id,g] of guests)if(now-g.last>25000||!g.admitted&&now-g.joined>10*60000)guests.delete(id);
 },1000);
 return {owner,url:origin+'/#'+invite,expires,get closed(){return closed},
  handle({token,action,id,sdp,data,n}){
   if(closed||token!==owner)throw Error('الغرفة غير متاحة');
   last=Date.now();
   if(action==='stop'){close();return {}}
   if(action==='social'&&data?.op==='voice')throw Error('HTTPS only');
   if(action==='social')return social.act(data||{});
   if(action==='remove')guests.delete(id);
   if(action==='voiceAnswer'&&typeof sdp==='string'&&guests.get(id)?.voice?.n===n)Object.assign(guests.get(id).voice,{answer:sdp,sdp:undefined});
   if(action==='offer'&&guests.has(id)&&typeof sdp==='string'&&social.live()){social.admit(guests.get(id));guests.get(id).offer=sdp;}
   return {social:social.view(),members:Array.from(guests,([id,{name,answer,admitted,number,epoch,voice}])=>({id,name,answer,admitted,number,epoch,voice:voice&&{n:voice.n,sdp:voice.sdp}}))};
  }};
}
