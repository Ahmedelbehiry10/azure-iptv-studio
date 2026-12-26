import {lounge,appDoor} from './lounge.js';
let chat;
import {description} from './rtc.js';
import {guestCall} from './call.js';
const $=s=>document.querySelector(s),video=$('video'),form=$('form'),msg=$('main>p[role=status]'),root=$('main');
// The secure page is given the seat that the guest already has, and the invite in case that seat is gone.
const [invite,seat]=location.hash.slice(1).split('~');history.replaceState(null,'','#'+invite);
if(!seat)appDoor(form,invite);
let secure,moved=false,token=seat||invite,pc,timer,done=false;
const send=async(action,extra={})=>{
 const r=await fetch('/signal',{method:'POST',headers:{'Content-Type':'application/json','X-Seat':token},body:JSON.stringify({token,action,...extra}),keepalive:action==='leave',signal:AbortSignal.timeout(extra.data?.op==='send'?30000:8000)});
 if(!r.ok)throw Error(r.status===429?'في طلبين من الجهاز ده مستنيين موافقة المضيف':'الدعوة غير متاحة أو انتهت الجلسة');
 return r.json();
};
function end(message){
 if(done)return;
 done=true;chat?.dispose();clearTimeout(timer);pc?.close();video.srcObject=null;video.hidden=true;root.append(msg);msg.classList.remove('pr-hidden');
 msg.textContent=message;
}
function leave(){if(moved)return;if(!done&&form.hidden)send('leave').catch(()=>{});end('غادرت الغرفة')}
window.addEventListener('pagehide',leave);
async function poll(){
 try{
  const {offer}=await send('poll');
  if(done)return;
  if(offer&&!pc){
   pc=new RTCPeerConnection();
   pc.ontrack=e=>{
    video.srcObject=e.streams[0];video.hidden=false;msg.textContent='';
    // Phones refuse autoplay with sound: start the picture muted, and turn the sound on at the first tap.
    video.play().catch(()=>{
     video.muted=true;
     video.play().then(()=>{
      chat?.note('الصورة شغالة من غير صوت. المس الشاشة عشان الصوت يشتغل');
      addEventListener('pointerdown',()=>{video.muted=false;video.play().catch(()=>{});chat?.note('')},{once:true,capture:true});
     },()=>{video.muted=false;chat?.note('دوس تشغيل عشان الفيلم يبدأ عندك')});
    });
   };
   pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')end('تعذر الاتصال بالمضيف. أعد فتح الدعوة')};
   await send('answer',{sdp:await description(pc,offer)});
  }
  if(!done)timer=setTimeout(poll,1200);
 }catch{end('انتهت الجلسة أو انقطع الاتصال')}
}
async function move(){
 try{await send('moving');moved=true;done=true;clearTimeout(timer);chat?.dispose();pc?.close();location.href=secure+'/#'+invite+'~'+token}
 catch{msg.textContent='تعذّر فتح الرابط المؤمّن'}
}
addEventListener('pageshow',e=>{if(e.persisted&&moved)location.reload()});
function enter(){
 form.hidden=true;msg.textContent='مستنيين صاحب الغرفة يدخّلك';
 chat=lounge({root,video,status:msg,leave,request:async data=>{
  const state=await send('social',{data});
  if(state.phase){const text=video.hidden&&state.film!==false&&state.phase==='live'?'الفيلم بيوصل عندك':'';if(msg.textContent!==text)msg.textContent=text;}
  if(state.title)document.title=state.title;
  return state;
 },call:{transport:guestCall(send),move:secure&&!isSecureContext?move:null}});
 poll();
}
form.onsubmit=async e=>{
 e.preventDefault();$('form button').disabled=true;
 try{
  const seat=await send('join',{avatar:Number(form.querySelector('[name=tint]:checked').value),name:$('input').value.trim()});
  token=seat.id;secure=seat.secure;enter();
 }catch(err){msg.textContent=err.message;$('form button').disabled=false}
};
if(seat)send('resume').then(r=>{secure=r.secure;enter();chat.note('الرابط مؤمّن. افتح المايك من «المكالمة والصوت»')}).catch(()=>{token=invite});

// The door already wears the theme of the host.
fetch('/look').then(r=>r.json()).then(({look})=>{document.body.dataset.look??=look}).catch(()=>{});
