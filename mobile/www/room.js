/* The room in the hand. The rules are those of public/party/social.js, and this is only how a phone and a tablet show them. */
import {picture,recorder,shelf,calling,named,EMOJI} from './party/media.js';
import {voiceControls,ducking} from './party/voice.js';
import {clockText,lateText,faceSpots,crossTime,laneFor} from './party/lounge.js';
import {icon,el,button,round,face,tint,letter,choice,sheet,closeSheet,note} from './ui.js';
import {say as tr,tongue} from './tongue.js';
import {shell} from './shell.js';
const MOODS=['❤️','😂','👏','🔥','😮'];
export function room({root,video,line,pref,keep,change,left,boss=null,mine=()=>false}){
 root.replaceChildren();root.innerHTML=`<div class="bar"><span class="ends"></span><button type="button" class="head"><h2 dir="auto"></h2><small></small></button><span class="ends"></span></div>
 <div class="keys" dir="ltr"></div><div class="mid" role="status"><strong></strong><p></p><div></div></div>
 <div class="under"><div class="asks"></div><div class="line" dir="ltr"><span class="at"></span><div class="track"><div class="on"></div><input type="range" min="0" max="1000" value="0" aria-label="موضع الفيلم"><i></i></div><span class="end"></span></div>
 <div class="call g"><button type="button" class="open"><span class="faces"></span><span class="word">المكالمة</span></button><span class="hand"></span><span class="slot"></span></div></div>
 <div class="talk" role="log" tabindex="0"></div><div class="float" aria-hidden="true"></div><div class="fly" aria-hidden="true"></div>
 <div class="write"><div class="names g" hidden></div><div class="emoji g" hidden></div><form class="box g"><input type="text" maxlength="240" autocomplete="off" enterkeyhint="send" aria-label="رسالة إلى الغرفة" placeholder="اكتب إلى الغرفة"></form>
 <div class="tape g" hidden><i></i><b dir="ltr">0:00</b><span class="wave" dir="ltr"></span></div><button type="button" class="round mic"></button><input type="file" accept="image/*" hidden></div>`;
 const $=s=>root.querySelector(s),body=document.body,log=$('.talk'),input=$('form input'),mid=$('.mid'),seek=$('.track input'),send_=$('.mic'),form=$('form'),tapeBox=$('.tape'),picker=$('[type=file]'),names=$('.names'),emoji=$('.emoji');
 let state=null,base=0,last=0,serial=0,drawn=0,over=false,timer,idle,drag=null,frames=0,word='بانتظار موافقة صاحب السهرة',blocked,tape=null,starting=false,sending=false,counting,ends=0,playing=null,ducks=ducking(video),hideVote=0,hideResult=0,reLine=null,reOrder=null,votesKey='',phase='';
 const [lead,tail]=root.querySelectorAll('.ends');lead.append(round('home','مغادرة السهرة',()=>ask()));if(boss)lead.append(round('link','دعوة صديق',()=>change('invite')));const chatKey=round('chat','إخفاء المحادثة',()=>change('chat'),'g chat-key');tail.append(round('glass','محادثة شفافة فوق الفيلم',()=>change('tall'),'g over-key'),chatKey);$('.line').append(button('tool full','ملء الشاشة','full',()=>change('full')));let unseen=0;
 const chatMoved=()=>{const off=body.classList.contains('is-bare');chatKey.innerHTML=icon(off?'nochat':'chat');chatKey.setAttribute('aria-label',off?'إظهار المحادثة':'إخفاء المحادثة');unseen=0;chatKey.dataset.n='';if(!off)requestAnimationFrame(()=>{log.scrollTop=log.scrollHeight;});};
 const keys=$('.keys'),play=round('play','تشغيل',()=>toggle(),'g play');keys.append(round('back','رجوع 10 ثوان',()=>jump(-10),'jump'),play,round('next','تقديم 10 ثوان',()=>jump(10),'jump'));
 const hand=$('.hand'),need=n=>()=>state?n():null,pollKey=button('tool','التصويت والطلبات','vote',need(()=>polls())),crowdKey=button('tool','الحاضرون في الغرفة','people',need(()=>crew()));const nextKey=button('tool i-of-next','قائمة التشغيل','playlist',need(()=>openLine()));nextKey.setAttribute('aria-expanded','false');hand.append(nextKey,pollKey,crowdKey,button('tool','الخريطة','globe',need(()=>map())),button('tool i-of-sound','الصوت والميكروفون','sound',need(()=>openCall())));
 const smile=button('tool','الرموز التعبيرية','smile',()=>openEmoji(emoji.hidden)),image=button('tool','إرسال صورة','image',()=>picker.click());form.append(image,smile);
 const drop=button('tool','حذف التسجيل','bin',()=>{tape?.cancel();recording(false);});tapeBox.append(drop);

 /* ---- the line to the room ---- */
 async function send(data){
  const n=++serial;
  try{const s=await line.social(data);if(over||n<drawn)return;drawn=n;if(s.error)note(s.error);else if(data.op==='chat'&&input.value.trim()===data.text){input.value='';key();}if(!s.pending)render(s);}
  catch{if(!over&&data.op!=='view')note('تعذر الإرسال. أعد المحاولة');}
 }
 async function pulse(){
  const q=video.getVideoPlaybackQuality?.().totalVideoFrames||0,moving=!video.hidden&&!video.paused&&(document.hidden||q!==frames);frames=q;
  await send({op:'view',moving,here:!video.hidden&&!video.paused,...(boss?{}:{own:!!mine()})});if(!over)timer=setTimeout(pulse,950);
 }
 const person=n=>n?state?.people.find(p=>p.number===n):{number:0,name:state?.host?.name||'',avatar:'h'},self=()=>boss?person(0):state?.people.find(p=>p.self),own=n=>boss?!n:!!person(n)?.self;

 /* ---- the film ---- */
 function place(){const c=state?.clock;if(!c)return {t:0,length:0,playing:false};const t=c.t+(c.playing?(performance.now()-base)/1000:0);return {t:c.length?Math.min(t,c.length):t,length:c.length,playing:c.playing};}
 const steers=()=>!!(state?.control&&state.film&&state.phase==='live'),steer=(act,t)=>{if(steers())send({op:'ask',act,...(t===undefined?{}:{t})});};
 const running=()=>boss?.shown?boss.wants:place().playing;
 function toggle(){
  if(!state?.control){if(video.hidden)return;if(video.paused)video.play().catch(()=>{});else video.pause();return void setTimeout(tick,60);}
  if(state.paused&&state.manager)return void send({op:'break',paused:false});steer(running()?'pause':'play');
 }
 const jump=d=>{const n=place();if(n.length)steer('seek',Math.min(n.length-1,Math.max(0,n.t+d)));};
 seek.oninput=()=>{drag=seek.value/1000;tick();};seek.onchange=()=>{const n=place(),t=drag*n.length;drag=null;if(n.length)steer('seek',t);};
 function tick(){
  if(over||!state)return;const n=place(),part=drag??(n.length?n.t/n.length:0),mine=!state.control,on=mine?!video.paused&&!video.hidden&&n.playing:running();
  if(play.dataset.is!==String(on)){play.dataset.is=on;play.innerHTML=icon(on?'pause':'play');}play.setAttribute('aria-label',on?mine?'إيقاف لدي فقط':'إيقاف':'تشغيل');
  body.classList.toggle('is-running',on);keys.hidden=!state.film||state.phase!=='live'||video.hidden;for(const b of keys.querySelectorAll('.jump'))b.hidden=!steers()||!n.length;
  if(drag===null)seek.value=Math.round(part*1000);seek.disabled=!steers()||!n.length;$('.track').style.setProperty('--at',(part*100).toFixed(2)+'%');
  $('.line').hidden=!state.film;$('.line').classList.toggle('is-live',!n.length);$('.at').textContent=n.length?clockText(part*n.length):'مباشر';$('.end').textContent=n.length?clockText(n.length):'';
  const row=$('.on'),width=row.clientWidth,all=[...row.children].map(f=>{const l=person(Number(f.dataset.seat))?.late;return {id:f,apart:!!l?.away&&n.length>0,part:n.length?(l?.away?l.from:part*n.length)/n.length:0};});
  for(const [f,x] of faceSpots(all,width,28,-4))f.style.transform=`translateX(${x.toFixed(1)}px)`;
 }
 /** The faces that stand on the line, and those that speak in the call. */
 function crowd(){
  const row=$('.on'),have=new Map([...row.children].map(f=>[f.dataset.seat,f]));
  for(const p of [person(0),...state.people]){const id=String(p.number);let f=have.get(id);have.delete(id);if(!f){f=el('button','face');f.type='button';f.dataset.seat=id;f.onclick=()=>about(p.number);row.append(f);}f.style.setProperty('--c',tint(p.avatar));f.textContent=letter(p.name);f.setAttribute('aria-label',p.name);f.classList.toggle('talks',!!state.speaking?.includes(p.number));f.classList.toggle('is-late',!!p.late?.away);}
  for(const f of have.values())f.remove();
  const inside=(state.inside||[]).map(person).filter(Boolean),area=$('.call .faces'),k=JSON.stringify([inside.map(p=>[p.number,p.name]),state.speaking]);
  if(area.dataset.k!==k){area.dataset.k=k;area.replaceChildren(...inside.slice(0,5).map(p=>face(p,state.speaking?.includes(p.number)?'talks':'')));$('.call .word').textContent=!inside.length?'المكالمة':voice?.inside?'':inside.length===1?inside[0].name+' في المكالمة':inside.length+' في المكالمة';}
 }

 /* ---- the middle speaks only when there is no picture to see ---- */
 function middle(){
  let big='',small='',go=[];clearInterval(counting);
  if(!state)big=word;
  else if(state.phase==='countdown'){ends=performance.now()+state.remaining;small='سيبدأ الفيلم لدى الجميع معا';if(state.manager)go=[['إلغاء العد التنازلي',{op:'cancel'}]];const beat=()=>{const n=String(Math.max(1,Math.ceil((ends-performance.now())/1000))),b=mid.firstChild;if(b.textContent!==n){b.textContent=n;b.classList.remove('beat');void b.offsetWidth;b.classList.add('beat');}};if(phase!=='countdown')mid.firstChild.textContent='';beat();counting=setInterval(beat,120);big=null;}
  else if(boss?.error){big='تعذر التشغيل';small=boss.error;go=[['أعد المحاولة',()=>boss.retry()],['اختيار غيره',()=>change('pick')]];}
  else if(boss?.busy){big='جار تجهيز الفيلم';small=boss.film?.row.t||'';}
  else if(boss&&!boss.shown){big=state.people.length?'اختر ما ستشاهدونه':'الغرفة جاهزة';small=state.people.length?'':'ادع أصدقاءك واختر الفيلم';go=[['اختيار الفيلم',()=>change('pick')],...(state.people.length?[]:[['دعوة الأصدقاء',()=>change('invite')]])];}
  else if(!state.film){big=state.host.name+' يختار الفيلم';small='في الغرفة: '+[state.host.name,...state.people.map(p=>p.name)].join('، ');}
  else if(state.phase==='lobby'){const ready=state.people.filter(p=>p.ready).length;big=ready===state.people.length?'الجميع جاهز':`${ready} جاهزون من ${state.people.length}`;small=boss?'اضغط «بدء العرض» متى شئتم':state.ready?'بانتظار الباقين':'';if(!state.people.length){big='بانتظار أصدقائك';small='الفيلم جاهز بانتظار دخول أحد';go.push(['دعوة الأصدقاء',()=>change('invite')]);}
   // Only the guests say that they are ready. The host starts.
   if(!boss)go.push([state.ready?'لست جاهزا بعد':'أنا جاهز',{op:'ready',ready:!state.ready}]);if(state.canStart&&state.manager)go.push(['بدء العرض',{op:'start'}]);}
  else if(state.paused){big='استراحة';small='الفيلم بانتظاركم';if(state.manager)go=[['متابعة العرض',{op:'break',paused:false}]];}
  else if(video.hidden)big='الفيلم في الطريق إليك';
  const on=big!=='';body.classList.toggle('is-waiting',on);mid.classList.toggle('is-on',on);if(big!==null)mid.firstChild.textContent=big;mid.children[1].textContent=small;
  const area=mid.lastChild,k=JSON.stringify(go,(_,v)=>typeof v==='function'?1:v);if(area.dataset.k!==k){area.dataset.k=k;area.replaceChildren(...go.map(([t,what])=>button('main',t,'',async e=>{if(typeof what==='function')return what();const b=e.currentTarget;b.disabled=true;await send(what);b.disabled=false;})));}
 }
 function asks(){
  const rows=[];if(boss)for(const m of boss.asking.slice(0,3))rows.push([m.name+' يطلب الدخول','سماح',()=>boss.admit(m.id),()=>boss.refuse(m.id)]);
  if(steers())for(const p of state.people.filter(p=>p.late&&p.late.by>=15&&!p.self).slice(0,1))rows.push([`${p.name} متأخر ${lateText(p.late.by)}`,p.late.away?'انتظاره':'العودة إليه',()=>bring(p)]);
  const v=state.votes,key=JSON.stringify([rows.map(r=>r[0]+r[1]),v&&v.id!==hideVote?v:0,state.order,state.result?.id!==hideResult&&state.result,state.manager,state.wishes]),area=$('.asks');if(key===votesKey)return;votesKey=key;area.replaceChildren();
  for(const [text,title,go,no] of rows){const r=el('div','ask g'),w=el('span','',tr(text));w.dir='auto';r.append(w,button('',title,'',go));if(no)r.append(button('no','رفض','close',no));area.append(r);}
  if(state.manager)for(const w of (state.wishes||[]).filter(w=>!person(w.number)?.self).slice(0,2)){const r=el('div','ask g'),t=el('span','',tr(w.name+(w.text?` يقترح: ${w.text}`:' يطلب التصويت على التالي')));t.dir='auto';r.append(t,button('',boss?w.text?'عرض':'إنشاء':'تم','',()=>{send({op:'granted',wish:w.id});if(boss)change(w.text?'wanted':'vote',w.text);}),button('no','ليس الآن','close',()=>send({op:'granted',wish:w.id})));area.append(r);}
  const o=state.order,r=state.result;
  if(o&&!o.closed){
   const box=el('div','vote g'),named=o.items.filter(x=>x.rank).length;box.append(el('h3','',o.second?'المرحلة 2: رتبوا ما اخترتموه':'ترتيب قائمة التشغيل'),el('p','',tr(`صوت ${o.voters} من ${state.people.length+1}`)),button('win',named?'تعديل ترتيبك':'رتبها كما تفضل','',sort));
   if(state.manager)box.append(button('quiet','إنهاء التصويت وتنفيذ الترتيب','',()=>send({op:'closeOrder',order:o.id})));area.append(box);return;
  }
  if(r&&r.id!==hideResult&&!(v&&!v.closed)){
   const box=el('div','vote g'),t=el('p','',r.items.slice(0,3).join(tongue.now==='ar'?'، ':', '));t.dir='auto';box.append(el('h3','','رتبت قائمة التشغيل بتصويتكم'),t);if(boss&&state.queue?.length&&state.film)box.append(button('win',`تشغيل «${state.queue[0].t}»`,'',()=>{hideResult=r.id;votesKey='';boss.take(0);}));
   box.append(button('quiet','إخفاء','',()=>{hideResult=r.id;votesKey='';asks();}));area.append(box);return;
  }
  if(!v||v.id===hideVote||v.many&&v.closed&&v.voters)return;const box=el('div','vote g'),all=v.many?v.voters:v.options.reduce((n,o)=>n+o.count,0);box.append(el('h3','',v.closed?v.many?'لم يصوت أحد':'نتيجة التصويت':v.many?v.steps===2?'المرحلة 1: اختاروا كل ما يعجبكم':'اختاروا كل ما يعجبكم':'ماذا نشاهد بعده؟'));if(v.many&&!v.closed)box.append(el('p','',tr(`صوت ${v.voters} من ${state.people.length+1}`)));
  v.options.forEach((o,n)=>{const b=el('button',o.mine?'is-mine':'');b.type='button';b.disabled=v.closed;b.style.setProperty('--part',all?o.count/all:0);const s=el('span','',o.text);s.dir='auto';b.append(s,el('b','',o.count));b.setAttribute('aria-pressed',String(o.mine));b.onclick=()=>send({op:'vote',vote:v.id,choice:n});box.append(b);});
  const top=v.closed&&!v.many&&all?[...v.options].sort((a,b)=>b.count-a.count)[0]:null;if(boss&&top)box.append(button('win',`تشغيل «${top.text}»`,'',()=>{hideVote=v.id;change('wanted',top.text);}));
  if(v.closed)box.append(button('quiet','إخفاء','',()=>{hideVote=v.id;votesKey='';asks();}));else if(state.manager)box.append(button('quiet',v.many?v.steps===2?'إنهاء الاختيار وبدء الترتيب':'إنهاء التصويت وتنفيذ النتيجة':'إنهاء التصويت','',()=>send({op:'closeVote',vote:v.id})));area.append(box);
 }
 const bring=p=>{send({op:'ask',act:'wait',who:p.number});send({op:'forget',number:p.number});};

 /* ---- the words ---- */
 function message(m,first){
  const p=person(m.number),mine=own(m.number),row=el('div','say'+(mine?' me':'')+(m.reaction?' mood':'')),bubble=el('div','text'),who=el('b','',mine?'':m.name),me=self()?.name;row.dataset.seq=m.seq;row.style.setProperty('--c',tint(p?.avatar));who.dir='auto';
  if(!mine){row.append(face({name:m.name,avatar:p?.avatar}));bubble.append(who);}
  if(m.media)bubble.append(m.media.kind==='voice'?spoken(m):photo(m));
  else{const t=el('p');t.dir='auto';for(const part of m.reaction?[{text:m.text}]:named(m.text,[state.host.name,...state.people.map(p=>p.name)])){if(!part.name)t.append(part.text);else{t.append(el('mark','',part.text));if(part.name===me&&!mine){row.classList.add('to-me');if(!first)note(m.name+' يناديك');}}}bubble.append(t);}
  bubble.onclick=e=>{if(!e.target.closest('button'))more(m,mine);};row.append(bubble);log.append(row);while(log.childElementCount>120)log.firstChild.remove();
 }
 function more(m,mine){
  const rows=[];if(m.at!=null&&steers())rows.push(['الانتقال إلى هذه اللحظة',()=>steer('seek',Math.max(0,m.at-2))]);if(mine||state.manager)rows.push(['حذف الرسالة',()=>send({op:'erase',seq:m.seq}),'is-bad']);if(!rows.length)return;
  sheet(mine?'رسالتك':m.name,box=>{for(const [t,go,c] of rows)box.append(button('row '+(c||''),t,'',()=>{closeSheet();go();}));});
 }
 function rise(m){if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;for(let i=0;i<4;i++){const b=el('b','',m.text);b.style.setProperty('--x',(Math.random()*70-35).toFixed(0)+'px');b.style.animationDelay=i*150+'ms';b.style.fontSize=[36,26,32,24][i]+'px';$('.float').append(b);setTimeout(()=>b.remove(),3600);}}
 /** With the chat out of sight each message goes over the film once, first word first, at the pace of its length. */
 const lanes=[];
 function cross(m){
  if(!body.classList.contains('is-bare')||m.reaction||document.hidden)return;const layer=$('.fly'),b=el('p','g'),who=el('b','',m.name);who.dir=b.dir='auto';who.style.setProperty('--c',tint(person(m.number)?.avatar));b.append(who,document.createTextNode(' '+(m.media?tr(m.media.kind==='voice'?'أرسل رسالة صوتية':'أرسل صورة'):m.text)));layer.append(b);
  const W=layer.clientWidth,last=crossTime((m.text||'').length+m.name.length,W),turn=laneFor(lanes,{now:performance.now(),last});b.style.top=turn.lane*50+'px';{const from=performance.now()+(turn.wait||0),w=b.offsetWidth;lanes[turn.lane]={clear:from+last*(w+40)/(W+w),end:from+last};}
  const way=[{transform:`translateX(${-b.offsetWidth-20}px)`},{transform:`translateX(${W+20}px)`}],go=b.animate(document.documentElement.dir==='rtl'?way:way.reverse(),{duration:last,delay:turn.wait||0,fill:'both',easing:'linear'});go.onfinish=()=>b.remove();
 }
 const files=shelf(line.social);
 function spoken(m){
  const box=el('div','voice'),b=el('button'),wave=el('span','wave'),t=el('small'),sound=new Audio();b.type='button';box.dir=wave.dir='ltr';
  const bars=[...m.media.wave||'3'.repeat(36)].filter((_,i)=>i%2===0).map(h=>{const i=el('i');i.style.height=5+h*2.3+'px';wave.append(i);return i;});
  const paint=()=>{const on=!sound.paused&&!sound.ended,at=sound.currentTime/m.media.length;b.innerHTML=icon(on?'pause':'play');b.setAttribute('aria-label',on?'إيقاف':'تشغيل الرسالة الصوتية');bars.forEach((x,i)=>x.classList.toggle('is-on',at>0&&i/bars.length<=at));t.textContent=clockText(sound.currentTime||m.media.length);if(on)ducks.lower(600);};
  b.onclick=async()=>{if(!sound.paused)return sound.pause();try{if(!sound.src)sound.src=await files.get(m.media.id);if(playing!==sound)playing?.pause();playing=sound;await sound.play();}catch{note('الرسالة الصوتية غير متاحة');}};
  for(const e of ['play','pause','timeupdate'])sound.addEventListener(e,paint);sound.onended=()=>{sound.currentTime=0;paint();};paint();box.append(b,wave,t);return box;
 }
 function photo(m){
  const b=el('button','photo'),img=new Image();b.type='button';b.style.aspectRatio=Math.min(2,Math.max(.7,m.media.width/m.media.height));b.setAttribute('aria-label','تكبير الصورة');img.alt='صورة من '+m.name;
  files.get(m.media.id).then(u=>{img.src=u;b.append(img);},()=>{b.textContent='لم تعد الصورة متاحة';b.disabled=true;});
  b.onclick=()=>{if(!img.src)return;const big=el('button','view'),i=new Image();big.type='button';big.setAttribute('aria-label','إغلاق الصورة');i.src=img.src;i.alt=img.alt;big.append(i);big.onclick=()=>big.remove();document.querySelector('#tops').append(big);};return b;
 }

 /* ---- writing ---- */
 function key(){const on=!!input.value.trim(),is=tape?'send':on?'send':'mic';if(send_.dataset.is===is)return;send_.dataset.is=is;send_.innerHTML=icon(is);send_.setAttribute('aria-label',is==='mic'?'تسجيل رسالة صوتية':'إرسال');}
 function openEmoji(on){emoji.hidden=!on;smile.setAttribute('aria-expanded',String(on));if(on&&!emoji.childElementCount){const quick=el('div','quick');quick.append(el('span','','تفاعل'));for(const m of MOODS)quick.append(button('',m,'',()=>{send({op:'react',text:m});openEmoji(false);}));emoji.append(quick);for(const e of EMOJI)emoji.append(button('',e,'',()=>put(e)));}}
 function put(text,from=input.selectionStart??input.value.length,to=input.selectionEnd??from){input.setRangeText(text,from,to,'end');if(input.value.length>240)input.value=input.value.slice(0,240);key();}
 const say=()=>{const text=input.value.trim();if(!text)return;send({op:'chat',text});openEmoji(false);};
 input.oninput=()=>{key();const c=calling(input.value,input.selectionStart),rows=!c||!state?[]:[person(0),...state.people].filter(p=>!own(p.number)&&p.name.toLowerCase().includes(c.word.toLowerCase())).slice(0,4);names.hidden=!rows.length;names.replaceChildren(...rows.map(p=>{const b=el('button');b.type='button';b.append(face(p),el('span','',p.name));b.onclick=()=>{put('@'+p.name+' ',c.from,input.selectionStart);names.hidden=true;input.focus();};return b;}));};
 form.onsubmit=e=>{e.preventDefault();say();};
 input.onfocus=()=>{body.classList.add('is-typing');setTimeout(()=>{log.scrollTop=log.scrollHeight;},300);};input.onblur=()=>{body.classList.remove('is-typing');setTimeout(()=>{names.hidden=true;},180);};
 send_.onpointerdown=e=>e.preventDefault();send_.onclick=()=>tape?finish():input.value.trim()?say():record();
 async function post(make,short){if(sending)return;sending=true;root.classList.add('is-sending');try{const what=await make();if(what&&!over)await send({op:'send',...what});else if(short&&!over)note(short);}catch{note('تعذر الإرسال. جرب شيئا آخر');}finally{sending=false;root.classList.remove('is-sending');}}
 picker.onchange=()=>{const f=picker.files[0];picker.value='';if(f)post(()=>picture(f));};
 function recording(on){if(!on)tape=null;tapeBox.hidden=!on;form.hidden=on;key();}
 async function record(){
  if(tape||starting||!state)return;if(state.blocked)return note('كتم المشرف صوتك');starting=true;openEmoji(false);const wave=tapeBox.querySelector('.wave'),time=tapeBox.querySelector('b');wave.replaceChildren();time.textContent='0:00';
  try{const got=await recorder((s,loud)=>{time.textContent=Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');const i=el('i');i.style.height=Math.max(4,loud*28)+'px';wave.append(i);while(wave.childElementCount>40)wave.firstChild.remove();},()=>finish());if(over)return got.cancel();tape=got;recording(true);}
  catch(e){if(!isSecureContext&&line.move)openCall();else note(e?.name==='NotAllowedError'?'الميكروفون غير مسموح للتطبيق. اسمح به من إعدادات الهاتف':'الميكروفون غير متاح. قد يستخدمه تطبيق آخر');}finally{starting=false;}
 }
 function finish(){const t=tape;if(!t)return;recording(false);post(()=>t.finish(),'التسجيل قصير جدا. اضغط الميكروفون وتحدث، ثم اضغط إرسال');}

 /* ---- the call, and the sheets ---- */
 const sound=el('div','sound');sound.dataset.kept='';const voice=voiceControls(sound,line.call(),video,{stage:$('.slot'),move:line.move,ask:()=>{if(!sound.isConnected)openCall();}});
 const openCall=()=>sheet('المكالمة والصوت',b=>b.append(sound)).classList.add('is-sound');$('.open').onclick=openCall;
 /** Who is here. The host silences or takes out from the row itself. */
 function crew(){
  sheet(`${state.people.length+1} في السهرة`,box=>{
   for(const p of [person(0),...state.people]){
    const line=el('div','seat-row'),b=el('button','row who');b.type='button';const t=el('span');t.append(el('strong','',p.name),el('small','',[!p.number?'صاحب السهرة':state.moderator===p.number?'مشرف':'',own(p.number)?'أنت':'',state.inside?.includes(p.number)?'في المكالمة':'',p.blocked?'مكتوم':'',p.late?'متأخر '+lateText(p.late.by):''].filter(Boolean).map(x=>tr(x)).join(tongue.now==='ar'?'، ':', ')));b.append(face(p),t);b.onclick=()=>about(p.number);line.append(b);
    if(p.number&&state.manager&&!p.self){const m=round(p.blocked?'mic':'mute',p.blocked?`السماح لـ ${p.name} بالتحدث`:`كتم ${p.name}`,()=>{send({op:'restrict',number:p.number,blocked:!p.blocked});note(p.blocked?p.name+' يمكنه التحدث':p.name+' كتم صوته');closeSheet();});m.setAttribute('aria-pressed',String(p.blocked));line.append(m);if(boss)line.append(round('out',`غادر ${p.name}`,()=>evict(p)));}
    box.append(line);
   }
   if(boss)box.append(button('row','دعوة صديق','',()=>change('invite')));
  });
 }
 /** Where each one watches from: the country and nothing nearer. The map goes on with the room while its sheet is open. */
 let atlas=null;const land=code=>{try{return new Intl.DisplayNames([tongue.place],{type:'region'}).of(code)||code;}catch{return code;}};
 const mapped=()=>{if(!atlas?.map)return;if(!atlas.area.isConnected){atlas.map.stop();atlas=null;}else atlas.map.update([{...person(0),country:state.host.country},...state.people]);};
 function map(){sheet('أماكن الحاضرين',box=>{const area=el('div','atlas'),mine=atlas={area};box.append(area);import('./party/map.js').then(m=>m.roomMap(area,{say:ar=>tr(ar),land,initial:letter,online:true})).then(m=>{mine.map=m;if(atlas!==mine||over)return m.stop();mapped();},()=>note('تعذر فتح الخريطة'));});}
 const evict=p=>sheet(`إخراج ${p.name}؟`,box=>box.append(el('p','soft','سيغادر السهرة فورا. يمكنه طلب الدخول مجددا بالدعوة نفسها'),button('row is-bad','نعم، أخرجه','',()=>{closeSheet();boss.refuse(boss.id(p.number));}),button('row','إبقاء','',()=>closeSheet())));
 const voting=()=>!!(state.votes&&!state.votes.closed||state.order&&!state.order.closed),endVote=()=>send(state.votes&&!state.votes.closed?{op:'closeVote',vote:state.votes.id}:{op:'closeOrder',order:state.order.id});
 /** One press on the key opens the playlist and the next one shuts it: the key stays in sight above it, and what is behind it shuts it. */
 function openLine(){
  line_();const box=document.querySelector('.sheet');if(!box)return;const r=nextKey.getBoundingClientRect();box.classList.add('is-list');box.style.setProperty('--top',Math.round(Math.min(r.bottom+14,innerHeight*(innerHeight>innerWidth?.4:.2)))+'px');nextKey.setAttribute('aria-expanded','true');
  const watch=new MutationObserver(()=>{if(box.isConnected)return;watch.disconnect();nextKey.setAttribute('aria-expanded','false');});watch.observe(document.body,{childList:true,subtree:true});
 }
 /** The playlist of the evening: what plays, and what comes after it. The host puts it in order, the others see it, vote on it and ask for more. */
 function line_(){
  if(boss)return change('queue');
  sheet('قائمة التشغيل',box=>{const area=el('div','pick'),mine=reLine=()=>{
   if(!area.isConnected&&area.childElementCount){if(reLine===mine)reLine=null;return;}const rows=state.queue||[],key=JSON.stringify([rows,state.title,state.film,voting()]);if(area.dataset.of===key)return;area.dataset.of=key;area.replaceChildren();
   if(state.film&&state.title){const n=el('div','now-on'),t=el('span'),s=el('strong','',state.title);s.dir='auto';t.append(el('small','','يعرض الآن'),s);n.append(t);area.append(n);}
   if(!rows.length)area.append(el('p','soft',state.film?'لا يوجد شيء بعد هذا الفيلم':'صاحب السهرة يختار الآن'));const list=el('ol','next-list');for(const x of rows){const i=el('li'),t=el('span','',x.t);t.dir='auto';i.append(t);list.append(i);}area.append(list);
   if(state.manager&&rows.length>1&&'order' in state&&!voting())area.append(button('main','التصويت على الترتيب','',()=>{closeSheet();send({op:'openOrder'});}));else if(state.order&&!state.order.closed)area.append(button('main','رتبها كما تفضل','',sort));
   area.append(button('row','طلب فيلم أو تصويت','',polls));};mine();box.append(area);});
 }
 /** Each person presses the titles in the order they would like. */
 function sort(){
  sheet('رتبها كما تفضل',box=>{const area=el('ol','rank-list'),foot=el('div','pick'),again=button('row','إعادة من البداية','',()=>tell([]));let picks=null;box.append(el('p','soft','اضغطها بالترتيب الذي تفضله. الضغط مرة أخرى يزيل الرقم'),area,foot);
   const tell=l=>{picks=l;send({op:'order',order:state.order.id,picks:l});mine();},mine=reOrder=()=>{
    const o=state.order;if(!area.isConnected&&area.childElementCount){if(reOrder===mine)reOrder=null;return;}if(!o||o.closed){reOrder=null;if(area.isConnected)closeSheet();return;}
    picks??=o.items.map((x,k)=>[x.rank,k]).filter(x=>x[0]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);const best=Math.max(1,...o.items.map(x=>x.points)),had=[...area.children];
    o.items.forEach((x,k)=>{let li=had[k];if(!li){li=el('li');const b=el('button'),t=el('span','',x.t);b.type='button';t.dir='auto';b.append(el('b'),t);b.onclick=()=>tell(picks.includes(k)?picks.filter(y=>y!==k):[...picks,k]);li.append(b);area.append(li);}const b=li.firstChild,at=picks.indexOf(k)+1;b.classList.toggle('is-mine',!!at);b.firstChild.textContent=at||'';b.setAttribute('aria-pressed',String(!!at));b.style.setProperty('--part',x.points/best);});
    again.disabled=!picks.length;};
   mine();foot.append(button('main','تم','',()=>closeSheet()),again);});
 }
 /** The next film: the host opens a vote, a guest asks for a film or for a vote. */
 function polls(){
  const open=voting();
  if(boss)return sheet('الفيلم التالي',box=>{if(open)box.append(button('row','إنهاء التصويت','',()=>{closeSheet();endVote();}));else box.append(button('main','إنشاء تصويت','',()=>change('vote')));for(const w of state.wishes||[])if(w.text)box.append(button('row',`${w.name}: ${w.text}`,'',()=>{closeSheet();send({op:'granted',wish:w.id});change('wanted',w.text);}));box.append(button('row','أختار الفيلم بنفسي','',()=>{closeSheet();change('pick');}));});
  sheet('ماذا تود أن تشاهد بعده؟',box=>{const f=el('form','ask-link'),i=el('input'),b=button('main','اطلبه من صاحب السهرة','',()=>{});i.maxLength=80;i.placeholder='اسم فيلم أو مسلسل';i.setAttribute('aria-label','اسم الفيلم');i.dir='auto';b.type='submit';f.noValidate=true;f.append(i,b);
   const wish=text=>{closeSheet();if(!('wishes' in state))send({op:'chat',text:text?'أود أن نشاهد: '+text:'هل يمكننا التصويت على الفيلم التالي؟'});else{send({op:'wish',text});note(text?'وصل طلبك إلى صاحب السهرة':'وصل طلب التصويت إلى صاحب السهرة');}};
   f.onsubmit=e=>{e.preventDefault();const text=i.value.trim();if(text)wish(text);else i.focus();};box.append(f);if(state.manager&&!open)box.append(button('row','إنشاء تصويت','',()=>change('vote')));else if(!open)box.append(button('row','طلب تصويت','',()=>wish('')));});
 }
 $('.head').onclick=()=>state&&sheet('السهرة',box=>{
  box.append(button('row',`الحاضرون في الغرفة: ${state.people.length+1}`,'',crew),button('row','أماكننا على الخريطة','',map),button('row','المكالمة والصوت والميكروفون','',openCall));
  if(boss)box.append(button('row','تغيير الفيلم','',()=>{closeSheet();change('pick');}),button('row','قائمة التشغيل','',()=>change('queue')),...(boss.shown?[button('row','لغة الصوت والترجمة','',()=>change('tracks'))]:[]),button('row','التصويت على التالي','',polls),button('row',state.paused?'متابعة الفيلم':'بدء استراحة','',()=>{send({op:'break',paused:!state.paused});closeSheet();}),choice('من يتحكم بالفيلم؟',[[false,'أنا فقط'],[true,'الكل']],!!state.shared,v=>send({op:'share',all:v})),choice('باب الغرفة',[['ask','بموافقتي'],['open','مفتوح']],boss.door,v=>{boss.door=v;}),choice('جودة الفيلم لدى أصدقائك',[['low','توفير'],['mid','عالية'],['high','أعلى']],boss.level,v=>{boss.quality(v);keep('send',v);}));
  else box.append(button('row','قائمة التشغيل','',line_),button('row','طلب فيلم أو تصويت','',polls));
  if(innerHeight>innerWidth&&innerWidth<760)box.append(button('row',body.dataset.s==='fill'?'المحادثة تحت الفيلم':'المحادثة فوق الفيلم عموديا','',()=>{closeSheet();change('tall');}));
  box.append(choice('مظهر المحادثة',[['clear','شفاف بالكامل'],['glass','زجاجي'],['dark','أوضح']],pref.chat,v=>keep('chat',v)),choice('الصورة',[['whole','كاملة بدون قص'],['crop','ملء الشاشة']],pref.fit,v=>keep('fit',v)),choice('حجم النص',[['normal','عادي'],['big','كبير']],pref.text,v=>keep('text',v)));if(!boss&&shell.native)box.append(choice('مصدر الفيلم',[['mine','اشتراكي'],['host','صاحب السهرة']],pref.source||'mine',v=>keep('source',v)));
 });
 function about(n){
  const p=person(n);if(!p)return;const rows=[];
  if(p.late&&steers())rows.push(['العودة إلى موضعه',()=>bring(p)]);if(boss&&n)rows.push([state.moderator===n?'إلغاء الإشراف':'تعيينه مشرفا',()=>send({op:'delegate',number:state.moderator===n?0:n})],['إخراجه من السهرة',()=>evict(p)]);if(n&&state.manager&&!p.self)rows.push([p.blocked?'السماح بالتحدث':'كتم الصوت',()=>send({op:'restrict',number:n,blocked:!p.blocked})]);
  sheet(p.name,box=>{const s=el('p','soft',p.late?'متأخر '+lateText(p.late.by):!n?'صاحب السهرة':state.film?'يشاهد معك':'في الغرفة');box.append(s);for(const [t,go] of rows)box.append(button('row',t,'',()=>{closeSheet();go();}));});
 }
 const ask=()=>sheet(boss?'إنهاء السهرة؟':'مغادرة السهرة؟',box=>box.append(...(boss?[el('p','soft','ستغلق الغرفة لدى الجميع')]:[]),button('main','متابعة السهرة','',()=>closeSheet()),...(boss?[button('row','إبقاؤها مستمرة والعودة إلى التطبيق','',()=>{closeSheet();change('pick');})]:[]),...(shell.small&&!video.hidden?[button('row','المتابعة في نافذة صغيرة','',()=>change('small'))]:[]),button('row is-bad',boss?'إنهاء السهرة':'مغادرة','',()=>{closeSheet();left();})));

 function render(next){
  const first=!state;state=next;if(first)hideResult=state.result?.id||0;base=performance.now();body.classList.add('is-in');
  $('.head h2').textContent=state.place||state.title||'السهرة';$('.head small').textContent=tr(`${state.people.length+1} ${state.film?'يشاهدون':'في الغرفة'}`)+(state.place&&state.film&&state.title?`${tongue.now==='ar'?'، ':', '}\u2068${state.title}\u2069`:'');
  if(blocked!==state.blocked){blocked=state.blocked;voice.restrict(!!blocked);}change('state',state);mapped();crowd();middle();asks();
  const low=log.scrollHeight-log.scrollTop-log.clientHeight<70;let fresh=false;
  for(const m of state.messages){if(m.seq<=last)continue;last=m.seq;fresh=true;message(m,first);if(m.reaction&&!first)rise(m);if(!first){if(body.classList.contains('is-bare')&&!own(m.number)&&!m.reaction)chatKey.dataset.n=Math.min(99,++unseen);cross(m);if(!own(m.number))change('word',m);}}
  const wishes=(state.wishes||[]).length;pollKey.dataset.n=state.manager&&wishes?wishes:'';nextKey.dataset.n=state.queue?.length||'';
  reLine?.();reOrder?.();
  for(const seq of state.erased||[])log.querySelector(`[data-seq="${seq}"]`)?.remove();
  if(fresh&&(low||first))log.scrollTop=log.scrollHeight;phase=state.phase;tick();
 }
 function wake(){body.classList.remove('is-idle');clearTimeout(idle);idle=setTimeout(()=>{if(body.classList.contains('is-running')&&!document.querySelector('.back')&&document.activeElement!==input&&!body.classList.contains('is-waiting'))body.classList.add('is-idle');else wake();},3400);}
 root.addEventListener('pointerdown',wake);const clock=setInterval(tick,250);key();middle();wake();pulse();
 // A finger puts the chat away towards the side where it stands, and brings it back the other way. That is the side where the words begin: the right in Arabic, the left in the other languages. It goes with the finger.
 const touch=new AbortController(),{signal}=touch;let from=null,slid=0;const parts=[log,$('.write')],away=()=>document.documentElement.dir==='rtl'?1:-1,at=(x,sure=false)=>{for(const p of parts){p.style.transition=sure?'translate .24s ease-out,opacity .24s':'none';p.style.translate=x?`${x}px 0`:'';p.style.opacity=x?String(Math.max(0,1-Math.abs(x)/220)):'';}},still=()=>{for(const p of parts)p.style.transition=p.style.translate=p.style.opacity='';};
 root.addEventListener('pointerdown',e=>{from=e.isPrimary&&!tape&&!e.target.closest('input,.emoji,.names,.track')?{x:e.clientX,y:e.clientY,t:e.timeStamp,id:e.pointerId,on:false}:null;},{signal});
 root.addEventListener('pointermove',e=>{
  if(!from||e.pointerId!==from.id)return;const x=e.clientX-from.x,y=e.clientY-from.y,bare=body.classList.contains('is-bare');
  if(!from.on){if(Math.abs(y)>14&&Math.abs(y)>=Math.abs(x)){from=null;return;}if(Math.abs(x)<14||Math.abs(x)<Math.abs(y)*1.4)return;if(Math.sign(x)!==(bare?-away():away())){from=null;return;}from.on=true;from.bare=bare;try{root.setPointerCapture(e.pointerId);}catch{}}
  if(!from.bare)at(away()*Math.max(0,x*away()-14));
 },{signal});
 const lift=e=>{
  if(!from||e.pointerId!==from.id)return;const f=from;from=null;if(!f.on)return;slid=e.timeStamp;const way=(e.clientX-f.x)*(f.bare?-away():away()),done=e.type==='pointerup'&&(way>70||way>34&&way/(e.timeStamp-f.t)>.45);
  if(!f.bare){at(done?away()*260:0,true);setTimeout(()=>{if(over)return;if(done&&!body.classList.contains('is-bare'))change('chat');still();},250);}
  else if(done){change('chat');at(away()*160);void log.offsetWidth;at(0,true);setTimeout(still,260);}
 };
 root.addEventListener('pointerup',lift,{signal});root.addEventListener('pointercancel',lift,{signal});
 // The button under a finger that slid was not pressed.
 root.addEventListener('click',e=>{if(slid&&e.timeStamp-slid<350){e.stopPropagation();e.preventDefault();}slid=0;},{capture:true,signal});
 const low=()=>{log.scrollTop=log.scrollHeight;},settle=new ResizeObserver(low);settle.observe(log);
 /** While the assistant listens the film goes down, and the call does not hear what is said to it. */
 let hushed=0,shut=false;const quiet=on=>{clearInterval(hushed);hushed=0;if(on){ducks.lower(900,.18);hushed=setInterval(()=>ducks.lower(900,.18),500);if(voice.mic==='on'){shut=true;voice.press();}}else if(shut){shut=false;voice.press();}};
 chatMoved();
 return {ask,middle,chatMoved,quiet,asks(){if(state){votesKey='';asks();middle();}},get state(){return state;},get inside(){return voice.inside;},toggle,jump,get running(){return play.dataset.is==='true';},get mic(){return voice.mic;},pressMic:()=>voice.press(),wake,
  /** The sound may wait for the first touch. */
  close(){over=true;touch.abort();clearInterval(hushed);atlas?.map?.stop();atlas=null;clearTimeout(timer);settle.disconnect();clearTimeout(idle);clearInterval(clock);clearInterval(counting);tape?.cancel();playing?.pause();ducks.restore();files.close();voice.dispose();closeSheet();sound.remove();root.replaceChildren();body.classList.remove('is-in','is-idle','is-running','is-waiting','is-typing');}};
}
