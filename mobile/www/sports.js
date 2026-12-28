/* The matches in the hand: today and the month, the scores as they move, and the channel of the person beside each match. */
import {lib,pic} from './library.js';
import {shell} from './shell.js';
import {watch} from './watch.js';
import {el,button,round,choice,sheet,closeSheet,note,icon,facts as pieces} from './ui.js';
import {firstChoice,readChannel,nameHas} from './shared/sports-channels.js';
import {inFront,untilStart,plainWords,minutesAr,askedFor,wantedWords,sportsRequest,tableRequest,findTable,tableText,treeText} from './shared/sports-ask.js';
import {sportsTablesView,roundName,noteName,groupName} from './shared/sports-tables-view.js';
import {sync,hand} from './sync.js';
import {tongue,say,joined} from './tongue.js';
import {tv} from './set.js';
let worker=null,serial=0;const waits=new Map();
const ask=(op,x={})=>{
 if(!worker){worker=new Worker('matches.js',{type:'module'});worker.onmessage=({data})=>{if(data.event)return came(data.done);const w=waits.get(data.id);waits.delete(data.id);if(w)data.error?w.no(Error(data.error)):w.ok(data.ok);};}
 return new Promise((ok,no)=>{const id=++serial;waits.set(id,{ok,no});worker.postMessage({id,op,...x});});
};
const DAY=864e5,num=n=>new Intl.NumberFormat('en',{useGrouping:false}).format(n),fmt=(ms,o)=>new Intl.DateTimeFormat(tongue.date,o).format(ms),hour=ms=>fmt(ms,{hour:'numeric',minute:'2-digit'});
const start=(ms,add=0)=>{const d=new Date(ms);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+add).getTime();},away=ms=>Math.round((start(ms)-start(Date.now()))/DAY);
const dayName=ms=>({'-2':'أول أمس','-1':'أمس',0:'اليوم',1:'غدا',2:'بعد غد'})[away(ms)]||fmt(ms,{weekday:'long'}),games=n=>n===1?'مباراة واحدة':n===2?'مباراتان':num(n)+(n<11?' مباريات':' مباراة');
let view='matches',only='',calm=null,tables=null,S,app,data=null,menu=null,day=0,all=false,shows={},turn=0,ticking=0,looking=0,kind='arab',typed='',mine=null,dirty=false;

/* ---- small parts ---- */
function crest(t,w=120){const c=el('span','crest',String(t?.name||'؟').replace(/^ال/,'').trim()[0]||'؟'),src=pic(t?.logo,w);if(src){const i=new Image();i.alt='';i.loading='lazy';i.decoding='async';i.onload=()=>c.classList.add('is-in');i.onerror=()=>i.remove();i.src=src;c.append(i);}return c;}
const who=t=>tongue.now==='ar'?t.name:t.en||t.name,called=id=>{const l=data?.leagues[id]||menu?.leagues.find(l=>l.id===id);return l?tongue.now==='ar'?l.name:l.en||l.name:'';};
const side=t=>{const s=el('span','side-of'),n=el('strong','',who(t));n.dir='auto';s.append(crest(t),n);return s;};
const told=m=>m.score?.every(n=>n!=null);
/** What stands between the two: the hour, the score as it moves, or how it ended. */
function middle(m){
 const b=el('span','mid-of is-'+m.state),top=el('b');
 if(told(m)&&m.state!=='soon')top.append(el('i','',num(m.score[0])),el('u'),el('i','',num(m.score[1])));else top.textContent=m.state==='off'?'—':hour(m.start);
 b.append(top,el('small','',m.state==='live'?m.minute?`الدقيقة ${num(m.minute)}`:m.said||'يعرض الآن':m.state==='over'?'انتهت':m.state==='off'?m.said||'مؤجلة':m.unsure?'الموعد غير مؤكد':''));return b;
}
const first=g=>firstChoice(g.options.map(o=>({...o,quality:o.q})),localStorage.getItem('infinity.quality')||'')||g.options[0];
function play(g,o=first(g)){closeSheet();if(o.q)try{localStorage.setItem('infinity.quality',o.q);}catch{}let k=g.options.findIndex(x=>x.row.i===o.row.i);const at=i=>{watch.tune(g.options[i].row,{from:'sports',...(g.options.length>1?{step:d=>{k=(k+d+g.options.length)%g.options.length;at(k);note(g.options[k].row.t);}}:{})});};at(Math.max(0,k));if(!app.hosting)watch.full();}
/** The channel beside a match: a button when the person has it, words when they do not. */
function channel(m){
 const list=shows[m.id]||[],c=list.find(c=>c.group)||list.find(c=>c.choices.length)||list[0];if(!c)return null;const word=c.sure?'':c.fixed?'اختيارك':'متوقعة';
 if(!c.group&&!c.choices.length){const s=el('span','tv-of');s.innerHTML=icon('tv');const n=el('b','',c.name);n.dir='auto';s.append(n);if(word)s.append(el('small','',word));return s;}
 const b=el('button','tv-of is-mine'+(c.sure||c.fixed?' is-sure':''));b.type='button';b.innerHTML=icon(c.group?'play':'tv');const n=el('b','',c.sure&&!c.fixed?c.name:c.group?.name||c.name);n.dir='auto';b.append(n);if(word)b.append(el('small','',word));b.onclick=e=>{e.stopPropagation();c.group?play(c.group):openMatch(m);};return b;
}
function bell(m){
 const b=button('love bell','تذكير بالمباراة','bell',e=>{e.stopPropagation();ring(m,!m.bell).then(()=>b.setAttribute('aria-pressed',String(!!m.bell)));});b.setAttribute('aria-pressed',String(!!m.bell));return b;
}
async function ring(m,on){try{await ask('bell',{change:{id:m.id,on}});m.bell=on;note(on?`سنذكرك قبلها بـ ${minutesAr(num(data?.remind?.before||15)+' دقيقة')}`:'ألغي تذكير هذه المباراة');plan();}catch{note('تغيرت بيانات هذه المباراة. أعد فتح القسم');}}
const plan=()=>ask('plan').then(list=>shell.remind(list)).catch(()=>{});
/** One match with two teams on it, or an event that has only a name. */
function duel(m,big=false){
 const w=el('div','duel'+(big?' is-big':'')+' is-'+m.state),a=pic(m.home?.logo,160),b=pic(m.away?.logo,160);if(a)w.style.setProperty('--a',`url("${a}")`);if(b)w.style.setProperty('--b',`url("${b}")`);
 const l=el('small','of',joined([called(m.league),m.round])),row=el('div','sides');if(m.home&&m.away)row.append(side(m.home),middle(m),side(m.away));else{const n=el('strong','event',m.title);n.dir='auto';row.append(n,middle(m));}
 w.append(l,row);if(m.state==='soon')w.dataset.at=m.start;return w;
}
function game(m){
 const w=el('div','game is-'+m.state),b=el('button','game-go'),foot=el('div','game-foot'),tv=channel(m);b.type='button';if(m.home&&m.away){b.append(side(m.home),middle(m),side(m.away));b.setAttribute('aria-label',`${who(m.home)} – ${who(m.away)}`);}else{const n=el('strong','event',m.title);n.dir='auto';b.append(n,middle(m));b.classList.add('is-one');}b.onclick=()=>openMatch(m);
 if(tv&&['soon','live'].includes(m.state))foot.append(tv);else foot.append(el('span'));if(m.state==='soon')foot.append(bell(m));w.append(b);if(m.state==='soon'||foot.childElementCount>1||foot.firstChild.className)w.append(foot);return w;
}

/* ---- the page ---- */
const order=()=>menu?.leagues.map(l=>l.id)||[];
async function load(){const got=await ask('matches',{everything:all});data=got;const near=got.matches.filter(m=>m.start>Date.now()-6*36e5&&m.start<start(Date.now(),8)&&['soon','live'].includes(m.state));shows=lib.sizes.live?{...shows,...await lib.tv({matches:near.map(({id,league,channels})=>({id,league,channels})),fixes:got.fixes,seen:got.seen}).catch(()=>({}))}:{};return got;}
export async function paintSports(){
 const s=S.sports,mine=++turn;clearInterval(ticking);if(tv.sports&&!data)tv.sports('wait');
 if(!s.firstChild&&!tv.sports)s.replaceChildren(head(),wait('جار تحميل المباريات'));
 try{menu=await ask('menu');await load();}catch{if(mine===turn&&tv.sports)tv.sports('fail');else if(mine===turn)s.replaceChildren(head(),wait('تعذر تحميل المباريات',()=>{s.replaceChildren();paintSports();}));return;}if(mine!==turn)return;
 if(!menu.mine.picked){
  if(tv.sports)return tv.sports('pick');
  const low=el('div','start');low.append(el('h1','','لم تختر فرقك بعد'),el('p','soft','اختر البطولات والفرق، لتجد هنا المواعيد والنتائج والقناة الناقلة'),button('main','اختيار ما تتابعه','',()=>app.go('picks')));s.replaceChildren(app.bar(el('h1','','الرياضة'),el('span','ends')),low,el('div','dock-gap'));return;
 }
 draw(true);plan();
}
const head=()=>{const b=app.bar(el('h1','','الرياضة'),el('span','ends'));b.lastChild.append(round('bell','التنبيهات',()=>bells()),round('star','اختيار ما تتابعه',()=>app.go('picks')));return b;};
const wait=(text,again)=>{const low=el('div','start');low.append(el('h1','',text));if(again)low.append(button('main','أعد المحاولة','',again));else low.append(el('i','running'));return low;};
/** The page stays where the hand has it: what has not changed is left alone, and while somebody scrolls nothing is drawn at all. */
function draw(now=false){if(tv.sports){if(app.now()==='sports'&&data&&menu?.mine.picked)tv.sports();return;}if(now||!calm)paint();else calm(()=>{if(app.now()==='sports'&&data&&menu?.mine.picked)paint();});}
const signOf=m=>JSON.stringify([m,shows[m.id],away(m.start),tongue.now]);
function paint(){
 const s=S.sports;let scroll=s.querySelector(':scope>.scroll'),h=s.querySelector(':scope>.head-glass');
 if(!scroll||!h){
  scroll=el('div','scroll');h=el('div','head-glass');const modes=choice('القسم',[['matches','المباريات'],['table','الجداول والمخططات']],view,v=>{view=v;only='';scroll.scrollTop=0;draw(true);});modes.classList.add('modes');
  const days=el('div','chips days');days.setAttribute('role','radiogroup');days.setAttribute('aria-label','اليوم');h.append(head(),modes,days);s.replaceChildren(scroll,h);calm=hand(s);clearInterval(ticking);ticking=setInterval(tick,1000);
 }
 s.dataset.view=view;for(const [k,b] of [...h.querySelectorAll('.modes [role=radio]')].entries())b.setAttribute('aria-checked',String((k===1)===(view==='table')));
 if(view==='table'){h.querySelector('.days').hidden=true;tables.fresh();const box=scroll.querySelector('.sp-body');if(!box){scroll.replaceChildren(Object.assign(el('div','sp-body')),el('div','dock-gap'));}const b=scroll.querySelector('.sp-body'),html=tables.html();if(b.was===html)return;const typing=document.activeElement?.dataset.sp==='rowfind'&&document.activeElement.selectionStart;tables.before(b);b.innerHTML=b.was=html;tables.after(b);if(typing!==false&&typing!==undefined){const i=b.querySelector('[data-sp=rowfind]');i?.focus();i?.setSelectionRange(typing,typing);}return;}
 const now=Date.now(),list=only?data.matches.filter(m=>m.league===only):data.matches,first=start(now,-2),days=h.querySelector('.days'),per=new Map();days.hidden=false;for(const m of list){const k=away(m.start);per.set(k,(per.get(k)||0)+1);}
 const tabs=[];for(let k=-2;k<31;k++){if(k!==day&&k!==0&&!per.get(k))continue;const t=start(first,k+2),low=k===0&&list.some(m=>m.state==='live')?'مباشر الآن':fmt(t,{day:'numeric',month:'short'});tabs.push([String(t),low+tongue.now,()=>{const b=el('button','chip day');b.type='button';b.setAttribute('role','radio');b.append(el('b','',dayName(t)),el('small','',low));b.onclick=()=>{day=k;scroll.scrollTop=0;draw(true);};return b;},b=>b.setAttribute('aria-checked',String(k===day))]);}
 const strip=days.childElementCount;sync(days,tabs);if(!strip)days.querySelector('[aria-checked=true]')?.scrollIntoView({block:'nearest',inline:'center'});
 const front=only?[]:inFront(list.filter(m=>!all||m.mine),{order:order(),most:6}),here=list.filter(m=>away(m.start)===day||day===0&&m.state==='live'),out=[];
 if(day===0&&front.length)out.push(['front','',()=>el('div','reel duels'),row=>sync(row,front.map(m=>[m.id,signOf(m),()=>{const b=el('button','duel-go');b.type='button';b.append(duel(m,true));const c=channel(m);b.onclick=()=>openMatch(m);const w=el('div','duel-of');w.append(b);if(c)w.append(c);return w;}]))]);
 if(only)out.push(['only',only+tongue.now,()=>{const w=el('div','only'),b=button('chip','كل البطولات','',()=>{only='';day=0;draw(true);});w.append(el('h2','',called(only)),b);return w;}]);
 else out.push(['scope',String(all),()=>{const seg=choice('عرض',[['mine','ما أتابعه'],['all','كل المباريات']],all?'all':'mine',v=>{all=v==='all';load().then(()=>draw(true)).catch(()=>{});});seg.classList.add('scope');return seg;}]);
 const groups=new Map();for(const m of here){if(!groups.has(m.league))groups.set(m.league,[]);groups.get(m.league).push(m);}const place=new Map(order().map((id,k)=>[id,k])),RANK={live:0,soon:1,over:2,off:3},has=id=>menu?.leagues.find(l=>l.id===id)?.table;
 for(const [id,ms] of [...groups].sort((a,b)=>(place.get(a[0])??1e4)-(place.get(b[0])??1e4)))out.push(['l'+id,'',()=>el('div','league'),box=>sync(box,[['h',tongue.now+!!has(id),()=>{const w=el('div','league-head');w.append(el('h2','',called(id)));if(has(id))w.append(button('chip','الجدول','',()=>toTable(()=>tables.show(id))));return w;}],...ms.sort((a,b)=>RANK[a.state]-RANK[b.state]||a.start-b.start).map(m=>[m.id,signOf(m),()=>game(m)])])]);
 if(!here.length){const next=list.find(m=>m.start>now&&away(m.start)>day),t=data.busy&&!list.length?'جار تحميل مواعيد الشهر':all||only?'لا توجد مباريات في هذا اليوم':'لا توجد مباريات لمن تتابعهم في هذا اليوم';out.push(['none',t,()=>el('p','soft hint',t)]);if(next)out.push(['next',next.id+tongue.now,()=>button('row more-row',`${say('المباراة الأقرب')}: ${say(dayName(next.start))} ${fmt(next.start,{day:'numeric',month:'long'})}`,'',()=>{day=away(next.start);draw(true);})]);}
 if(data.busy)out.push(['busy','',()=>el('p','soft hint small','جار تحميل باقي الشهر')]);if(data.trouble&&!data.busy&&!list.length)out.push(['trouble','',()=>el('p','soft hint','تعذر الوصول إلى مواقع المباريات. تحقق من الإنترنت')]);
 out.push(['gap','',()=>el('div','dock-gap')]);sync(scroll,out);tick();
}
/** Goes to the tables, and there does what was asked. */
function toTable(go){closeSheet();view='table';only='';if(tv.match)tv.match(null);if(app.now()!=='sports')app.go('sports');const s=S.sports.querySelector('.scroll');if(s)s.scrollTop=0;go();draw(true);}
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function tablesPart(){
 const all_=()=>(menu?.leagues||[]).filter(l=>l.table);
 return sportsTablesView({call(path){const q=new URLSearchParams(path.split('?')[1]);return ask(path.split('?')[0],{league:q.get('league'),team:q.get('team')||''});},L:say,icon:n=>icon({search:'find'}[n]||n),e:esc,lang:()=>tongue.now,who,
  badge:t=>`<span class="sp-badge" data-letter="${esc(String(t.name||'?').replace(/^ال/,'').trim()[0]||'?')}">${pic(t.logo,96)?`<img src="${esc(pic(t.logo,96))}" alt="" loading="lazy" decoding="async">`:''}</span>`,
  name:l=>tongue.now==='ar'?l.name:l.en||l.name,fmt,clock:hour,toast:t=>note(t),redraw:()=>{if(view==='table'&&app.now()==='sports')draw();else if(sheeted)sheeted();},matches:()=>data?.matches||[],every:all_,bring:top=>{const s=S.sports.querySelector('.scroll');if(s)s.scrollTop+=top;},
  leagues(){const near=new Set((data?.matches||[]).filter(m=>m.mine).map(m=>m.league)),mine=all_().filter(l=>menu.mine.leagues.includes(l.id)||near.has(l.id));return mine.length?mine:all_();},
  followed:id=>{const land=menu?.leagues.find(l=>l.id===id)?.country,lands=new Set((menu?.teams||[]).map(t=>t.land)),names=(menu?.mine.teams||[]).map(x=>x.split('~')).filter(([,at])=>!at||at===land||!lands.has(land)).map(x=>x[0]);return r=>names.includes(r.name);}});
}
let sheeted=null;
function pressed(e){
 const b=e.target.closest('[data-sp]');if(!b||b.tagName==='INPUT')return;const w=b.dataset.sp,find=id=>data?.matches.find(m=>m.id===id);
 if(w==='match'){const m=find(b.dataset.id);if(m)openMatch(m);return;}if(w==='rowmatch'){const m=tables.rowMatch(b);if(m)openMatch(m);return;}if(w==='choose')return app.go('picks');
 if(w==='ofleague'){only=b.dataset.id;view='matches';const near=data.matches.filter(m=>m.league===only).sort((a,b)=>Math.abs(a.start-Date.now())-Math.abs(b.start-Date.now()))[0];day=near?away(near.start):0;S.sports.querySelector('.scroll').scrollTop=0;return draw(true);}
 calm=null;tables.press(w,b);draw(true);calm=hand(S.sports);
}
/** The clocks that run down to a beginning. */
function tick(){if(app.now()!=='sports'||document.hidden)return;if(view==='table'&&data){tables.fresh();return;}for(const d of S.sports.querySelectorAll('.duel.is-big[data-at]')){const left=+d.dataset.at-Date.now(),u=untilStart(left),s=d.querySelector('.mid-of small');if(left<DAY&&left>-6e4)s.textContent=u.over?'ستبدأ حالا':u.clock;else if(left>=DAY)s.textContent=dayName(+d.dataset.at);}}
let soon=0;
/** The worker brought more. The page is drawn anew when nobody holds it. */
function came(done){if(done)plan();if(app.now()==='picks'){if(done||!menu?.leagues.length)ask('menu').then(m=>{menu=m;if(app.now()==='picks'&&!typed)fillPicks();}).catch(()=>{});return;}if(app.now()!=='sports'||!menu?.mine.picked)return;clearTimeout(soon);soon=setTimeout(async()=>{try{if(done)menu=await ask('menu');await load();if(app.now()==='sports'&&!document.querySelector('.back'))draw();}catch{}},done?0:400);}
/** By the minute while the person looks: the scores of what they follow. */
async function look(){
 if(document.hidden)return;const news=await ask('goals').catch(()=>[]);for(const n of news)goal(n);
 if(app.now()!=='sports'||!data)return;await ask('live',view==='table'?{league:tables.shown()}:{}).catch(()=>{});await load().catch(()=>{});if(app.now()==='sports'&&!document.querySelector('.back'))draw();
}
/** A goal, on glass, over whatever is on. */
function goal(n){
 const b=el('button','goal g'),t=el('span'),h=el('strong','',n.heading);b.type='button';h.dir='auto';t.append(h,el('small','',n.body));b.append(crest(n.kind==='goal'?n.side?n.away:n.home:n.home),t);if(n.kind!=='goal')b.append(crest(n.away));const gone=()=>{b.classList.remove('is-on');setTimeout(()=>b.remove(),500);};b.onclick=()=>{gone();if(app.now()!=='sports')app.go('sports');};
 document.querySelector('.goal')?.remove();document.body.append(b);requestAnimationFrame(()=>requestAnimationFrame(()=>b.classList.add('is-on')));setTimeout(gone,9000);
}

/* ---- for the pages of a television ---- */
/** What arena.js draws from, and what it can do. */
export const field={get data(){return data;},get menu(){return menu;},get shows(){return shows;},get tables(){return tables;},get view(){return view;},set view(v){view=v;},get day(){return day;},set day(v){day=v;},get all(){return all;},get only(){return only;},set only(v){only=v;},
 async scope(on){all=on;await load().catch(()=>{});draw(true);},load,order,who,called,told,first,play,ring,pickChannel,bells,dayName,hour,fmt,away,start,games,front(most=6){const list=only?data.matches.filter(m=>m.league===only):data.matches;return inFront(list.filter(m=>!all||m.mine),{order:order(),most});},
 /** The matches for the first page, or none when nothing is followed. */
 async today(most=8){if(!await ask('renew').catch(()=>false))return [];menu??=await ask('menu').catch(()=>null);data??=await ask('matches').catch(()=>null);if(!data)return [];if(!Object.keys(shows).length)await load();return inFront(data.matches.filter(m=>!all||m.mine),{order:order(),most});}};
/* ---- one match ---- */
function openMatch(m){
 if(tv.match)return tv.match(m);
 sheet(called(m.league)||'المباراة',box=>{
  box.classList.add('match');box.append(duel(m,true),pieces(el('p','soft facts'),[`${dayName(m.start)} ${fmt(m.start,{day:'numeric',month:'long'})}`,m.state!=='soon'?hour(m.start):'',m.ground]));
  if(['soon','live'].includes(m.state)){
   const list=shows[m.id]||[];for(const c of list){
    const p=el('div','tv-pick'),h=el('div','tv-name');h.append(Object.assign(el('strong','',c.group&&(c.fixed||!c.sure)?c.group.name:c.name),{dir:'auto'}),el('small','',c.fixed?'اختيارك':c.sure?c.group?'':c.choices.length?'اختر رقم القناة':'غير متاحة في اشتراكك':'القناة المتوقعة'));p.append(h);
    const chips=(g,named)=>g.options.map(o=>{const b=button('chip',named&&g.options.length===1?g.name:[named?g.name:'',o.q||o.row.t].filter(Boolean).join(' '),'',()=>play(g,o));b.dir='auto';return b;}),line=el('div','qualities');if(c.group){p.append(button('main','تشغيل','',()=>play(c.group)));if(c.group.options.length>1)line.append(...chips(c.group));}else for(const g of c.choices){const b=button('chip',g.name,'',()=>play(g));b.dir='auto';line.append(b);}if(line.firstChild)p.append(line);box.append(p);}
   if(lib.sizes.live)box.append(button('row',list.length?'ليست هي؟ اختر القناة بنفسك':'اختر القناة بنفسك','',()=>pickChannel(m,list[0]?.fix||'m:'+m.id)));
   const g=list.find(c=>c.group)?.group;if(g&&lib.sizes.live)box.append(button('row','شاهدها مع أصدقائك','',()=>{closeSheet();app.evening({...first(g).row,t:m.home&&m.away?`${who(m.home)} – ${who(m.away)}`:m.title},0);}));
  }
  if(menu?.leagues.find(l=>l.id===m.league)?.table){const p=el('div','places');box.append(p);const tell=()=>{if(!p.isConnected)return void(sheeted=null);const x=tables.about(m),rows=x.rows.map((r,n)=>r&&x.group.rows.some(q=>q.played)?[n?m.away:m.home,r]:null).filter(Boolean);p.replaceChildren(...rows.map(([t,r])=>{const w=el('button','place-of');w.type='button';w.append(crest(t),el('strong','',who(t)),el('span','',`${say('المركز')} ${r.place}`),el('b','',`${r.points} ${say('نقطة')}`));w.onclick=()=>toTable(()=>tables.goto(m,{n:t===m.away?1:0,to:'table'}));return w;}));
    if(x.waiting)p.append(el('p','soft','جار تحميل الترتيب'));if(x.group)p.append(button('row','فتح جدول الترتيب','',()=>toTable(()=>tables.goto(m,{to:'table'}))));if(x.tie)p.append(button('row',`${say('الموقع في المخطط')}: ${x.round}`,'',()=>toTable(()=>tables.goto(m,{to:'tree'}))));};sheeted=tell;queueMicrotask(tell);}
  if(m.state==='soon'){const b=button('row',m.bell?'إلغاء تذكير المباراة':'تذكير قبل المباراة','',()=>ring(m,!m.bell).then(()=>{closeSheet();draw(true);}));box.append(b);}
 });tick();
}
function pickChannel(m,key){
 sheet('القناة الناقلة',box=>{const i=el('input','seek'),out=el('div','subs');i.type='search';i.placeholder='اسم القناة أو رقمها';i.setAttribute('aria-label','ابحث عن القناة');let t;const go=async()=>{const q=i.value.trim();if(q.length<2)return out.replaceChildren();const r=await lib.list('live',{text:q,n:40});out.replaceChildren(...r.rows.map(row=>{const b=button('row',row.t,'',async()=>{await ask('fix',{key,channel:{profile:lib.now.id,id:row.i,name:row.t}}).catch(()=>{});closeSheet();note('سنتذكرها في المرة القادمة');await load();draw();});b.dir='auto';return b;}));};i.oninput=()=>{clearTimeout(t);t=setTimeout(go,160);};box.append(i,out);i.focus();});
}
/* ---- what is told ---- */
function bells(){
 const r=data?.remind||menu?.remind||{auto:'teams',before:15,goals:true},set=change=>ask('bell',{change}).then(v=>{if(data)data.remind=v;plan();load().then(draw);}).catch(()=>{});
 sheet('تنبيهات المباريات',box=>box.append(choice('التذكير بـ',[['teams','فرقي'],['all','كل بطولاتي'],['none','ما أختاره']],r.auto,auto=>set({auto})),choice('قبل المباراة بـ',[5,15,30,60].map(n=>[n,n===60?'ساعة':minutesAr(num(n)+' دقيقة').replace(' دقيقة',' د').replace(' دقائق',' د')]),r.before,before=>set({before})),choice('الأهداف أثناء استخدام التطبيق',[[true,'تنبيه صوتي بها'],[false,'لا']],r.goals,goals=>set({goals})),el('p','soft','تصل التنبيهات حتى عند إغلاق التطبيق. أما الأهداف المباشرة فتتطلب بقاءه مفتوحا')));
}

/* ---- what is followed ---- */
const GROUPS=[['arab','عربية'],['europe','أوروبية'],['continent','قارية'],['other','رياضات أخرى'],['teams','الفرق'],['nations','المنتخبات']];
export async function paintPicks(){
 const s=S.picks;typed='';s.replaceChildren(app.bar(round('home','رجوع',()=>app.back()),el('h2','','ماذا تتابع؟'),el('span','round')),wait('جار تحميل البطولات'));try{menu=await ask('menu');}catch{return;}if(app.now()!=='picks')return;
 mine={leagues:new Set(menu.mine.leagues),teams:new Set(menu.mine.teams)};dirty=false;
 const i=el('input','seek'),tabs=el('div','chips'),list=el('div','scroll');i.type='search';i.placeholder='بطولة أو فريق';i.setAttribute('aria-label','ابحث عن بطولة أو فريق');let t;i.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{typed=i.value;fillPicks();list.scrollTop=0;},140);};
 tabs.setAttribute('role','radiogroup');tabs.setAttribute('aria-label','النوع');for(const [k,n] of GROUPS){const b=button('chip',n,'',()=>{kind=k;typed=i.value='';for(const x of tabs.children)x.setAttribute('aria-checked',String(x===b));fillPicks();list.scrollTop=0;});b.setAttribute('role','radio');b.setAttribute('aria-checked',String(k===kind));tabs.append(b);}
 const h=el('div','head-glass'),low=el('div','picks-low');h.append(app.bar(round('home','رجوع',()=>app.back()),el('h2','','ماذا تتابع؟'),el('span','round')),i,tabs);low.append(button('main','تم','',()=>app.back()));s.replaceChildren(list,h,low);fillPicks();
}
function fillPicks(){
 const list=S.picks.querySelector('.scroll');if(!list||!mine)return;const q=plainWords(typed),fits=x=>!q||[x.name,x.en,x.country,x.land].some(n=>n&&plainWords(n).includes(q)),toggle=(box,id,b)=>{const on=!box.has(id);on?box.add(id):box.delete(id);b.setAttribute('aria-pressed',String(on));dirty=true;clearTimeout(toggle.t);save();};
 const league=l=>{const b=el('button','pick-of'),t=el('span'),n=el('strong','',l.name);b.type='button';t.append(n,el('small','',[l.live?'جارية الآن':'',l.count?games(l.count):l.next?`تبدأ ${fmt(l.next,{day:'numeric',month:'long'})}`:'لا توجد مباريات هذا الشهر'].filter(Boolean).map(x=>say(x)).join(tongue.now==='ar'?'، ':', ')));const c=el('i');c.innerHTML=icon('check');b.append(t,c);b.setAttribute('aria-pressed',String(mine.leagues.has(l.id)));b.onclick=()=>toggle(mine.leagues,l.id,b);return b;};
 const teamTile=t=>{const b=el('button','team-of'),n=el('strong','',who(t));b.type='button';n.dir='auto';const c=el('i');c.innerHTML=icon('check');b.append(crest(t),n,el('small','',t.land&&t.land!=='منتخب'?t.land:' '),c);b.setAttribute('aria-pressed',String(mine.teams.has(t.id)));b.onclick=()=>toggle(mine.teams,t.id,b);return b;};
 const nation=t=>t.land==='منتخب',chosen=x=>mine.teams.has(x.id)?0:1,at=new Map(order().map((id,k)=>[id,k])),near=x=>mine.leagues.has(x.league)?-1:at.get(x.league)??1e4,out=[];let leagues=menu.leagues.filter(l=>(q||l.group===kind)&&fits(l)),teams=menu.teams.filter(t=>(q||kind==='teams'&&!nation(t)||kind==='nations'&&nation(t))&&fits(t)).sort((a,b)=>chosen(a)-chosen(b)||near(a)-near(b));
 if(!q&&['teams','nations'].includes(kind))leagues=[];if(leagues.length){const g=el('div','pick-grid');g.append(...leagues.map(league));out.push(g);}if(teams.length){const g=el('div','team-grid');g.append(...teams.slice(0,240).map(teamTile));out.push(g);}
 if(!out.length)out.push(el('p','soft hint',menu.busy?'جار تحميل البطولات والفرق':'لا نتائج بهذا الاسم'));if(menu.busy)out.push(el('p','soft hint small',`جار تحميل مواعيد الشهر: ${num(menu.progress)}٪`));const top=list.scrollTop;list.replaceChildren(...out,el('div','dock-gap'));list.scrollTop=top;
}
let saving=0;const save=()=>{clearTimeout(saving);saving=setTimeout(keep,700);};
/** What was chosen is kept when the page is left, and a moment after each touch. */
/** The leagues and teams of the person, for a safe copy or for a television. */
export async function sportsPicks(){try{const {mine:m}=await ask('menu');return m?{leagues:[...m.leagues||[]],teams:[...m.teams||[]]}:null;}catch{return null;}}
export async function takePicks(x){if(Array.isArray(x?.leagues)&&Array.isArray(x?.teams)&&x.leagues.length+x.teams.length)await ask('choose',{leagues:x.leagues.map(String).slice(0,200),teams:x.teams.map(String).slice(0,300)}).catch(()=>{});}
/** The nearest match in a few words, for the remote and for the first screen of a television. */
export function nextOf(){const now=Date.now(),m=(data?.matches||[]).filter(m=>m.home&&m.away&&(m.state==='live'||m.state==='soon'&&m.start>now&&m.start-now<864e5)&&m.mine).sort((a,b)=>a.start-b.start)[0];if(!m)return '';const left=Math.round((m.start-now)/6e4);return joined([`${who(m.home)} - ${who(m.away)}`,m.state==='live'?'يعرض الآن':left<60?`بعد ${num(left)} دقيقة`:`${dayName(m.start)} ${hour(m.start)}`]);}
/** The matches of the first screen of the television: what is on, then what begins until tomorrow night, with where their numbers can be read again. */
/** The first screen of the television shows the matches although nobody opened their page. True when there are newer ones. */
let gamesAt=0,gamesRun=null;export function freshGames(){if(gamesRun||Date.now()-gamesAt<6e5)return Promise.resolve(false);gamesAt=Date.now();return gamesRun=load().then(()=>true,()=>{gamesAt=Date.now()-5*6e4;return false;}).finally(()=>{gamesRun=null;});}
export function gamesOf(){const now=Date.now();return (data?.matches||[]).filter(m=>m.home&&m.away&&(!all||m.mine)&&(m.state==='live'||m.state==='soon'&&m.start>now-15*6e4&&m.start<start(now,5)||m.state==='over'&&away(m.start)===0)).sort((a,b)=>(a.state==='over')-(b.state==='over')||(b.state==='live')-(a.state==='live')||a.start-b.start).slice(0,40).map(m=>({id:m.id,c:called(m.league),from:data.leagues[m.league]?.espn||'',at:m.start,s:m.state,m:m.minute||0,p:told(m)?m.score:null,h:{n:who(m.home),e:m.home.en||'',l:m.home.logo||''},a:{n:who(m.away),e:m.away.en||'',l:m.away.logo||''}}));}
export function showMatch(id){const m=data?.matches.find(m=>m.id===id);app.go('sports');if(m)setTimeout(()=>openMatch(m),420);}
export async function keep(){clearTimeout(saving);if(!dirty||!mine)return;dirty=false;const m={leagues:[...mine.leagues],teams:[...mine.teams]};await ask('choose',m).catch(()=>{});if(menu)menu.mine={...menu.mine,...m,picked:true};plan();}

/* ---- for the first page and for the assistant ---- */
export async function todayRail(){
 if(!await ask('renew').catch(()=>false))return null;data??=await ask('matches').catch(()=>null);if(!data)return null;if(!Object.keys(shows).length)await load();const list=inFront(data.matches.filter(m=>!all||m.mine),{order:order(),most:8});if(!list.length)return null;
 return list.map(m=>{const b=el('button','duel-go');b.type='button';b.append(duel(m));b.onclick=()=>{app.go('sports');setTimeout(()=>openMatch(m),420);};return b;});
}
let whole=null,knew=0;
async function know(){
 if(!whole||Date.now()-knew>60000||whole.busy){[menu,whole]=await Promise.all([ask('menu'),ask('matches',{everything:true})]);for(const end=Date.now()+9000;whole.busy&&!whole.matches.length&&Date.now()<end;){await new Promise(ok=>setTimeout(ok,900));whole=await ask('matches',{everything:true});}knew=Date.now();data??=whole;ask('renew').catch(()=>{});}
}
const nameOf=m=>m.home&&m.away?`${m.home.name} - ${m.away.name}`:m.title,plainDay=ms=>({0:'today',1:'tomorrow','-1':'yesterday'})[away(ms)]||new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long'}).format(ms),clockOf=ms=>new Date(ms).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
/** What the assistant asks of the matches. */
export const helpSports={
 /** What the assistant asks of the tables and the trees: told in words, and opened when it is wanted. */
 async standings({view:how='read',text='',by='',match=null}={}){
  await know();const every=(menu.leagues||[]).filter(l=>l.table),on=app.now()==='sports'&&view==='table',lang=tongue.now==='ar',m=match;if(how==='back'){if(on){view='matches';draw(true);}return {ok:true};}let id=m?.league||'',team='';
  if(!m||text){const r=await findTable(text,{leagues:every,matches:whole.matches,shown:on?tables.shown():'',mine:menu.mine.leagues,fits:x=>how!=='tree'||!!tables.kept(x)?.rounds.length,rowsOf:async x=>{const k=tables.kept(x),t=k&&!k.bad?k:await tables.get(x);return t?[...t.groups.flatMap(g=>g.rows),...t.rounds.flatMap(q=>q.ties.flatMap(y=>y.teams))]:[];}});
   if(r.id&&!m)id=r.id;team=r.team||'';if(!id)return {ok:false,...(r.choices?{choice_needed:'Which competition?',choices:r.choices.map(x=>x.name)}:{error:'No competition or team with that name has a table here.',competitions:every.slice(0,40).map(l=>l.name)})};}
  const t=every.some(l=>l.id===id)&&await tables.get(id);if(!t||t.bad||!t.groups.length&&!t.rounds.length)return {ok:false,error:'No table of this competition is published now, or its source does not answer.'};
  const g=team?t.groups.find(g=>g.rows.some(r=>who(r)===team)):null,row=g?.rows.find(r=>who(r)===team),tied=team&&t.rounds.flatMap(x=>x.ties).flatMap(x=>x.teams).find(s=>s.id&&who(s)===team);
  if(how==='tree'&&!t.rounds.length)return {ok:false,error:'This competition has no knockout rounds now. Its table can be shown.'};if(how==='table'&&!t.groups.length)return {ok:false,error:'This competition has no table, only knockout rounds: use tree.'};
  if(how==='match'){const x=m||whole.matches.find(x=>x.league===id&&['live','soon'].includes(x.state)&&(!team||[x.home,x.away].some(s=>s&&who(s)===team)));if(!x)return {ok:false,error:'Which match? Use matches first and give its ref.'};this.open(x);}
  else if(how==='matches'){only=id;view='matches';all=true;const near=whole.matches.filter(x=>x.league===id).sort((a,b)=>Math.abs(a.start-Date.now())-Math.abs(b.start-Date.now()))[0];if(!near)return {ok:false,error:'This competition has no matches within the month.'};day=away(near.start);data=whole;if(app.now()==='sports')draw(true);else app.go('sports');}
  else if(how!=='read')toTable(()=>{if(row&&how!=='tree')tables.goRow(id,g.name+'|'+(row.id||row.name));else if(tied&&how!=='table')tables.goPath(id,tied.id);else{tables.show(id);tables.tab(how==='tree'?'tree':'table');if(by&&by!=='place')tables.sortBy(by);}});
  const say_=how==='tree'||!t.groups.length?{rounds:treeText(t.rounds,{who,team,roundName:x=>roundName(x,lang)})}:{tables:tableText(t.groups,{who,team,by,groupName:x=>groupName(x,lang),noteName:x=>noteName(x,lang)}),...(t.rounds.length?{also:'It has knockout rounds too: view tree.'}:{})};
  return {ok:true,competition:called(id),season:t.season||'',...(t.on?{live:'matches are on now; places count the present scores'}:{}),...say_,...(how==='read'?{}:{on_screen:how})};
 },
 askedTable:tableRequest,
 /** The teams that the person follows, by name. */sides:()=>(menu?.mine?.teams||[]).map(x=>x.split('~')[0]),
 nameOf,duel:m=>duel(m,true),open(m){app.go('sports');setTimeout(()=>openMatch(m),420);},asked:sportsRequest,
 /** The match that stands first on the page, when the page is open. */
 front:()=>app.now()==='sports'&&data?inFront(data.matches.filter(m=>!all||m.mine),{order:order(),most:1})[0]||null:null,
 async look({when='today',text=''}){
  await know();if(!menu.mine.picked&&!wantedWords(text).length)return {ok:false,error:'The person has not chosen any competitions yet. Ask which leagues or teams they like, then use app with follow_sport for each.'};
  const how={text,leagues:whole.leagues,order:order(),follows:m=>!!m.mine},list=askedFor(whole.matches,{...how,when}),rows=list.slice(0,10),next=list.length?null:askedFor(whole.matches.filter(m=>m.start>Date.now()),{...how,when:'month'}).sort((a,b)=>a.start-b.start)[0];
  if(lib.sizes.live)shows={...shows,...await lib.tv({matches:[...rows,...(next?[next]:[])].map(({id,league,channels})=>({id,league,channels})),fixes:whole.fixes,seen:whole.seen}).catch(()=>({}))};
  return {ok:true,total:list.length,rows,...(next?{next:this.brief(next)}:{}),...(whole.busy?{note:'The list is still being gathered; more may come.'}:whole.trouble?{note:'The sources do not answer now, so scores may be old.'}:{})};
 },
 brief(m){
  const tv=shows[m.id]||[],t=tv.find(c=>c.group)||tv[0],open=['soon','live'].includes(m.state);
  return {type:'match',name:nameOf(m),competition:whole?.leagues[m.league]?.name||'',when:`${plainDay(m.start)} ${m.unsure?'time not confirmed':clockOf(m.start)}`,state:{live:'on now',over:'finished',off:'postponed or cancelled',soon:'not started'}[m.state],...(told(m)&&m.home?{score:`${m.home.name} ${m.score[0]}, ${m.away.name} ${m.score[1]}`}:{}),...(m.state==='live'&&m.minute?{minute:m.minute}:{}),...(!open?{}:t?{channel:t.fixed&&t.group?t.group.name:t.name,channel_is:t.fixed?'chosen by the person':t.sure?'announced':'only expected, not announced yet',can_play:t.group?true:t.choices.length?'the channel has to be chosen':false}:{channel:'not announced',can_play:false})};
 },
 async play(m,words=''){
  if(!['soon','live'].includes(m.state))return {ok:false,error:m.state==='over'?'This match is over.':'This match was postponed or cancelled.'};const tv=shows[m.id]||[],every=tv.flatMap(c=>c.group?[{c,g:c.group}]:c.choices.map(g=>({c,g})));
  if(!every.length)return {ok:false,error:tv.length?'The channel is not in the subscription.':'No channel is known for this match. The person can choose one in the sheet of the match.',...(tv.length?{channel:tv.map(c=>c.name)}:{})};
  const w=plainWords(words),asked=w&&readChannel(words),hit=w&&(asked&&every.find(x=>readChannel(x.g.name)?.key===asked.key)||every.find(x=>nameHas(x.g.name,words)))||every.find(x=>x.c.group);if(!hit)return {ok:false,choice_needed:'Which channel? The match is not announced on a certain one.',channels:every.slice(0,14).map(x=>x.g.name)};
  const o=hit.g.options.find(o=>o.q&&(' '+w+' ').includes(' '+plainWords(o.q)+' '))||first(hit.g);if(!hit.c.group)await ask('fix',{key:hit.c.fix,channel:{profile:lib.now.id,id:o.row.i,name:o.row.t}}).catch(()=>{});play(hit.g,o);
  return {ok:true,channel:hit.g.name,...(o.q?{quality:o.q}:{}),...(m.start-Date.now()>9e5?{note:`The match begins ${plainDay(m.start)} at ${clockOf(m.start)}; the channel shows something else until then.`}:{})};
 },
 async remind(m,on){if(on&&m.state!=='soon')return {ok:false,error:'This match has already begun or is over.'};await ring(m,on);return {ok:true,[on?'will_remind_of':'no_reminder_for']:nameOf(m)};},
 async follow(text,on){
  menu=await ask('menu');const words=wantedWords(text);if(!words.length)return {ok:false,error:'Say which competition or team.'};
  const score=(...names)=>{let best=0;for(const n of names.filter(Boolean)){const p=wantedWords(n);if(words.every(w=>p.some(x=>x===w||w.length>3&&x.startsWith(w))))best=Math.max(best,p.length===words.length?3:1);}return best;};
  const found=[...menu.leagues.map(l=>({kind:'leagues',id:l.id,name:l.name,n:score(l.name,l.en)})),...menu.teams.map(t=>({kind:'teams',id:t.id,name:t.land?`${t.name} (${t.land})`:t.name,n:Math.max(score(t.name),t.land?score(t.name+' '+t.land):0)}))].filter(x=>x.n).sort((a,b)=>b.n-a.n||a.name.length-b.name.length),best=found.filter(x=>x.n===found[0].n);
  if(!found.length)return {ok:false,error:menu.busy?'The teams are still being gathered. Try again in a moment.':'No competition or team with that name is playing within the month.'};if(best.length>1)return {ok:false,choice_needed:'Several have this name.',choices:best.slice(0,8).map(x=>x.name)};
  const hit=best[0],m={leagues:new Set(menu.mine.leagues),teams:new Set(menu.mine.teams)};on?m[hit.kind].add(hit.id):m[hit.kind].delete(hit.id);await ask('choose',{leagues:[...m.leagues],teams:[...m.teams]});knew=0;data=null;plan();if(app.now()==='sports')paintSports();return {ok:true,[on?'following':'no_longer_following']:hit.name};
 }
};
export function sports(x){S=x.S;app=x;tables=tablesPart();S.sports.addEventListener('click',pressed);S.sports.addEventListener('input',e=>{if(e.target.dataset.sp==='rowfind')tables.typed(e.target.value);});setInterval(look,60000);setTimeout(()=>ask('renew').then(on=>on&&plan()).catch(()=>{}),6000);setInterval(()=>{if(!document.hidden)ask('renew').catch(()=>{});},5*60000);}
