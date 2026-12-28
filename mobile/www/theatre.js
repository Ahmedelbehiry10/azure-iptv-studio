/* What a television shows over its pages and beside them: the player, the assistant, the sheets, the evening room, and every page that is a list of words and keys. */
import * as st from './stage.js';
import {L,E,W,T,N,B,I,P,words,key,chip,line,poster,wide,lines,url} from './stage.js';
import {form,laid,pen,source} from './form.js';
import {watch,wakeKeys} from './watch.js';
import {mind_ as mind} from './helper.js';
import {shell} from './shell.js';
import {tv} from './set.js';
import {say} from './tongue.js';
import {closeSheet} from './ui.js';
import {centre} from './centre.js';
let app,page,pageFacts,cardOf;const rtl=()=>st.rtl(),shown=e=>!!e&&!e.hidden&&e.checkVisibility(),word=e=>(e?.textContent||'').replace(/\s+/g,' ').trim();
/** A place counted from the left of the screen, whatever way the words go. */
const left=(x,w,all=W)=>rtl()?all-x-w:x;
/** A key that has only a sign. Its name stands over it while it is lit. */
function sign(id,name,label,go,o={}){const s=o.s||68,t=Math.ceil(wide(say(label),22,700))+34,x=o.end?s-t:o.begin?0:(s-t)/2;return {id,w:s,h:s,r:s/2,f:o.f||'#8c14110d',lit:1,z:1.06,say:say(label),go,...(o.hold?{hold:o.hold}:{}),...(o.off?{off:1}:{}),...(o.sel?{sel:1}:{}),p:[I(s*.27,s*.27,s*.46,name,{c:o.sel?'gold':'white',s:2}),...(o.n?[N(0,1,s,String(o.n),13,800,{h:s,a:'c',c:'white'})]:[]),B(x,-60,t,44,'#d914110d',14,{o:1,cl:'#d914110d'}),T(x,-60,t,label,22,700,{h:44,a:'c',o:1,cl:'white'})]};}
const shade=(y,h,cs)=>words(0,0,1920,1080,{k:'g',x:0,y,w:1920,h,cs,way:[0,0,0,h]});

/* ---- the player ---- */
let ending=false,flashed=null,flashing=0,loud=null,loudTimer=0;
const glass={get open(){return !!loud;},show(kind,v,at,el,hint){loud={kind,v,hint:hint||''};clearTimeout(loudTimer);loudTimer=setTimeout(()=>glass.close(),3500);player();},close(){clearTimeout(loudTimer);if(loud){loud=null;player();}}};
const column=()=>{const h=300,v=Math.round(loud.v*(h-104)),n=Math.round(loud.v*100),t=loud.hint?Math.ceil(wide(say(loud.hint),22,600))+6:0;return {id:'loud',k:'free',x:W+L-88-t-30,y:600,w:88+t+30,h,items:[words(0,0,t+118,h,...(t?[B(0,h-60,t+4,44,'#d914110d',14),T(0,h-60,t+4,loud.hint,22,600,{h:44,a:'c',c:'white'})]:[]),B(t+30,0,88,h,'#e614110d',44),N(t+30,14,88,num(n),24,800,{h:34,a:'c',c:'white'}),B(t+68,58,12,h-122,'#40ffffff',6),B(t+68,58+(h-122)*(1-loud.v),12,Math.max(12,(h-122)*loud.v),'#f0c878',6),I(t+58,h-50,32,loud.v===0?'mute':'sound',{c:'white',s:2}))]};};
const num=n=>String(n);
function flash(name,side=0,n=10){if(app.now()!=='watch'||!app.S.watch.classList.contains('is-idle'))return;flashed={name,side,n};clearTimeout(flashing);flashing=setTimeout(()=>{flashed=null;st.put({id:'flash',k:'free',x:0,y:0,w:1920,h:1080,items:[]});},650);st.put(flashPart());}
const flashPart=()=>({id:'flash',k:'free',x:0,y:0,w:1920,h:1080,items:flashed?[words(left(960-66+flashed.side*430,132,1920),474,132,132,B(0,0,132,132,'#8c000000',66),I(33,33,66,flashed.name,{c:'white',s:1.9}),...(['back','next'].includes(flashed.name)?[N(0,2,132,num(flashed.n),18,800,{h:132,a:'c',c:'white'})]:[]))]:[]});
/** Lights the way along the film. Held down, the arrow goes faster. */
const along=way=>{const right=way===1!==rtl();watch.jump((right?1:-1)*tv.stride());wakeKeys();};
function timeline(s){
 const a=watch.clock(s.t),b=watch.clock(s.d),wa=120;return {id:'line',k:'free',x:L,y:884,w:W,h:44,items:[{id:'along',x:0,y:0,w:W,h:44,r:22,lit:2,z:1,own:'se',move:along,go:()=>watch.toggle(),say:say('موضع الفيلم'),p:[N(left(0,wa),0,wa,a,24,700,{h:44,a:'c',c:'white'}),{k:'b',x:left(wa+8,W-2*wa-16),y:18,w:W-2*wa-16,h:8,v:s.d?s.t/s.d:0,c:'#f0c878',...(rtl()?{ltr:1}:{})},B(left(Math.max(wa,wa+8+(W-2*wa-16)*(s.d?s.t/s.d:0)-10),20),12,20,20,'#f0c878',10),N(left(W-wa,wa),0,wa,b,24,700,{h:44,a:'c',c:'white'})]}],to:{down:'keys'}};
}
function player(){
 if(app?.now()!=='watch')return;const s=watch.seen,box=app.S.watch;if(!s)return;const c=box.classList,idle=c.contains('is-idle'),bad=c.contains('has-error'),live=s.live;st.spin(c.contains('is-stuck')&&!bad&&!watch.tv);
 const base={id:'watch',film:'full',bare:1};if(bad){
  const t=box.querySelector('.trouble'),k=[key('retry','again','أعد المحاولة',()=>t.querySelector('.main').click()),key('leave','','رجوع',()=>watch.leave())];line(k,(1000-k.reduce((a,x)=>a+x.w+13,-13))/2,150);
  return st.show({...base,art:undefined,parts:[{id:'dark',k:'free',items:[words(0,0,1920,1080,B(0,0,1920,1080,'#d9000000'))]},{id:'bad',k:'free',x:460,y:410,w:1000,h:240,items:[words(0,0,1000,130,T(0,0,1000,word(t.children[0]),40,800,{h:56,a:'c',c:'white'}),T(0,66,1000,word(t.children[1]),26,600,{h:60,n:2,a:'c',c:'white'})),...k]}],focus:'bad/retry'});
 }
 const parts=[];if(!idle){
  const sides=s.sides||[],bar=[],mid=[],end=[],ep=s.ep?`${say('الموسم')} ${s.ep.s}، ${say('الحلقة')} ${s.ep.e}`:live?say('بث مباشر'):s.row.y||'',f={f:'#99201b14'};
  if(!live)bar.push(sign('fit','wide',word({textContent:box.querySelector('.fit').getAttribute('aria-label')}),()=>box.querySelector('.fit').click(),{begin:1,sel:box.querySelector('.fit').getAttribute('aria-pressed')==='true'}),sign('seat','seat','بدء سهرة',()=>box.querySelector('.of-seat').click(),{begin:1}));else bar.push(sign('fit','wide',box.querySelector('.fit').getAttribute('aria-label'),()=>box.querySelector('.fit').click(),{begin:1}));
  const jump=(id,i,d,l)=>sign(id,i,l,()=>{watch.jump(d);wakeKeys();},{n:10});
  if(sides[0]||sides[1])mid.push(sign('before','prevch',live?'القناة السابقة':'السابق',()=>void watch.act('previous'),{off:!sides[0]}));if(!live)mid.push(jump('b10','back',-10,'رجوع 10 ثوان'));mid.push({...sign('play',s.on&&!s.error?'pause':'play',s.on?'إيقاف مؤقت':'تشغيل',()=>watch.toggle(),{s:84}),id:'play'});if(!live)mid.push(jump('n10','next',10,'تقديم 10 ثوان'));if(sides[0]||sides[1])mid.push(sign('after','nextch',live?'القناة التالية':'التالي',()=>void watch.act('next'),{off:!sides[1]}));
  end.push(sign('words','words','الصوت والترجمة',()=>tv.options(),{end:1}));if(!c.contains('no-loud'))end.push(sign('sound','sound','مستوى الصوت',()=>tv.loud(),{end:1}));end.push(sign('list','playlist',live?'القنوات':'قائمة التشغيل',()=>tv.playlist(),{end:1}));
  const mw=mid.reduce((a,x)=>a+x.w+20,-20);if(rtl())mid.reverse();line(bar,0,8,16);line(mid,(W-mw)/2,8,20);for(const m of mid)m.y=(84-m.h)/2;line(end,W-end.reduce((a,x)=>a+x.w+16,-16),8,16);
  parts.push({id:'dark',k:'free',items:[words(0,0,1920,1080,{k:'g',x:0,y:0,w:1920,h:260,cs:['#b3000000','#00000000'],way:[0,0,0,260]},{k:'g',x:0,y:660,w:1920,h:420,cs:['#00000000','#e0000000'],way:[0,0,0,420]})]},
   {id:'head',k:'free',x:L,y:56,w:W,h:110,items:[words(0,0,W,110,N(0,0,1200,s.row.t,38,800,{h:54,c:'white'}),...(ep?[N(0,58,1200,ep,26,600,{h:38,c:'white'})]:[]))]});
  const more=box.querySelector('.more>:first-child');if(c.contains('is-ending')&&!more.hidden)parts.push({id:'more',k:'free',x:L,y:800,w:W,h:64,items:[{...key('next','nextch',word(more),()=>more.click(),{f:'#f0201b14',c:'white'}),x:0,y:0}],to:{down:'line'}});
  if(!live)parts.push(timeline(s));parts.push({id:'keys',k:'free',x:L,y:940,w:W,h:84,items:[...bar,...mid,...end],...(live?{to:{up:'!zap'}}:{to:{up:'line'}})});
 }
 parts.push(flashPart());if(loud)parts.push(column());st.show({...base,parts,...(idle||loud?{raw:1}:{}),focus:(!idle&&tv.first)||'keys/play',leave:()=>void watch.act('next_channel')});
 if(!idle)tv.first='';if(!idle&&c.contains('is-ending')&&!ending){ending=true;st.focus('more','next');}if(!c.contains('is-ending')){if(ending===false&&s.d>120&&s.d-s.t<40){wakeKeys();}ending=false;}
}

/* ---- the assistant ---- */
const START=[['رشح لي فيلما لليلة','spark'],['مباريات اليوم','ball'],['تابع ما كنت أشاهده','play'],['ما أفضل الأعمال الكوميدية؟','reel']];let told='',was='',cardAt=-1;
const greet=()=>{const h=new Date().getHours(),n=app.me.name,t=say(h<12?'صباح الخير':'مساء الخير');return [n?`${t} ${n}`:t,say('ماذا تود أن تشاهد؟')];};
const ask=()=>st.write({hint:'اكتب طلبك هنا',x:460,y:917,w:1000,h:78},()=>{},v=>{if(v.trim())mind.type(v);});
const talk=()=>[key('talk',mind.live&&!mind.muted?'muted':'mic',mind.live?mind.muted?'تشغيل الميكروفون':'إيقاف الميكروفون':'تحدث',()=>mind.mic(),{f:'card'}),key('type','keys','كتابة',ask,{f:'card'}),...(mind.voting?[key('vote','vote',mind.tally,()=>mind.done(),{f:'card'})]:[])];
function assistant(){
 if(!mind.on){if(was){was='';st.orb({off:1});st.over_(null);}told='';return;}
 if(mind.small){if(was){was='';st.orb({off:1});st.over_(null);}const t=mind.said||'';if(t&&t!==told&&!['thinking'].includes(mind.now)){told=t;st.note(t);}else if(!t&&mind.state&&mind.state!==told){told=mind.state;st.note(mind.state);}return;}
 const rows=mind.shelf,cards=rows.length>0,fresh=!was;was=cards?'cards':'open';const look={hears:'hears',speaking:'speaks'}[mind.now],does={listening:'hears',speaking:'speaks'}[mind.now]||'rest',think=mind.now==='thinking'||mind.now==='opening'?1:0,said=mind.said,state=mind.state,mine=mind.mine;told=said;
 if(!cards){
  cardAt=-1;const talking=said||mine||state,parts=[];
  if(talking){const n=said?Math.min(4,lines(said,32,600,1240)):0;parts.push({id:'said',k:'free',x:300,y:610,w:1320,h:290,items:[words(0,0,1320,290,...(mine?[N(0,0,1320,mine,24,500,{h:n>2?36:70,n:n>2?1:2,a:'c',c:'soft'})]:[]),...(said?[N(40,mine?(n>2?44:78):0,1240,said,32,600,{h:n*50,n,a:'c',lh:1.55,bal:1})]:[]),...(state&&!said?[T(0,mine?84:0,1320,state,34,700,{h:50,a:'c',c:'gold'})]:[]))]});}
  else{const [a,b]=greet(),t=a+(rtl()?'، ':', ')+b;parts.push({id:'said',k:'free',x:200,y:608,w:1520,h:120,items:[words(0,0,1520,120,N(0,0,1520,t,48,800,{h:64,a:'c'}),T(0,74,1520,'تحدث، أو اختر من هنا',29,500,{h:44,a:'c'}))]});}
  if(!talking){const w=(W-3*22)/4;parts.push({id:'starts',k:'belt',x:L,y:778,w:W,h:109,gx:22,items:START.map(([t,i],n)=>({id:'s'+n,w,h:109,r:24,f:'card',lit:1,z:1.03,say:say(t),go:()=>mind.type(t),p:[I(26,38,34,i,{c:'gold'}),T(76,0,w-96,t,25,700,{h:109,n:2,lh:1.35})]}))});}
  const k=talk();line(k,0,0,14);const kw=k.reduce((a,x)=>a+x.w+14,-14);parts.push({id:'keys',k:'free',x:(1920-kw)/2,y:917,w:kw,h:64,items:k});
  st.over_({id:'mind',bare:1,parts,focus:talking?'keys/talk':'starts'});st.orb({x:704,y:92,s:512,does,think});return;
 }
 const at=mind.lit,row=rows[at]?.row,match=row?.type==='match',text=said||state,parts=[];if(text||mine)parts.push({id:'said',k:'free',x:262,y:149,w:1100,h:130,items:[words(0,0,1100,130,N(0,0,1100,text||mine,26,600,{h:120,n:3,lh:1.5}))]});
 if(row&&!match){const r=row,keys=[...(mind.voting&&r.k!=='live'?[key('go',mind.chosen(r)?'check':'plus',mind.chosen(r)?'إزالة من التصويت':'إضافة إلى التصويت',()=>mind.choose(r))]:[key('go','play','تشغيل',()=>mind.play(r))]),key('info','','التفاصيل',()=>mind.into(r)),...talk().map(k=>({...k,f:'card2'}))];const s=lines(r.t,60,800,900)>1?46:60;parts.push({id:'mind-hero',k:'free',x:L,y:290,w:1000,h:240,items:[words(0,0,1000,140,N(0,0,1000,r.t,s,800,{h:80}),...pageFacts(r)),...line(keys,0,158)]});}
 else parts.push({id:'mind-hero',k:'free',x:L,y:290,w:1000,h:240,items:line([...(match?[key('go','play','تشغيل',()=>mind.play(row)),key('info','','تفاصيل المباراة',()=>mind.into(row))]:[]),...talk().map(k=>({...k,f:'card2'}))],0,158)});
 const items=rows.map(({row:r},n)=>({...(r.type==='match'?{...cardOf(r.match,()=>mind.into(r)),id:'x'+n}:{...poster(r,{id:'x'+n,go:()=>mind.into(r)}),z:1.07}),at:()=>{if(mind.lit!==n)mind.light(n);}}));
 parts.push({id:'cards',k:'belt',x:L,y:rows.some(r=>r.row.type==='match')?700:690,w:W,h:260,gx:match?21:22,items});
 st.over_({id:'mind-cards',bare:1,parts,focus:'cards/x'+at,art:{u:url(row?.l),how:''}});st.orb({x:L-10,y:140,s:112,does,think});if(cardAt!==at&&!fresh&&cardAt>=0&&st.now().lit?.item!=='x'+at)st.focus('cards','x'+at);cardAt=at;
}

/* ---- the sheets ---- */
let sheeted=null,sheetNo=0,sheetSeen=null;
function sheets(){
 const box=[...document.querySelectorAll('.back:not([data-gone]) .sheet')].at(-1);
 if(!box){if(sheeted){sheeted=null;sheetSeen?.disconnect();st.sheet(null);}return;}
 if(sheeted!==box){sheeted=box;sheetNo++;sheetSeen?.disconnect();sheetSeen=new MutationObserver(()=>soon('sheet',sheets,40));sheetSeen.observe(box,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-checked','aria-pressed','aria-current','hidden','disabled','class']});}
 const side=!!box.querySelector('.in-line'),w=side?640:940,pad=44,got=form(box,{w:w-2*pad,f:'card2',again:()=>soon('sheet',sheets,30),skip:e=>e.matches('header')}),t=word(box.querySelector('header h2')),tall=got.h+got.rows.length*(got.tall+11),room=side?800:820,h=Math.min(room,Math.max(120,tall)),all=h+pad*2+70,x=side?1920-E-w+40:(1920-w)/2,y=side?(1080-all)/2:Math.max(40,(1080-all)/2),top=y+pad+66;
 const parts=[{id:'panel',k:'free',x,y,w,h:all,items:[words(0,0,w,all,B(0,0,w,all,'card',36),N(pad,pad-8,w-2*pad,t,36,800,{h:54}))]},...laid(got,{id:'form',x:x+pad,y:top,w:w-2*pad,h})];
 const mark=[...got.items,...got.rows].find(i=>i.on||i.sel),where=mark?(got.rows.includes(mark)?'form-rows/':'form/')+mark.id:'';
 st.sheet({id:'sheet'+sheetNo,parts,focus:where||'form'});
}

/* ---- pages that are read from what is written once for the phone ---- */
const due={};function soon(k,go,ms){clearTimeout(due[k]);due[k]=setTimeout(go,ms);}
let seen=null,open='',inside='';
/** The control centre: a board of cards that tell how everything stands, and behind each the choices that the phone has too. */
function settings(){
 const S=app.S.me,who=S.querySelector('.me-who');if(!who)return;const part=t=>t==='حسابي'?who:[...S.querySelectorAll('.me-part')].find(p=>{const h=p.querySelector('h2');return h&&(h.dataset.ar===t||word(h)===t||word(h)===say(t));}),box=inside&&part(inside);
 if(!box){inside='';return centre({page,part,again:()=>{if(app.now()==='me'&&!inside)soon('page',settings,30);},into(t){inside=t;settings();},row(t,name){const p=part(t),b=p&&[...p.querySelectorAll('button')].find(b=>{const n=b.querySelector('.opt-t')||b;return word(n)===name||word(n)===say(name);});b?b.click():(inside=t,settings());},go:s=>app.go(s),app});}
 const got=form(box,{w:1136,skip:e=>e.matches('h2')&&e.parentNode===box||e!==box&&(e.matches('.me-part')||!!e.closest('.me-top .face,.me-seat')),again:()=>soon('page',settings,30)}),mark=got.items.find(i=>!i.no&&(i.on||i.sel));
 page('me:'+inside,[{id:'title',k:'free',x:L,y:149,w:W,h:62,items:[words(0,0,W,62,T(0,0,W,inside,48,800,{h:62}))]},...laid(got,{x:L,y:240,w:1136,h:840})],{focus:mark?'form/'+mark.id:'form'});
}
const NAMES={picks:'ماذا تتابع؟',lists:'قوائمي'};
function formPage(){
 const s=open;if(!s||app.now()!==s)return;if(s==='me')return settings();const S=app.S[s];if(!S)return;if(!S.firstElementChild||s==='pair'&&!S.querySelector('.pair-code'))return;
 const bar=S.querySelector('.bar'),head=bar?.querySelector('h1,h2')||[...S.querySelectorAll('h1')].find(shown),t=word(head)||(NAMES[s]?say(NAMES[s]):''),full=['picks','lists','downloads','nights'].includes(s),w=full?W:1136,got=form(S,{w,last:bar,again:()=>soon('page',formPage,30),skip:e=>e===head||e.matches('button.round')&&/^(?:رجوع|مغادرة)/.test(e.dataset.ar||e.getAttribute('aria-label')||'')||e.matches('.round')&&!!bar?.contains(e)&&e===bar.querySelector('button')&&/i-home/.test(e.innerHTML)});
 const parts=[];let y=165;if(t){parts.push({id:'title',k:'free',x:L,y:149,w:W,h:62,items:[words(0,0,W,62,N(0,0,W,t,48,800,{h:62}))]});y=236;}
 const x=full?L:t?L:(1920-w)/2+20;parts.push(...laid(got,{x,y,w,h:1080-y}));const mark=got.items.find(i=>!i.no&&i.on);page(s,parts,{focus:mark?'form/'+mark.id:'form'});
}
/** Another page is open. The pages with a drawing of their own are drawn by their own part. */
const OWN=['home','movies','series','live','sports','find','title','watch','room','fill'];
export function turn(s,from){
 st.spin(false);if(from==='watch'&&s!=='watch')glass.close();const room=['room','fill'].includes(s);staged(room);
 seen?.disconnect();seen=null;open='';
 if(s==='watch'){ending=false;return player();}if(room){open=s;seen=new MutationObserver(()=>soon('room',roomNow,120));seen.observe(app.S.room,WATCHED);awake();return;}
 if(OWN.includes(s)){if(from==='watch'){if(s==='live')tv.live(true);if(s==='sports')tv.sports();}return;}
 if(s==='me'&&from!=='me')inside='';open=s;seen=new MutationObserver(()=>soon('page',formPage,60));seen.observe(app.S[s],WATCHED);formPage();
}
const WATCHED={childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-checked','aria-pressed','aria-current','aria-label','hidden','disabled','class','src']};
/** In the evening the film comes over the line of the room into this page, so the page stands behind the drawing. */
let behind=null;const staged=on=>{if(behind===on)return;behind=on;document.body.classList.toggle('is-behind',on);shell.stage({own:{page:on}});};

/* ---- the evening room ---- */
let idleRoom=false,roomTimer=0,messages=0,lastSaid=0;
export function awake(){idleRoom=false;clearTimeout(roomTimer);roomTimer=setTimeout(()=>{if(app.S.room.querySelector('.asks')?.childElementCount||!document.body.classList.contains('is-running')||st.now().over)return awake();idleRoom=true;roomNow();},6000);roomNow();}
const signOf=e=>/\bi-([\w-]+)/.exec(e.querySelector('svg')?.getAttribute('class')||'')?.[1]||'';
function roomNow(){
 const R=app.S.room;if(!['room','fill'].includes(app.now())||!R.firstElementChild)return;const $=q=>R.querySelector(q);if(idleRoom&&$('.asks')?.childElementCount)return awake();const keys=[],have=new Set(),parts=[],bare=document.body.classList.contains('is-bare');
 for(const b of R.querySelectorAll('.keys button,.hand .tool,.call button,.ends button,.under button.next,.write button')){if(!shown(b)||b.disabled||b.matches('.face')||b.type==='submit'||have.has(b)||b.closest('.quick,.emoji'))continue;have.add(b);const i=signOf(b),l=b.getAttribute('aria-label')||word(b);if(!l||!i)continue;keys.push(sign('k:'+(b.dataset.ar||i+(keys.length)),i==='full'||i==='shrink'?'full':i,l,()=>{b.click();awake();},{...(i==='play'||i==='pause'?{s:84}:{}),...(['back','next'].includes(i)?{n:10}:{}),...(b.getAttribute('aria-pressed')==='true'?{sel:1}:{}),...(b.dataset.n?{}:{})}));if(['play','pause'].includes(i))keys.at(-1).id='play';}
 const say_=$('form input');if(shown(say_))keys.push(sign('write','keys','كتابة رسالة',()=>pen(say_,()=>awake())));
 const log=[...R.querySelectorAll('.talk .say')].slice(-6);if(log.length&&+log.at(-1).dataset.seq!==messages){messages=+log.at(-1).dataset.seq;lastSaid=Date.now();setTimeout(()=>soon('room',roomNow,0),9200);}
 const w=460,talkShown=!bare&&(!idleRoom||Date.now()-lastSaid<9000),talkItems=[];
 if(talkShown){let y=0;const all=log.map(m=>{const b=m.querySelector('.text'),who=word(b?.querySelector('b')),c=b?.cloneNode(true);c?.querySelector('b')?.remove();for(const x of c?.querySelectorAll('button,small')||[])x.remove();const v=word(c)||(m.querySelector('.voice')?say('رسالة صوتية'):m.querySelector('.photo')?say('صورة'):'');const n=Math.min(4,lines(v,24,500,w-40)),h=(who?32:0)+n*36+22;return {who,v,n,h};});for(const m of all){talkItems.push(words(0,y,w,m.h,B(0,0,w,m.h,'#a614110d',20),...(m.who?[N(20,9,w-40,m.who,20,700,{h:28,c:'#f0c878'})]:[]),N(20,(m.who?32:0)+10,w-40,m.v,24,500,{h:m.n*36,n:m.n,lh:1.5,c:'white'})));y+=m.h+10;}const top=Math.max(150,(idleRoom?1010:860)-y);if(y)parts.push({id:'talk',k:'free',x:L,y:top,w,h:y,items:talkItems});}
 const mid=$('.mid');if(shown(mid)&&word(mid)){const got=form(mid,{w:900,f:'#d9201b14'});for(const i of got.items)i.p=i.p?.map(p=>p.c==='ink'||p.c==='soft'||!p.c?{...p,c:'white'}:p);parts.push(...laid(got,{id:'mid',x:510,y:Math.max(180,470-got.h/2),w:900,h:Math.min(620,got.h+20)}));}
 const asks=$('.asks');if(shown(asks)&&asks.childElementCount){const got=form(asks,{w:560,f:'#e6201b14'});for(const i of got.items)i.p=i.p?.map(p=>['ink','soft',undefined].includes(p.c)?{...p,c:'white'}:p);const h=Math.min(640,got.h);parts.push({id:'asked',k:'free',x:1920-E-600,y:140,w:600,h:h+40,items:[words(0,0,600,h+40,B(0,0,600,h+40,'#d914110d',28))]},...laid(got,{id:'asks',x:1920-E-580,y:160,w:560,h}));}
 if(!idleRoom){
  parts.unshift({id:'dark',k:'free',items:[words(0,0,1920,1080,{k:'g',x:0,y:0,w:1920,h:240,cs:['#b3000000','#00000000'],way:[0,0,0,240]},{k:'g',x:0,y:680,w:1920,h:400,cs:['#00000000','#d9000000'],way:[0,0,0,400]})]});
  parts.push({id:'head',k:'free',x:L,y:52,w:1200,h:90,items:[words(0,0,1200,90,N(0,0,1200,word($('.head h2')),36,800,{h:50,c:'white'}),N(0,52,1200,word($('.head small')),24,600,{h:36,c:'white'}))]});
  const l=$('.line');if(shown(l)&&!l.classList.contains('is-live')){const r=$('.track input'),v=+r.value/(+r.max||1000),wa=120,bw=W-2*wa-16;parts.push({id:'line',k:'free',x:L,y:884,w:W,h:44,items:[{id:'along',w:W,h:44,r:22,lit:2,z:1,...(r.disabled?{no:1}:{}),own:'se',move:way=>{const right=way===1!==rtl();r.value=Math.max(0,Math.min(+r.max||1000,+r.value+(right?1:-1)*8));r.dispatchEvent(new Event('input'));r.dispatchEvent(new Event('change'));awake();},go:()=>$('.keys .play')?.click(),say:say('موضع الفيلم'),p:[N(left(0,wa),0,wa,word($('.at')),24,700,{h:44,a:'c',c:'white'}),{k:'b',x:left(wa+8,bw),y:18,w:bw,h:8,v,c:'#f0c878',...(rtl()?{ltr:1}:{})},N(left(W-wa,wa),0,wa,word($('.end')),24,700,{h:44,a:'c',c:'white'})]}]});}
  const emoji=$('.emoji');if(shown(emoji)&&!emoji.hidden){const all=[...emoji.querySelectorAll('button')].slice(0,60).map((b,n)=>({id:'e'+n,w:72,h:72,r:36,f:'#a614110d',lit:1,z:1.1,say:word(b),go:()=>{b.click();awake();},p:[N(0,0,72,word(b),36,500,{h:72,a:'c'})]}));parts.push({id:'emoji',k:'belt',x:L,y:790,w:W,h:72,gx:10,items:all});}
  line(keys,0,8,14);for(const k of keys)k.y=(84-k.h)/2;parts.push({id:'keys',k:'belt',x:L,y:944,w:W,h:84,gx:14,items:keys});
 }
 st.show({id:'room',film:'full',bare:1,parts,...(idleRoom&&!parts.some(p=>p.id==='mid')?{raw:1}:{}),focus:parts.some(p=>p.id==='asks')?'asks':parts.some(p=>p.id==='mid'&&p.items.some(i=>!i.no))?'mid':'keys/play'});
}
/** A key while nothing of the room is on the screen brings it. Gives back whether it was taken. */
export const roomKey=k=>{if(!['room','fill'].includes(app.now()))return false;if(idleRoom){if(k==='back')return false;awake();return true;}awake();return false;};

export function theatre(x,how){
 app=x;({page}=how);cardOf=how.card;pageFacts=r=>how.facts(how.factsOf(r,null),0,92,1000);
 Object.assign(tv,{leaveMe(){if(!inside)return false;inside='';settings();return true;},player,flash,glass,mind:()=>soon('mind',assistant,16),level:v=>{if(was)st.orb({level:Math.round(v*100)/100});},hole:()=>{const [x0,y,w,h]=how.HOLE,x=left(x0,w,1920);return {x:x/2,y:y/2,w:w/2,h:h/2};}});
 new MutationObserver(()=>soon('sheets',sheets,24)).observe(document.querySelector('#tops'),{childList:true,subtree:true,attributes:true,attributeFilter:['data-gone']});new MutationObserver(()=>player()).observe(app.S.watch,{attributes:true,attributeFilter:['class']});
 const n=document.querySelector('#note');new MutationObserver(()=>{if(!n.hidden&&n.textContent)st.note(n.textContent);}).observe(n,{childList:true,attributes:true,attributeFilter:['hidden']});
}
