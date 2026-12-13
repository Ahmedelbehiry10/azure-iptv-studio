export function lounge(root,request,host=false){
 const box=document.createElement('section');
 box.className='azureLounge';box.hidden=true;
 box.innerHTML=`<header><strong></strong><button type="button"></button></header>
 <div class="attendance"></div>
 <details open><summary>دردشة السهرة</summary>
 <div role="log" aria-label="الرسائل"></div>
 <div class="moods"></div>
 <form><input maxlength="240" autocomplete="off" aria-label="رسالتك" placeholder="اكتب رسالة للمجموعة" required><button>إرسال</button></form>
 <span role="alert"></span></details>`;
 root.append(box);
 const find=s=>box.querySelector(s),log=find('[role=log]'),input=find('input'),button=find('header button'),label=find('strong');
 let last=0,interval,timer,disposed=false,serial=0,rendered=0,phase,ready,roster;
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
  box.hidden=false;
  const {people,messages}=state;
  phase=state.phase;ready=state.ready;
  const count=people.filter(p=>p.ready).length;
  clearInterval(interval);
  if(phase==='countdown'){
   const until=performance.now()+state.remaining;
   const tick=()=>{label.textContent='يبدأ العرض خلال '+Math.max(0,Math.ceil((until-performance.now())/1000))};
   tick();interval=setInterval(tick,150);
  }else label.textContent=phase==='lobby'?'الجاهزون '+count+' من '+people.length:'العرض جارٍ';
  button.hidden=phase==='live'||(!host&&phase==='countdown');
  button.disabled=host&&phase==='lobby'&&!state.canStart;
  button.textContent=host?(phase==='countdown'?'إلغاء العد':'ابدأ بعد ٥ ثوانٍ'):(ready?'تراجع عن الاستعداد':'أنا جاهز');
  const names=JSON.stringify([phase,people]);
  if(names!==roster){
   roster=names;
   const row=find('.attendance');row.textContent='المضيف';
   for(const p of people){
    const el=document.createElement('bdi');
    el.textContent='#'+p.number+' '+p.name+(p.self?' (أنت)':'')+(p.ready&&phase!=='live'?' ✓':'');row.append(el);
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
 button.onclick=()=>send(host?{op:phase==='countdown'?'cancel':'start'}:{op:'ready',ready:!ready});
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
 return {render,dispose(){disposed=true;clearTimeout(timer);clearInterval(interval);box.remove()}};
}
