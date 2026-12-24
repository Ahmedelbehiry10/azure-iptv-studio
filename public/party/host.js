import {lounge} from './lounge.js';
import {onlineParty} from './online.js';
import {description} from './rtc.js';
import {lanAccessNotice} from '../shared/lan-access.js';
import {safeTitle} from './ticket.js';
import {hostCall} from './call.js';
const $=s=>document.querySelector(s),video=$('#video'),panel=document.createElement('dialog');
panel.id='partyPanel';
panel.dir='rtl';
panel.innerHTML=`<img class="party-back" alt="" hidden>
<header class="party-head"><div><h2>مشاهدة جماعية</h2><p class="party-film" dir="auto"></p></div><span class="party-live" hidden></span><form method="dialog"><button class="party-round" aria-label="إغلاق"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></form></header>
<div class="party-setup"><div class="party-hall" aria-hidden="true"><span class="party-screen"><img alt="" hidden><i></i></span><span class="party-seats"><i></i><i></i><i></i><i></i><i></i></span></div>
<div class="party-form"><section id="partyMode"><div class="party-ways" role="radiogroup" aria-label="طريقة الدعوة">
<label><input type="radio" name="partyWay" checked><span><strong>على نفس الشبكة</strong><small>أعلى جودة. استعملها على شبكة بتثق فيها</small></span></label>
<label><input type="radio" name="partyWay" id="partyInternet"><span><strong>عبر الإنترنت</strong><small>تجريبي، ومحتاج خادم خاص بيك بتثق فيه</small></span></label></div>
<label id="partyNetworkRow" hidden>الشبكة <select id="partyNetwork" aria-label="الشبكة التي يتصل منها الضيوف"></select></label>
<div class="party-server" hidden><input type="url" dir="ltr" placeholder="https://relay.example" aria-label="عنوان الخادم"><input type="password" dir="ltr" autocomplete="off" placeholder="مفتاح الخادم" aria-label="مفتاح الخادم"></div></section>
<section id="partyConsent"><label class="party-switch"><input type="checkbox"><i></i><span>عندي إذن بمشاركة المحتوى ده</span></label>
<label class="party-switch"><input id="partyWait" type="checkbox"><i></i><span>صالة انتظار، ونبدأ كلنا مع بعض بعد عدّ تنازلي</span></label><button id="partyStart" class="party-main">افتح الغرفة</button></section>
<p class="party-note">لحد ٤ ضيوف. اتأكد مين اللي بيطلب الدخول قبل ما تقبله. الغرفة بتقفل بعد ٤ ساعات أو لما تقفل الفيديو.</p></div></div>
<article hidden><div class="party-door"><figure class="party-code"><canvas width="440" height="440" aria-label="رمز الدعوة"></canvas><figcaption>امسحه بالموبايل وادخل على طول</figcaption></figure>
<div class="party-link"><input readonly dir="ltr" aria-label="رابط الدعوة"><button id="partyCopy" class="party-main">نسخ الدعوة</button></div>
<div id="partyMembers"></div><div class="party-ticket"></div><button id="partyStop">إنهاء الغرفة</button></div><div class="party-room"></div></article>
<p role="status"></p>`;
document.body.append(panel);
const start=$('#partyStart'),entry=$('#partyEntry'),link=panel.querySelector('[readonly]'),consent=panel.querySelector('#partyConsent input');
const status=text=>panel.querySelector('[role=status]').textContent=text;
let room,poster='';
video.addEventListener('azure-party-art',e=>{poster=e.detail});
const filmName=()=>$('#watchTitle')?.textContent.trim()||'';
function dress(){
 panel.querySelector('.party-film').textContent=filmName();
 for(const i of panel.querySelectorAll('.party-back,.party-screen img')){i.hidden=!poster;i.onerror=()=>{i.hidden=true};if(poster&&i.src!==poster)i.src=poster}
}
const internet=$('#partyInternet'),mode=$('#partyMode'),password=mode.querySelector('[type=password]');
for(const way of mode.querySelectorAll('[name=partyWay]'))way.onchange=()=>{mode.querySelector('.party-server').hidden=!internet.checked;networkRow.hidden=internet.checked||network.options.length<2};
panel.addEventListener('close',()=>{password.value=''});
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
entry.onclick=()=>{entry.closest(':popover-open')?.hidePopover();dress();panel.showModal();loadNetworks();if(!room&&!internet.checked)lanAccessNotice(mode)};
panel.addEventListener('keydown',e=>e.stopPropagation());
function stop(message='تم إنهاء الغرفة'){
 const r=room;if(!r)return;
 room=null;r.ticket?.();r.chat?.dispose();r.call?.dispose();clearTimeout(r.timer);
 for(const pc of r.peers.values())pc.close();
 r.stream.getTracks().forEach(t=>t.stop());
 if(r.owner)r.api('stop',r.owner).catch(()=>{});
 panel.querySelector('article').hidden=true;
 consent.checked=false;start.disabled=false;link.value='';$('#partyMembers').replaceChildren();
 const badge=document.querySelector('.art-control-azure-party button');if(badge)delete badge.dataset.guests;
 panel.classList.remove('is-open');panel.querySelector('.party-live').hidden=true;panel.querySelector('.party-setup').hidden=false;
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
async function accept(r,id,epoch){
 if(room!==r||r.peers.has(id))return;
 const pc=new RTCPeerConnection();pc.epoch=epoch;r.peers.set(id,pc);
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
  r.chat.render(social);r.call?.sync(members,social.people);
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
  for(const [id,pc] of r.peers)if(!members.some(g=>g.id===id&&g.epoch===pc.epoch)){pc.close();r.peers.delete(id)}
  const box=$('#partyMembers');
  for(const el of [...box.children])if(!members.some(g=>g.id===el.dataset.id))el.remove();
  const badge=document.querySelector('.art-control-azure-party button');if(badge)badge.dataset.guests=String(members.length);
  entry.textContent='● إدارة البث ('+members.length+')';
 const live=panel.querySelector('.party-live');live.hidden=false;live.textContent=members.length?members.length+' من 4 معاك':'مستنيين الضيوف';
  for(const {id,name,answer,approved,admitted,epoch} of members){
   let row=[...box.children].find(el=>el.dataset.id===id);
   if(!row){
    row=document.createElement('div');row.dataset.id=id;
    row.innerHTML='<bdi></bdi><button class="party-main">قبول</button><button>إزالة</button>';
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
   if(!r.online&&!r.peers.has(id))accept(r,id,epoch);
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
  r.api('social',owner,{data:{op:'title',title:safeTitle(filmName())}}).catch(()=>{});
  if(!r.online)r.call=hostCall({answer:(id,n,sdp)=>r.api('voiceAnswer',owner,{id,n,sdp}),tell:data=>r.api('social',owner,{data:{op:'call',...data}}).catch(()=>{})});
  r.chat=lounge(panel.querySelector('.party-room'),data=>r.api('social',owner,{data}),true,!!r.online,r.call&&{transport:r.call});
  import('./ticket.js').then(({ticket,drawCode})=>{
   if(room!==r)return;
   drawCode(panel.querySelector('.party-code canvas').getContext('2d'),url,0,0,440);
   r.ticket=ticket(panel.querySelector('.party-ticket'),url,$('#watchTitle')?.textContent,poster,!!r.online);
  }).catch(()=>{if(room===r)status('تعذر إنشاء البطاقة، رابط الدعوة متاح')});
  if(!r.online)lanAccessNotice(panel.querySelector('.party-door'));
  link.value=url;panel.querySelector('article').hidden=false;panel.querySelector('.party-setup').hidden=true;panel.classList.add('is-open');
  status(stream.getAudioTracks().length?'في انتظار الضيوف':'هذا المصدر يرسل صورة فقط');poll(r);
 }catch(err){if(room===r)stop(err.message)}
};
