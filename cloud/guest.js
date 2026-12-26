import {lounge,appDoor} from './lounge.js';
import {description} from './rtc.js';
import {wire} from './wire.js';
const $=s=>document.querySelector(s),video=$('video'),form=$('form'),message=$('main>p[role=status]'),root=$('main');
appDoor(form,location.hash.slice(1));
let chat,line,pc=null,seen=0,busy=false,again=0,misses=0,done=false;
function close(text){
 if(done)return;
 done=true;chat?.dispose();line?.ask('leave').catch(()=>{});line?.close();pc?.close();video.srcObject=null;
 video.hidden=true;root.append(message);message.classList.remove('pr-hidden');message.textContent=text;
}
addEventListener('pagehide',()=>{if(form.hidden)close('غادرت الغرفة');});
addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
// Phones refuse autoplay with sound: start the picture muted, and turn the sound on at the first tap.
const play=()=>video.play().catch(()=>{
 video.muted=true;
 video.play().then(()=>{
  chat?.note('الصورة شغالة من غير صوت. المس الشاشة عشان الصوت يشتغل');
  addEventListener('pointerdown',()=>{video.muted=false;video.play().catch(()=>{});chat?.note('');},{once:true,capture:true});
 },()=>{video.muted=false;chat?.note('دوس تشغيل عشان الفيلم يبدأ عندك');});
});
/** Takes the film from the nearest place of the network. A new sending of the host, or a line that broke, takes it again. */
async function watch(gen){
 if(busy||done||performance.now()<again)return;busy=true;let next;
 try{
  const offer=await line.ask('watch');next=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}],bundlePolicy:'max-bundle'});
  const stream=new MediaStream(),mine=next;
  mine.ontrack=e=>{stream.addTrack(e.track);if(video.srcObject!==stream)video.srcObject=stream;video.hidden=false;message.textContent='';play();};
  mine.onconnectionstatechange=()=>{if(mine===pc&&mine.connectionState==='failed'){seen=0;again=performance.now()+2000;}};
  const old=pc;pc=mine;await line.ask('answer',{sdp:await description(mine,offer.sdp)});old?.close();seen=offer.gen;
 }catch{again=performance.now()+2500;}
 finally{busy=false;}
}
form.onsubmit=async e=>{
 e.preventDefault();const button=form.querySelector('button');button.disabled=true;message.textContent='';
 try{
  line=wire(location.origin,location.hash.slice(1));
  const {id}=await line.ask('join',{avatar:Number(form.querySelector('[name=tint]:checked').value),name:form.querySelector('input').value.trim()},9000);
  line.seat(id);form.hidden=true;message.textContent='مستنيين صاحب الغرفة يدخّلك';
  chat=lounge({root,video,status:message,online:true,leave:()=>close('غادرت الغرفة'),request:async data=>{
   let state;
   try{state=await line.ask('social',data,data.op==='send'?30000:12000);misses=0;}catch(err){if(err.status===410||err.status===0&&!['send','voice'].includes(data.op)&&++misses>2)close('انتهت الغرفة أو انقطع الاتصال');throw err;}
   if(state.phase){
    const text=video.hidden&&state.film!==false&&state.phase==='live'?'الفيلم بيوصل عندك':'';if(message.textContent!==text)message.textContent=text;
    if(state.cast&&state.cast!==seen)watch(state.cast);
   }
   if(state.title)document.title=state.title;
   return state;
  }});
 }catch(err){line?.close();button.disabled=false;message.textContent=err.status===409?'في طلبات كتير مستنية الموافقة. جرّب كمان شوية':'الدعوة غير متاحة أو انتهت الغرفة';}
};
