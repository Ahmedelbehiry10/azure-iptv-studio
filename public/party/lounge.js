export function lounge(root,request,host=false,online=false,call=null){
 const box=document.createElement('section');
 box.className='azureLounge';box.hidden=true;
 box.innerHTML=`<header><strong></strong><button type="button"></button></header>
 <div class="attendance"></div>
 <button class="quietSwitch" type="button" aria-pressed="false">مشاهدة هادئة</button>
 <div class="roomActions"><button type="button" class="breakBtn" hidden></button>
 <details class="pollEditor" hidden><summary>تصويت على الفيلم التالي</summary>
 <textarea rows="3" maxlength="404" placeholder="اكتب من عنوانين إلى خمسة، كل عنوان في سطر" aria-label="عناوين الأفلام"></textarea>
 <button type="button">فتح التصويت</button></details></div>
 <div class="voteChoices"></div><div class="micArea"></div>
 <div class="partyChat"><h3>دردشة السهرة</h3>
 <div role="log" aria-label="الرسائل"></div>
 <div class="moods"></div>
 <form><input maxlength="240" autocomplete="off" aria-label="رسالتك" placeholder="اكتب رسالة للمجموعة" required><button>إرسال</button></form>
 <span role="alert"></span></div>`;
 root.append(box);
 const find=s=>box.querySelector(s),log=find('[role=log]'),input=find('input'),button=find('header button'),label=find('strong');
 let last=0,interval,timer,disposed=false,serial=0,rendered=0,phase,ready,roster;
 const video=document.querySelector(host?'#video':'video');
 const stage=host?video.parentElement:video.closest('.partyStage');
 const layer=document.createElement('div');layer.className='partyBubbles';layer.setAttribute('aria-hidden','true');
 stage.append(layer);
 const toggle=find('.quietSwitch');
 let quiet=false;
 function setQuiet(value){
  quiet=value;box.classList.toggle('partyQuiet',quiet);
  for(const child of box.children){
   if(child!==toggle)child.hidden=quiet;
  }
  if(!host)root.classList.toggle('quietScreen',quiet);
  toggle.textContent=quiet?'إظهار الغرفة':'مشاهدة هادئة';
  toggle.setAttribute('aria-pressed',String(quiet));
  if(quiet){
   layer.replaceChildren();
   if(host)root.closest('dialog')?.close();
  }
 }
 toggle.onclick=()=>setQuiet(!quiet);
 function bubble(m){
  if(quiet||video.hidden||phase!=='live')return;
  // A reaction rises over the picture; words stand under it for a moment.
  if(m.reaction){const up=document.createElement('span');up.className='partyRise';up.textContent=m.text;up.style.left=8+Math.random()*78+'%';stage.append(up);setTimeout(()=>up.remove(),3200);return;}
  const el=document.createElement('div');
  const name=document.createElement('bdi'),body=document.createElement('bdi');
  name.textContent=m.number?'#'+m.number+' '+m.name:'المضيف';body.textContent=m.text;
  el.append(name,' ',body);layer.append(el);
  while(layer.childElementCount>3)layer.firstChild.remove();
  setTimeout(()=>el.remove(),5000);
 }
 let voice,manager=false,paused=false,signature,blocked=false;
 if(online||call)import('./voice.js').then(({voiceControls,relayCall})=>{
  if(disposed)return;
  voice=voiceControls(find('.micArea'),call?.transport||relayCall(request),video,{stage:host?stage:null,move:call?.move});
  voice.restrict(blocked);
 }).catch(()=>{find('.micArea').textContent='المحادثة الصوتية غير متاحة'});
 const control=(parent,title,data)=>{
  const b=document.createElement('button');b.type='button';b.textContent=title;
  b.onclick=()=>send(data);parent.append(b);
 };
 const editor=find('.pollEditor'),pause=find('.breakBtn');
 pause.onclick=()=>send({op:'break',paused:!paused});
 editor.querySelector('button').onclick=()=>{
  const field=find('textarea'),options=[...new Set(field.value.split('\n').map(x=>x.trim()).filter(Boolean))];
  if(options.length<2||options.length>5||options.some(x=>x.length>80)){
   find('[role=alert]').textContent='اكتب من عنوانين إلى خمسة، بحد أقصى ٨٠ حرفًا للعنوان';return;
  }
  send({op:'openVote',options});editor.open=false;
 };
 function controls(state){
  manager=state.manager;paused=state.paused;blocked=state.blocked;
  voice?.restrict(blocked);
  pause.hidden=!manager||state.phase!=='live';
  pause.textContent=paused?'استئناف العرض':'استراحة جماعية';
  const poll=state.votes;
  editor.hidden=!manager||!!(poll&&!poll.closed);
  const key=JSON.stringify([manager,poll]);
  if(signature===key)return;
  signature=key;
  const area=find('.voteChoices');area.replaceChildren();
  if(!poll)return;
  const top=Math.max(...poll.options.map(o=>o.count));
  area.textContent=poll.closed?'نتيجة تصويت الفيلم التالي':'اختار الفيلم التالي';
  poll.options.forEach((o,choice)=>{
   control(area,(o.mine?'✓ ':'')+o.text+' · '+o.count+(poll.closed&&top&&o.count===top?' ★':''),{op:'vote',vote:poll.id,choice});
   area.lastChild.disabled=poll.closed;
  });
  if(manager&&!poll.closed)control(area,'إنهاء التصويت',{op:'closeVote',vote:poll.id});
 }
 async function send(data){
  const n=++serial;
  try{
   const state=await request(data);
   if(disposed||n<rendered)return;
   rendered=n;render(state);
   if(!state.pending&&data.op!=='view')find('[role=alert]').textContent=state.error||'';
   if(data.op==='chat'&&!state.error&&input.value===data.text)input.value='';
  }catch{if(!disposed)find('[role=alert]').textContent='تعذر تحديث الغرفة'}
 }
 function render(state){
  if(disposed||state.pending)return;
  box.hidden=false;controls(state);
  const {people,messages}=state;
  phase=state.phase;ready=state.ready;
  if(phase!=='live'&&quiet)setQuiet(false);
  toggle.hidden=phase!=='live';
  if(paused)layer.replaceChildren();
  const count=people.filter(p=>p.ready).length;
  clearInterval(interval);
  if(phase==='countdown'){
   const until=performance.now()+state.remaining;
   const tick=()=>{label.textContent='يبدأ العرض خلال '+Math.max(0,Math.ceil((until-performance.now())/1000))};
   tick();interval=setInterval(tick,150);
  }else label.textContent=phase==='lobby'?'الجاهزون '+count+' من '+people.length:state.film===false?'بنختار الفيلم الجاي':paused?'استراحة جماعية':'العرض جارٍ';
  button.hidden=phase==='live'||(!manager&&phase==='countdown');
  button.disabled=manager&&(host||ready)&&phase==='lobby'&&!state.canStart;
  button.textContent=manager&&(host||ready)?(phase==='countdown'?'إلغاء العد':'ابدأ بعد ٥ ثوانٍ'):(ready?'تراجع عن الاستعداد':'أنا جاهز');
  if(host&&phase==='lobby'&&state.film===false)button.textContent='اختار الفيلم الأول';
  const names=JSON.stringify([phase,people,manager,state.moderator]);
  if(names!==roster){
   roster=names;
   const row=find('.attendance');row.replaceChildren();
   const face=(number,icon,title)=>{
    const el=document.createElement('bdi');el.dataset.seat=number;
    const avatar=document.createElement('span');avatar.textContent=icon;avatar.setAttribute('aria-hidden','true');
    const said=document.createElement('span');said.textContent=title;el.append(avatar,said);row.append(el);return el;
   };
   face(0,'★','المضيف');
   for(const p of people){
    const title='#'+p.number+' '+p.name+(p.self?' (أنت)':'')+(p.ready&&phase!=='live'?' ✓':'')+(state.moderator===p.number?' • مشرف':'');
    const seat=face(p.number,Array.from(p.name.trim())[0]?.toUpperCase()||'؟',title);seat.dataset.tint=p.avatar||0;seat.classList.toggle('is-ready',p.ready&&phase!=='live');
    if(manager&&!p.self&&(online||call))control(seat,p.blocked?'السماح بالكلام':'كتم #'+p.number,{op:'restrict',number:p.number,blocked:!p.blocked});
    if(host)control(seat,state.moderator===p.number?'سحب الإشراف':'خليه مشرف',{op:'delegate',number:state.moderator===p.number?0:p.number});
   }
   if(host){const free=face(0,'+','مكان مفتوح');free.classList.add('is-free');delete free.dataset.seat;}
  }
  for(const seat of box.querySelectorAll('[data-seat]:not(.is-free)')){
   const speaking=state.speaking?.includes(Number(seat.dataset.seat));
   seat.classList.toggle('speaking',!!speaking);seat.classList.toggle('in-call',!!state.inside?.includes(Number(seat.dataset.seat)));
   seat.title=speaking?'يتحدث الآن':'';
  }
  const bottom=log.scrollHeight-log.scrollTop-log.clientHeight<35;
  for(const m of messages){
   if(m.seq<=last)continue;
   last=m.seq;if(!paused)bubble(m);
   const line=document.createElement('div'),author=document.createElement('bdi'),value=document.createElement('bdi');
   author.textContent=m.number?'#'+m.number+' '+m.name:'المضيف';
   value.textContent=m.text;
   line.append(author,' ',value);log.append(line);
   if(log.childElementCount>40)log.firstChild.remove();
   if(m.reaction)line.className='reaction';if(host?!m.number:people.some(p=>p.self&&p.number===m.number))line.classList.add('is-mine');
  }
  if(bottom)log.scrollTop=log.scrollHeight;
 }
 button.onclick=()=>send(manager&&!(ready===false&&!host&&phase==='lobby')?{op:phase==='countdown'?'cancel':'start'}:{op:'ready',ready:!ready});
 find('form').onsubmit=e=>{e.preventDefault();if(input.value.trim())send({op:'chat',text:input.value})};
 for(const text of ['❤️','😂','👏','🔥','😮']){
  const icon=document.createElement('button');icon.type='button';icon.textContent=text;
  icon.onclick=()=>send({op:'react',text});find('.moods').append(icon);
 }
 async function refresh(){
  await send({op:'view'});
  if(!disposed)timer=setTimeout(refresh,950);
 }
 if(!host)refresh();
 return {render,call:speak=>voice?.join(speak),dispose(){disposed=true;voice?.dispose();layer.remove();if(!host)root.classList.remove('quietScreen');clearTimeout(timer);clearInterval(interval);box.remove()}};
}
