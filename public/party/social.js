// Only the host sees the membership map. Public views contain no authorization tokens.
export function socialRoom(guests,now=Date.now){
 const host={name:'المضيف'},messages=[];
 let phase='live',deadline=0,sequence=0,serial=0;
 function admitted(){
  return [...guests.values()].filter(g=>g.admitted);
 }
 function tick(){
  if(phase!=='countdown')return;
  if(!admitted().length)phase='lobby';
  else if(now()>=deadline)phase='live';
 }
 function admit(g){
  if(!g||g.admitted)return;
  g.admitted=true;g.number=++serial;g.since=sequence;g.ready=false;
 }
 function view(g){
  tick();
  if(g&&!g.admitted)return {pending:true};
  const people=admitted();
  return {
   phase,remaining:phase==='countdown'?Math.max(0,deadline-now()):0,
   ready:!!g?.ready,canStart:phase==='lobby'&&people.length>0&&people.every(p=>p.ready),
   people:people.map(p=>({number:p.number,name:p.name,ready:p.ready,self:p===g})),
   messages:messages.filter(m=>m.seq>(g?.since||0))
  };
 }
 function act(data,g){
  tick();
  const {op,id,text}=data;
  if(!g){
   if(op==='lobby'&&!guests.size&&!serial)phase='lobby';
   if(op==='admit'&&phase!=='countdown')admit(guests.get(id));
   if(op==='start'&&view().canStart){phase='countdown';deadline=now()+5000}
   if(op==='cancel'&&phase==='countdown')phase='lobby';
  }
  if(g&&!g.admitted)return {pending:true};
  if(op==='ready'&&g&&phase==='lobby')g.ready=data.ready===true;
  const author=g||host;
  if(op==='chat'||op==='react'){
   const value=typeof text==='string'?text.trim():'';
   if(!value||value.length>240||(op==='react'&&!['❤️','😂','👏','🔥','😮'].includes(value)))return {...view(g),error:'الرسالة غير صالحة'};
   if(now()<(author.next||0))return {...view(g),error:'انتظر لحظة قبل الإرسال'};
   author.next=now()+700;
   messages.push({seq:++sequence,number:author.number||0,name:author.name,text:value,reaction:op==='react'});
   if(messages.length>40)messages.shift();
  }
  return view(g);
 }
 return {act,view,admit,live(){tick();return phase==='live'}};
}
