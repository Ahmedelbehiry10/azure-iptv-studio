import {lounge} from './lounge.js';
import {onlineParty} from './online.js';
import {description} from './rtc.js';
import {lanAccessNotice} from '../shared/lan-access.js';
const $=s=>document.querySelector(s),video=$('#video'),panel=document.createElement('dialog');
panel.id='partyPanel';
panel.dir='rtl';
panel.innerHTML=`<form method="dialog"><button aria-label="إغلاق">×</button></form>
<small>INFINITY • WATCH PARTY</small><h2>مشاهدة جماعية</h2>
<section id="partyMode"><label><input type="checkbox" id="partyInternet"> بث عبر الإنترنت • تجريبي</label><label id="partyNetworkRow" hidden>الشبكة <select id="partyNetwork" aria-label="الشبكة التي يتصل منها الضيوف"></select></label><div hidden><input type="url" dir="ltr" placeholder="https://relay.example" aria-label="عنوان الخادم"><input type="password" autocomplete="off" aria-label="مفتاح المضيف" placeholder="مفتاح المضيف"><p>خادم موثوق فقط. يستقبل الصوت والصورة ويوزعهما، وقد يتوقف العرض لحظة عند قبول ضيف جديد. يتطلب متصفحًا يدعم WebM.</p></div><p>على شبكة محلية موثوقة فقط. الدعوة عبر HTTP، والصوت والصورة باتصال مباشر لكل ضيف. تأكد من هوية الضيف قبل القبول.</p></section>
<section id="partyConsent"><label><input type="checkbox"> لدي إذن بمشاركة المحتوى</label>
<br><label><input id="partyWait" type="checkbox"> صالة انتظار وعدّ تنازلي بعد استعداد الجميع</label><br><button id="partyStart">إنشاء غرفة</button></section>
<article hidden><input readonly dir="ltr" aria-label="رابط الدعوة"><button id="partyCopy">نسخ الدعوة</button>
<p>حتى ٤ ضيوف • تنتهي بعد ٤ ساعات أو عند إغلاق الفيديو</p>
<div id="partyMembers"></div><button id="partyStop">إنهاء البث</button></article>
<p role="status"></p>`;
document.body.append(panel);
const start=$('#partyStart'),entry=$('#partyEntry'),link=panel.querySelector('[readonly]'),consent=panel.querySelector('#partyConsent input');
const status=text=>panel.querySelector('[role=status]').textContent=text;
let room,poster='';
video.addEventListener('azure-party-art',e=>{poster=e.detail});
const internet=$('#partyInternet'),mode=$('#partyMode'),password=mode.querySelector('[type=password]');
internet.onchange=()=>{mode.querySelector('div').hidden=!internet.checked;mode.lastElementChild.hidden=internet.checked;networkRow.hidden=internet.checked||network.options.length<2};
panel.addEventListener('close',()=>{password.value='';room?.chat?.silence()});
const api=async(action,token,data={})=>{
 const res=await fetch('/api/party',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,token,...data}),keepalive:action==='stop',signal:AbortSignal.timeout(8000)});
 if(!res.ok)throw Error((await res.json().catch(()=>null))?.error||'تعذّر الاتصال بالغرفة. تأكد من الشبكة المحلية');
 return res.json();
};
const network=$('#partyNetwork'),networkRow=$('#partyNetworkRow');
// Guests must reach the address in the invite: list the real networks, the one with the router first.
async function loadNetworks(){
 if(room)return;
 try{
  const rows=await api('networks');
  const keep=network.value;
  network.replaceChildren(...rows.map(({name,address})=>{const o=document.createElement('option');o.value=address;o.textContent=name+' · '+address;return o}));
  if(rows.some(r=>r.address===keep))network.value=keep;
  networkRow.hidden=rows.length<2||internet.checked;
  if(!rows.length)status('اتصل بشبكة Wi-Fi أو كابل محلي لدعوة الضيوف');
 }catch{networkRow.hidden=true}
}
entry.onclick=()=>{entry.closest(':popover-open')?.hidePopover();panel.showModal();loadNetworks();if(!room&&!internet.checked)lanAccessNotice(mode)};
panel.addEventListener('keydown',e=>e.stopPropagation());
function stop(message='تم إنهاء الغرفة'){
 const r=room;if(!r)return;
 room=null;r.ticket?.();r.chat?.dispose();clearTimeout(r.timer);
 for(const pc of r.peers.values())pc.close();
 r.stream.getTracks().forEach(t=>t.stop());
 if(r.owner)r.api('stop',r.owner).catch(()=>{});
 panel.querySelector('article').hidden=true;panel.querySelector('#partyMode').hidden=panel.querySelector('#partyConsent').hidden=false;
 consent.checked=false;start.disabled=false;link.value='';$('#partyMembers').replaceChildren();
 const badge=document.querySelector('.art-control-azure-party button');if(badge)delete badge.dataset.guests;
 entry.textContent='مشاهدة جماعية';status(message);
}
$('#partyStop').onclick=()=>stop();
$('#partyCopy').onclick=async()=>{
 try{await navigator.clipboard.writeText(link.value);status('تم نسخ الدعوة')}
 catch{link.select();status('انسخ الرابط المحدد')}
};
for(const ev of ['emptied','ended','error','loadstart'])video.addEventListener(ev,()=>stop());
video.addEventListener('play',()=>{if(room?.onBreak)video.pause()});
window.addEventListener('pagehide',()=>stop());
new MutationObserver(()=>{if($('#playerModal').classList.contains('hidden'))stop()}).observe($('#playerModal'),{attributes:true,attributeFilter:['class']});
async function accept(r,id){
 if(room!==r||r.peers.has(id))return;
 const pc=new RTCPeerConnection();r.peers.set(id,pc);
 try{
  for(const track of r.stream.getTracks())pc.addTrack(track,r.stream);
  const sdp=await description(pc);
  if(room===r&&r.peers.has(id))await api('offer',r.owner,{id,sdp});
 }catch{pc.close();r.peers.delete(id);status('تعذر توصيل الضيف')}
}
async function poll(r){
 try{
  const {members,social}=await r.api('poll',r.owner);
  if(r!==room)return;
  r.chat.render(social);
  if(social.paused&&!r.onBreak){
   r.onBreak=true;r.resume=!video.paused;video.pause();
  }else if(!social.paused&&r.onBreak){
   r.onBreak=false;
   if(r.resume)video.play().catch(()=>status('اضغط تشغيل لاستئناف العرض'));
  }
  if(r.waiting&&social.phase==='live'){
   r.waiting=false;
   if(r.paused)video.play().catch(()=>status('اضغط تشغيل لبدء الفيديو'));
  }
  for(const [id,pc] of r.peers)if(!members.some(g=>g.id===id)){pc.close();r.peers.delete(id)}
  const box=$('#partyMembers');
  for(const el of [...box.children])if(!members.some(g=>g.id===el.dataset.id))el.remove();
  const badge=document.querySelector('.art-control-azure-party button');if(badge)badge.dataset.guests=String(members.length);
  entry.textContent='● إدارة البث ('+members.length+')';
  for(const {id,name,answer,approved,admitted} of members){
   let row=[...box.children].find(el=>el.dataset.id===id);
   if(!row){
    row=document.createElement('div');row.dataset.id=id;
    row.innerHTML='<bdi></bdi><button>قبول</button><button>إزالة</button>';
    row.firstChild.textContent=name;
    row.children[1].onclick=()=>r.api('social',r.owner,{data:{op:'admit',id}}).catch(()=>status('تعذر قبول الضيف'));
    row.lastChild.onclick=()=>{
     r.peers.get(id)?.close();r.peers.delete(id);
     r.api('remove',r.owner,{id}).catch(()=>status('تعذرت الإزالة'));
    };
    box.append(row);
   }
   if(!admitted||social.phase!=='live'){
    row.children[1].disabled=!!admitted||social.phase==='countdown';
    row.children[1].textContent=admitted?'في الصالة':'قبول';
    continue;
   }
   if(!r.online&&!r.peers.has(id))accept(r,id);
   if(r.online){
    if(!approved)await r.online.approve(id);
    if(room!==r)return;
    row.children[1].disabled=true;
    row.children[1].textContent=approved?'مقبول':'جارٍ الربط';
    continue;
   }
   const pc=r.peers.get(id);
   if(answer&&pc&&!pc.remoteDescription){
    try{await pc.setRemoteDescription({type:'answer',sdp:answer})}
    catch{pc.close();r.peers.delete(id);await r.api('remove',r.owner,{id});continue}
   }
   const btn=row.children[1];btn.disabled=!!pc;
   btn.textContent=!pc?'قبول':pc.connectionState==='connected'?'متصل':pc.connectionState==='failed'?'تعذر الاتصال':'جارٍ الربط';
  }
  if(room===r)r.timer=setTimeout(()=>poll(r),1000);
 }catch{if(room===r)stop('انتهت الغرفة أو انقطع الاتصال')}
}
start.onclick=async()=>{
 if(!consent.checked)return status('أكد إذن المشاركة أولاً');
 if(!video.videoWidth||video.paused||!video.captureStream||video.mediaKeys)return status('شغّل فيديو متوافقًا غير محمي أولاً');
 let stream;
 try{stream=video.captureStream()}catch{return status('التقاط هذا المصدر غير متاح')}
 if(!stream.getVideoTracks().length){stream.getTracks().forEach(t=>t.stop());return status('الفيديو غير قابل للمشاركة')}
 const r=room={peers:new Map(),stream};start.disabled=true;
 stream.getVideoTracks()[0].onended=()=>{if(room===r)stop()};
 try{
  if(internet.checked){
   r.online=onlineParty(mode.querySelector('[type=url]').value,password.value,stream,msg=>{if(room===r)stop(msg)});
   password.value='';
  }
  r.api=r.online?.api||api;
  const {owner,url}=r.online?await r.api('create'):await r.api('create',undefined,network.value?{ip:network.value}:{});
  if(room!==r){await r.api('stop',owner);return}
  r.owner=owner;
  r.waiting=$('#partyWait').checked;
  if(r.waiting){
   await r.api('social',owner,{data:{op:'lobby'}});
   if(room!==r)return;
   if(Number.isFinite(video.duration)){video.pause();r.paused=true}
  }
  r.chat=lounge(panel.querySelector('article'),data=>r.api('social',owner,{data}),true,!!r.online);
  import('./ticket.js').then(({ticket})=>{
   if(room===r)r.ticket=ticket(panel.querySelector('article'),url,$('#watchTitle')?.textContent,poster,!!r.online);
  }).catch(()=>{if(room===r)status('تعذر إنشاء البطاقة، رابط الدعوة متاح')});
  if(!r.online)lanAccessNotice(panel.querySelector('article'));
  link.value=url;panel.querySelector('article').hidden=false;panel.querySelector('#partyMode').hidden=panel.querySelector('#partyConsent').hidden=true;
  status(stream.getAudioTracks().length?'في انتظار الضيوف':'هذا المصدر يرسل صورة فقط');poll(r);
 }catch(err){if(room===r)stop(err.message)}
};
