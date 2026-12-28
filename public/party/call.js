// The open call on the home network: everybody speaks and hears at once, straight between the devices.
import {clear,description,STUN} from './rtc.js';
import {loudness,relayCall} from './voice.js';
/** Over the internet: a real call. The voice goes up once to the SFU, and the voices of the others come down, each on its own. Where a line does not let it through, the voice goes in pieces with the messages of the room. */
export function cloudCall({ask,social}){
 let pc=null,volume=1,serial=0,timer,ear,relay=null,spoke=false;const ears=new Map();
 const hush=number=>{const e=ears.get(number);if(!e)return;ears.delete(number);e.out?.close();if(e.el){e.el.pause();e.el.srcObject=null;}};
 function drop(tell){clearTimeout(timer);clearInterval(ear);for(const n of [...ears.keys()])hush(n);const old=pc;pc=null;if(old){old.close();if(tell)ask('call',{off:true}).catch(()=>{});}}
 function stop(tell=true){serial++;relay?.stop();relay=null;drop(tell);}
 const wake=()=>{for(const e of ears.values())if(e.el?.paused)e.el.play().catch(()=>{});};
 const joined=link=>new Promise((ok,no)=>{const late=setTimeout(()=>no(Error('late')),12000),see=()=>{if(link.connectionState==='connected'){clearTimeout(late);link.removeEventListener('connectionstatechange',see);ok();}else if(['failed','closed'].includes(link.connectionState)){clearTimeout(late);link.removeEventListener('connectionstatechange',see);no(Error('line'));}};link.addEventListener('connectionstatechange',see);see();});
 async function connect(mine,stream){
  const link=pc=new RTCPeerConnection({iceServers:STUN,bundlePolicy:'max-bundle'}),track=stream?.getAudioTracks()[0];
  if(!track){await ask('call',{listen:true});return link;}
  const up=link.addTransceiver(track,{direction:'sendonly'}),sdp=await description(link);if(mine!==serial)return null;
  const {n,sdp:answer}=await ask('call',{sdp,mid:up.mid});if(mine!==serial)return null;
  await link.setRemoteDescription({type:'answer',sdp:answer});clear(up.sender);
  await joined(link);
  // It is told of once the sound has really left. The SFU would keep everybody waiting for a line that brings nothing yet.
  (async()=>{while(pc===link&&mine===serial){const all=await up.sender.getStats().catch(()=>null);if(all&&[...all.values()].some(s=>s.type==='outbound-rtp'&&s.packetsSent>2))return ask('ready',{n}).catch(()=>ask('ready',{n}));await new Promise(ok=>setTimeout(ok,150));}})().catch(()=>{});return link;
 }
 async function hear(link,mine,v){
  const e={n:v.n,again:performance.now()+4000};ears.set(v.number,e);
  try{
   const {sdp,mid}=await ask('hear',{number:v.number});if(mine!==serial||pc!==link)return;
   const answer=await description(link,sdp);if(mine!==serial||pc!==link)return;await ask('heard',{sdp:answer});if(mine!==serial||ears.get(v.number)!==e)return;
   e.receiver=link.getTransceivers().find(t=>t.mid===mid).receiver;e.el=new Audio();e.el.srcObject=new MediaStream([e.receiver.track]);e.out=loudness(e.el);e.out.set(volume);e.el.play().catch(()=>{});
   // Who only listens has no line before the first voice, and the SFU takes no second one until it stands.
   await joined(link);
  }catch{e.broken=true;}
 }
 const self={stop,talking(on){spoke||=on;relay?.talking?.(on);},volume(v){volume=v;relay?.volume(v);for(const e of ears.values())e.out?.set(v);},async start({stream,heard,failed}){
  stop(false);const mine=serial;let link=null,good=performance.now();
  const pieces=async beside=>{const r=relay=relayCall(social,beside?{beside:true,skip:n=>!!ears.get(n)?.el}:{});r.volume(volume);await r.start({stream,heard,failed:beside?()=>{if(relay===r)relay=null;}:()=>{if(mine===serial){stop();failed();}}});};
  const enter=async()=>{
   try{link=await connect(mine,stream);}catch{link=null;}
   if(mine!==serial)return;if(!link){drop(true);relay?.stop();return pieces(false);}
   // Once more over a new line when this one breaks, as when a phone leaves its Wi-Fi.
   link.onconnectionstatechange=()=>{if(link===pc&&mine===serial&&link.connectionState==='failed'){drop(false);enter().catch(()=>{if(mine===serial){stop();failed();}});}};
   // Not every server passes the loudness on beside the voice: it is taken from the sound itself.
   ear=setInterval(async()=>{for(const e of [...ears.values()]){const all=await e.receiver?.getStats().catch(()=>null);if(all&&[...all.values()].some(s=>s.type==='inbound-rtp'&&s.audioLevel>.02))return mine===serial&&heard();}},200);good=performance.now();await look();
  };
  async function look(){
   const now=link,talks=spoke;spoke=false;
   try{
    const r=await ask('voices',{talks});if(mine!==serial||pc!==now)return;good=performance.now();
    for(const [number,e] of [...ears])if(!r.voices.some(v=>v.number===number&&v.n===e.n)||e.broken&&performance.now()>e.again)hush(number);
    for(const v of r.voices)if(!ears.has(v.number)){await hear(now,mine,v);if(mine!==serial||pc!==now)return;}
    if(r.old&&!relay)pieces(true).catch(()=>{});else if(!r.old&&relay){relay.stop();relay=null;}
   }catch{if(mine!==serial||pc!==now)return;if(performance.now()-good>15000){stop();return failed();}}
   timer=setTimeout(look,700);
  }
  await enter();
 }};
 globalThis.document?.addEventListener('pointerdown',wake);return self;
}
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
  if(track)clear(line.sender);const {n}=await send('voice',{sdp:await description(link)});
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
  try{const sdp=await description(pc,voice.sdp);if(seats.get(id)===s){clear(pc.getSenders()[0]);await answer(id,voice.n,sdp);}}catch{if(seats.get(id)===s)shut(id);}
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
