export function lounge(root,request,host=false,online=false){
 const box=document.createElement('section');
 box.className='azureLounge';box.hidden=true;
 box.innerHTML=`<header><strong></strong><button type="button"></button></header>
 <div class="attendance"></div>
 <div class="roomActions"><button type="button" class="breakBtn" hidden></button>
 <details class="pollEditor" hidden><summary>تصويت على الفيلم التالي</summary>
 <textarea rows="3" maxlength="404" placeholder="اكتب من عنوانين إلى خمسة، كل عنوان في سطر" aria-label="عناوين الأفلام"></textarea>
 <button type="button">فتح التصويت</button></details></div>
 <div class="voteChoices"></div><div class="micArea"></div>
 <details open><summary>دردشة السهرة</summary>
 <div role="log" aria-label="الرسائل"></div>
 <div class="moods"></div>
 <form><input maxlength="240" autocomplete="off" aria-label="رسالتك" placeholder="اكتب رسالة للمجموعة" required><button>إرسال</button></form>
 <span role="alert"></span></details>`;
 root.append(box);
 const find=s=>box.querySelector(s),log=find('[role=log]'),input=find('input'),button=find('header button'),label=find('strong');
 let last=0,interval,timer,disposed=false,serial=0,rendered=0,phase,ready,roster;
 const video=document.querySelector(host?'#video':'video');
 let voice,manager=false,paused=false,signature,blocked=false;
 if(online)import('./voice.js').then(({voiceControls})=>{
  if(disposed)return;
  voice=voiceControls(find('.micArea'),request,video);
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
  const count=people.filter(p=>p.ready).length;
  clearInterval(interval);
  if(phase==='countdown'){
   const until=performance.now()+state.remaining;
   const tick=()=>{label.textContent='يبدأ العرض خلال '+Math.max(0,Math.ceil((until-performance.now())/1000))};
   tick();interval=setInterval(tick,150);
  }else label.textContent=phase==='lobby'?'الجاهزون '+count+' من '+people.length:paused?'استراحة جماعية':'العرض جارٍ';
  button.hidden=phase==='live'||(!manager&&phase==='countdown');
  button.disabled=manager&&(host||ready)&&phase==='lobby'&&!state.canStart;
  button.textContent=manager&&(host||ready)?(phase==='countdown'?'إلغاء العد':'ابدأ بعد ٥ ثوانٍ'):(ready?'تراجع عن الاستعداد':'أنا جاهز');
  const names=JSON.stringify([phase,people,manager,state.moderator]);
  if(names!==roster){
   roster=names;
   const row=find('.attendance');row.textContent='المضيف';
   for(const p of people){
    const el=document.createElement('bdi');
    el.textContent='#'+p.number+' '+p.name+(p.self?' (أنت)':'')+(p.ready&&phase!=='live'?' ✓':'');if(state.moderator===p.number)el.textContent+=' • مشرف';
    row.append(el);
    if(manager&&!p.self&&online)control(row,p.blocked?'السماح بالكلام':'كتم #'+p.number,{op:'restrict',number:p.number,blocked:!p.blocked});
    if(host)control(row,state.moderator===p.number?'سحب الإشراف':'تعيين مشرف #'+p.number,{op:'delegate',number:state.moderator===p.number?0:p.number});
   }
  }
  const bottom=log.scrollHeight-log.scrollTop-log.clientHeight<35;
  for(const m of messages){
   if(m.seq<=last)continue;
   last=m.seq;
   const line=document.createElement('div'),author=document.createElement('bdi'),value=document.createElement('bdi');
   author.textContent=m.number?'#'+m.number+' '+m.name:'المضيف';
   value.textContent=m.text;
   line.append(author,' ',value);log.append(line);
   if(log.childElementCount>40)log.firstChild.remove();
   if(m.reaction)line.className='reaction';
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
 return {render,silence(){voice?.silence()},dispose(){disposed=true;voice?.dispose();clearTimeout(timer);clearInterval(interval);box.remove()}};
}
