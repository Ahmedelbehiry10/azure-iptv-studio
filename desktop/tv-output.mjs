import {browserReceiver,classicAirPlay} from './tv-receivers.mjs';
import {localInterfaces} from './tv-protocol.mjs';
import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {networkInterfaces} from 'node:os';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {discoverTV,playCast,playDLNA,limitedText} from './tv-protocol.mjs';

export async function tvRelay(device,source,{fetchImpl=fetch,onIdle=()=>{},onRead=()=>{},onAsk=()=>{}}={}){
 const root=new URL(source.url),keys=new Map(),reverse=new Map(),prefix='/watch/'+randomUUID()+'/',requests=new Set();let server,base,timer;
 function ticket(path){if(reverse.has(path))return reverse.get(path);
   if(keys.size>=4500){const entry=[...keys].find(([,value])=>value!==root.href);if(entry){keys.delete(entry[0]);reverse.delete(entry[1]);}}
   const id=randomUUID(),suffix=new URL(path).pathname.match(/\.([a-z0-9]{2,5})$/i)?.[0]||'';keys.set(id+suffix,path);const result=base+prefix+id+suffix;reverse.set(path,result);return result;
 }
 function mapUri(raw,from){const u=new URL(raw,from);
   if(u.origin!==root.origin||!/^\/api\/(?:proxy\?|external-proxy\/|live\/)/.test(u.pathname+u.search))throw Error('Unsupported manifest');
   return ticket(u.href);
 }
 function touch(){clearTimeout(timer);timer=setTimeout(()=>{if(requests.size)touch();else onIdle();},8*60000);timer.unref();}
 async function serve(req,res){
   if(req.socket.remoteAddress!==device.ip||!req.url.startsWith(prefix)||!['GET','HEAD','OPTIONS'].includes(req.method)){res.writeHead(404).end();return;}
   const path=keys.get(req.url.slice(prefix.length));if(!path){res.writeHead(404).end();return;}
   onAsk();
   res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Headers','Range,Content-Type');res.setHeader('Access-Control-Expose-Headers','Content-Length,Content-Range,Accept-Ranges');
   if(req.method==='OPTIONS'){res.writeHead(204).end();return;}
   touch();const abort=new AbortController();requests.add(abort);res.once('close',()=>abort.abort());
   try{
     const headers={...(source.headers||{})};if(req.headers.range)headers.Range=req.headers.range;
     // The local player serves GET. Probe with a small range for a receiver HEAD without consuming a stream.
     if(req.method==='HEAD'&&source.live){res.writeHead(200,{'Content-Type':source.mime}).end();return;}
     const upstream=await fetchImpl(path,{headers,signal:abort.signal,redirect:'error'});if(!upstream.ok){await upstream.body?.cancel();res.writeHead(upstream.status).end();return;}
     if(req.method==='GET')onRead();const mime=upstream.headers.get('content-type')||source.mime;const manifest=/mpegurl/i.test(mime)||/\.m3u8(?:$|\?)/i.test(path);
     if(manifest){res.setHeader('Content-Type','application/vnd.apple.mpegurl');if(req.method==='HEAD'){await upstream.body.cancel();res.end();return;}
       const raw=await limitedText(upstream,4e6);if(!raw.trimStart().startsWith('#EXTM3U'))throw Error('invalid HLS');
       const body=raw.split(/\r?\n/).map(line=>!line.trim()?'':line.startsWith('#')?line.replace(/URI="([^"]+)"/g,(_,u)=>'URI="'+mapUri(u,path)+'"'):mapUri(line.trim(),path)).join('\n');res.end(body);return;
     }
     res.setHeader('Content-Type',mime);for(const key of ['content-length','content-range','accept-ranges'])if(upstream.headers.has(key))res.setHeader(key,upstream.headers.get(key));res.writeHead(upstream.status);
     if(req.method==='HEAD'){await upstream.body?.cancel();res.end();return;}if(upstream.body)await pipeline(Readable.fromWeb(upstream.body),res);else res.end();
   }finally{requests.delete(abort);touch();}
 }
 server=http.createServer((req,res)=>serve(req,res).catch(()=>{if(!res.headersSent)res.writeHead(502);res.end();}));
 await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,device.local,ok);});base='http://'+device.local+':'+server.address().port;touch();
 return {url:ticket(root.href),close(){clearTimeout(timer);onIdle=()=>{};for(const req of requests)req.abort();server.closeAllConnections();server.close();keys.clear();reverse.clear();}};
}
// Overlay and VM adapters (ZeroTier, VPNs, Hyper-V, WSL…): a TV on the Wi-Fi cannot open an address on them.
const virtualAdapter=/zerotier|tailscale|hamachi|radmin|wireguard|openvpn|\btap\b|tap-|\btun\b|vpn|vmware|virtualbox|vbox|hyper-v|vethernet|wsl|docker|npcap|bluetooth|loopback/i;
function physicalInterfaces(){
 try{const rows=Object.entries(networkInterfaces()).flatMap(([name,xs])=>(xs||[]).filter(x=>x.family==='IPv4'&&!x.internal).map(x=>({...x,virtual:virtualAdapter.test(name)})));
   const real=rows.filter(x=>!x.virtual);return real.length?real:rows;}catch{return localInterfaces();}
}
/** Two TVs of the same model announce the same name: add the end of each address so they can be told apart. */
export function labelDevices(rows){
 const count=new Map();for(const d of rows)count.set(d.type+d.name,(count.get(d.type+d.name)||0)+1);
 return rows.map(d=>count.get(d.type+d.name)>1&&d.ip?{...d,name:d.name+' · '+d.ip.split('.').slice(-1)[0]}:d);
}
const firewallHint='التلفزيون لم يطلب الفيديو. غالبًا جدار حماية ويندوز يمنعه من الوصول إلى البرنامج: اسمح للبرنامج على الشبكة الخاصة ثم أعد المحاولة';
export function tvOutput({sourceFor,discover=discoverTV,cast=playCast,dlna=playDLNA,relay=tvRelay,apple,interfaces=physicalInterfaces,receiver=browserReceiver,confirmTimeout=15000}){
 let devices=new Map(),scan,active=null,busy=false,generation=0;
 async function list(){if(!scan)scan=discover().then(rows=>{const browsers=interfaces().map(x=>({type:'Browser',local:x.address,mask:x.netmask,name:'متصفح التلفزيون · '+x.address}));devices=new Map(labelDevices([...rows,...browsers]).map(d=>[randomUUID(),d]));return [...devices].map(([id,d])=>({id,name:d.name,type:d.type}));}).finally(()=>{scan=null;});return scan;}
 async function stop(){generation++;const s=active;active=null;if(!s)return;try{await s.player?.stop();}finally{s.relay?.close();s.source?.close?.();}}
 async function start(id,item){
   const d=devices.get(id);if(!d)throw Error('أعد البحث عن أجهزة التلفزيون');if(busy)throw Error('جاري الاتصال بالتلفزيون');busy=true;
   let s;try{await stop();const rev=generation;s={device:d.name,source:await sourceFor(item)};
     if(rev!==generation)throw Error('أُلغي العرض');const onIdle=()=>{if(active===s)stop().catch(()=>{});};
     if(d.type==='Browser'){s.player=await receiver(d,s.source,{relay,onIdle,position:Math.max(0,Number(item.position)||0)});if(rev!==generation)throw Error('أُلغي العرض');active=s;return {device:d.name,receiver:s.player.info()};}
     let read,ask;const received=new Promise(ok=>{read=ok;}),reached=new Promise(ok=>{ask=ok;});s.relay=await relay(d,s.source,{onIdle,onRead:read,onAsk:ask});
     s.player=await (d.type==='DLNA'?dlna:d.type==='AirPlay'?(apple?(dev,media)=>apple.play(dev,media,received):classicAirPlay):cast)(d,{...s.source,url:s.relay.url,duration:Math.max(0,Number(item.duration)||0),title:String(item.title||'Azure IPTV Studio').slice(0,220),position:Math.max(0,Number(item.position)||0)});
     // A DLNA renderer answers Play before it opens the stream. Report success only once it actually asks for the video.
     if(d.type==='DLNA'&&confirmTimeout>0){
       let timer;const asked=await Promise.race([reached.then(()=>true),new Promise(ok=>{timer=setTimeout(()=>ok(false),confirmTimeout);})]);clearTimeout(timer);
       if(!asked)throw Error(firewallHint);
     }
     if(rev!==generation)throw Error('أُلغي العرض');active=s;return {device:d.name};
   }catch(e){await s?.player?.stop().catch(()=>{});s?.relay?.close();s?.source?.close?.();throw e;}finally{busy=false;}
 }
 const byId=id=>{const d=devices.get(id);if(!apple||d?.type!=='AirPlay')throw Error('أعد اختيار تلفزيون AirPlay');return d;};
 return {list,start,stop,pair:id=>apple.pair(byId(id)),confirm:(id,pin)=>apple.confirm(byId(id),pin),status:()=>({device:active?.device||'',...(active?.player?.info?{receiver:active.player.info()}:{})})};
}

