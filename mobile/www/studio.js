/* A film that this page cannot take apart. The player of the app does it and sends its picture and its sound in parcels (Studio.java);
 * here they become one stream for the room, and the clock of the film comes from there. */
import {shell} from './shell.js';
const HEAD=22;
/** Cuts a row of bytes into parcels, however it arrives. */
export function parcels(take){
 let had=new Uint8Array(0);
 return bytes=>{const all=had.length?new Uint8Array(had.length+bytes.length):bytes;if(had.length){all.set(had);all.set(bytes,had.length);}let at=0;
  while(all.length-at>=HEAD){const v=new DataView(all.buffer,all.byteOffset+at),size=v.getUint32(2);if(all.length-at<HEAD+size)break;take({kind:v.getUint8(0),key:v.getUint8(1)===1,time:v.getFloat64(6),now:v.getFloat64(14),body:all.subarray(at+HEAD,at+HEAD+size)});at+=HEAD+size;}
  had=all.slice(at);};
}
let serial=0;
export async function studio(ask,{changed,failed}){
 const token='s'+(++serial)+Date.now().toString(36),s={t:ask.at||0,length:0,playing:false,want:true,ended:false};let tracks=null,words='';const stop=new AbortController();let at=performance.now(),closed=false,eye=null,made=null,writer=null,ink=null,next=0;
 shell.on('studio',m=>{const n=JSON.parse(m.text);if(closed||n.token!==token)return;at=performance.now();Object.assign(s,{t:n.t,length:n.d,playing:n.playing,want:n.want});if(n.error)return void failed(n.error);const over=n.ended&&!s.ended;s.ended=n.ended;changed(over?'ended':'');});
 shell.on('studio-tracks',m=>{const n=JSON.parse(m.text);if(closed||n.token!==token)return;tracks=n;changed('tracks');});shell.on('studio-words',m=>{const n=JSON.parse(m.text);if(closed||n.token!==token)return;words=n.words;changed('words');});
 const {url}=await shell.shareFilm({...ask,studio:token});
 const sound=new AudioContext(),out=sound.createMediaStreamDestination();sound.resume().catch(()=>{});
 if(globalThis.MediaStreamTrackGenerator){made=new MediaStreamTrackGenerator({kind:'video'});writer=made.writable.getWriter();}
 else{const c=document.createElement('canvas');ink=c.getContext('2d');made=c.captureStream(30).getVideoTracks()[0];}
 const stream=new MediaStream([made,...out.stream.getAudioTracks()]),show=f=>{if(closed)return f.close();if(writer){if(writer.desiredSize<=0)return f.close();writer.write(f).catch(()=>{});return;}const c=ink.canvas;if(c.width!==f.displayWidth||c.height!==f.displayHeight){c.width=f.displayWidth;c.height=f.displayHeight;}ink.drawImage(f,0,0);f.close();};
 function picture(p){
  if(!eye||eye.state==='closed'){if(!p.key)return;eye=new VideoDecoder({output:show,error:()=>{eye=null;}});eye.configure({codec:'avc1.42E01F',optimizeForLatency:true});}
  if(eye.decodeQueueSize>20&&!p.key)return;try{eye.decode(new EncodedVideoChunk({type:p.key?'key':'delta',timestamp:Math.round(p.time*1000),data:p.body}));}catch{eye=null;}
 }
 /** The sound comes before its picture. Each piece waits for its own moment, and follows the last one without a gap. */
 function voice(p){
  const v=new DataView(p.body.buffer,p.body.byteOffset,p.body.length),rate=v.getUint32(0),n=(p.body.length-4)/4|0;if(!n||rate<8000)return;const b=sound.createBuffer(2,n,rate),l=b.getChannelData(0),r=b.getChannelData(1);for(let i=0;i<n;i++){l[i]=v.getInt16(4+i*4,true)/32768;r[i]=v.getInt16(6+i*4,true)/32768;}
  const lead=(p.time-p.now)/1000,due=sound.currentTime+Math.max(0,lead)+.12;if(lead<-.4||lead>6)return;if(Math.abs(due-next)>.15||next<sound.currentTime)next=Math.max(due,sound.currentTime+.02);
  const node=sound.createBufferSource();node.buffer=b;node.connect(out);node.start(next);playing.add(node);node.onended=()=>playing.delete(node);next+=b.duration;
 }
 const playing=new Set(),hush=()=>{for(const n of playing)try{n.stop();}catch{}playing.clear();next=0;};
 (async()=>{try{const read=(await fetch(url,{signal:stop.signal})).body.getReader(),cut=parcels(p=>p.kind===1?picture(p):voice(p));let since=performance.now();for(;;){const {done,value}=await read.read();if(done||closed)break;cut(value);
  // Parcels that wait in a heap would be read in one breath, and nothing else of the page would run until the last of them.
  if(performance.now()-since>14){await new Promise(ok=>setTimeout(ok));since=performance.now();}}}catch{}if(!closed)failed('line');})();
 return {stream,state:s,get tracks(){return tracks;},get words(){return words;},track(kind,k){if(kind==='text'&&words){words='';changed('words');}shell.studio('track',0,{kind,k});},get t(){return s.t+(s.playing?(performance.now()-at)/1000:0);},
  play(){s.want=true;shell.studio('play');},pause(){s.want=false;s.playing=false;hush();shell.studio('pause');},seek(t){hush();s.t=t;at=performance.now();s.ended=false;shell.studio('seek',t);},
  close(){if(closed)return;closed=true;stop.abort();hush();if(eye&&eye.state!=='closed')eye.close();writer?.close().catch(()=>{});made.stop();sound.close();}};
}
