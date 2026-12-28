/* Two kinds of rooms, one way to be in them. `peek` shows the invitation, `join` asks for a seat, and `social` is the pulse of the room. */
import {description} from './party/rtc.js';
import {cloudCall,guestCall} from './party/call.js';
import {wire} from './party/wire.js';
import {shell} from './shell.js';
const HOME=/^http:\/\/((?:10|127)(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}):(\d{2,5})\/#([0-9a-f]{48})\b/,WIDE=/^(https:\/\/[a-z0-9.-]+(?::\d{2,5})?|http:\/\/127\.0\.0\.1:\d+)\/#([0-9a-f]{64})\b/;
/** Finds the invitation in whatever was pasted, shared or read from a code. */
export function read(text){
 for(const word of String(text||'').match(/https?:\/\/\S+/gi)||[]){
  const wide=WIDE.exec(word);if(wide)return {kind:'wide',base:wide[1],token:wide[2],link:wide[0]};
  const home=HOME.exec(word);if(home)return {kind:'home',base:`http://${home[1]}:${home[2]}`,token:home[3],link:home[0]};
 }
 return null;
}
const refused=(status,why)=>Object.assign(Error(why||'refused'),{status});
/** `film(stream)` is called whenever the picture comes, also after a broken line. */
export function enter(invite,events){return invite.kind==='home'?home(invite,events):wide(invite,events);}

function home({base,token:door,seat:had},{film,lost,move=()=>{}}){
 let secure='',seat=had||door,pc=null,timer,closed=false,misses=0,broken=0;
 const send=async(action,extra={})=>{
  const big=extra.data?.op==='send',{status,text}=await shell.signal(base,seat,JSON.stringify({token:seat,action,...extra}),big?30000:8000);
  if(status!==200)throw refused(status);return JSON.parse(text);
 };
 function drop(){const old=pc;pc=null;old?.close();}
 async function look(){
  if(closed)return;
  try{
   const {offer}=await send('poll');misses=0;if(closed)return;
   if(offer&&!pc){
    const mine=pc=new RTCPeerConnection(),stream=new MediaStream();
    mine.ontrack=e=>{stream.addTrack(e.track);if(mine===pc)film(stream);};
    // A line that broke, as when the phone was away for a while, is asked for again from the same seat.
    mine.onconnectionstatechange=()=>{if(mine===pc&&mine.connectionState==='failed'){drop();if(++broken>4)lost();else send('resume').catch(()=>{});}else if(mine===pc&&mine.connectionState==='connected')broken=0;};
    await send('answer',{sdp:await description(mine,offer)});
   }
  }catch(e){if(!closed&&(e.status===403||++misses>4))return lost();}
  if(!closed)timer=setTimeout(look,1200);
 }
 return {online:false,hold(){},call:()=>guestCall(send),
  peek:()=>send('peek').catch(e=>e.status?{}:{away:true}),
  async join(who){seat=door;const r=await send('join',who);seat=r.id;secure=r.secure||'';look();},
  /** The seat that this guest already has, on the secure page of the same room. */
  async resume(){const r=await send('resume');secure=r.secure||'';look();},
  /** A plain page is not given the microphone by a browser. The room has a secure one, and the seat goes with the guest. */
  get move(){return !secure||isSecureContext?undefined:async()=>{await send('moving');move();closed=true;clearTimeout(timer);drop();location.href=secure+'/#'+door+'~'+seat;};},
  async social(data){try{return await send('social',{data});}catch(e){if(e.status===403)lost();throw e;}},
  close(tell=true){if(closed)return;closed=true;clearTimeout(timer);drop();if(tell&&seat!==door)send('leave').catch(()=>{});}};
}

function wide({base,token},{film,lost}){
 let line=wire(base,token),pc=null,seen=0,busy=false,again=0,misses=0,closed=false,seated=false,off=false;
 async function watch(){
  if(busy||closed||off||performance.now()<again)return;busy=true;
  try{
   const offer=await line.ask('watch'),mine=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}],bundlePolicy:'max-bundle'}),stream=new MediaStream(),old=pc;
   mine.ontrack=e=>{stream.addTrack(e.track);if(mine===pc)film(stream);};
   mine.onconnectionstatechange=()=>{if(mine===pc&&mine.connectionState==='failed'){seen=0;again=performance.now()+2000;}};
   pc=mine;await line.ask('answer',{sdp:await description(mine,offer.sdp)});old?.close();if(off){pc=null;mine.close();return;}seen=offer.gen;
  }catch{again=performance.now()+2500;}finally{busy=false;}
 }
 const self={online:true,/** The film of this guest comes from their own subscription, so the picture of the host is not fetched. */hold(on){off=on;seen=again=0;if(on){const old=pc;pc=null;old?.close();}},call:()=>cloudCall({ask:(action,data)=>line.ask(action,data,10000),social:self.social}),
  peek:()=>line.ask('peek',{},7000).catch(e=>e.status?{}:{away:true}),
  async join(who){const {id}=await line.ask('join',who,9000);line.seat(id);seated=true;},
  async social(data){
   let state;
   try{state=await line.ask('social',data,data.op==='send'?30000:7000);misses=0;}
   catch(e){if(!closed&&(e.status===410||e.status===403||!e.status&&!['send','voice'].includes(data.op)&&++misses>3))lost();throw e;}
   if(state.cast&&state.cast!==seen)watch();return state;
  },
  close(tell=true){if(closed)return;closed=true;if(tell&&seated)line.ask('leave').catch(()=>{});line.close();pc?.close();}};
 return self;
}
