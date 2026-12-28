import {description,preferCard,STUN} from './rtc.js';
import {wire} from './wire.js';
const RATE={high:[6000000,1],mid:[3500000,1],low:[1200000,2]};
/** The host's side of a room on the internet. The film goes up once, whatever the number of guests. `open` opens the room and gives its address.
 * A film that is `steady` gives its picture also while it stands, so nothing has to be taken from it. `card` tells whether this device makes H.264 without tiring its processor. */
export function onlineParty({open,film,steady=()=>false,video,level='high',card=true,playing=()=>!video.paused&&!video.ended&&video.readyState>2,failed,notice,line:join=wire}){
 let line,pc=null,lines=[],closed=false,busy=false,tries=0,counted=0,alone=0,heard=null,source=null,paint,drawn='',since=0,made=0;
 // A track that is silent for half a minute is dropped on the way, so a paused film goes on as a still picture, and the sound as silence.
 const still=document.createElement('canvas');still.width=1280;still.height=720;const ink=still.getContext('2d');ink.fillRect(0,0,1280,720);const picture=still.captureStream(4).getVideoTracks()[0];
 const sound=new AudioContext(),out=sound.createMediaStreamDestination();sound.resume().catch(()=>{});
 const live=(s,kind)=>s?.getTracks().find(t=>t.kind===kind&&t.readyState==='live')||null;
 function sync(){
  if(closed)return;const s=film(),track=live(s,'video'),moving=track&&(steady()||!video.paused&&!video.ended),want=moving?track:picture;
  if(moving){track.contentHint='motion';drawn='';}
  else{
   const at=track&&video.videoWidth&&video.readyState>1?video.currentTime+' '+video.videoWidth:'';
   // The picture is taken from the film once. Taking it can hold a phone up for long, and the track only needs to go on.
   if(at&&at===drawn)ink.drawImage(still,0,0,1,1,0,0,1,1);
   else if(at){drawn=at;const k=Math.min(1,1280/video.videoWidth),w=Math.round(video.videoWidth*k/2)*2,h=Math.round(video.videoHeight*k/2)*2;if(still.width!==w||still.height!==h){still.width=w;still.height=h;}try{ink.drawImage(video,0,0,w,h);}catch{}}
   else if(!track)ink.fillRect(0,0,still.width,still.height);
  }
  const voice=live(s,'audio');
  if(voice!==heard){source?.disconnect();heard=voice;source=voice?sound.createMediaStreamSource(new MediaStream([voice])):null;source?.connect(out);}
  const sender=lines[0]?.sender;if(pc&&sender&&sender.track!==want)sender.replaceTrack(want).catch(()=>{});
 }
 function quality(to=level){
  level=to;const sender=lines[0]?.sender,p=sender?.getParameters();if(!p?.encodings?.length)return;
  [p.encodings[0].maxBitrate,p.encodings[0].scaleResolutionDownBy]=RATE[level]||RATE.high;sender.setParameters(p).catch(()=>{});
 }
 function drop(){const old=pc;pc=null;lines=[];counted=0;since=0;old?.close();}
 /** Some devices say that they make H.264 and then hardly make a picture of it. Asked every second: a film that runs and gives none for eight of them is sent once more, in the other way. */
 async function runs(){
  const mine=pc,sender=lines[0]?.sender;if(!card||!mine||mine.connectionState!=='connected'||!sender?.track||sender.track===picture||!playing())return void(since=0);
  let n=0;try{for(const s of (await sender.getStats()).values())if(s.type==='outbound-rtp')n+=s.framesEncoded||0;}catch{return;}
  if(pc!==mine||closed)return;if(!since||n-made>=8){since=Date.now();made=n;return;}
  if(Date.now()-since>8000){card=false;drop();}
 }
 async function start(){
  busy=true;const mine=pc=new RTCPeerConnection({iceServers:STUN,bundlePolicy:'max-bundle'});let slow;
  const lost=()=>{clearTimeout(slow);if(pc!==mine)return;drop();if(++tries===3)notice('تعذر إرسال الفيلم من جهازك. جرب شبكة أخرى أو أغلق برامج الـ VPN');};
  try{
   lines=[mine.addTransceiver(picture,{direction:'sendonly'}),mine.addTransceiver(out.stream.getAudioTracks()[0],{direction:'sendonly'})];preferCard(mine,card);sync();
   const sdp=await description(mine),{gen,sdp:answer}=await line.ask('publish',{sdp,lines:[{mid:lines[0].mid,kind:'video'},{mid:lines[1].mid,kind:'audio'}]});
   if(pc!==mine||closed)return mine.close();
   mine.onconnectionstatechange=()=>{
    if(mine.connectionState==='connected'){clearTimeout(slow);tries=0;line.ask('live',{gen}).catch(()=>{});}
    if(['failed','closed'].includes(mine.connectionState))lost();
   };
   slow=setTimeout(lost,15000);await mine.setRemoteDescription({type:'answer',sdp:answer});quality();
  }catch(e){if(e.status===507)failed(FULL);else lost();}
  finally{busy=false;}
 }
 /** Asked every second: is there anybody to send the film to? */
 function cast(wanted){
  if(closed)return;sync();
  if(wanted){alone=0;if(!pc&&!busy&&tries<12)start();else if(!busy)void runs();}
  else if(pc&&!alone)alone=Date.now();else if(pc&&Date.now()-alone>20000){alone=0;drop();}
 }
 async function sent(){
  if(!pc)return 0;let sum=0;for(const s of (await pc.getStats()).values())if(s.type==='outbound-rtp')sum+=(s.bytesSent||0)+(s.headerBytesSent||0);
  const more=sum-counted;counted=sum;return Math.max(0,more);
 }
 const turn=()=>sync();for(const e of ['pause','playing','seeked'])video.addEventListener(e,turn);
 paint=setInterval(sync,500);
 function close(){if(closed)return;closed=true;clearInterval(paint);for(const e of ['pause','playing','seeked'])video.removeEventListener(e,turn);drop();source?.disconnect();picture.stop();sound.close();line?.close();}
 return {cast,sync,quality,close,
  async api(action,token,data={}){
   if(action==='create'){const r=await open();if(closed)throw Error('closed');line=join(r.base,r.owner);return {owner:r.owner,url:r.base+'/#'+r.invite};}
   if(action==='stop'){const done=line?line.ask('stop').catch(()=>{}):null;close();return done;}
   const r=await line.ask(action,action==='social'?data.data:action==='poll'?{sent:await sent()}:data);
   if(r.full)failed(FULL);return r;
  }};
}
export const FULL='بلغنا الحد المجاني لهذا الشهر، فتوقفت الغرفة حتى لا تتحمل أي رسوم. المشاهدة على الشبكة نفسها متاحة';
