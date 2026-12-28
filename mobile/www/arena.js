/* The sports of a television: the match of the hour on its own ground, the days, the tables and the rounds. A match is told by its two crests, a competition by its mark. */
import * as st from './stage.js';
import {L,W,T,N,B,I,P,words,key,chip,line,crest,wide} from './stage.js';
import {pic} from './library.js';
import {watch} from './watch.js';
import {field as f,showMatch} from './sports.js';
import {roundName,groupName,noteName,sortRows,treeOf} from './shared/sports-tables-view.js';
import {untilStart} from './shared/sports-ask.js';
import {tv} from './set.js';
import {tongue,say,joined} from './tongue.js';
import {el,button,sheet,closeSheet} from './ui.js';
let app,page,plain,one=null,front=0,column=null,treed='',shown='';
const num=n=>new Intl.NumberFormat('en',{useGrouping:false}).format(n),ar=()=>tongue.now==='ar',dark=()=>document.documentElement.dataset.look!=='day',info=id=>f.data?.leagues[id]||f.menu?.leagues.find(l=>l.id===id);
const team=t=>({name:f.who(t),logo:t.logo}),short=id=>f.called(id);
/** The mark of a competition. Without one a cup stands there. */
const mark=(x,y,s,id)=>{const l=info(id),u=l&&(dark()&&l.dark||l.logo);return u?[P(x,y,s,s,u,0,{how:2}),I(x,y,s,'ball',{c:'gold',e:1})]:[I(x+s*.1,y+s*.1,s*.8,'ball',{c:'gold'})];};

/* ---- the colour of a team, read from its own crest ---- */
const tones=new Map(),GREY=[220,6];
function tone(t){
 const u=t?.logo;if(!u)return GREY;const had=tones.get(u);if(had)return had;tones.set(u,GREY);const i=new Image(),src=pic(u,96);if(!src)return GREY;
 i.onload=()=>{
  try{
   const c=document.createElement('canvas');c.width=c.height=40;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0,40,40);const d=x.getImageData(0,0,40,40).data,b={};
   for(let k=0;k<d.length;k+=4){if(d[k+3]<200)continue;const r=d[k]/255,g=d[k+1]/255,l=d[k+2]/255,M=Math.max(r,g,l),m=Math.min(r,g,l),D=M-m;if(D<.18||M<.15)continue;const h=60*(M===r?((g-l)/D+6)%6:M===g?(l-r)/D+2:(r-g)/D+4),e=b[Math.floor(h/20)]||={w:0,h:0};e.w+=D;e.h+=h*D;}
   const e=Object.values(b).sort((a,z)=>z.w-a.w)[0];if(e){tones.set(u,[Math.round(e.h/e.w),62]);clearTimeout(tone.t);tone.t=setTimeout(()=>{if(app.now()==='sports')draw();},60);}
  }catch{}
 };i.src=src;return GREY;
}
const hex=([h,s],l)=>{s/=100;l/=100;const a=s*Math.min(l,1-l),k=n=>{const z=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(z-3,9-z,1)))).toString(16).padStart(2,'0');};return '#'+k(0)+k(8)+k(4);};

/* ---- the ground with two teams on it ---- */
function state(m){
 if(m.state==='live')return [m.minute?`الدقيقة ${num(m.minute)}`:m.said||'مباشر','red'];if(m.state==='over')return ['انتهت','#2effffff'];if(m.state==='off')return [m.said||'مؤجلة','#2effffff'];
 const left=m.start-Date.now(),u=untilStart(left);return [m.unsure?'الموعد غير مؤكد':left<36e5&&left>-6e4?u.over?'ستبدأ حالا':`بعد ${num(Math.max(1,Math.ceil(left/6e4)))} دقيقة`:f.dayName(m.start),'#2effffff'];
}
const pitch=(w,h)=>{const x=v=>Math.round(v*w/1698),y=v=>Math.round(v*h/440);return `M${x(849)} 0V${h}M${x(560)} ${h}C${x(560)} ${y(210)} ${x(1138)} ${y(210)} ${x(1138)} ${h}M0 ${y(90)}H${x(190)}V${y(350)}H0M${w} ${y(90)}H${x(1508)}V${y(350)}H${w}`;};
function ground(m,h,{places=null,...o}={}){
 const a=tone(m.home),b=tone(m.away),big=!!places,s=big?168:141,p=[{k:'g',x:0,y:0,w:W,h,r:29,cs:[hex(a,13),hex(a,27),'#0b0b0d',hex(b,27),hex(b,13)],at:[0,.34,.5,.66,1],way:[0,h/2+140,W,h/2-140]},{k:'l',x:0,y:0,w:W,h,d:pitch(W,h),s:2.4,c:'#21ffffff'}];
 const side=(t,x,place)=>{const w=617,all=s+10+46+(place?34:0),y=(h-all)/2;p.push(...crest(x+(w-s)/2,y,s,team(t)),N(x,y+s+10,w,f.who(t),34,800,{h:46,a:'c',c:'white'}));if(place)p.push(N(x,y+s+56,w,place,22,600,{h:34,a:'c',c:'white'}));};
 if(m.home&&m.away){side(m.home,0,places?.[0]);side(m.away,W-617,places?.[1]);}
 const cx=W/2,cw=449,l=joined([short(m.league),big?m.round:'']),lw=Math.min(cw-50,Math.ceil(wide(l,26,700))+4),goals=f.told(m)&&m.state!=='soon',gs=big?141:102,[said,ground_]=state(m),sw=Math.ceil(wide(say(said),26,700))+56,all=42+12+gs*1.08+12+46,y=(h-all)/2;
 p.push(...mark(cx-(lw+48)/2,y+3,36,m.league),N(cx-(lw+48)/2+48,y,lw,l,26,700,{h:42,c:'white'}));
 if(goals)p.push(N(cx-cw/2-60,y+54,cw/2+28,num(m.score[0]),gs,800,{h:gs*1.08,a:'e',lh:1.08,c:'white'}),B(cx-14,y+54+gs*.54-4,28,8,'#99ffffff',4),N(cx+32,y+54,cw/2+28,num(m.score[1]),gs,800,{h:gs*1.08,lh:1.08,c:'white'}));
 else p.push(N(cx-cw/2,y+54,cw,m.home&&m.away?m.state==='off'?'—':f.hour(m.start):m.title,m.home&&m.away?72:38,800,{h:gs*1.08,a:'c',c:'white',n:m.home&&m.away?1:2,lh:1.25,bal:1}));
 p.push(B(cx-sw/2,y+all-46,sw,46,ground_,23),T(cx-sw/2,y+all-46,sw,said,26,700,{h:46,a:'c',c:'white'}));
 return {id:'ground',x:0,y:0,w:W,h,r:29,lit:2,z:1.006,say:m.home&&m.away?`${f.who(m.home)}, ${f.who(m.away)}, ${say(said)}`:m.title,p,...o};
}

/* ---- a match as a card ---- */
const channelOf=m=>{const list=f.shows[m.id]||[];return list.find(c=>c.group)||list.find(c=>c.choices.length)||list[0]||null;},neat=n=>String(n).replace(/\s+HD$/i,'').replace(/beIN SPORTS/i,'beIN');
function card(m,go=()=>open(m)){
 const w=320,p=[],two=m.home&&m.away,goals=f.told(m)&&m.state!=='soon';
 if(two){
  p.push(...crest(23,19,77,team(m.home)),...crest(w-100,19,77,team(m.away)),N(104,24,112,goals?`${num(m.score[0])} : ${num(m.score[1])}`:m.state==='off'?'—':clock(m.start)[0],34,800,{h:42,a:'c'}));
  const [t,c]=m.state==='live'?[m.minute?`${num(m.minute)}′`:'مباشر','hot']:m.state==='over'?['انتهت','soft']:m.state==='off'?[m.said||'مؤجلة','soft']:[clock(m.start)[1],'soft'];p.push(T(100,64,120,t,22,600,{h:32,a:'c',c}));
  for(const [t,x] of [[m.home,10],[m.away,w/2+4]])p.push(N(x,103,w/2-14,f.who(t),22,700,{h:60,n:2,a:'c',lh:1.32,bal:1}));
 }else p.push(N(22,24,w-44,m.title,26,700,{h:104,n:3,a:'c',bal:1,lh:1.35}),N(22,130,w-44,f.hour(m.start),22,600,{h:32,a:'c',c:'soft'}));
 const c=channelOf(m),name=['soon','live'].includes(m.state)?c?neat(c.fixed&&c.group?c.group.name:c.name):say('لم تعلن القناة'):'',tw=Math.min(w-76,Math.ceil(wide(name,22,600))+4);if(name){const x=(w-tw-36)/2;p.push(I(x,175,26,'tv',{c:c?'gold':'soft'}),N(x+36,170,tw,name,22,600,{h:36,c:c?'gold':'soft'}));}
 if(m.bell&&m.state==='soon')p.push(I(w-36,10,22,'bell',{c:'gold'}));
 return {id:'m'+m.id,w,h:226,r:22,f:'card',lit:2,z:1.05,say:two?`${f.who(m.home)}, ${f.who(m.away)}`:m.title,go,...(m.state==='soon'?{hold:()=>f.ring(m,!m.bell).then(draw)}:{}),p};
}
/** The hour, and which half of the day it is in. */
const clock=ms=>{const s=new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit'}).format(ms),[h,x]=s.split(/\s/);return [h,ar()?x==='AM'?'صباحا':'مساء':x||' '];};
const league=(id,list,extra)=>{const t=short(id),w=Math.ceil(wide(t,34,700))+4;return {id:'l:'+id,k:'belt',h:306+22,tall:80,gx:21,items:list.map(m=>card(m)),head:{x:0,y:0,w:W,h:56,p:[...mark(0,4,48,id),N(64,0,w,t,34,700,{h:56}),T(64+w+20,0,400,extra,22,600,{h:56,c:'soft'})]}};};
const RANK={live:0,soon:1,over:2,off:3};
function leagues(list){const at=new Map(f.order().map((id,k)=>[id,k])),per=new Map();for(const m of list){if(!per.has(m.league))per.set(m.league,[]);per.get(m.league).push(m);}return [...per].sort((a,b)=>(at.get(a[0])??1e4)-(at.get(b[0])??1e4)).map(([id,ms])=>league(id,ms.sort((a,b)=>RANK[a.state]-RANK[b.state]||a.start-b.start),f.games(ms.length)));}

/* ---- the head of the pages ---- */
const TABS=[['matches','المباريات'],['days','المواعيد'],['table','الترتيب'],['tree','الأدوار'],['picks','متابعاتي']];
function head(now){
 const t=say('الرياضة'),x=Math.ceil(wide(t,48,800))+36;return [{id:'title',k:'free',x:L,y:149,w:x,h:62,items:[words(0,0,x,62,T(0,0,x,t,48,800,{h:62}))]},{id:'tabs',k:'belt',x:L+x,y:153,w:W-x,h:54,gx:11,still:1,items:[...TABS.map(([k,v])=>chip(k,v,k===now,()=>to(k))),key('bells','bell','',()=>f.bells(),{h:54,say:'التنبيهات'})]}];
}
/** What is open: the match of the hour, the days, a table, the rounds, or one match. */
let at='matches';
function to(k){if(k==='picks')return app.go('picks');at=k;f.view=['table','tree'].includes(k)?'table':'matches';if(f.view==='table'){f.tables.tab(k);f.tables.fresh();}draw();}
const near=()=>{const now=Date.now();return f.data.matches.filter(m=>m.start>now&&f.away(m.start)>0).sort((a,b)=>a.start-b.start);};

function matches(){
 const list=f.front(),today=f.data.matches.filter(m=>f.away(m.start)===0||m.state==='live'),rows=leagues(today.filter(m=>m!==list[0]||today.length>1)),parts=head('matches');front=Math.max(0,Math.min(front,list.length-1));const m=list[front];
 if(!rows.length){const n=near(),d=n.length?f.away(n[0].start):0;if(n.length)rows.push(...leagues(n.filter(m=>f.away(m.start)===d)).map(r=>r));}
 if(m){
  const c=channelOf(m),name=c?neat(c.name):'',acts=line([key('open',c?.group?'play':'ball',c?.group?'شاهد الآن':'تفاصيل المباراة',()=>c?.group?f.play(c.group):open(m)),...(c?.group?[key('more','','تفاصيل المباراة',()=>open(m))]:[]),...(m.state==='soon'?[key('bell','bell','',()=>f.ring(m,!m.bell).then(draw),{say:'تذكير بالمباراة',c:m.bell?'gold':'ink'})]:[]),...(list.length>1?[key('next',ar()?'left':'right','',()=>{front=(front+1)%list.length;draw();},{say:'المباراة التالية'})]:[])],0,346);
  if(name){const x=acts.at(-1).x+acts.at(-1).w+20;acts.push(words(x,346,520,64,I(0,15,34,'tv',{c:'gold'}),N(48,0,460,name,26,700,{h:64})));}
  parts.push({id:'now',k:'free',x:L,y:232,w:W,h:420,items:[ground(m,328,{go:()=>open(m)}),...acts]});
 }
 if(!m&&!rows.length)parts.push(...none('لا توجد مباريات قريبة لمن تتابعهم'));
 parts.push({id:'rows',k:'stack',x:L,y:m?672:240,w:W,h:m?408:840,gy:0,rows});page('sports',parts,{focus:m?'now/open':'rows'});
}
function none(text){return [{id:'none',k:'free',x:L,y:300,w:W,h:200,items:[words(0,0,W,50,T(0,0,W,text,28,600,{h:50})),{...key('all','list',f.all?'ما أتابعه':'كل المباريات',()=>f.scope(!f.all)),x:0,y:76}]}];}
/** Seven days beside each other, and the matches of the one that is chosen. */
function days(){
 const per=new Map();for(const m of f.data.matches){if(f.only&&m.league!==f.only)continue;const k=f.away(m.start);per.set(k,(per.get(k)||0)+1);}const all=[];for(let k=-2;k<31;k++)if(per.get(k)||k===0||k===f.day)all.push(k);
 const w=Math.max(180,(W-6*14)/7),list=f.data.matches.filter(m=>(!f.only||m.league===f.only)&&(f.away(m.start)===f.day||f.day===0&&m.state==='live')),rows=leagues(list);
 const tiles=all.map(k=>{const t=f.start(Date.now(),k);return {id:'d'+k,w,h:92,r:21,f:'card',lit:1,z:1.03,say:`${say(f.dayName(t))} ${per.get(k)||0}`,...(k===f.day?{sel:1}:{}),go:()=>{f.day=k;draw();},p:[T(0,10,w,f.dayName(t),22,600,{h:32,a:'c',c:k===f.day?'gold':'soft'}),N(0,40,w,f.fmt(t,{day:'numeric',month:'short'}),k===f.day?32:30,800,{h:44,a:'c',c:k===f.day?'gold':'ink'})]};});
 rows.push({id:'foot',k:'belt',h:90,tall:0,gx:13,items:[key('scope','list',f.all?'ما أتابعه فقط':'كل المباريات',()=>f.scope(!f.all)),...(f.only?[key('only','close','كل البطولات',()=>{f.only='';draw();})]:[])]});
 page('sports',[{id:'days',k:'belt',x:L,y:157,w:W,h:92,gx:14,items:tiles,to:{down:'rows'}},...(list.length?[]:[{id:'none',k:'free',x:L,y:290,w:W,h:50,items:[words(0,0,W,50,T(0,0,W,f.data.busy?'جار تحميل مواعيد الشهر':'لا توجد مباريات في هذا اليوم',28,600,{h:50}))]}]),{id:'rows',k:'stack',x:L,y:list.length?277:370,w:W,h:list.length?803:710,gy:0,rows}],{focus:'days/d'+f.day});
}

/* ---- the tables ---- */
const tiles=(x,now)=>({id:'leagues',k:'belt',x:L,y:232,w:W,h:90,gx:11,items:x.list.map(l=>{const n=short(l.id),w=Math.min(420,Math.ceil(wide(n,22,700))+108);return {id:l.id,w,h:90,r:21,f:l.id===x.league?'card2':'card',lit:2,z:1.03,say:n,...(l.id===x.league?{sel:1}:{}),go:()=>{column=null;f.tables.show(l.id);if(now==='tree')f.tables.tab('tree');draw();},p:[...mark(18,20,50,l.id),N(80,0,w-94,n,22,700,{h:90,c:l.id===x.league?'gold':'ink'})]};})});
const PLACE={up:'#1f7a46',second:'#2a5f94',maybe:'#2a5f94',risk:'#8a5510',down:'#a3122a',out:'#55504a'};
const COL=[['played',96,'لعب'],['won',96,'فاز'],['drawn',96,'تعادل'],['lost',96,'خسر'],['diff',128,'الأهداف'],['points',112,'النقاط']];
function rowOf(r,g,x,y){
 const p=[],live=r.live,mine=!!info(x.league)&&f.menu?.mine.teams?.some(t=>t.split('~')[0]===r.name),place=PLACE[r.tone];
 if(place)p.push(B(35,8,45,45,place,13));p.push(N(35,0,45,num(r.place),26,800,{h:62,a:'c',...(place?{c:'white',cl:'white'}:{})}),...crest(109,6,50,team(r)));const n=f.who(r),nw=Math.min(620,Math.ceil(wide(n,26,700))+4);p.push(N(175,0,nw,n,26,700,{h:62,c:mine?'gold':'ink'}));
 if(live)p.push(B(175+nw+18,13,150,36,'red',18),N(175+nw+18,13,150,`${num(live.score[0])} : ${num(live.score[1])}`,22,700,{h:36,a:'c',c:'white',cl:'white'}));else if(f.tables.playsNow(r,x.league))p.push(T(175+nw+18,0,200,'يلعب الآن',22,600,{h:62,c:'hot'}));
 let at=W-21;for(const [k,w] of [...COL].reverse()){at-=w;p.push(N(at,0,w,k==='diff'?`\u200e${num(r.goals)}-${num(r.against)}`:num(r[k]),k==='points'?29:26,k==='points'?800:600,{h:62,a:'c'}));at-=16;}
 return {id:'r'+g.name+'|'+(r.id||r.name),x:0,y,w:W,h:62,r:18,lit:1,z:1.004,...(mine?{f:'card'}:{}),say:`${num(r.place)}, ${n}, ${num(r.points)} ${say('نقطة')}`,go:()=>about(r,x.league),p};
}
/** A team of a table: how it did, what comes, and whether it is followed. */
function about(r,id){
 const same=t=>t&&(t.name===r.name||r.en&&t.en===r.en),own=f.data.matches.filter(m=>m.league===id&&(same(m.home)||same(m.away))),got=/^\d+$/.test(r.id)?f.tables.results(r.id,id):null;
 sheet(f.who(r),box=>{
  const rate=r.played?Math.round((r.won*3+r.drawn)/(r.played*3)*100):0;box.append(el('p','soft',joined([`${say('المركز')} ${num(r.place)}`,`${num(r.points)} ${say('نقطة')}`,`${num(rate)}% ${say('من النقاط الممكنة')}`,noteName(r,ar())])));
  const next=own.filter(m=>['soon','live'].includes(m.state)).slice(0,3);if(next.length)box.append(el('h3','','المباريات القادمة'),...next.map(m=>{const b=button('row','','',()=>{closeSheet();open(m);});b.append(Object.assign(el('strong','',`${f.who(m.home)} – ${f.who(m.away)}`),{dir:'auto'}),el('small','',m.state==='live'?'مباشر':`${say(f.dayName(m.start))} ${f.hour(m.start)}`));return b;}));
  const old=got?.list?.length?got.list.slice(0,5).map(m=>[`${f.who(m.home)} ${num(m.home.goals??0)} – ${num(m.away.goals??0)} ${f.who(m.away)}`,m.end]):own.filter(m=>m.state==='over'&&f.told(m)).reverse().slice(0,5).map(m=>[`${f.who(m.home)} ${num(m.score[0])} – ${num(m.score[1])} ${f.who(m.away)}`,'']);
  if(old.length)box.append(el('h3','','آخر النتائج'),...old.map(([t,e])=>{const p=el('p','',t);p.dir='auto';return p;}));
 });if(got?.busy)about.t=setTimeout(()=>{if(document.querySelector('.back .sheet h2')?.textContent===f.who(r)&&f.tables.results(r.id,id)?.list?.length)about(r,id);},1600);
}
const wait=(x,now)=>{const bad=x.t?.bad;page('sports',[...head(now),...(x.list.length?[tiles(x,now)]:[]),{id:'none',k:'free',x:L,y:x.list.length?380:300,w:W,h:200,items:[words(0,0,W,50,T(0,0,W,!x.list.length?'لا توجد بطولات لها جدول ضمن ما تتابعه':!x.t?'جار تحميل الجدول':bad?'الجدول غير متاح الآن':now==='tree'?'لا توجد أدوار إقصائية معلنة لهذه البطولة الآن':'لا يوجد جدول معلن لهذه البطولة الآن',28,600,{h:50})),...(bad?[{...key('again','again','أعد المحاولة',()=>{f.tables.press('retable',{dataset:{}});draw();}),x:0,y:76}]:[])]}],{focus:x.list.length?'leagues/'+x.league:'tabs/'+now});};
function table(x){
 if(!x.t||!x.t.groups.length)return wait(x,'table');
 const items=[],many=x.t.groups.length>1;let y=0,first='';for(const g of x.t.groups){
  const name=groupName(g.name,ar());if(name){items.push(words(0,y,W,56,N(12,0,900,name,30,700,{h:56,c:'gold'})));y+=60;}
  const h=[T(20,0,75,'المركز',22,600,{h:46,a:'c',c:'soft'}),T(175,0,300,'الفريق',22,600,{h:46,c:'soft'})];let at=W-21;for(const [,w,t] of [...COL].reverse()){at-=w;h.push(T(at-10,0,w+20,t,22,600,{h:46,a:'c',c:'soft'}));at-=16;}items.push(words(0,y,W,46,...h));y+=46;
  for(const r of sortRows(g.rows,'place')){const i=rowOf(r,g,x,y);if(x.aim?.group===g.name&&x.aim.keys?.includes(r.id||r.name))first||=i.id;items.push(i);y+=62;}y+=many?34:14;
 }
 const notes=new Map();for(const r of x.t.groups.flatMap(g=>g.rows))if(r.note&&PLACE[r.tone]){const n=noteName(r,ar());if(!notes.has(n))notes.set(n,PLACE[r.tone]);}let nx=12;for(const [n,c] of notes){const w=Math.ceil(wide(n,22,600))+4;if(nx+w+60>W){nx=12;y+=44;}items.push(words(nx,y,w+34,40,B(0,10,20,20,c,6),N(32,0,w,n,22,600,{h:40,c:'soft'})));nx+=w+66;}if(notes.size)y+=52;
 const said=x.t.trouble?'هذا آخر جدول محفوظ. المصدر لا يستجيب الآن':x.t.on?'يتغير مع كل هدف. الترتيب محسوب بالنتائج الحالية':'';if(said)items.push(words(0,y,W,40,T(12,0,W,said,22,500,{h:40,c:'soft'})));
 page('sports',[...head('table'),tiles(x,'table'),{id:'table',k:'free',x:L,y:334,w:W,h:746,clip:1,pad:12,items,to:{up:'leagues'}}],{focus:first?'table/'+first:'leagues/'+x.league});if(first&&shown!==first){shown=first;st.focus('table',first);}
}

/* ---- the rounds ---- */
function tie(t,X,Y,x){
 const w=480,last=t.legs.at(-1),live=t.legs.find(l=>l.state==='live'),over=t.legs.every(l=>l.state==='over'),two=t.legs.length>1,sum=n=>{const s=t.legs.map(l=>l.score[n]).filter(v=>v!==null&&v!==undefined);return s.length?s.reduce((a,b)=>a+b,0):null;},p=[];
 [0,1].forEach(n=>{const s=t.teams[n]||{},y=n?57:7,lost=t.winner!==null&&t.winner!==undefined&&t.winner!==n,c=!s.id||lost?'soft':'ink',g=sum(n);p.push(...(s.id?crest(19,y+3,44,team(s)):[B(19,y+3,44,44,'card2',22)]),s.id?N(78,y,w-78-112,f.who(s),26,700,{h:50,c}):T(78,y,w-98,'لم يتحدد',26,600,{h:50,c}));if(g!==null)p.push(N(w-104,y,84,num(g)+(last.pens?` (${num(last.pens[n])})`:''),last.pens?24:29,800,{h:50,a:'e',c}));});
 const m=f.tables.matchIn(t,x.league),when=live?live.minute?`${num(live.minute)}′`:'مباشر':over?'':(l=>f.fmt(l.start,{day:'numeric',month:'short'}))(t.legs.find(l=>l.state==='soon')||last);if(when&&sum(0)===null)p.push(T(w-150,32,130,when,22,600,{h:50,a:'e',c:live?'hot':'gold'}));else if(live)p.push(B(w-12,45,6,24,'red',3));
 return {id:f.tables.tieKey(t),x:X,y:Y,w,h:114,r:21,f:'card',lit:2,z:1.04,say:t.teams.map(s=>s.id?f.who(s):say('لم يتحدد')).join(', '),go:()=>{if(m)return open(m);legs(t);},p};
}
const legs=t=>sheet('المواجهة',box=>{for(const l of t.legs){const p=el('p','',`${f.who(t.teams[0])} ${l.score[0]??''} – ${l.score[1]??''} ${f.who(t.teams[1])}`);p.dir='auto';box.append(p,el('p','soft',`${f.fmt(l.start,{weekday:'long',day:'numeric',month:'long'})} ${f.hour(l.start)}`));}});
function tree(x){
 if(!x.t||!x.t.rounds.length)return wait(x,'tree');
 const {early,tree:main,third}=treeOf(x.t.rounds),rounds=main.length?main:early.slice(-1),old=main.length?early:early.slice(0,-1);if(treed!==x.league){treed=x.league;column=null;}
 if(column===null){const k=rounds.findIndex(r=>r.ties.some(t=>t.legs.some(l=>l.state!=='over')));column=k<0?rounds.length-3:k;}const aim=x.aim?.tie,aimed=aim?rounds.findIndex(r=>r.ties.some(t=>f.tables.tieKey(t)===aim)):-1;if(aimed>=0&&shown!==aim)column=aimed;column=Math.max(0,Math.min(column,rounds.length-3));
 const cols=rounds.slice(column,column+3),items=[],mid=[];let tall=0,first='';
 cols.forEach((r,k)=>{const X=k*601.5,step=k&&r.ties.length*2===cols[k-1].ties.length?0:134;mid[k]=[];items.push(words(X,0,480,46,N(0,0,480,roundName(r.slug,ar()),26,700,{h:46,c:'gold'})));
  r.ties.forEach((t,n)=>{const c=step?64+57+n*step:(mid[k-1][2*n]+mid[k-1][2*n+1])/2;mid[k].push(c);const i=tie(t,X,c-57,x);if(i.id===aim)first=i.id;items.push(i);tall=Math.max(tall,c+57);
   if(!step){const [a,b]=[mid[k-1][2*n],mid[k-1][2*n+1]];items.push(words(X-121.5,a-2,121.5,b-a+4,{k:'l',x:0,y:0,w:121.5,h:b-a+4,s:2.4,c:'#66a59a88',d:`M0 2H61V${b-a+2}H0M61 ${(b-a)/2+2}H121`}));}});});
 if(third&&column+3>=rounds.length){const X=(cols.length-1)*601.5,y=Math.max(mid.at(-1).at(-1)+57+30,0);items.push(words(X,y,480,46,T(0,0,480,'تحديد المركز الثالث',26,700,{h:46,c:'gold'})));for(const t of third.ties){items.push(tie(t,X,y+56,x));tall=Math.max(tall,y+170);}}
 const acts=[...(column>0?[key('before',ar()?'right':'left',roundName(rounds[column-1].slug,ar()),()=>{column--;draw();},{h:58})]:[]),...(column+3<rounds.length?[key('after',ar()?'left':'right',roundName(rounds[column+3].slug,ar()),()=>{column++;draw();},{h:58})]:[]),...(old.length?[key('old','list','الأدوار السابقة',()=>sheet('الأدوار السابقة',box=>{for(const r of [...old].reverse()){box.append(el('h3','',roundName(r.slug,ar())));for(const t of r.ties){const s=n=>t.legs.map(l=>l.score[n]).filter(v=>v!==null).reduce((a,b)=>a+b,0),p=el('p','',`${f.who(t.teams[0])} ${num(s(0))} – ${num(s(1))} ${f.who(t.teams[1])}`);p.dir='auto';box.append(p);}}}),{h:58})]:[])];
 page('sports',[...head('tree'),tiles(x,'tree'),...(acts.length?[{id:'ways',k:'belt',x:L,y:340,w:W,h:58,gx:13,still:1,items:acts}]:[]),{id:'tree',k:'free',x:L,y:acts.length?416:348,w:W,h:acts.length?664:732,clip:1,pad:14,items:items.filter(i=>i.no).concat(items.filter(i=>!i.no)),...(column+3<rounds.length?{to:{end:'!on'}}:{})}],{focus:first?'tree/'+first:'leagues/'+x.league,leave(way){if(way==='on'){column++;draw();}}});if(first&&shown!==first){shown=first;st.focus('tree',first);}
}

/* ---- one match ---- */
function open(m){one=m;st.forget();draw();}
function match(){
 const m=one=f.data?.matches.find(m=>m.id===one.id)||one,about_=info(m.league)?.table?f.tables.about(m):{rows:[]},live=['soon','live'].includes(m.state),rows=about_.rows?.filter(Boolean)||[],played=about_.group?.rows.some(q=>q.played),ORD=['','الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر'];
 const place=r=>r&&played?joined([ar()&&ORD[r.place]||`${say('المركز')} ${num(r.place)}`,`${num(r.points)} ${say('نقطة')}`]):'',w=816,items=[words(0,0,w,46,T(0,0,w,live?'القناة الناقلة':'المباراة',34,700,{h:46}))];let y=62;
 const opt=(id,ic,t,v,go,lit)=>{const tw=Math.ceil(wide(say(v||''),26,600))+6;items.push({id,x:0,y,w,h:74,r:21,f:'card',lit:1,z:1.012,say:joined([t,say(v||'')]),go,p:[I(28,20,34,ic,{c:'gold'}),N(80,0,w-110-tw,t,29,600,{h:74}),...(v?[T(w-28-tw,0,tw,v,26,600,{h:74,a:'e',c:'soft'})]:[])]});y+=85;};
 if(live){
  const list=f.shows[m.id]||[];for(const [n,c] of list.slice(0,3).entries()){
   if(c.group){opt('c'+n,'play',c.fixed||!c.sure?c.group.name:c.name,c.fixed?'اختيارك':c.sure?m.state==='live'?'شاهد الآن':'تشغيل':'القناة المتوقعة',()=>f.play(c.group));if(c.group.options.length>1&&n<2){items.push(...line(c.group.options.slice(0,6).map((o,k)=>key('q'+n+k,'',o.q||o.row.t,()=>f.play(c.group,o),{h:50,s:22})),0,y,11));y+=62;}}
   else if(c.choices.length)opt('c'+n,'tv',c.name,'اختر رقم القناة',()=>sheet(c.name,box=>{for(const g of c.choices){const b=button('row',g.name,'',()=>f.play(g));b.dir='auto';box.append(b);}}));
   else opt('c'+n,'tv',c.name,'غير متاحة في اشتراكك',()=>f.pickChannel(m,c.fix||'m:'+m.id));
  }
  if(!list.length){items.push(words(0,y,w,60,T(0,0,w,'لم تعلن القناة',28,600,{h:60,c:'soft'})));y+=70;}
  const g=list.find(c=>c.group)?.group,half=402,two=[...(g?[key('friends','seat','شاهدها مع أصدقائك',()=>app.evening({...f.first(g).row,t:m.home&&m.away?`${f.who(m.home)} – ${f.who(m.away)}`:m.title},0),{w:half,h:67,s:22,f:'card'})]:[]),key('pick','tv','اختر قناة أخرى',()=>f.pickChannel(m,list[0]?.fix||'m:'+m.id),{w:half,h:67,s:22,f:'card'}),...(m.state==='soon'?[key('ring','bell',m.bell?'إلغاء التذكير':'تذكير قبل المباراة',()=>f.ring(m,!m.bell).then(draw),{w:half,h:67,s:22,f:'card'})]:[])];
  two.forEach((k,n)=>{k.r=21;k.x=n%2*(half+12);k.y=y+(n>>1)*78;items.push(k);});
 }
 const facts=joined([`${say(f.dayName(m.start))} ${f.fmt(m.start,{day:'numeric',month:'long'})}`,f.hour(m.start),m.ground]);if(!live)items.push(words(0,y,w,44,N(0,0,w,facts,26,600,{h:44,c:'soft'})));
 const side=[];if(about_.group&&played){
  side.push(words(0,0,w,46,T(0,0,w,'الموقع في الترتيب',34,700,{h:46})));const all=sortRows(about_.group.rows,'place'),k=rows.map(r=>all.indexOf(r)).filter(k=>k>=0).sort((a,b)=>a-b),show=new Set(k);for(const d of [1,-1,2,-2,3])for(const n of k)if(show.size<4&&all[n+d])show.add(n+d);
  [...show].sort((a,b)=>a-b).slice(0,4).forEach((n,i)=>{const r=all[n],own=rows.includes(r);side.push({id:'t'+n,x:0,y:62+i*70,w,h:64,r:18,...(own?{f:'card2'}:{}),lit:1,z:1.01,say:f.who(r),go:()=>{f.tables.goto(m,{to:'table'});one=null;at='table';f.view='table';shown='';draw();},p:[N(18,0,50,num(r.place),26,800,{h:64,a:'c'}),...crest(84,9,46,team(r)),N(148,0,w-260,f.who(r),26,700,{h:64}),N(w-110,0,84,num(r.points),29,800,{h:64,a:'c',c:own?'gold':'ink'})]});});
 }else if(about_.waiting)side.push(words(0,0,w,46,T(0,0,w,'جار تحميل الترتيب',26,600,{h:46,c:'soft'})));
 if(about_.tie)side.push({...key('tie','list',`${say('الموقع في المخطط')}: ${about_.round}`,()=>{f.tables.goto(m,{to:'tree'});one=null;at='tree';f.view='table';shown='';column=null;draw();},{h:60,s:24}),x:0,y:side.length>1?350:62});
 page('match',[{id:'big',k:'free',x:L,y:165,w:W,h:352,items:[{...ground(m,352,{places:[place(about_.rows?.[0]),place(about_.rows?.[1])]}),no:1,go:undefined}]},...(live&&facts?[{id:'facts',k:'free',x:L,y:522,w:W,h:36,items:[words(0,0,W,36,N(0,0,W,facts,22,600,{h:36,a:'c',c:'soft'}))]}]:[]),{id:'left',k:'free',x:L,y:572,w,h:508,items},{id:'table',k:'free',x:L+w+51,y:572,w,h:508,items:side}],{focus:'left'});
}

/** Draws what is open. `how` says why there is nothing to draw yet. */
function draw(how){
 if(how==='wait')return plain('sports-wait','جار تحميل المباريات','',[],{busy:true});
 if(how==='fail')return plain('sports-wait','تعذر تحميل المباريات','',[key('again','again','أعد المحاولة',()=>app.again())]);
 if(how==='pick')return plain('sports-wait','لم تختر فرقك بعد','اختر البطولات والفرق، لتجد هنا المواعيد والنتائج والقناة الناقلة',[key('picks','star','اختيار ما تتابعه',()=>app.go('picks'))]);
 if(app.now()!=='sports'||!f.data)return;if(one)return match();if(f.view==='table'){const x=f.tables.look();if(x.tab)at=x.tab;else if(!['table','tree'].includes(at))at='table';if(x.t&&!x.tab&&at==='table'&&!x.t.groups.length&&x.t.rounds.length)at='tree';return at==='tree'?tree(x):table(x);}
 if(at==='table'||at==='tree')at='matches';return at==='days'||f.only?(at='days',days()):matches();
}
/** Gives back whether there was something to leave. */
function back(){if(one){one=null;draw();return true;}if(at!=='matches'){at='matches';f.view='matches';f.only='';draw();return true;}return false;}

/* ---- for the first page ---- */
export const gameCard=card;
export const gameCards=async()=>(await f.today(10)).map(m=>card(m,()=>showMatch(m.id)));
export function arena(x,how){app=x;({page,plain}=how);Object.assign(tv,{sports:draw,match(m){if(!m){one=null;return;}open(m);},leaveSports:back});setInterval(()=>{if(app.now()!=='sports'||document.hidden)return;if(f.view==='table'&&f.data)f.tables.fresh();else if(f.data&&!document.querySelector('.back'))draw();},20000);}
