import {browserReceiver,classicAirPlay,shiftCues} from './tv-receivers.mjs';
import {convertedSource} from './tv-convert.mjs';
import {localInterfaces} from './tv-protocol.mjs';
import http from 'node:http';
import {randomUUID,createHash} from 'node:crypto';
import {networkInterfaces} from 'node:os';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {discoverTV,playCast,playDLNA,limitedText} from './tv-protocol.mjs';

export async function tvRelay(device,source,{fetchImpl=fetch,onIdle=()=>{},onRead=()=>{},onAsk=()=>{}}={}){
 const root=new URL(source.url),keys=new Map(),reverse=new Map(),prefix='/watch/'+randomUUID()+'/',requests=new Set(),texts=new Map();let server,base,timer;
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
   const asked=req.url.slice(prefix.length),words=texts.get(asked);
   if(words!==undefined){res.writeHead(200,{'Content-Type':'text/vtt; charset=utf-8','Access-Control-Allow-Origin':'*'}).end(req.method==='HEAD'?undefined:words);return;}
   const path=keys.get(asked);if(!path){res.writeHead(404).end();return;}
   onAsk();
   res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Headers','Range,Content-Type');res.setHeader('Access-Control-Expose-Headers','Content-Length,Content-Range,Accept-Ranges');
   if(req.method==='OPTIONS'){res.writeHead(204).end();return;}
   touch();const abort=new AbortController();requests.add(abort);res.once('close',()=>abort.abort());
   try{
     const headers={...(source.headers||{})};if(req.headers.range)headers.Range=req.headers.range;
     if(source.open&&path===root.href){
       res.writeHead(200,{'Content-Type':source.mime,'Accept-Ranges':'none','Cache-Control':'no-store'});if(req.method==='HEAD'){res.end();return;}
       const made=source.open();try{made.stream.once('data',onRead);made.stream.pause();await pipeline(made.stream,res);}finally{made.close();}return;
     }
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
 return {url:ticket(root.href),touch,text(words){const id=randomUUID()+'.vtt';texts.set(id,words);return base+prefix+id;},close(){clearTimeout(timer);onIdle=()=>{};for(const req of requests)req.abort();server.closeAllConnections();server.close();keys.clear();reverse.clear();}};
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
/** What stays the same about a television from one day to the next. */
export const deviceKey=d=>d.type+':'+(d.deviceId||(d.name+'@'+d.ip));
const deviceId=d=>createHash('sha256').update(deviceKey(d)).digest('hex').slice(0,32);
export function tvOutput({sourceFor,discover=discoverTV,cast=playCast,dlna=playDLNA,relay=tvRelay,apple,interfaces=physicalInterfaces,receiver=browserReceiver,convert=convertedSource,confirmTimeout=15000,checkEvery=900,memory={read:async()=>null,write:async()=>{}}}){
 let devices=new Map(),scan,active=null,busy=false,generation=0,book=null,poll=null;
 // Names that the person gave, and the televisions that were used, the last one first.
 async function notes(){if(!book){const v=await Promise.resolve(memory.read()).catch(()=>null);book={names:v?.names&&typeof v.names==='object'?v.names:{},used:Array.isArray(v?.used)?v.used.filter(d=>d&&typeof d==='object'&&typeof d.type==='string'&&typeof d.name==='string').slice(0,8):[]};}return book;}
 const save=()=>Promise.resolve(memory.write(book)).catch(()=>{});
 const view=(id,d)=>({id,name:book.names[id]||d.name,model:d.name,type:d.type,...(d.saved?{saved:true}:{}),last:Boolean(book.used[0]&&deviceId(book.used[0])===id)});
 const listing=()=>[...devices].map(([id,d])=>view(id,d)).sort((a,b)=>b.last-a.last||(a.type==='Browser')-(b.type==='Browser'));
 /** The televisions that were used before, at once. The search tells which of them are on. */
 async function known(){await notes();for(const d of book.used){const id=deviceId(d);if(!devices.has(id))devices.set(id,{...d,saved:true});}return listing().filter(d=>d.type!=='Browser');}
 async function list(){if(!scan)scan=Promise.all([discover(),notes()]).then(([rows])=>{const browsers=interfaces().map(x=>({type:'Browser',local:x.address,mask:x.netmask,name:'متصفح التلفزيون · '+x.address,ip:x.address}));devices=new Map(labelDevices([...rows,...browsers]).map(d=>[deviceId(d),d]));return listing();}).finally(()=>{scan=null;});return scan;}
 async function rename(id,name){await notes();if(!devices.has(id))throw Error('أعد البحث عن أجهزة التلفزيون');const n=String(name||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,40);if(n)book.names[id]=n;else delete book.names[id];await save();return listing();}
 async function stop(){generation++;const s=active;active=null;if(!s)return;try{await s.player?.stop();}finally{s.relay?.close();s.made?.close();s.source?.close?.();}}
 const original=s=>({...s,close:undefined});
 const made=async(source,d,position)=>{const bare=original(source),next=await convert(bare,{position,format:d.type==='DLNA'?'ts':'mp4'});source.facts=bare.facts;return next;};
 /** Paused, or with all of it already read, a television asks for nothing for a long time: that is not the end. */
 async function idle(s){if(active!==s||s.player?.info&&!s.player.info().paired)return void(active===s&&stop().catch(()=>{}));const now=await s.player?.state?.().catch(()=>null);if(active!==s)return;if(now&&['playing','paused','loading'].includes(now.phase)&&(s.idle=(s.idle||0)+1)<15&&(s.relay||s.player).touch)(s.relay||s.player).touch();else stop().catch(()=>{});}
 /** One attempt, as the film is or made again. Leaves nothing behind when it fails. */
 async function connect(s,d,item,position,converted,rev){
   const source=converted?await made(s.source,d,position):s.source,live=()=>active===s&&s.player===mine;let pipe,mine;if(!s.duration&&source.duration)s.duration=source.duration;
   try{
     let read,ask;const received=new Promise(ok=>{read=ok;}),reached=new Promise(ok=>{ask=ok;});
     pipe=await relay(d,source,{onIdle:()=>{if(live())void idle(s);},onRead:read,onAsk:ask});
     const words=item.subtitle&&d.type==='Google Cast'&&pipe.text?[{trackId:1,type:'TEXT',subtype:'SUBTITLES',trackContentId:pipe.text(shiftCues(item.subtitle,source.offset||0)),trackContentType:'text/vtt',name:'Infinity',language:'ar'}]:undefined;
     const media={url:pipe.url,mime:source.mime,live:source.live,...(converted?{converted:true}:{}),...(words?{tracks:words}:{}),duration:Math.max(0,s.duration-(source.offset||0)),title:s.title,position:converted?0:position};
     mine=await (d.type==='DLNA'?dlna:d.type==='AirPlay'?(apple?(dev,m)=>apple.play(dev,m,received):classicAirPlay):cast)(d,media);
     // A DLNA renderer answers Play before it opens the stream. Report success only once it actually asks for the video.
     if(d.type==='DLNA'&&confirmTimeout>0){
       let timer;const asked=await Promise.race([reached.then(()=>true),new Promise(ok=>{timer=setTimeout(()=>ok(false),confirmTimeout);})]);clearTimeout(timer);
       if(!asked)throw Error(firewallHint);
       // Some take the address, look at the film and quietly give up.
       if(mine.state)for(let i=0,gone=0,good=0;i<8;i++){const now=await mine.state().catch(()=>null);if(!now||['paused','unknown'].includes(now.phase)||now.phase==='playing'&&++good>=2)break;gone=['waiting','stopped'].includes(now.phase)?gone+1:0;if(gone>=3)throw Object.assign(Error('التلفزيون لم يقبل صيغة الفيديو'),{format:true});await new Promise(ok=>setTimeout(ok,checkEvery));}
     }
     if(rev!==generation)throw Error('أُلغي العرض');
     s.player=mine;s.relay=pipe;s.made=converted?source:null;s.offset=source.offset||0;
   }catch(e){await mine?.stop().catch(()=>{});pipe?.close();if(converted)source.close();throw e;}
 }
 async function start(id,item){
   let d=devices.get(id);if(!d)throw Error('أعد البحث عن أجهزة التلفزيون');if(busy)throw Error('جاري الاتصال بالتلفزيون');busy=true;
   let s;try{
     await notes();
     // Remembered from another day: its address may be another one now.
     if(d.saved||scan){await list();d=devices.get(id);if(!d)throw Error('التلفزيون ده مش ظاهر على الشبكة دلوقتي. اتأكد إنه شغال.');}
     const same=d.type==='Browser'&&active?.id===id&&active.player.info().paired?active:null;if(!same)await stop();const rev=generation,position=Math.max(0,Number(item.position)||0);s={id,type:d.type,device:book.names[id]||d.name,source:await sourceFor(item),title:String(item.title||'Infinity Studio').slice(0,220),duration:Math.max(0,Number(item.duration)||0),subtitle:typeof item.subtitle==='string'?item.subtitle.slice(0,2e6):''};
     if(rev!==generation)throw Error('أُلغي العرض');
     const film={...item,subtitle:s.subtitle};
     if(d.type==='Browser'){
       const more={position,duration:s.duration,subtitle:s.subtitle,again:s.source.live?null:at=>made(s.source,d,at)};
       if(same){await same.player.change(original(s.source),more);same.source.close?.();s.player=same.player;if(rev!==generation)throw Error('أُلغي العرض');active=s;return {device:s.device,id,type:d.type,title:s.title,receiver:s.player.info()};}
       s.player=await receiver(d,original(s.source),{relay,onIdle:()=>{if(active)void idle(active);},...more});if(rev!==generation)throw Error('أُلغي العرض');active=s;return {device:s.device,id,type:d.type,title:s.title,receiver:s.player.info()};}
     try{await connect(s,d,film,position,false,rev);}
     catch(e){
       if(!e.format||rev!==generation)throw e;
       if(s.source.live){if(item.compatible)throw e;s.source.close?.();s.source=await sourceFor({...item,compatible:true});await connect(s,d,film,0,false,rev);}
       else await connect(s,d,film,position,true,rev);
     }
     s.dev=d;s.film=film;active=s;
     const {saved,...keep}=d;book.used=[keep,...book.used.filter(x=>deviceId(x)!==id)].slice(0,8);void save();
     return status();
   }catch(e){await s?.player?.stop().catch(()=>{});s?.relay?.close();s?.made?.close();s?.source?.close?.();throw e;}finally{busy=false;}
 }
 const LIMITS={volume:[0,100],seek:[0,360000]};
 async function control(action,value){
   const s=active;if(!s?.player?.control)throw Error('مفيش عرض شغال على التلفزيون');
   if(!['play','pause','seek','volume','mute','captions'].includes(action))throw Error('أمر غير معروف');
   if(LIMITS[action]){value=Number(value);if(!Number.isFinite(value))throw Error('قيمة غير صالحة');value=Math.max(LIMITS[action][0],Math.min(LIMITS[action][1],value));}else value=value===true;
   if(action==='seek'&&s.duration>0)value=Math.min(value,Math.max(0,s.duration-2));
   if(action==='seek'&&s.made){
     // Made while it is watched: another place means making it again from there.
     if(busy)throw Error('جاري الاتصال بالتلفزيون');busy=true;
     try{const rev=generation,before=s.player,pipe=s.relay,old=s.made;s.moving=value;await before.stop().catch(()=>{});pipe.close();old.close();s.made=null;await connect(s,s.dev,s.film,value,true,rev);}
     catch(e){if(active===s)await stop().catch(()=>{});throw e;}finally{busy=false;s.moving=undefined;s.last=null;}
   }else await s.player.control(action,value);
   s.at=0;return live();
 }
 const abilities=s=>[...new Set([...(s.player?.can||[]),...(s.made?['seek']:[])])];
 /** What the television is doing now. Several who ask at once get the same answer. */
 async function live(){
   const s=active;if(!s)return {device:''};
   if(!s.player?.state||s.moving!==undefined)return {...status(),...(s.moving!==undefined?{now:{phase:'loading',position:s.moving,duration:s.duration||undefined}}:{})};
   if(s.last&&Date.now()-s.at<700)return {...status(),now:s.last};
   if(!poll)poll=s.player.state().then(now=>{s.miss=0;s.at=Date.now();const position=(now.position||0)+(s.type==='Browser'?0:s.offset||0),duration=(s.made?s.duration:now.duration||s.duration)||undefined;
     let phase=now.phase;if(phase==='stopped'&&duration&&(s.last?.position||position)>=duration-Math.max(15,duration*.02))phase='ended';
     s.last={...now,phase,position:['stopped','ended'].includes(phase)?Math.max(position,s.last?.position||0):position,duration};},e=>{s.miss=e.over?9:(s.miss||0)+1;s.error=e.message;}).finally(()=>{poll=null;});
   await poll;if(active!==s)return {device:''};
   const over=s.miss>=5||['stopped','ended'].includes(s.last?.phase),answer={...status(),now:s.miss>=5?{...s.last,phase:'lost',error:s.error}:s.last};
   if(over)await stop().catch(()=>{});return answer;
 }
 const status=()=>({device:active?.device||'',...(active?{id:active.id,type:active.type,title:active.title,can:abilities(active),converted:Boolean(active.made)}:{}),...(active?.player?.info?{receiver:active.player.info()}:{})});
 const byId=id=>{const d=devices.get(id);if(!apple||d?.type!=='AirPlay')throw Error('أعد اختيار تلفزيون AirPlay');return d;};
 return {list,known,rename,start,stop,control,live,status,pair:id=>apple.pair(byId(id)),confirm:(id,pin)=>apple.confirm(byId(id),pin)};
}
