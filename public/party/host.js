import {lounge} from './lounge.js';
import {onlineParty} from './online.js';
import {description,preferCard} from './rtc.js';
import {lanAccessNotice} from '../shared/lan-access.js';
import {safeTitle} from './ticket.js';
import {cloudCall,hostCall} from './call.js';
import {place} from './scene.js';
import {translateLabel} from '../shared/azure-i18n.js';
const tr=text=>translateLabel(text,document.documentElement.lang||'ar');
const $=s=>document.querySelector(s),video=$('#video'),panel=document.createElement('dialog');
panel.id='partyPanel';
panel.dir='rtl';
panel.innerHTML=`<img class="party-back" alt="" hidden>
<header class="party-head"><div><h2>مشاهدة جماعية</h2><p class="party-film" dir="auto"></p></div><form method="dialog"><button class="party-round" aria-label="إغلاق"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></form></header>
<div class="party-setup"><div class="party-hall" aria-hidden="true"><span class="party-screen"><img alt="" hidden><i></i></span></div><button type="button" class="party-now"><small>فيلم السهرة</small><strong dir="auto"></strong><span>اختيار الفيلم</span></button>
<div class="party-form"><h3>تجهيز السهرة</h3><label class="party-name"><i class="party-me" aria-hidden="true"></i><span>اسمك في الغرفة</span><input id="partyName" maxlength="32" autocomplete="off" placeholder="المضيف"></label><section id="partyMode"><div class="party-ways" role="radiogroup" aria-label="طريقة الدعوة">
<label><input type="radio" name="partyWay" checked><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a12 12 0 0 1 16 0M7 13.500a7.500 7.500 0 0 1 10 0M10 17a3 3 0 0 1 4 0"/></svg><strong>على الشبكة نفسها</strong><small>أعلى جودة. استخدمها على شبكة تثق بها</small></span></label>
<label><input type="radio" name="partyWay" id="partyInternet"><span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5.500 5 11.500 0 17M12 3.500c-5 5.500-5 11.500 0 17"/></svg><strong>عبر الإنترنت</strong><small>لأي شخص في أي مكان، عبر حسابك على Cloudflare</small></span></label></div>
<label id="partyNetworkRow" hidden>الشبكة <select id="partyNetwork" aria-label="الشبكة التي يتصل منها الضيوف"></select></label>
<p class="party-cloud party-note" aria-live="polite" hidden></p><button type="button" class="party-cloud-edit" hidden>إعدادات Cloudflare</button><div class="party-server" hidden><input type="url" dir="ltr" placeholder="https://party.example.workers.dev" aria-label="عنوان الخادم"><input type="password" dir="ltr" autocomplete="off" placeholder="مفتاح الخادم" aria-label="مفتاح الخادم"></div></section>
<section id="partyConsent"><label class="party-switch"><input type="checkbox"><i></i><span>يحق لي مشاركة ما سأعرضه في السهرة</span></label>
<label class="party-switch"><input id="partyWait" type="checkbox"><i></i><span>صالة انتظار، ثم نبدأ معا بعد عد تنازلي</span></label><button id="partyStart" class="party-main">فتح الغرفة</button></section>
<details class="party-more"><summary>قبل فتح الغرفة</summary><p class="party-note"><span class="party-how">ادع أي عدد. يرسل جهازك الفيديو إلى كل ضيف، لذا يعتمد العدد المناسب على سرعة الشبكة والجهاز.</span> تأكد من هوية طالب الدخول قبل قبوله. تبقى الغرفة مفتوحة أثناء تغيير الأفلام، وتغلق بعد ٤ ساعات أو عند إنهائها.</p></details></div></div>
<div class="party-door" hidden><figure class="party-code"><canvas width="440" height="440" aria-label="رمز الدعوة"></canvas><figcaption>امسحه بهاتف أندرويد ليفتح في التطبيق</figcaption></figure>
<div class="party-link"><input readonly dir="ltr" aria-label="رابط الدعوة"><button id="partyCopy" class="party-main">نسخ الدعوة</button></div>
<div class="party-ticket"></div></div>
<p role="status"></p>`;
document.body.append(panel);
const start=$('#partyStart'),entry=$('#partyEntry'),link=panel.querySelector('[readonly]'),consent=panel.querySelector('#partyConsent input');
const line=panel.querySelector('[role=status]'),kept=[panel.querySelector('.party-setup'),line],door=panel.querySelector('.party-door');
const status=text=>{line.textContent=text;if(room?.chat&&text)room.chat.note(text)};
const myName=$('#partyName');myName.value=localStorage.getItem('infinity.party.name')||'';myName.onchange=()=>localStorage.setItem('infinity.party.name',myName.value.trim());
const me=panel.querySelector('.party-me'),letter=()=>{me.textContent=[...(myName.value.trim()||'م')][0]};myName.addEventListener('input',letter);letter();
/* Before the room opens, the page already stands in the place of the theme, and the film of the evening is on its screen. */
const setup=panel.querySelector('.party-setup'),stage=setup.querySelector('.party-hall'),screen=stage.querySelector('.party-screen'),now=setup.querySelector('.party-now'),scene=place(stage);
now.onclick=()=>document.querySelector('#ppFind')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});
function hang(){
 const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
 const low=w<900;if(setup.classList.contains('is-low')!==low){setup.classList.toggle('is-low',low);requestAnimationFrame(hang);return;}
 const d=document.documentElement.dataset,look=d.world||(d.theme==='light'?'day':'gold'),live=!screen.querySelector('img').hidden,ratio=look==='cinema'?966/589:16/9,room=low?w:w-setup.querySelector('.party-form').offsetWidth-28;
 const fw=low?(now.offsetTop-44)*ratio:Math.min(room-72,(h-170)*ratio),fh=fw/ratio,x=(room-fw)/2,left=!low&&getComputedStyle(setup).direction==='rtl'?w-room+x:x,top=low?26:Math.max(34,(h-fh)/2-44);
 Object.assign(screen.style,{left:left+'px',top:top+'px',width:fw+'px',height:fh+'px'});Object.assign(now.style,low?{left:'',top:'',width:''}:{left:left+'px',top:top+fh+20+'px',width:fw+'px'});
 let film={left,top,width:fw,height:fh};
 // The night hall has no light on an empty screen: until a film is chosen the camera looks at its lamps and seats.
 if(look==='gold'&&!live){const s=(low?w/1500:h/768)*1.02;film={left:(low?0:left-x)+1040*s,top:-10+110*s,width:790*s,height:444*s};}
 setup.dataset.look=look;setup.classList.toggle('has-film',live);scene.set(look,live,film,{left:0,right:w});
}
new ResizeObserver(hang).observe(stage);new MutationObserver(hang).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-world','dir']});
let room,poster='',spot=null,over=null;
video.addEventListener('azure-party-art',e=>{poster=e.detail;tell()});
const watching=()=>!$('#playerModal').classList.contains('hidden');
const filmName=()=>watching()?$('#watchTitle')?.textContent.trim()||'':'';
/* The page of the watch party shows this same room: its parts stand in the page, and move into the panel while that is open. */
const listeners=new Set(),tell=()=>{for(const f of listeners)f(party.state)};
function settle(){const inPage=!panel.open&&spot?.isConnected;for(const el of kept)(inPage?spot:panel).append(el)}
export const party={
 on(f){listeners.add(f)},
 get state(){return {open:!!room?.owner,opening:!!room&&!room.owner,since:room?.since||0,film:!!room?.film,title:room?.film?filmName():'',poster:room?.film?poster:'',phase:room?.social?.phase||'',people:room?.social?.people||[],waiting:room?.members?.filter(m=>!m.admitted).length||0,votes:room?.social?.votes||null,rounds:!!room?.social&&'order' in room.social,busy:!!(room?.social?.votes&&!room.social.votes.closed||room?.social?.order&&!room.social.order.closed),result:room?.social?.result||null,link:link.value,wait:!!room?.waiting,over}},
 place(el){spot=el;dress();settle();if(el){loadNetworks();if(!room&&!internet.checked)lanAccessNotice(mode)}},
 dress(art,name){hall={art,name};dress()},
 say:data=>room?.owner?room.api('social',room.owner,{data}):Promise.reject(Error('الغرفة غير متاحة')),
 stop:()=>stop(),
 /** What the page around the room does: the film on the player, and the ways out of the room. */
 connect(h){page=h},
 offer:w=>room?.chat?.offer(w),
 get room(){return room?.chat||null}
};
let page={now:()=>({t:0,length:0,playing:false})};
let hall={};
function dress(){
 const art=watching()?poster:hall.art||'';
 const name=filmName()||hall.name||'';panel.querySelector('.party-film').textContent=name;now.querySelector('strong').textContent=name||tr('لم تختر بعد');now.querySelector('span').textContent=tr(name?'تغيير الفيلم':'اختيار الفيلم');
 for(const i of [panel.querySelector('.party-back'),kept[0].querySelector('.party-screen img')]){i.hidden=!art;i.onerror=()=>{i.hidden=true;hang()};if(art&&i.src!==art)i.src=art}
 hang();
}
const internet=$('#partyInternet'),mode=$('#partyMode'),password=mode.querySelector('[type=password]');
for(const way of mode.querySelectorAll('[name=partyWay]'))way.onchange=()=>{mode.querySelector('.party-server').hidden=true;cloudLine.hidden=cloudEdit.hidden=!internet.checked;panel.ownerDocument.querySelector('.party-how').textContent=internet.checked?'ادع أي عدد. يرسل جهازك الفيلم مرة واحدة، وتوصله Cloudflare إلى كل الضيوف. يستهلك كل ضيف حتى 2.7 ج.ب في الساعة من الرصيد المجاني.':'ادع أي عدد. يرسل جهازك الفيديو إلى كل ضيف، لذا يعتمد العدد المناسب على سرعة الشبكة والجهاز.';networkRow.hidden=internet.checked||network.options.length<2;if(internet.checked)cloud()};
/** Is the room on the internet ready, and how much of the free month is used? */
const cloudEdit=mode.querySelector('.party-cloud-edit');cloudEdit.onclick=()=>{panel.close();document.dispatchEvent(new Event('party-cloud-settings'))};
const cloudLine=mode.querySelector('.party-cloud'),giga=b=>(b/1e9).toLocaleString('ar-EG',{maximumFractionDigits:b<1e10?1:0});let ready=false;
async function cloud(){
 cloudLine.textContent='جار التحقق من الاتصال';
 let s;try{s=await api('cloud');}catch(e){s={ready:false,error:e.message};}
 ready=s.ready;mode.querySelector('.party-server').hidden=ready||!internet.checked;
 cloudLine.textContent=s.error||(ready?`متصل. استهلكت ${giga(s.used)} من ${giga(s.limit)} ج.ب مجانية هذا الشهر`:'اكتب عنوان الخادم ومفتاحه مرة واحدة');
}
panel.addEventListener('close',()=>{password.value='';settle()});
const api=async(action,token,data={})=>{
 const res=await fetch('/api/party',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,token,...data}),keepalive:action==='stop',signal:AbortSignal.timeout(data.data?.op==='send'?30000:8000)});
 if(!res.ok)throw Error((await res.json().catch(()=>null))?.error||'تعذر الاتصال بالغرفة. تأكد من الشبكة المحلية');
 return res.json();
};
const network=$('#partyNetwork'),networkRow=$('#partyNetworkRow');
// Guests must reach the address in the invite: list the real networks, the one with the router first.
async function loadNetworks(){
 if(room)return;
 try{
  const rows=await api('networks');
  const keep=network.value;
  network.replaceChildren(...rows.map(({name,address})=>{const o=document.createElement('option');o.value=address;o.textContent=name+' '+address;return o}));
  if(rows.some(r=>r.address===keep))network.value=keep;
  networkRow.hidden=rows.length<2||internet.checked;
  if(!rows.length)status('اتصل بشبكة Wi-Fi أو كابل محلي لدعوة الضيوف');
 }catch{networkRow.hidden=true}
}
entry.onclick=()=>{entry.closest(':popover-open')?.hidePopover();if(room?.owner)return page.show?.();dress();panel.showModal();settle();loadNetworks();if(!room&&!internet.checked)lanAccessNotice(mode)};
panel.addEventListener('keydown',e=>e.stopPropagation());
function stop(message='تم إنهاء الغرفة'){
 const r=room;if(!r)return;
 room=null;r.ticket?.();r.chat?.dispose();r.call?.dispose();clearTimeout(r.timer);
 for(const pc of r.peers.values())pc.close();
 r.stream?.getTracks().forEach(t=>t.stop());door.hidden=true;panel.append(door);
 if(r.owner&&r.guests.size)over={at:r.since,minutes:Math.max(1,Math.round((Date.now()-r.since)/60000)),guests:[...r.guests.values()],films:[...r.films]};
 if(r.owner)r.api('stop',r.owner).catch(()=>{});
 consent.checked=false;start.disabled=false;link.value='';
 const badge=document.querySelector('.art-control-azure-party button');if(badge)delete badge.dataset.guests;
 kept[0].hidden=false;
 entry.textContent='مشاهدة جماعية';status(message);tell();over=null;
}
$('#partyCopy').onclick=async()=>{
 try{await navigator.clipboard.writeText(link.value);status('تم نسخ الدعوة')}
 catch{link.select();status('انسخ الرابط المحدد')}
};
/** The film that plays goes to everybody in the room. A new one takes the place of the last without a new invitation. */
function attach(){
 const r=room;if(!r?.owner||r.film||video.readyState<2||!video.videoWidth)return;
 let stream;
 if(!video.captureStream||video.mediaKeys)return status('هذا الفيديو محمي ولا يمكن مشاركته. اختر غيره');
 try{stream=video.captureStream()}catch{return status('التقاط هذا المصدر غير متاح')}
 const picture=stream.getVideoTracks()[0];if(!picture)return status('الفيديو غير قابل للمشاركة');
 clearTimeout(r.leaving);r.stream=stream;r.film=true;r.films.add(safeTitle(filmName()));
 for(const pc of r.peers.values())for(const l of pc.lines)l.sender.replaceTrack(track(r,l.kind)).catch(()=>{});
 r.tick='';r.still=performance.now()+2500;say(r,{op:'title',title:safeTitle(filmName()),sub:$('#watchContext')?.textContent.trim()||''});say(r,{op:'film',on:true});
 if(r.waiting&&Number.isFinite(video.duration)){r.held=true;video.pause()}
 status(!stream.getAudioTracks().length?'هذا المصدر صورة بلا صوت':'');r.chat?.art('');dress();tell();
}
const track=(r,kind)=>r.stream?.getTracks().find(t=>t.kind===kind&&t.readyState==='live')||null,say=(r,data)=>r.api('social',r.owner,{data}).catch(()=>{});
function detach(){
 const r=room;if(!r?.film)return;r.film=r.held=false;r.online?.sync();
 // Changing the source of the same film takes a moment: that is not told to the guests.
 r.leaving=setTimeout(()=>{if(room===r&&!r.film){say(r,{op:'film',on:false});tell()}},1800);tell();
}
for(const ev of ['emptied','ended'])video.addEventListener(ev,detach);
for(const ev of ['playing','loadeddata','play'])video.addEventListener(ev,attach);
video.addEventListener('play',()=>{if(room?.onBreak||room?.held)video.pause()});
window.addEventListener('pagehide',()=>stop());
new MutationObserver(()=>{if(!watching()&&panel.open)panel.close()}).observe($('#playerModal'),{attributes:true,attributeFilter:['class']});
// Each guest on the network gets a copy made for him.
async function accept(r,id,epoch){
 if(room!==r||r.peers.has(id))return;
 const pc=new RTCPeerConnection();pc.epoch=epoch;r.peers.set(id,pc);
 try{
  // Both lines are there from the start, also for a film without sound: the next one may have it.
  pc.lines=['video','audio'].map(kind=>({kind,sender:pc.addTransceiver(track(r,kind)||kind,{direction:'sendonly',streams:[r.out]}).sender}));
  preferCard(pc);
  const sdp=await description(pc);
  if(room===r&&r.peers.has(id))await api('offer',r.owner,{id,sdp});
 }catch{pc.close();r.peers.delete(id);status('تعذر توصيل الضيف')}
}
/** How much of the network the film may take, for every guest. */
function quality(r,level=r.quality){
 r.quality=level;r.online?.quality(level);const [rate,shrink]={high:[0,1],mid:[3500000,1],low:[1200000,2]}[level]||[0,1];
 for(const pc of r.peers.values()){const sender=pc.lines?.find(l=>l.kind==='video')?.sender,p=sender?.getParameters();if(!p?.encodings?.length)continue;if(rate)p.encodings[0].maxBitrate=rate;else delete p.encodings[0].maxBitrate;p.encodings[0].scaleResolutionDownBy=shrink;sender.setParameters(p).catch(()=>{});}
}
/** Tells the room where the film is: when it starts, stops or is moved, and now and then between. */
async function clock(r){
 if(!r.film)return;const n=page.now(),at=performance.now(),k=[n.playing,Math.round(n.length)].join();
 const due=r.said&&n.playing?r.said.t+(at-r.said.at)/1000:r.said?.t;
 if(r.tick===k&&Math.abs(due-n.t)<1.5&&at-r.said.at<15000)return;
 r.tick=k;r.said={t:n.t,at};await r.api('social',r.owner,{data:{op:'clock',t:n.t,length:n.length,playing:n.playing}});
}
/** A small still of the film for the invitation, made here from the picture that plays. */
function still(r){
 if(!r.film||video.readyState<2||!video.videoWidth||performance.now()<(r.still||0))return;
 r.still=performance.now()+60000;const c=document.createElement('canvas'),k=Math.min(1,960/video.videoWidth);c.width=Math.round(video.videoWidth*k);c.height=Math.round(video.videoHeight*k);
 try{
  const x=c.getContext('2d');x.drawImage(video,0,0,c.width,c.height);
  // A film often begins in the dark: a black still says nothing, so the next one is tried soon.
  const p=x.getImageData(0,0,c.width,c.height).data;let sum=0,n=0;for(let i=0;i<p.length;i+=1604){sum+=p[i]+p[i+1]+p[i+2];n+=3;}
  if(sum/n<18){r.still=performance.now()+6000;return;}
  for(const q of [.72,.55,.4]){const file=c.toDataURL('image/jpeg',q).split(',')[1];if(file.length>120000)continue;say(r,{op:'art',file});break;}
 }catch{r.still=Infinity;}
}
async function poll(r){
 try{
  await clock(r);if(r!==room)return;still(r);
  const {members,social}=await r.api('poll',r.owner);
  if(r!==room)return;
  r.social=social;r.members=members;for(const p of social.people)r.guests.set(p.number,p.name);
  r.chat.render(social,members);r.call?.sync(members,social.people);tell();
  if(social.paused&&!r.onBreak){
   r.onBreak=true;r.resume=!video.paused;video.pause();
  }else if(!social.paused&&r.onBreak){
   r.onBreak=false;
   if(r.resume)video.play().catch(()=>status('اضغط تشغيل لاستئناف العرض'));
  }
  if(r.waiting&&social.phase==='live'){
   r.waiting=false;const held=r.held;r.held=false;tell();
   status('');
   if(held)video.play().catch(()=>status('اضغط تشغيل لبدء الفيديو'));
  }
  for(const [id,pc] of r.peers)if(!members.some(g=>g.id===id&&g.epoch===pc.epoch)){pc.close();r.peers.delete(id)}
  const badge=document.querySelector('.art-control-azure-party button');if(badge)badge.dataset.guests=String(members.length);
  entry.textContent='● إدارة البث ('+members.length+')';
  
  r.online?.cast(social.phase==='live'&&members.some(m=>m.admitted));
  if(!r.online)for(const {id,answer,admitted,epoch} of members){
   if(!admitted||social.phase!=='live')continue;
   if(!r.film&&!r.peers.has(id))continue;
   if(!r.peers.has(id))accept(r,id,epoch);
   const pc=r.peers.get(id);
   if(answer&&pc&&!pc.remoteDescription){
    try{await pc.setRemoteDescription({type:'answer',sdp:answer});if(r.quality)quality(r)}
    catch{pc.close();r.peers.delete(id);await r.api('remove',r.owner,{id})}
   }
  }
  if(room===r)r.timer=setTimeout(()=>poll(r),1000);
 }catch{if(room===r)stop('انتهت الغرفة أو انقطع الاتصال')}
}
start.onclick=async()=>{
 if(!consent.checked)return status('أكد إذن المشاركة أولا');
 const r=room={peers:new Map(),out:new MediaStream(),films:new Set(),guests:new Map(),since:Date.now()};start.disabled=true;tell();
 try{
  if(internet.checked){
   const own=ready?{}:{address:mode.querySelector('[type=url]').value.trim(),key:password.value.trim()};let level;try{level=JSON.parse(localStorage.getItem('infinity.party.view')||'{}').send}catch{}
   r.online=onlineParty({open:()=>api('cloudOpen',undefined,own),film:()=>r.film?r.stream:null,video,level,failed:msg=>{if(room===r)stop(msg)},notice:status});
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
  }
  await r.api('social',owner,{data:{op:'film',on:false}});
  if(room!==r)return;
  if(!r.online)r.call=hostCall({answer:(id,n,sdp)=>r.api('voiceAnswer',owner,{id,n,sdp}),tell:data=>r.api('social',owner,{data:{op:'call',...data}}).catch(()=>{})});
  await r.api('social',owner,{data:{op:'me',name:myName.value.trim()}});await r.api('social',owner,{data:{op:'place',name:page.place?.()||''}});
  if(room!==r)return;
  r.chat=lounge({root:document.body,video,online:!!r.online,call:{transport:r.call||cloudCall({ask:(action,data)=>r.api(action,owner,data),social:data=>r.api('social',owner,{data})})},request:data=>r.api('social',owner,{data}),film:{now:()=>page.now(),toggle:on=>page.toggle(on),seek:t=>page.seek(t)},host:{
   copy:async()=>{try{await navigator.clipboard.writeText(url);return true}catch{return false}},
   remove:id=>{r.peers.get(id)?.close();r.peers.delete(id);r.api('remove',owner,{id}).catch(()=>status('تعذرت الإزالة'))},
   quality:level=>quality(r,level),stop:()=>stop(),home:()=>page.home(),pick:text=>page.pick(text),vote:()=>page.vote?.(),next:page.next,player:()=>page.player(),tracks:page.tracks&&(()=>page.tracks()),away:()=>page.away?.()}});
  try{r.quality=JSON.parse(localStorage.getItem('infinity.party.view')||'{}').send}catch{}
  r.chat.art(hall.art||'');r.chat.find('[data-pop=door]').append(door);door.hidden=false;
  import('./ticket.js').then(({ticket,drawCode})=>{
   if(room!==r)return;
   drawCode(door.querySelector('.party-code canvas').getContext('2d'),url,0,0,440);
   r.ticket=ticket(door.querySelector('.party-ticket'),url,filmName()||hall.name,watching()?poster:hall.art||'',!!r.online);
  }).catch(()=>{if(room===r)status('تعذر إنشاء البطاقة، رابط الدعوة متاح')});
  if(!r.online)lanAccessNotice(door);
  link.value=url;kept[0].hidden=true;if(panel.open)panel.close();
  status('');attach();tell();poll(r);
 }catch(err){if(room===r)stop(err.message)}
};
