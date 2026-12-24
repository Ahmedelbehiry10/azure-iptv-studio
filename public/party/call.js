// The open call on the home network: everybody speaks and hears at once, straight between the devices.
import {description} from './rtc.js';
import {loudness} from './voice.js';
/** A guest: one connection to the host, who sends back the voices of everybody else. */
export function guestCall(send){
 let pc,ear,out,volume=1,timer,serial=0;
 function stop(tell=true){serial++;clearInterval(timer);if(pc){pc.close();pc=null;if(tell)send('voice',{data:{off:true}}).catch(()=>{});}if(ear){out.close();ear.pause();ear.srcObject=null;ear=null;}}
 return {stop,volume(v){volume=v;out?.set(v)},async start({stream,heard,failed}){
  stop(false);const mine=serial,link=pc=new RTCPeerConnection(),track=stream?.getAudioTracks()[0];
  const line=track?link.addTransceiver(track,{direction:'sendrecv',streams:[stream]}):link.addTransceiver('audio',{direction:'recvonly'});
  // Phones let sound start only inside the tap, so the player is started now and the voices reach it later.
  ear=new Audio();ear.srcObject=new MediaStream([line.receiver.track]);out=loudness(ear);out.set(volume);ear.play().catch(()=>{});
  link.onconnectionstatechange=()=>{if(mine===serial&&link.connectionState==='failed'){stop();failed();}};
  const {n}=await send('voice',{sdp:await description(link)});
  for(let i=0;i<40&&mine===serial;i++){
   const state=await send('voice');if(mine!==serial)return;if(state.n!==n)throw Error('replaced');
   if(state.answer){await link.setRemoteDescription({type:'answer',sdp:state.answer});ear?.play().catch(()=>{});
    timer=setInterval(()=>{if(line.receiver.getSynchronizationSources?.().some(s=>s.audioLevel>0.02))heard();},150);return;}
   await new Promise(ok=>setTimeout(ok,350));
  }
  if(mine===serial){stop();throw Error('no answer');}
 }};
}
/** The host: takes in every voice, and gives each person all of the others but never their own. */
export function hostCall({answer,tell}){
 let audio,room,volume=1,self,timer,heard=()=>{},said='',disposed=false;const seats=new Map();
 const open=()=>{if(!audio){audio=new AudioContext({latencyHint:'interactive'});room=audio.createGain();room.gain.value=volume;room.connect(audio.destination);}audio.resume().catch(()=>{});timer??=setInterval(listen,200);return audio;};
 function port(stream){
  const source=audio.createMediaStreamSource(stream),gain=audio.createGain(),meter=audio.createAnalyser();meter.fftSize=1024;source.connect(gain).connect(meter);return {source,gain,meter,data:new Float32Array(1024)};
 }
 const loud=p=>{if(!p?.meter)return false;p.meter.getFloatTimeDomainData(p.data);let sum=0;for(const x of p.data)sum+=x*x;return Math.sqrt(sum/p.data.length)>0.012;};
 function shut(id){
  const s=seats.get(id);if(!s)return;seats.delete(id);s.pc.close();s.keep.srcObject=null;s.gain?.disconnect();s.source?.disconnect();for(const o of [...seats.values(),self])try{o?.gain?.disconnect(s.out);}catch{}
 }
 async function seat({id,number,voice}){
  shut(id);open();const pc=new RTCPeerConnection(),out=audio.createMediaStreamDestination(),keep=new Audio(),s={pc,out,keep,n:voice.n,number,blocked:false};keep.muted=true;seats.set(id,s);
  pc.addTrack(out.stream.getAudioTracks()[0],out.stream);
  for(const o of seats.values())if(o!==s)o.gain?.connect(out);self?.gain?.connect(out);
  pc.ontrack=({track})=>{
   if(seats.get(id)!==s)return;const stream=new MediaStream([track]);
   // Chromium gives a remote voice to the mixer only while some player holds it.
   keep.srcObject=stream;keep.play().catch(()=>{});Object.assign(s,port(stream));s.gain.gain.value=s.blocked?0:1;
   for(const o of seats.values())if(o!==s)s.gain.connect(o.out);if(self)s.gain.connect(room);
  };
  pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed'&&seats.get(id)===s)shut(id);};
  try{const sdp=await description(pc,voice.sdp);if(seats.get(id)===s)await answer(id,voice.n,sdp);}catch{if(seats.get(id)===s)shut(id);}
 }
 function listen(){
  const talking=[...seats.values()].filter(s=>!s.blocked&&loud(s)).map(s=>s.number);if(talking.length&&self)heard();if(self?.track?.enabled&&loud(self))talking.push(0);
  const inside=[...seats.values()].map(s=>s.number);if(self)inside.push(0);
  const now=JSON.stringify([inside,talking]);if(!inside.length&&!said)return;
  if(now!==said||performance.now()-listen.at>900){said=inside.length?now:'';listen.at=performance.now();tell({inside,talking});}
 }
 return {
  /** Follows the room: new callers, those who left, and those who were muted. */
  sync(members,people){
   if(disposed)return;for(const id of seats.keys())if(!members.some(m=>m.id===id&&m.voice))shut(id);
   for(const m of members){if(!m.admitted||!m.voice)continue;const s=seats.get(m.id);if(m.voice.sdp&&s?.n!==m.voice.n)void seat(m);
    const now=seats.get(m.id);if(now){now.blocked=!!people.find(p=>p.number===now.number)?.blocked;if(now.gain)now.gain.gain.value=now.blocked?0:1;}}
  },
  volume(v){volume=v;if(room)room.gain.value=v;},
  async start({stream,heard:hear}){
   open();this.stop();heard=hear;const track=stream?.getAudioTracks()[0];self=track?{...port(stream),track}:{};
   for(const s of seats.values()){self.gain?.connect(s.out);s.gain?.connect(room);}
  },
  stop(){if(!self)return;self.gain?.disconnect();self.source?.disconnect();self=null;for(const s of seats.values())try{s.gain?.disconnect(room);}catch{}},
  dispose(){disposed=true;this.stop();for(const id of [...seats.keys()])shut(id);clearInterval(timer);audio?.close();},
  get size(){return seats.size;}
 };
}
