/** The pictures of the places, for the servers that hand the room to the guests. */
export const SCENES=['scenes/cinema-live.webp','scenes/cinema-rest.webp','scenes/day.webp','scenes/gallery-live.webp','scenes/gallery-rest.webp','scenes/gate-band.webp','scenes/gate-live.webp','scenes/gate-rest.webp','scenes/gold.webp','scenes/grid-live.webp','scenes/grid-rest.webp','scenes/stark-live.webp','scenes/stark-rest.webp'];
const LOOKS=['gold','day','grid','stark','gate','cinema','gallery'],LATE=12,num=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<1e7;
/** The still of the film on the invitation: a small JPEG, in base64. */
const ART=120000;
import {MEDIA} from './media.js';
export {MEDIA};
// An open microphone sends the quiet of its room too: only a voice counts as speaking.
const loudOf=pcm=>{let sum=0;for(const n of pcm)sum+=n*n;return Math.sqrt(sum/pcm.length)/32768;};
// Only the host sees the membership map. Public views contain no authorization tokens.
export function socialRoom(guests,now=Date.now){
 const host={name:'المضيف'},messages=[],media=new Map(),erased=[];let mediaSeq=0;
 let audioSeq=0,title='',sub='',place='',clock=null,shared=false,look='gold',asks=[],askSerial=0,art=null,moderator=0,paused=false,vote=null,order=null,result=null,pollId=0,queue=[],wishes=[],wishId=0;
 function voice(data,person){
  const time=now();person.called=time;
  // Who still sends the voice in pieces, as the earlier versions do. The others then listen to that way too.
  if(Array.isArray(data.blocks)&&data.beside!==true)person.pieces=time;
  const old=[host,...admitted()].some(u=>u!==person&&time-u.pieces<3000);
  if(typeof data.talks==='boolean'){if(data.talks&&!person.blocked)person.spoke=time;return {old,blocked:!!person.blocked};}
  const users=[host,...admitted()];
  for(const u of users)u.frames=(u.frames||[]).filter(f=>time-f.at<1200);
  const blocks=data.blocks;
  if(!person.blocked&&Array.isArray(blocks)&&blocks.length<=3){
   for(const pcm of blocks){
    if(typeof pcm!=='string'||pcm.length!==8536||!/^[A-Za-z0-9+/]{8534}==$/.test(pcm))continue;
    person.credit=Math.min(3,(person.credit??3)+(time-(person.lastAudio??time))/200);
    person.lastAudio=time;
    if(person.credit<1)break;
    person.credit--;if(loudOf(new Int16Array(Uint8Array.from(atob(pcm),c=>c.charCodeAt(0)).buffer))>.012)person.spoke=time;
    person.frames.push({at:time,seq:++audioSeq,pcm,number:person.number||0});
   }
  }
  const after=Math.max(person.audioSince||0,Number(data.after)||0);
  const frames=users.filter(u=>u!==person&&!u.blocked).flatMap(u=>u.frames.filter(f=>f.seq>after)).sort((a,b)=>a.seq-b.seq);
  return {frames,after:audioSeq,blocked:!!person.blocked};
 }
 let film=true,phase='live',deadline=0,sequence=0,serial=0;
 /** Where the film is now. The host says it when it changes, and between two sayings it runs by itself. */
 function at(){
  if(!clock)return null;
  const t=clock.t+(clock.playing?(now()-clock.at)/1000:0);
  return clock.length?Math.min(t,clock.length):t;
 }
 /** Somebody whose picture stopped, or who went away, stays where they stopped until the picture moves again. */
 function follow(g,data){
  const t=at();if(typeof data.moving!=='boolean')return;
  g.told=now();g.here=data.here===true;g.own=data.own===true;
  if(t===null||!clock.length)return void (g.stop=null);
  if(!clock.playing){if(g.stop!=null&&t-g.stop<=LATE&&g.here)g.stop=null;return;}
  if(data.moving){if(g.stop!=null&&t-g.stop>LATE)g.missed={from:g.stop,until:t+90};g.stop=null;}
  else g.stop??=t;
 }
 function late(g){
  const t=at();if(t===null||!clock.length||g.told===undefined)return null;
  if(g.stop==null&&clock.playing&&now()-g.told>6000)g.stop=Math.max(0,t-(now()-g.told)/1000);
  if(g.stop!=null&&t-g.stop>LATE)return {from:g.stop,by:Math.round(t-g.stop),away:true};
  if(g.missed&&t<g.missed.until&&t>g.missed.from+LATE)return {from:g.missed.from,by:Math.round(t-g.missed.from),away:false};
  return null;
 }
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
  const voted=[host,...people].filter(p=>p.ballot===vote?.id),took=(p,index)=>vote.many?!!p.choices?.includes(index):p.choice===index;
  const votes=vote&&{id:vote.id,closed:vote.closed,many:!!vote.many,steps:vote.steps||1,voters:vote.voters??voted.length,options:vote.options.map((text,index)=>({
   text,count:vote.totals?.[index]??voted.filter(p=>took(p,index)).length,
   mine:self.ballot===vote.id&&took(self,index)
  }))};
  const film_=clock&&{t:at(),length:clock.length,playing:clock.playing};
  return {title,sub,place,look,clock:film_,shared,control:!g||shared||g.number===moderator,...(g?{}:{asks}),host:{name:host.name,country:host.country||''},inside:[host,...people].filter(p=>p.called!==undefined&&now()-p.called<3000).map(p=>p.number||0),
   speaking:[host,...people].filter(p=>!p.blocked&&p.spoke!==undefined&&now()-p.spoke<1300).map(p=>p.number||0),
   queue:queue.map(x=>({...x})),moderator,manager:!g||g.number===moderator,blocked:!!g?.blocked,paused,votes,order:ranking(self),result:result&&{...result,items:[...result.items]},wishes:wishes.map(w=>({...w})),
   phase,remaining:phase==='countdown'?Math.max(0,deadline-now()):0,
   ready:!!g?.ready,film,canStart:phase==='lobby'&&film&&people.length>0,
   people:people.map(p=>({number:p.number,name:p.name,avatar:p.avatar,country:p.country||'',blocked:!!p.blocked,ready:p.ready,self:p===g,here:!!p.here,own:!!p.own,late:late(p)})),
   erased:[...erased],messages:messages.filter(m=>m.seq>(g?.since||0))
  };
 }
 /** The vote on an order. The first of a person's list gets the most points, and what nobody named keeps its place behind. */
 function ranking(self){
  if(!order)return null;const voters=[host,...admitted()].filter(p=>p.sorted===order.id&&p.picks?.length),n=order.items.length;
  return {id:order.id,closed:order.closed,second:order.second,voters:order.voters??voters.length,items:order.items.map((t,k)=>({t,points:order.totals?.[k]??voters.reduce((sum,p)=>sum+(p.picks.includes(k)?n-p.picks.indexOf(k):0),0),rank:self.sorted===order.id?self.picks.indexOf(k)+1:0}))};
 }
 /** What the invitation shows before anybody asks to come in: no messages and no full names of the guests. */
 function peek(){
  tick();
  return {look,place,title:film?title:'',host:host.name,live:film&&phase==='live'&&!paused,count:admitted().length+1,faces:admitted().slice(0,4).map(p=>({letter:Array.from(p.name)[0]||'',avatar:p.avatar})),art:film?art:null};
 }
 function post(author,what){
  messages.push({seq:++sequence,number:author.number||0,name:author.name,reaction:false,at:clock?.length?Math.floor(at()):null,...what});
  while(messages.length>40)media.delete(messages.shift().media?.id);
 }
 function act(data,g){
  tick();
  const {op,id,text}=data;
  if(g&&!g.admitted)return {pending:true};
  const author=g||host;
  if(op==='get'){const m=messages.find(m=>m.media?.id===id&&m.seq>(g?.since||0));return m&&media.has(id)?{file:media.get(id)}:{file:null};}
  if(op==='voice')return voice(data,author);
  const target=admitted().find(p=>p.number===data.number);
  // On the home network the host mixes the call, and says who is in it and who speaks.
  if(!g&&op==='call'&&Array.isArray(data.inside)&&Array.isArray(data.talking))for(const p of [host,...admitted()]){
   if(data.inside.includes(p.number||0))p.called=now();else delete p.called;
   if(data.talking.includes(p.number||0))p.spoke=now();
  }
  if(g)follow(g,data);
  if(!g&&op==='film'){film=data.on===true;if(!film)clock=art=null;}
  if(!g&&op==='clock'&&num(data.t)){
   const was=at(),jump=was===null||Math.abs(was-data.t)>3;
   clock={t:data.t,length:num(data.length)?data.length:0,playing:data.playing===true,at:now()};
   if(jump)for(const p of admitted()){p.stop=p.stop==null?null:data.t;p.missed=null;}
  }
  if(!g&&op==='look'&&LOOKS.includes(data.look))look=data.look;
  if(!g&&op==='art')art=typeof data.file==='string'&&data.file.length<=ART&&/^[A-Za-z0-9+\/]+={0,2}$/.test(data.file)?data.file:null;
  // What the host plays after this film, in its order. Only the names.
  if(!g&&op==='queue'&&Array.isArray(data.items))queue=data.items.filter(x=>typeof x?.t==='string'&&x.t.trim()).slice(0,60).map(x=>({t:x.t.trim().slice(0,100)}));
  if(!g&&op==='share')shared=data.all===true;
  if(!g&&op==='me')host.name=String(data.name||'').trim().slice(0,32)||'المضيف';
  if(op==='forget'&&target&&(!g||g.number===moderator)){target.missed=null;}
  // A guest who may steer asks, and the host does it.
  if(g&&op==='ask'&&(shared||g.number===moderator)&&film&&phase==='live'&&['play','pause','seek','wait'].includes(data.act)&&now()>=(g.nextAsk||0)){
   g.nextAsk=now()+250;asks.push({seq:++askSerial,number:g.number,act:data.act,t:num(data.t)?data.t:null,who:Number.isInteger(data.who)?data.who:0});if(asks.length>10)asks.shift();
  }
  if(!g&&op==='title'){title=String(data.title||'').slice(0,80);if('sub' in data)sub=String(data.sub||'').slice(0,80);}
  if(!g&&op==='place')place=String(data.name||'').slice(0,80);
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
   // Everybody marks all that they like. With two steps, what was liked is then put in order by a second vote.
   if(op==='openRounds'&&Array.isArray(data.options)&&(!vote||vote.closed)&&(!order||order.closed)){
    const options=[...new Set(data.options.filter(x=>typeof x==='string').map(x=>x.trim()).filter(x=>x&&x.length<=80))].slice(0,12);
    if(options.length>=2){vote={options,id:++pollId,closed:false,many:true,steps:data.steps===1?1:2};result=null;}
   }
   if(op==='openOrder'&&queue.length>1&&(!vote||vote.closed)&&(!order||order.closed)){order={id:++pollId,closed:false,second:false,items:queue.slice(0,20).map(x=>x.t)};result=null;}
   if(op==='closeOrder'&&order&&!order.closed&&order.id===data.order){
    const now_=ranking(host);order.totals=now_.items.map(x=>x.points);order.voters=now_.voters;order.closed=true;
    if(order.second||now_.voters)result={id:order.id,items:now_.items.map((x,k)=>({...x,k})).sort((a,b)=>b.points-a.points||a.k-b.k).map(x=>x.t)};
   }
   if(op==='closeVote'&&vote&&!vote.closed&&vote.id===data.vote){
    const v=view().votes;vote.totals=v.options.map(o=>o.count);vote.voters=v.voters;
    vote.closed=true;
    if(vote.many){
     const liked=v.options.map((o,k)=>({...o,k})).filter(o=>o.count).sort((a,b)=>b.count-a.count||a.k-b.k).map(o=>o.text);
     if(vote.steps===2&&liked.length>1)order={id:++pollId,closed:false,second:true,items:liked};
     else if(liked.length)result={id:vote.id,items:liked};
    }
   }
   if(op==='start'&&view().canStart){phase='countdown';deadline=now()+5000}
   if(op==='cancel'&&phase==='countdown')phase='lobby';
  }
  // What a guest would like to see next, or only that a vote is opened: one wish of each, until the host has seen to it.
  if(op==='wish'&&g){
   const value=typeof text==='string'?text.trim().slice(0,80):'';if(now()<(g.nextWish||0))return {...view(g),error:'انتظر لحظة قبل الإرسال'};g.nextWish=now()+2500;
   wishes=[...wishes.filter(w=>w.number!==g.number),{id:++wishId,number:g.number,name:g.name,text:value}].slice(-12);
  }
  if(op==='granted'&&(!g||g.number===moderator))wishes=wishes.filter(w=>w.id!==data.wish);
  if(op==='erase'){const i=messages.findIndex(m=>m.seq===data.seq);if(i>=0&&(!g||g.number===moderator||messages[i].number===g.number)){media.delete(messages[i].media?.id);messages.splice(i,1);erased.push(data.seq);if(erased.length>60)erased.shift();}}
  if(op==='send'){
   const {kind,mime,file}=data,size=typeof file==='string'?file.length*.75:0;
   if(!['image','voice'].includes(kind)||!MEDIA[kind].includes(mime)||!size||size>MEDIA.bytes||!/^[A-Za-z0-9+\/]+={0,2}$/.test(file)||kind==='voice'&&!(data.length>0&&data.length<=MEDIA.seconds))return {...view(g),error:'الملف غير صالح أو كبير'};
   if(author.blocked)return {...view(g),error:'كتم المشرف صوتك'};
   if(now()<(author.next||0))return {...view(g),error:'انتظر لحظة قبل الإرسال'};
   author.next=now()+1500;const key='m'+(++mediaSeq);media.set(key,{mime,data:file});
   const about=kind==='voice'?{length:Math.round(data.length*10)/10,wave:/^[0-9]{8,64}$/.test(data.wave)?data.wave:''}:{width:Math.min(4000,Math.max(1,Number(data.width)||1)),height:Math.min(4000,Math.max(1,Number(data.height)||1))};
   post(author,{text:'',media:{id:key,kind,...about}});
   let sum=0;for(const f of media.values())sum+=f.data.length*.75;for(const [k,f] of media){if(sum<=MEDIA.all)break;sum-=f.data.length*.75;media.delete(k);}
  }
  if(op==='vote'&&vote&&!vote.closed&&data.vote===vote.id&&Number.isInteger(data.choice)&&vote.options[data.choice]){
   if(vote.many){const had=author.ballot===vote.id?author.choices||[]:[];author.choices=had.includes(data.choice)?had.filter(k=>k!==data.choice):[...had,data.choice];}else author.choice=data.choice;
   author.ballot=vote.id;
  }
  if(op==='order'&&order&&!order.closed&&data.order===order.id&&Array.isArray(data.picks)){
   author.picks=[...new Set(data.picks.filter(k=>Number.isInteger(k)&&order.items[k]!==undefined))];author.sorted=order.id;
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
   post(author,{text:value,reaction:op==='react'});
  }
  return view(g);
 }
 return {act,/** The country of the host, two letters. */from(code){host.country=code;},view,peek,admit,get look(){return look},live(){tick();return phase==='live'}};
}
/** The files that the page of a guest is made of, by the address that a browser asks for. It is the room of the app itself. */
export function guestFile(path){
 if(path==='/')return 'mobile/web/page.html';const own=/^\/app\/((?:room|ui|invite)\.js|(?:look|app|room|watch)\.css|logo(?:-day)?\.svg)$/.exec(path);if(own)return 'mobile/www/'+own[1];
 const web=/^\/app\/((?:web|shell|tongue)\.js|web\.css)$/.exec(path);if(web)return 'mobile/web/'+web[1];
 const party=/^\/app\/party\/((?:lounge|media|voice|call|mic|gate|scene|map|world|wire|rtc)\.js|alexandria(?:-ar)?\.woff2|scenes\/[a-z-]+\.webp)$/.exec(path);return party?'public/party/'+party[1]:'';
}
export const GUEST=['/',...['web.js','room.js','ui.js','invite.js','shell.js','tongue.js','look.css','app.css','room.css','watch.css','web.css','logo.svg','logo-day.svg',...['lounge','media','voice','call','mic','gate','scene','map','world','wire','rtc'].map(n=>'party/'+n+'.js'),'party/alexandria.woff2','party/alexandria-ar.woff2',...SCENES.map(s=>'party/'+s)].map(n=>'/app/'+n)];
