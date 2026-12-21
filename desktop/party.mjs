import {socialRoom} from '../public/party/social.js';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {networkInterfaces} from 'node:os';
import {readFile} from 'node:fs/promises';

const key=()=>randomBytes(24).toString('hex');
export function lanIP(){
 return Object.values(networkInterfaces()).flat().find(x=>x.family==='IPv4'&&!x.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address))?.address;
}
export async function createParty(ip=lanIP()){
 if(!ip)throw Error('اتصل بشبكة محلية خاصة أولاً');
 const files=new Map(await Promise.all(['guest.html','guest.js','rtc.js','lounge.js','lounge.css'].map(async f=>
  [f==='guest.html'?'/':'/'+f,await readFile(new URL('../public/party/'+f,import.meta.url))])));
 const guests=new Map(),invite=key(),owner=key(),expires=Date.now()+4*3600000;
 const social=socialRoom(guests);
 let origin,last=Date.now(),closed=false;
 const server=http.createServer(async(req,res)=>{
  const reply=(status,data={})=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))};
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'unsafe-inline'; media-src blob:; frame-ancestors 'none'; base-uri 'none'");
  try{
   if(closed||'http://'+req.headers.host!==origin)return reply(403);
   if(req.method==='GET'&&files.has(req.url)){
    res.setHeader('Content-Type',req.url==='/'?'text/html; charset=utf-8':req.url.endsWith('.css')?'text/css':'text/javascript; charset=utf-8');
    return res.end(files.get(req.url));
   }
   if(req.method!=='POST'||req.url!=='/signal'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return reply(403);
   let raw='';
   req.setEncoding('utf8');
   for await(const chunk of req){raw+=chunk;if(raw.length>65536)return reply(413)}
   const {token,action,name,sdp,data,avatar}=JSON.parse(raw);
   const ip=req.socket.remoteAddress;
   if(action==='join'&&token===invite){
    // Unadmitted requests must not hold the four seats: drop the oldest waiting one.
    if(guests.size>=4){
     const waiting=[...guests].filter(([,g])=>!g.admitted).sort((a,b)=>a[1].joined-b[1].joined)[0];
     if(!waiting||Date.now()-waiting[1].joined<20000)return reply(409);
     guests.delete(waiting[0]);
    }
    if([...guests.values()].filter(g=>g.ip===ip&&!g.admitted).length>=2)return reply(429);
    const id=key();
    guests.set(id,{avatar,name:String(name||'ضيف').slice(0,32),last:Date.now(),joined:Date.now(),ip});
    return reply(200,{id});
   }
   const g=guests.get(token);
   // The invite travels over plain HTTP; a guest id only works from the device that joined.
   if(!g||g.ip!==ip)return reply(403);
   if(action==='leave'){guests.delete(token);return reply(200)}
   if(action==='answer'&&g.offer&&!g.answer&&typeof sdp==='string')g.answer=sdp;
   g.last=Date.now();
   if(action==='social'&&data?.op==='voice')return reply(403);
   if(action==='social')return reply(200,social.act(data||{},g));
   reply(200,{offer:g.offer});
  }catch{if(!res.headersSent)reply(400)}
 });
 server.maxConnections=24;
 server.requestTimeout=10000;
 await new Promise((ok,no)=>server.once('error',no).listen(0,ip,ok));
 origin='http://'+ip+':'+server.address().port;
 function close(){closed=true;clearInterval(timer);guests.clear();server.close();server.closeAllConnections()}
 const timer=setInterval(()=>{
  const now=Date.now();
  if(now>expires||now-last>30000)return close();
  for(const [id,g] of guests)if(now-g.last>25000||!g.admitted&&now-g.joined>10*60000)guests.delete(id);
 },1000);
 return {owner,url:origin+'/#'+invite,expires,get closed(){return closed},
  handle({token,action,id,sdp,data}){
   if(closed||token!==owner)throw Error('الغرفة غير متاحة');
   last=Date.now();
   if(action==='stop'){close();return {}}
   if(action==='social'&&data?.op==='voice')throw Error('HTTPS only');
   if(action==='social')return social.act(data||{});
   if(action==='remove')guests.delete(id);
   if(action==='offer'&&guests.has(id)&&typeof sdp==='string'&&social.live()){social.admit(guests.get(id));guests.get(id).offer=sdp;}
   return {social:social.view(),members:Array.from(guests,([id,{name,answer,admitted}])=>({id,name,answer,admitted}))};
  }};
}
