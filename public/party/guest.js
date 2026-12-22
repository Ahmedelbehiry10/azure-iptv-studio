import {lounge} from './lounge.js';
let chat;
import {description} from './rtc.js';
const $=s=>document.querySelector(s),video=$('video'),form=$('form'),msg=$('p');
let token=location.hash.slice(1),pc,timer,done=false;
const send=async(action,extra={})=>{
 const r=await fetch('/signal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,action,...extra}),keepalive:action==='leave',signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error(r.status===409?'الغرفة ممتلئة':'الدعوة غير متاحة أو انتهت الجلسة');
 return r.json();
};
function end(message){
 if(done)return;
 done=true;chat?.dispose();clearTimeout(timer);pc?.close();video.srcObject=null;video.hidden=true;$('#exit').hidden=true;
 msg.textContent=message;
}
function leave(){if(!done&&form.hidden)send('leave').catch(()=>{});end('غادرت الغرفة')}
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
form.onsubmit=async e=>{
 e.preventDefault();$('form button').disabled=true;
 try{
  token=(await send('join',{avatar:Number(form.querySelector('select').value),name:$('input').value.trim()})).id;
  form.hidden=true;$('#exit').hidden=false;msg.textContent='في انتظار موافقة المضيف';
  chat=lounge(document.querySelector('main'),async data=>{
   const state=await send('social',{data});
   if(state.phase&&video.hidden)document.querySelector('p').textContent=state.phase==='live'?'جارٍ توصيل البث':'أهلًا بك في صالة الانتظار';
   return state;
  });
  poll();
 }catch(err){msg.textContent=err.message;$('form button').disabled=false}
};
