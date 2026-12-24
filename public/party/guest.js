import {lounge} from './lounge.js';
let chat;
import {description} from './rtc.js';
import {guestCall} from './call.js';
const $=s=>document.querySelector(s),video=$('video'),form=$('form'),msg=$('p');
// The secure page is given the seat that the guest already has, and the invite in case that seat is gone.
const [invite,seat]=location.hash.slice(1).split('~');history.replaceState(null,'','#'+invite);
let resting=false,secure,moved=false,token=seat||invite,pc,timer,done=false;
const send=async(action,extra={})=>{
 const r=await fetch('/signal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,action,...extra}),keepalive:action==='leave',signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error(r.status===429?'في طلبين من الجهاز ده مستنيين موافقة المضيف':'الدعوة غير متاحة أو انتهت الجلسة');
 return r.json();
};
function end(message){
 if(done)return;
 done=true;chat?.dispose();clearTimeout(timer);pc?.close();video.srcObject=null;video.hidden=true;$('#exit').hidden=true;
 msg.textContent=message;
}
function leave(){if(moved)return;if(!done&&form.hidden)send('leave').catch(()=>{});end('غادرت الغرفة')}
$('#exit').onclick=leave;
window.addEventListener('pagehide',leave);
async function poll(){
 try{
  const {offer}=await send('poll');
  if(done)return;
  if(offer&&!pc){
   pc=new RTCPeerConnection();
   pc.ontrack=e=>{
    video.srcObject=e.streams[0];video.hidden=false;msg.textContent='معك الآن • تحكم في الصوت من جهازك';
    // Phones refuse autoplay with sound: start the picture muted, and turn the sound on at the first tap.
    video.play().catch(()=>{
     video.muted=true;
     video.play().then(()=>{
      msg.textContent='الصورة شغالة بدون صوت • المس الفيديو لتشغيل الصوت';
      const unmute=()=>{video.muted=false;video.play().catch(()=>{});msg.textContent='معك الآن • تحكم في الصوت من جهازك'};
      video.addEventListener('pointerdown',unmute,{once:true});
     },()=>{video.muted=false;msg.textContent='اضغط تشغيل لسماع الصوت ومتابعة العرض'});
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
 form.hidden=true;$('#exit').hidden=false;msg.textContent='في انتظار موافقة المضيف';
 chat=lounge(document.querySelector('main'),async data=>{
  const state=await send('social',{data});
  if(state.title&&$('#film').textContent!==state.title)$('#film').textContent=state.title;
  // Between two films the picture rests and says so.
  if(state.phase){const between=state.film===false;document.querySelector('.partyStage').classList.toggle('is-between',between&&!video.hidden);
   if(!video.hidden&&between!==resting){resting=between;msg.textContent=between?'المضيف بيختار الفيلم الجاي':'معك الآن • تحكم في الصوت من جهازك';if(!between)video.play().catch(()=>{})}}
  if(state.phase&&video.hidden)document.querySelector('p').textContent=state.film===false?'أهلًا بك. المضيف لسه بيختار الفيلم':state.phase==='live'?'جارٍ توصيل البث':'أهلًا بك في صالة الانتظار';
  return state;
 },false,false,{transport:guestCall(send),move:secure&&!isSecureContext?move:null});
 poll();
}
form.onsubmit=async e=>{
 e.preventDefault();$('form button').disabled=true;
 try{
  const seat=await send('join',{avatar:Number(form.querySelector('[name=tint]:checked').value),name:$('input').value.trim()});
  token=seat.id;secure=seat.secure;enter();
 }catch(err){msg.textContent=err.message;$('form button').disabled=false}
};
if(seat)send('resume').then(r=>{secure=r.secure;enter();msg.textContent='الرابط مؤمّن. دوس «ادخل المكالمة»'}).catch(()=>{token=invite});
