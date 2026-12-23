import dgram from 'node:dgram';
import tls from 'node:tls';
import {networkInterfaces} from 'node:os';
import {randomUUID} from 'node:crypto';

const escapeXML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const plainXML=s=>s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').trim();
const tag=(xml,name)=>plainXML(new RegExp('<(?:[\\w-]+:)?'+name+'\\b[^>]*>([^<]*)</(?:[\\w-]+:)?'+name+'>','i').exec(xml)?.[1]||'');
export function localInterfaces(){try{return Object.values(networkInterfaces()).flat().filter(x=>x.family==='IPv4'&&!x.internal);}catch{return [];}}
const num=ip=>ip.split('.').reduce((v,n)=>(v<<8)|Number(n),0);
const localPeer=(ip,intf)=>ip!==intf.address&&(num(ip)&num(intf.netmask))===(num(intf.address)&num(intf.netmask));
function dnsName(b,start){
 const words=[];let pos=start,end,iterations=0;
 while(pos<b.length&&++iterations<65){const len=b[pos++];if(!len)return {name:words.join('.').toLowerCase(),end:end??pos};
   if((len&192)===192){end??=pos+1;pos=((len&63)<<8)|b[pos];continue;}
   if(len>63||pos+len>b.length)break;words.push(b.toString('utf8',pos,pos+len));pos+=len;
 }throw Error('invalid dns');
}
export function castAnswers(b){
 if(b.length<12||!(b[2]&128))return [];const records=[];let pos=12;
 for(let i=0;i<b.readUInt16BE(4);i++)pos=dnsName(b,pos).end+4;
 const count=b.readUInt16BE(6)+b.readUInt16BE(8)+b.readUInt16BE(10);
 for(let i=0;i<count&&pos+10<=b.length;i++){const name=dnsName(b,pos);pos=name.end;const type=b.readUInt16BE(pos),len=b.readUInt16BE(pos+8),off=pos+10;pos=off+len;if(pos>b.length)throw Error('invalid dns');
   if(!name.name.endsWith('._googlecast._tcp.local')&&!name.name.endsWith('._airplay._tcp.local'))continue;
   if(type===33&&len>=7)records.push({key:name.name,port:b.readUInt16BE(off+4)});
   if(type===16){let n=off;while(n<pos){const size=b[n++];if(n+size>pos)break;const field=b.toString('utf8',n,n+size);n+=size;if(/^deviceid=[a-f0-9:]{12,20}$/i.test(field))records.push({key:name.name,deviceId:field.slice(9)});if(/^id=[a-f0-9]{32}$/i.test(field))records.push({key:name.name,deviceId:field.slice(3)});if(field.startsWith('fn='))records.push({key:name.name,name:field.slice(3,130)});}}
 }return records;
}
function query(service){const name=Buffer.concat(service.split('.').map(s=>Buffer.concat([Buffer.from([s.length]),Buffer.from(s)])));return Buffer.concat([Buffer.from([0,0,0,0,0,1,0,0,0,0,0,0]),name,Buffer.from([0,0,12,128,1])]);}
async function description(location,ip){
 const u=new URL(location);if(u.protocol!=='http:'||u.hostname!==ip||u.username||u.password)return;
 const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(1900)});if(!r.ok)return;const xml=await limitedText(r,160000);
 const service=(xml.match(/<service(?:\s[^>]*)?>[\s\S]*?<\/service>/gi)||[]).find(x=>/urn:schemas-upnp-org:service:AVTransport:[1-9]/.test(x));if(!service)return;
 const base=tag(xml,'URLBase')||u.href,control=new URL(tag(service,'controlURL'),base);
 if(control.hostname!==ip||control.protocol!=='http:'||control.username||control.password)return;
 const manager=(xml.match(/<service(?:\s[^>]*)?>[\s\S]*?<\/service>/gi)||[]).find(x=>/urn:schemas-upnp-org:service:ConnectionManager:[1-9]/.test(x));
 const accepts=manager?await sinkTypes(new URL(tag(manager,'controlURL'),base),tag(manager,'serviceType'),ip).catch(()=>undefined):undefined;
 const sound=(xml.match(/<service(?:\s[^>]*)?>[\s\S]*?<\/service>/gi)||[]).find(x=>/urn:schemas-upnp-org:service:RenderingControl:[1-9]/.test(x));let render;
 if(sound){const u=new URL(tag(sound,'controlURL'),base);if(u.hostname===ip&&u.protocol==='http:'&&!u.username&&!u.password)render={control:u.href,service:tag(sound,'serviceType')};}
 const udn=tag(xml,'UDN').slice(0,120);
 return {control:control.href,service:tag(service,'serviceType'),...(render?{render}:{}),...(udn?{deviceId:udn}:{}),name:tag(xml,'friendlyName')||'DLNA TV',...(accepts?.length?{accepts}:{})};
}
/** MIME types the renderer lists in GetProtocolInfo, lower case. Many TVs only accept a stream announced under one of these names. */
async function sinkTypes(control,service,ip){
 if(control.hostname!==ip||control.protocol!=='http:')return;
 const body='<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:GetProtocolInfo xmlns:u="'+escapeXML(service)+'"></u:GetProtocolInfo></s:Body></s:Envelope>';
 const r=await fetch(control,{method:'POST',body,headers:{'Content-Type':'text/xml; charset=utf-8','SOAPACTION':'"'+service+'#GetProtocolInfo"'},redirect:'error',signal:AbortSignal.timeout(1900)});
 if(!r.ok){await r.body?.cancel();return;}
 const sink=tag(await limitedText(r,200000),'Sink');
 return [...new Set(sink.split(',').map(x=>x.split(':')[2]?.trim().toLowerCase()).filter(Boolean))].slice(0,400);
}
const ALIASES=[
 ['application/vnd.apple.mpegurl','application/x-mpegurl','audio/mpegurl','audio/x-mpegurl','video/m3u8','video/x-mpegurl','application/mpegurl'],
 ['video/mp4','video/x-mp4','video/mpeg4','video/mpg4','video/m4v','video/x-m4v'],
 ['video/x-matroska','video/x-mkv','video/mkv'],
 ['video/mp2t','video/vnd.dlna.mpeg-tts','video/mpeg-tts','video/mpeg'],
 ['video/webm'],['video/x-msvideo','video/avi','video/msvideo'],['video/quicktime','video/mov']];
/** The name for this stream's format that the renderer advertises, or the stream's own type when it lists none of them. */
export function dlnaMime(mime,accepts){
 const own=String(mime||'video/mp4').toLowerCase();
 if(!accepts?.length||accepts.includes(own)||accepts.includes('*'))return mime;
 const family=ALIASES.find(list=>list.includes(own));
 return family?.find(name=>accepts.includes(name))||mime;
}
export async function limitedText(response,max){const reader=response.body.getReader(),parts=[];let size=0;try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>max)throw Error('response too large');parts.push(Buffer.from(value));}return Buffer.concat(parts).toString();}finally{await reader.cancel().catch(()=>{});}}
export async function discoverTV({duration=2700,interfaces=localInterfaces()}={}){
 const receivers=new Map(),pending=[],locations=new Set();await Promise.all(interfaces.map(intf=>new Promise(done=>{
   const s=dgram.createSocket('udp4');let closed=false;
   function finish(){if(closed)return;closed=true;clearTimeout(timer);try{s.close();}catch{}done();}
   const timer=setTimeout(finish,duration);s.on('error',finish);
   s.on('message',(msg,peer)=>{if(closed||!localPeer(peer.address,intf)||msg.length>32000)return;
     if(msg.subarray(0,5).toString()==='HTTP/'){const location=/^location:\s*([^\r\n]+)/im.exec(msg.toString())?.[1]?.trim();if(!location||locations.has(location)||locations.size>=30)return;locations.add(location);
       pending.push(description(location,peer.address).then(d=>{if(d)receivers.set('dlna:'+peer.address,{...d,type:'DLNA',ip:peer.address,local:intf.address});}).catch(()=>{}));return;}
     try{for(const rec of castAnswers(msg)){const key='cast:'+peer.address+rec.key,old=receivers.get(key)||{type:rec.key.endsWith('._airplay._tcp.local')?'AirPlay':'Google Cast',ip:peer.address,local:intf.address,name:rec.key.split('.')[0]};Object.assign(old,rec);receivers.set(key,old);}}catch{}
   });
   s.bind(0,intf.address,()=>{try{s.setMulticastInterface(intf.address);s.setMulticastTTL(1);
     const announce=()=>{if(closed)return;for(const svc of ['_googlecast._tcp.local','_airplay._tcp.local'])s.send(query(svc),5353,'224.0.0.251');
       for(const st of ['urn:schemas-upnp-org:device:MediaRenderer:1','urn:schemas-upnp-org:service:AVTransport:1','ssdp:all'])s.send(Buffer.from('M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 1\r\nST: '+st+'\r\n\r\n'),1900,'239.255.255.250');};announce();setTimeout(announce,800).unref();}catch{finish();}});
 })));await Promise.allSettled(pending);return [...receivers.values()].filter(d=>d.type==='DLNA'||d.port);
}
const clock=s=>{const n=Math.max(0,Math.floor(s));return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');};
const seconds=s=>{const m=/^(\d+):(\d{1,2}):(\d{1,2})/.exec(s||'');return m?Number(m[1])*3600+Number(m[2])*60+Number(m[3]):null;};
async function soap(device,action,fields){
 const data=Object.entries({InstanceID:0,...fields}).map(([k,v])=>'<'+k+'>'+escapeXML(v)+'</'+k+'>').join('');
 const body='<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:'+action+' xmlns:u="'+escapeXML(device.service)+'">'+data+'</u:'+action+'></s:Body></s:Envelope>';
 const r=await fetch(device.control,{method:'POST',body,headers:{'Content-Type':'text/xml; charset=utf-8','SOAPACTION':'"'+device.service+'#'+action+'"'},redirect:'error',signal:AbortSignal.timeout(5500)});
 const answer=await limitedText(r,64000).catch(()=>'');if(r.ok)return answer;
 const code=Number(tag(answer,'errorCode'));throw Object.assign(Error('رفض التلفزيون أمر '+action+' · HTTP '+r.status),{upnp:code,format:action==='SetAVTransportURI'&&[704,714,715,716].includes(code)||action==='Play'&&[704,714].includes(code)});
}
export async function playDLNA(device,media,{retryDelay=700}={}){
 const mime=dlnaMime(media.mime,device.accepts);
 const metadata='<DIDL-Lite xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/"><item id="1" parentID="0" restricted="1"><dc:title>'+escapeXML(media.title)+'</dc:title><upnp:class>object.item.videoItem</upnp:class><res protocolInfo="http-get:*:'+escapeXML(mime)+':*">'+escapeXML(media.url)+'</res></item></DIDL-Lite>';
 await soap(device,'SetAVTransportURI',{CurrentURI:media.url,CurrentURIMetaData:metadata});
 // Some renderers refuse Play while they are still opening the new URI (UPnP 701 "transition not available").
 for(let attempt=0;;attempt++){
   try{await soap(device,'Play',{Speed:1});break;}
   catch(e){if(attempt>=2)throw e;await new Promise(ok=>setTimeout(ok,retryDelay));}
 }
 const start=media.converted||media.live?0:Math.max(0,media.position||0),render=device.render,sound=(action,fields={})=>soap(render,action,{Channel:'Master',...fields});
 let last={position:start},moved=start<=5,was=false,volume,muted,heard=0;
 const seek=to=>soap(device,'Seek',{Unit:'REL_TIME',Target:clock(to)});
 return {stop:()=>soap(device,'Stop',{}),can:['play','pause',...(media.live||media.converted?[]:['seek']),...(render?['volume','mute']:[])],
   async control(action,value){
     if(action==='play')await soap(device,'Play',{Speed:1});else if(action==='pause')await soap(device,'Pause',{});
     else if(action==='seek'){await seek(value);last={...last,position:value};moved=true;}
     else if(action==='volume'&&render){await sound('SetVolume',{DesiredVolume:Math.round(value)});volume=Math.round(value);}
     else if(action==='mute'&&render){await sound('SetMute',{DesiredMute:value?1:0});muted=Boolean(value);}
     else throw Error('التلفزيون ده مش بيدعم الأمر ده');
   },
   async state(){
     const now=tag(await soap(device,'GetTransportInfo',{}),'CurrentTransportState');
     const playing=now==='PLAYING',stopped=now==='STOPPED'||now==='NO_MEDIA_PRESENT';
     if(playing)was=true;
     if(!stopped&&!media.live){const info=await soap(device,'GetPositionInfo',{}).catch(()=>''),at=seconds(tag(info,'RelTime')),all=seconds(tag(info,'TrackDuration'));
       if(at!==null&&(moved||at>=start-3))last={position:at,duration:all||last.duration};
       // It starts at the beginning: the place that was reached is asked for as soon as it plays.
       if(playing&&!moved){moved=true;await seek(start).then(()=>{last={...last,position:start};},()=>{});}}
     if(render&&Date.now()-heard>4000){heard=Date.now();const v=tag(await sound('GetVolume').catch(()=>''),'CurrentVolume'),m=tag(await sound('GetMute').catch(()=>''),'CurrentMute');if(/^\d+$/.test(v))volume=Number(v);if(m)muted=/^(?:1|true|yes)$/i.test(m);}
     return {phase:playing?'playing':now==='PAUSED_PLAYBACK'?'paused':stopped?(was?'stopped':'waiting'):now?'loading':'unknown',...last,volume,muted};
   }};
}
function varint(n){const bytes=[];while(n>=128){bytes.push((n&127)|128);n>>>=7;}return Buffer.from([...bytes,n]);}
export function castPacket(from,to,ns,body){
 const str=(k,v)=>{const b=Buffer.from(v);return Buffer.concat([Buffer.from([k*8+2]),varint(b.length),b]);};
 const msg=Buffer.concat([Buffer.from([8,0]),str(2,from),str(3,to),str(4,ns),Buffer.from([40,0]),str(6,JSON.stringify(body))]);
 const len=Buffer.alloc(4);len.writeUInt32BE(msg.length);return Buffer.concat([len,msg]);
}
export function unpackCast(b){let off=0;const fields={};
 function read(){let n=0;for(let i=0;i<5&&off<b.length;i++){const x=b[off++];n+=(x&127)*2**(7*i);if(!(x&128))return n;}throw Error('cast data');}
 while(off<b.length){const code=read(),k=code>>3,wire=code&7;if(!wire){read();continue;}if(wire!==2)throw Error('cast field');const len=read();if(off+len>b.length)throw Error('cast size');fields[k]=b.toString('utf8',off,off+len);off+=len;}
 return {from:fields[2],ns:fields[4],body:JSON.parse(fields[6]||'{}')};
}
export function playCast(device,media,{connect=tls.connect}={}){
 return new Promise((ok,bad)=>{
   const sender='sender-'+randomUUID(),prefix='urn:x-cast:com.google.cast.',dest='receiver-0',s=connect({host:device.ip,port:device.port,rejectUnauthorized:false});
   let buf=Buffer.alloc(0),target='',mediaId=null,ready=false,closed=false,request=10,now=null,volume,muted,over='';
   const canMark=media.tracks?.length,ask=body=>{if(closed)throw Error('انقطع الاتصال بالتلفزيون');send(target,'media',{...body,mediaSessionId:mediaId,requestId:++request});};
   const send=(id,ns,body)=>{if(!s.destroyed)s.write(castPacket(sender,id,prefix+ns,body));};
   function end(err){if(closed)return;closed=true;clearTimeout(timeout);clearInterval(heartbeat);s.destroy();if(!ready)bad(err||Error('تعذر بدء العرض على التلفزيون'));}
   const timeout=setTimeout(()=>end(Error('لم يؤكد التلفزيون بدء العرض')),15000);
   const heartbeat=setInterval(()=>send(dest,'tp.heartbeat',{type:'PING'}),5000);heartbeat.unref();
   s.on('secureConnect',()=>{send(dest,'tp.connection',{type:'CONNECT',origin:{}});send(dest,'receiver',{type:'LAUNCH',appId:'CC1AD845',requestId:1});});
   s.on('error',end);s.on('close',()=>end());
   s.on('data',chunk=>{try{buf=Buffer.concat([buf,chunk]);while(buf.length>=4){
     const size=buf.readUInt32BE();if(size>1048576)throw Error('cast size');if(buf.length<size+4)break;
     const {ns,body,from}=unpackCast(buf.subarray(4,4+size));buf=buf.subarray(4+size);
     if(ns===prefix+'tp.heartbeat'&&body.type==='PING')send(from,'tp.heartbeat',{type:'PONG'});
     if(['LOAD_FAILED','INVALID_REQUEST','LAUNCH_ERROR','LOAD_CANCELLED'].includes(body.type))throw Object.assign(Error('التلفزيون لم يقبل صيغة الفيديو'),{format:body.type==='LOAD_FAILED'});
     if(body.type==='RECEIVER_STATUS'&&body.status){const v=body.status.volume;if(v&&Number.isFinite(v.level))volume=Math.round(v.level*100);if(v&&typeof v.muted==='boolean')muted=v.muted;if(ready&&target&&body.status.applications&&!body.status.applications.some(a=>a.transportId===target))over='stopped';}
     if(!target&&body.type==='RECEIVER_STATUS'){target=body.status?.applications?.find(a=>a.appId==='CC1AD845')?.transportId||'';if(target){send(target,'tp.connection',{type:'CONNECT',origin:{}});send(target,'media',{type:'LOAD',requestId:2,autoplay:true,currentTime:media.live?0:media.position||0,media:{contentId:media.url,contentType:media.mime,streamType:media.live?'LIVE':'BUFFERED',...(media.duration>0&&!media.live?{duration:media.duration}:{}),...(canMark?{tracks:media.tracks}:{}),metadata:{metadataType:0,title:media.title}},...(canMark?{activeTrackIds:[media.tracks[0].trackId]}:{})});}}
     if(body.type==='MEDIA_STATUS'&&body.status?.length){const item=body.status[0];if(item.idleReason==='ERROR')throw Object.assign(Error('التلفزيون لم يقبل صيغة الفيديو'),{format:true});if(item.playerState==='IDLE'&&ready)over=item.idleReason==='FINISHED'?'ended':item.idleReason?'stopped':over;
       if(Number.isFinite(item.currentTime))now={at:Date.now(),state:item.playerState,position:item.currentTime,duration:item.media?.duration||now?.duration};mediaId=item.mediaSessionId;
       if(!ready&&mediaId&&['PLAYING','BUFFERING','PAUSED'].includes(item.playerState)){ready=true;clearTimeout(timeout);ok({stop:async()=>{send(target,'media',{type:'STOP',mediaSessionId:mediaId,requestId:3});s.end();end();},
         can:['play','pause','volume','mute',...(media.live||media.converted?[]:['seek']),...(canMark?['captions']:[])],
         async control(action,value){
           if(action==='play'||action==='pause')ask({type:action==='play'?'PLAY':'PAUSE'});else if(action==='seek'){ask({type:'SEEK',currentTime:value});if(now)now={...now,at:Date.now(),position:value};}
           else if(action==='volume'||action==='mute'){if(closed)throw Error('انقطع الاتصال بالتلفزيون');send(dest,'receiver',{type:'SET_VOLUME',volume:action==='volume'?{level:value/100}:{muted:Boolean(value)},requestId:++request});}
           else if(action==='captions'&&canMark)ask({type:'EDIT_TRACKS_INFO',activeTrackIds:value?[media.tracks[0].trackId]:[]});else throw Error('التلفزيون ده مش بيدعم الأمر ده');
         },
         async state(){
           if(over)return {phase:over,position:now?.position,duration:now?.duration,volume,muted};if(closed)throw Error('انقطع الاتصال بالتلفزيون');
           ask({type:'GET_STATUS'});if(volume===undefined)send(dest,'receiver',{type:'GET_STATUS',requestId:++request});const playing=now?.state==='PLAYING';
           return {phase:playing?'playing':now?.state==='PAUSED'?'paused':'loading',position:now?now.position+(playing?(Date.now()-now.at)/1000:0):0,duration:now?.duration,volume,muted};
         }});}}
   }}catch(e){end(e);}});
 });
}

