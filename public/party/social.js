// Only the host sees the membership map. Public views contain no authorization tokens.
export function socialRoom(guests,now=Date.now){
 const host={name:'المضيف'},messages=[];
 let audioSeq=0,title='',moderator=0,paused=false,vote=null,pollId=0;
 function voice(data,person){
  const time=now();person.called=time;
  const users=[host,...admitted()];
  for(const u of users)u.frames=(u.frames||[]).filter(f=>time-f.at<1200);
  const blocks=data.blocks;
  if(!person.blocked&&Array.isArray(blocks)&&blocks.length<=3){
   for(const pcm of blocks){
    if(typeof pcm!=='string'||pcm.length!==8536||!/^[A-Za-z0-9+/]{8534}==$/.test(pcm))continue;
    person.credit=Math.min(3,(person.credit??3)+(time-(person.lastAudio??time))/200);
    person.lastAudio=time;
    if(person.credit<1)break;
    person.credit--;person.spoke=time;
    person.frames.push({at:time,seq:++audioSeq,pcm,number:person.number||0});
   }
  }
  const after=Math.max(person.audioSince||0,Number(data.after)||0);
  const frames=users.filter(u=>u!==person&&!u.blocked).flatMap(u=>u.frames.filter(f=>f.seq>after)).sort((a,b)=>a.seq-b.seq);
  return {frames,after:audioSeq,blocked:!!person.blocked};
 }
 let film=true,phase='live',deadline=0,sequence=0,serial=0;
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
  g.avatar=Number.isInteger(g.avatar)&&g.avatar>=0&&g.avatar<6?g.avatar:0;
  g.admitted=true;g.number=++serial;g.audioSince=audioSeq;g.since=sequence;g.ready=false;
 }
 function view(g){
  tick();
  if(g&&!g.admitted)return {pending:true};
  const people=admitted();
  if(!people.some(p=>p.number===moderator))moderator=0;
  const self=g||host;
  const votes=vote&&{id:vote.id,closed:vote.closed,options:vote.options.map((text,index)=>({
   text,count:vote.totals?.[index]??[host,...people].filter(p=>p.ballot===vote.id&&p.choice===index).length,
   mine:self.ballot===vote.id&&self.choice===index
  }))};
  return {title,inside:[host,...people].filter(p=>p.called!==undefined&&now()-p.called<3000).map(p=>p.number||0),
   speaking:[host,...people].filter(p=>!p.blocked&&p.spoke!==undefined&&now()-p.spoke<1300).map(p=>p.number||0),
   moderator,manager:!g||g.number===moderator,blocked:!!g?.blocked,paused,votes,
   phase,remaining:phase==='countdown'?Math.max(0,deadline-now()):0,
   ready:!!g?.ready,film,canStart:phase==='lobby'&&film&&people.length>0,
   people:people.map(p=>({number:p.number,name:p.name,avatar:p.avatar,blocked:!!p.blocked,ready:p.ready,self:p===g})),
   messages:messages.filter(m=>m.seq>(g?.since||0))
  };
 }
 function act(data,g){
  tick();
  const {op,id,text}=data;
  if(g&&!g.admitted)return {pending:true};
  const author=g||host;
  if(op==='voice')return voice(data,author);
  const target=admitted().find(p=>p.number===data.number);
  // On the home network the host mixes the call, and says who is in it and who speaks.
  if(!g&&op==='call'&&Array.isArray(data.inside)&&Array.isArray(data.talking))for(const p of [host,...admitted()]){
   if(data.inside.includes(p.number||0))p.called=now();else delete p.called;
   if(data.talking.includes(p.number||0))p.spoke=now();
  }
  if(!g&&op==='film')film=data.on===true;
  if(!g&&op==='title')title=String(data.title||'').slice(0,80);
  if(!g&&op==='delegate')moderator=target?.number||0;
  if(!g||g.number===moderator){
   if(op==='restrict'&&target&&target!==g){
    target.blocked=data.blocked===true;target.frames=[];delete target.spoke;
   }
   if(op==='break'&&phase==='live')paused=data.paused===true;
   if(op==='openVote'&&Array.isArray(data.options)&&data.options.length<=5){
    const options=[...new Set(data.options.filter(x=>typeof x==='string').map(x=>x.trim()).filter(x=>x&&x.length<=80))];
    if(options.length>=2)vote={options,id:++pollId,closed:false};
   }
   if(op==='closeVote'&&vote&&!vote.closed&&vote.id===data.vote){
    vote.totals=view().votes.options.map(o=>o.count);
    vote.closed=true;
   }
   if(op==='start'&&view().canStart){phase='countdown';deadline=now()+5000}
   if(op==='cancel'&&phase==='countdown')phase='lobby';
  }
  if(op==='vote'&&vote&&!vote.closed&&data.vote===vote.id&&Number.isInteger(data.choice)&&vote.options[data.choice]){
   author.ballot=vote.id;author.choice=data.choice;
  }
  if(!g){
   if(op==='lobby'&&!guests.size&&!serial)phase='lobby';
   if(op==='admit'&&phase!=='countdown')admit(guests.get(id));
  }
  if(op==='ready'&&g&&phase==='lobby')g.ready=data.ready===true;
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
