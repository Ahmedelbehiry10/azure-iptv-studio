/* The matches in the hand: today and the month, the scores as they move, and the channel of the person beside each match. */
import {lib,pic} from './library.js';
import {shell} from './shell.js';
import {watch} from './watch.js';
import {el,button,round,choice,sheet,closeSheet,note,icon} from './ui.js';
import {firstChoice,readChannel,nameHas} from './shared/sports-channels.js';
import {inFront,untilStart,plainWords,minutesAr,askedFor,wantedWords,sportsRequest} from './shared/sports-ask.js';
let worker=null,serial=0;const waits=new Map();
const ask=(op,x={})=>{
 if(!worker){worker=new Worker('matches.js',{type:'module'});worker.onmessage=({data})=>{if(data.event)return came(data.done);const w=waits.get(data.id);waits.delete(data.id);if(w)data.error?w.no(Error(data.error)):w.ok(data.ok);};}
 return new Promise((ok,no)=>{const id=++serial;waits.set(id,{ok,no});worker.postMessage({id,op,...x});});
};
const DAY=864e5,num=n=>new Intl.NumberFormat('ar-EG-u-nu-latn',{useGrouping:false}).format(n),fmt=(ms,o)=>new Intl.DateTimeFormat('ar-EG-u-nu-latn',o).format(ms),hour=ms=>fmt(ms,{hour:'numeric',minute:'2-digit'});
const start=(ms,add=0)=>{const d=new Date(ms);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+add).getTime();},away=ms=>Math.round((start(ms)-start(Date.now()))/DAY);
const dayName=ms=>({'-2':'أول امبارح','-1':'امبارح',0:'النهارده',1:'بكرة',2:'بعد بكرة'})[away(ms)]||fmt(ms,{weekday:'long'}),games=n=>n===1?'ماتش واحد':n===2?'ماتشين':num(n)+(n<11?' ماتشات':' ماتش');
let S,app,data=null,menu=null,day=0,all=false,shows={},turn=0,ticking=0,looking=0,kind='arab',typed='',mine=null,dirty=false;

/* ---- small parts ---- */
function crest(t,w=120){const c=el('span','crest',String(t?.name||'؟').replace(/^ال/,'').trim()[0]||'؟'),src=pic(t?.logo,w);if(src){const i=new Image();i.alt='';i.loading='lazy';i.decoding='async';i.onload=()=>c.classList.add('is-in');i.onerror=()=>i.remove();i.src=src;c.append(i);}return c;}
const side=t=>{const s=el('span','side-of'),n=el('strong','',t.name);n.dir='auto';s.append(crest(t),n);return s;};
const told=m=>m.score?.every(n=>n!=null);
/** What stands between the two: the hour, the score as it moves, or how it ended. */
function middle(m){
 const b=el('span','mid-of is-'+m.state),top=el('b');
 if(told(m)&&m.state!=='soon')top.append(el('i','',num(m.score[0])),el('u'),el('i','',num(m.score[1])));else top.textContent=m.state==='off'?'—':hour(m.start);
 b.append(top,el('small','',m.state==='live'?m.minute?`الدقيقة ${num(m.minute)}`:m.said||'شغال دلوقتي':m.state==='over'?'انتهت':m.state==='off'?m.said||'اتأجلت':m.unsure?'الميعاد مش مؤكد':''));return b;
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
 const b=button('love bell','فكّرني بالماتش','bell',e=>{e.stopPropagation();ring(m,!m.bell).then(()=>b.setAttribute('aria-pressed',String(!!m.bell)));});b.setAttribute('aria-pressed',String(!!m.bell));return b;
}
async function ring(m,on){try{await ask('bell',{change:{id:m.id,on}});m.bell=on;note(on?`هنفكّرك قبلها بـ ${minutesAr(num(data?.remind?.before||15)+' دقيقة')}`:'مش هنفكّرك بالماتش ده');plan();}catch{note('الماتش ده اتغيّر. افتح القسم تاني');}}
const plan=()=>ask('plan').then(list=>shell.remind(list)).catch(()=>{});
/** One match with two teams on it, or an event that has only a name. */
function duel(m,big=false){
 const w=el('div','duel'+(big?' is-big':'')+' is-'+m.state),a=pic(m.home?.logo,160),b=pic(m.away?.logo,160);if(a)w.style.setProperty('--a',`url("${a}")`);if(b)w.style.setProperty('--b',`url("${b}")`);
 const l=el('small','of',[data?.leagues[m.league]?.name,m.round].filter(Boolean).join(' · ')),row=el('div','sides');if(m.home&&m.away)row.append(side(m.home),middle(m),side(m.away));else{const n=el('strong','event',m.title);n.dir='auto';row.append(n,middle(m));}
 w.append(l,row);if(m.state==='soon')w.dataset.at=m.start;return w;
}
function game(m){
 const w=el('div','game is-'+m.state),b=el('button','game-go'),foot=el('div','game-foot'),tv=channel(m);b.type='button';if(m.home&&m.away){b.append(side(m.home),middle(m),side(m.away));b.setAttribute('aria-label',`${m.home.name} و${m.away.name}`);}else{const n=el('strong','event',m.title);n.dir='auto';b.append(n,middle(m));b.classList.add('is-one');}b.onclick=()=>openMatch(m);
 if(tv&&['soon','live'].includes(m.state))foot.append(tv);else foot.append(el('span'));if(m.state==='soon')foot.append(bell(m));w.append(b);if(m.state==='soon'||foot.childElementCount>1||foot.firstChild.className)w.append(foot);return w;
}

/* ---- the page ---- */
const order=()=>menu?.leagues.map(l=>l.id)||[];
async function load(){const got=await ask('matches',{everything:all});data=got;const near=got.matches.filter(m=>m.start>Date.now()-6*36e5&&m.start<start(Date.now(),8)&&['soon','live'].includes(m.state));shows=lib.sizes.live?{...shows,...await lib.tv({matches:near.map(({id,league,channels})=>({id,league,channels})),fixes:got.fixes,seen:got.seen}).catch(()=>({}))}:{};return got;}
export async function paintSports(){
 const s=S.sports,mine=++turn;clearInterval(ticking);
 if(!s.firstChild)s.replaceChildren(head(),wait('بنجيب الماتشات'));
 try{menu=await ask('menu');await load();}catch{if(mine===turn)s.replaceChildren(head(),wait('مقدرناش نجيب الماتشات',()=>{s.replaceChildren();paintSports();}));return;}if(mine!==turn)return;
 if(!menu.mine.picked){
  const low=el('div','start');low.append(el('h1','','كل ماتشاتك في مكان واحد'),el('p','soft','اختار بطولاتك وفرقك، ونجيبلك مواعيدها ونتايجها لحظة بلحظة والقناة اللي عندك'),button('main','اختار اللي تتابعه','',()=>app.go('picks')));s.replaceChildren(app.bar(el('h1','','الرياضة'),el('span','ends')),low,el('div','dock-gap'));return;
 }
 draw();plan();
}
const head=()=>{const b=app.bar(el('h1','','الرياضة'),el('span','ends'));b.lastChild.append(round('bell','التنبيهات',()=>bells()),round('star','اختار اللي تتابعه',()=>app.go('picks')));return b;};
const wait=(text,again)=>{const low=el('div','start');low.append(el('h1','',text));if(again)low.append(button('main','جرّب تاني','',again));else low.append(el('i','running'));return low;};
function draw(){
 const s=S.sports,old=s.querySelector('.scroll'),at=old?.scrollTop||0,strip=s.querySelector('.days')?.scrollLeft,scroll=el('div','scroll'),h=el('div','head-glass'),now=Date.now(),list=data.matches,first=start(now,-2);
 const days=el('div','chips days'),per=new Map();for(const m of list){const k=away(m.start);per.set(k,(per.get(k)||0)+1);}days.setAttribute('role','radiogroup');days.setAttribute('aria-label','اليوم');
 for(let k=-2;k<31;k++){if(k!==day&&k!==0&&!per.get(k))continue;const t=start(first,k+2),b=el('button','chip day');b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-checked',String(k===day));b.append(el('b','',dayName(t)),el('small','',k===0&&list.some(m=>m.state==='live')?'فيه شغال':fmt(t,{day:'numeric',month:'short'})));b.onclick=()=>{day=k;s.querySelector('.scroll').scrollTop=0;draw();};days.append(b);}
 h.append(head(),days);
 const front=inFront(list.filter(m=>!all||m.mine),{order:order(),most:6}),here=list.filter(m=>away(m.start)===day||day===0&&m.state==='live');
 if(day===0&&front.length){const row=el('div','reel duels');for(const m of front){const b=el('button','duel-go');b.type='button';b.append(duel(m,true));const c=channel(m);b.onclick=()=>openMatch(m);const w=el('div','duel-of');w.append(b);if(c)w.append(c);row.append(w);}scroll.append(row);}
 const seg=choice('عرض',[['mine','اللي بتابعه'],['all','كل الماتشات']],all?'all':'mine',v=>{all=v==='all';load().then(draw).catch(()=>{});});seg.classList.add('scope');scroll.append(seg);
 const groups=new Map();for(const m of here){if(!groups.has(m.league))groups.set(m.league,[]);groups.get(m.league).push(m);}const place=new Map(order().map((id,k)=>[id,k])),RANK={live:0,soon:1,over:2,off:3};
 for(const [id,ms] of [...groups].sort((a,b)=>(place.get(a[0])??1e4)-(place.get(b[0])??1e4))){const box=el('div','league');box.append(el('h2','',data.leagues[id]?.name||''),...ms.sort((a,b)=>RANK[a.state]-RANK[b.state]||a.start-b.start).map(game));scroll.append(box);}
 if(!here.length){const next=list.find(m=>m.start>now&&away(m.start)>day);scroll.append(el('p','soft hint',data.busy&&!list.length?'بنجيب مواعيد الشهر':all?'مفيش ماتشات في اليوم ده':'مفيش ماتشات للي بتتابعهم في اليوم ده'));if(next)scroll.append(button('row more-row',`أقرب ماتش: ${dayName(next.start)} ${fmt(next.start,{day:'numeric',month:'long'})}`,'',()=>{day=away(next.start);draw();}));}
 if(data.busy)scroll.append(el('p','soft hint small',`بنجيب باقي الشهر`));if(data.trouble&&!data.busy&&!list.length)scroll.append(el('p','soft hint','مش واصلين لمواقع الماتشات. راجع الإنترنت'));
 scroll.append(el('div','dock-gap'));s.replaceChildren(scroll,h);scroll.scrollTop=at;if(strip!==undefined)days.scrollLeft=strip;else days.querySelector('[aria-checked=true]')?.scrollIntoView({block:'nearest',inline:'center'});
 clearInterval(ticking);tick();ticking=setInterval(tick,1000);
}
/** The clocks that run down to a beginning. */
function tick(){if(app.now()!=='sports'||document.hidden)return;for(const d of S.sports.querySelectorAll('.duel.is-big[data-at]')){const left=+d.dataset.at-Date.now(),u=untilStart(left),s=d.querySelector('.mid-of small');if(left<DAY&&left>-6e4)s.textContent=u.over?'هيبدأ حالاً':u.clock;else if(left>=DAY)s.textContent=dayName(+d.dataset.at);}}
let soon=0;
/** The worker brought more. The page is drawn anew when nobody holds it. */
function came(done){if(done)plan();if(app.now()==='picks'){if(done||!menu?.leagues.length)ask('menu').then(m=>{menu=m;if(app.now()==='picks'&&!typed)fillPicks();}).catch(()=>{});return;}if(app.now()!=='sports'||!menu?.mine.picked)return;clearTimeout(soon);soon=setTimeout(async()=>{try{if(done)menu=await ask('menu');await load();if(app.now()==='sports'&&!document.querySelector('.back'))draw();}catch{}},done?0:400);}
/** By the minute while the person looks: the scores of what they follow. */
async function look(){
 if(document.hidden)return;const news=await ask('goals').catch(()=>[]);for(const n of news)goal(n);
 if(app.now()!=='sports'||!data)return;await ask('live').catch(()=>{});await load().catch(()=>{});if(app.now()==='sports'&&!document.querySelector('.back'))draw();
}
/** A goal, on glass, over whatever is on. */
function goal(n){
 const b=el('button','goal g'),t=el('span'),h=el('strong','',n.heading);b.type='button';h.dir='auto';t.append(h,el('small','',n.body));b.append(crest(n.kind==='goal'?n.side?n.away:n.home:n.home),t);if(n.kind!=='goal')b.append(crest(n.away));const gone=()=>{b.classList.remove('is-on');setTimeout(()=>b.remove(),500);};b.onclick=()=>{gone();if(app.now()!=='sports')app.go('sports');};
 document.querySelector('.goal')?.remove();document.body.append(b);requestAnimationFrame(()=>requestAnimationFrame(()=>b.classList.add('is-on')));setTimeout(gone,9000);
}

/* ---- one match ---- */
function openMatch(m){
 sheet(data.leagues[m.league]?.name||'الماتش',box=>{
  box.classList.add('match');box.append(duel(m,true),el('p','soft facts',[`${dayName(m.start)} ${fmt(m.start,{day:'numeric',month:'long'})}`,m.state!=='soon'?hour(m.start):'',m.ground].filter(Boolean).join('  ·  ')));
  if(['soon','live'].includes(m.state)){
   const list=shows[m.id]||[];for(const c of list){
    const p=el('div','tv-pick'),h=el('div','tv-name');h.append(Object.assign(el('strong','',c.group&&(c.fixed||!c.sure)?c.group.name:c.name),{dir:'auto'}),el('small','',c.fixed?'اختيارك':c.sure?c.group?'':c.choices.length?'اختار رقم القناة':'مش في اشتراكك':'القناة المتوقعة'));p.append(h);
    const chips=(g,named)=>g.options.map(o=>{const b=button('chip',named&&g.options.length===1?g.name:[named?g.name:'',o.q||o.row.t].filter(Boolean).join(' '),'',()=>play(g,o));b.dir='auto';return b;}),line=el('div','qualities');if(c.group){p.append(button('main','شغّل','',()=>play(c.group)));if(c.group.options.length>1)line.append(...chips(c.group));}else for(const g of c.choices){const b=button('chip',g.name,'',()=>play(g));b.dir='auto';line.append(b);}if(line.firstChild)p.append(line);box.append(p);}
   if(lib.sizes.live)box.append(button('row',list.length?'مش هي؟ اختار القناة بنفسك':'اختار القناة بنفسك','',()=>pickChannel(m,list[0]?.fix||'m:'+m.id)));
   const g=list.find(c=>c.group)?.group;if(g&&lib.sizes.live)box.append(button('row','اتفرج عليه مع صحابك','',()=>{closeSheet();app.evening({...first(g).row,t:m.home&&m.away?`${m.home.name} و${m.away.name}`:m.title},0);}));
  }
  if(m.state==='soon'){const b=button('row',m.bell?'متفكّرنيش بالماتش':'فكّرني قبل الماتش','',()=>ring(m,!m.bell).then(()=>{closeSheet();draw();}));box.append(b);}
 });tick();
}
function pickChannel(m,key){
 sheet('القناة اللي بتجيبه',box=>{const i=el('input','seek'),out=el('div','subs');i.type='search';i.placeholder='اسم القناة أو رقمها';i.setAttribute('aria-label','دوّر على القناة');let t;const go=async()=>{const q=i.value.trim();if(q.length<2)return out.replaceChildren();const r=await lib.list('live',{text:q,n:40});out.replaceChildren(...r.rows.map(row=>{const b=button('row',row.t,'',async()=>{await ask('fix',{key,channel:{profile:lib.now.id,id:row.i,name:row.t}}).catch(()=>{});closeSheet();note('هنفتكرها المرة الجاية');await load();draw();});b.dir='auto';return b;}));};i.oninput=()=>{clearTimeout(t);t=setTimeout(go,160);};box.append(i,out);i.focus();});
}
/* ---- what is told ---- */
function bells(){
 const r=data?.remind||menu?.remind||{auto:'teams',before:15,goals:true},set=change=>ask('bell',{change}).then(v=>{if(data)data.remind=v;plan();load().then(draw);}).catch(()=>{});
 sheet('تنبيهات الماتشات',box=>box.append(choice('فكّرني بـ',[['teams','فرقي'],['all','كل بطولاتي'],['none','اللي أختاره']],r.auto,auto=>set({auto})),choice('قبل الماتش بـ',[5,15,30,60].map(n=>[n,n===60?'ساعة':minutesAr(num(n)+' دقيقة').replace(' دقيقة',' د').replace(' دقايق',' د')]),r.before,before=>set({before})),choice('الأجوان وأنا فاتح التطبيق',[[true,'قولي عليها'],[false,'لأ']],r.goals,goals=>set({goals})),el('p','soft','التنبيه بييجي حتى والتطبيق مقفول. الأجوان لحظة بلحظة محتاجة التطبيق يكون مفتوح')));
}

/* ---- what is followed ---- */
const GROUPS=[['arab','عربية'],['europe','أوروبية'],['continent','قارية'],['other','رياضات تانية'],['teams','الفرق'],['nations','المنتخبات']];
export async function paintPicks(){
 const s=S.picks;typed='';s.replaceChildren(app.bar(round('home','رجوع',()=>app.back()),el('h2','','بتتابع إيه؟'),el('span','round')),wait('بنجيب البطولات'));try{menu=await ask('menu');}catch{return;}if(app.now()!=='picks')return;
 mine={leagues:new Set(menu.mine.leagues),teams:new Set(menu.mine.teams)};dirty=false;
 const i=el('input','seek'),tabs=el('div','chips'),list=el('div','scroll');i.type='search';i.placeholder='بطولة أو فريق';i.setAttribute('aria-label','دوّر على بطولة أو فريق');let t;i.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{typed=i.value;fillPicks();list.scrollTop=0;},140);};
 tabs.setAttribute('role','radiogroup');tabs.setAttribute('aria-label','النوع');for(const [k,n] of GROUPS){const b=button('chip',n,'',()=>{kind=k;typed=i.value='';for(const x of tabs.children)x.setAttribute('aria-checked',String(x===b));fillPicks();list.scrollTop=0;});b.setAttribute('role','radio');b.setAttribute('aria-checked',String(k===kind));tabs.append(b);}
 const h=el('div','head-glass'),low=el('div','picks-low');h.append(app.bar(round('home','رجوع',()=>app.back()),el('h2','','بتتابع إيه؟'),el('span','round')),i,tabs);low.append(button('main','تمام','',()=>app.back()));s.replaceChildren(list,h,low);fillPicks();
}
function fillPicks(){
 const list=S.picks.querySelector('.scroll');if(!list||!mine)return;const q=plainWords(typed),fits=x=>!q||[x.name,x.en,x.country,x.land].some(n=>n&&plainWords(n).includes(q)),toggle=(box,id,b)=>{const on=!box.has(id);on?box.add(id):box.delete(id);b.setAttribute('aria-pressed',String(on));dirty=true;clearTimeout(toggle.t);save();};
 const league=l=>{const b=el('button','pick-of'),t=el('span'),n=el('strong','',l.name);b.type='button';t.append(n,el('small','',[l.live?'شغالة دلوقتي':'',l.count?games(l.count):l.next?`بتبدأ ${fmt(l.next,{day:'numeric',month:'long'})}`:'مفيش ماتشات الشهر ده'].filter(Boolean).join(' · ')));const c=el('i');c.innerHTML=icon('check');b.append(t,c);b.setAttribute('aria-pressed',String(mine.leagues.has(l.id)));b.onclick=()=>toggle(mine.leagues,l.id,b);return b;};
 const teamTile=t=>{const b=el('button','team-of'),n=el('strong','',t.name);b.type='button';n.dir='auto';const c=el('i');c.innerHTML=icon('check');b.append(crest(t),n,el('small','',t.land&&t.land!=='منتخب'?t.land:' '),c);b.setAttribute('aria-pressed',String(mine.teams.has(t.id)));b.onclick=()=>toggle(mine.teams,t.id,b);return b;};
 const nation=t=>t.land==='منتخب',chosen=x=>mine.teams.has(x.id)?0:1,at=new Map(order().map((id,k)=>[id,k])),near=x=>mine.leagues.has(x.league)?-1:at.get(x.league)??1e4,out=[];let leagues=menu.leagues.filter(l=>(q||l.group===kind)&&fits(l)),teams=menu.teams.filter(t=>(q||kind==='teams'&&!nation(t)||kind==='nations'&&nation(t))&&fits(t)).sort((a,b)=>chosen(a)-chosen(b)||near(a)-near(b));
 if(!q&&['teams','nations'].includes(kind))leagues=[];if(leagues.length){const g=el('div','pick-grid');g.append(...leagues.map(league));out.push(g);}if(teams.length){const g=el('div','team-grid');g.append(...teams.slice(0,240).map(teamTile));out.push(g);}
 if(!out.length)out.push(el('p','soft hint',menu.busy?'لسه بنجيب البطولات والفرق':'مفيش حاجة بالاسم ده'));if(menu.busy)out.push(el('p','soft hint small',`بنجيب مواعيد الشهر: ${num(menu.progress)}٪`));const top=list.scrollTop;list.replaceChildren(...out,el('div','dock-gap'));list.scrollTop=top;
}
let saving=0;const save=()=>{clearTimeout(saving);saving=setTimeout(keep,700);};
/** What was chosen is kept when the page is left, and a moment after each touch. */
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
export function sports(x){S=x.S;app=x;setInterval(look,60000);setTimeout(()=>ask('renew').then(on=>on&&plan()).catch(()=>{}),6000);setInterval(()=>{if(!document.hidden)ask('renew').catch(()=>{});},5*60000);}
