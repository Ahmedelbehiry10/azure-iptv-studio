/* The library of the person in the hand: the first page, the films, the shows, the channels, one title, and the way to add a subscription. */
import {lib,pic} from './library.js';
import {address,episodeName,server} from './catalog.js';
import {shell} from './shell.js';
import {watch} from './watch.js';
import {todayRail} from './sports.js';
import {saveKey,saves} from './downloads.js';
import {putAway} from './lists.js';
import {send} from './share.js';
import {tongue,say,joined} from './tongue.js';
import {onTv,tv} from './set.js';
import {deck} from './deck.js';
import {resumes} from './choices.js';
import {el,button,round,choice,sheet,closeSheet,note,icon,facts as pieces,opt} from './ui.js';
const WHY={refused:'رفض الخادم الاسم أو كلمة المرور',expired:'انتهت مدة هذا الاشتراك. جدده لدى مزود الخدمة',address:'هذا العنوان غير صحيح',list:'هذا الرابط ليس قائمة M3U',server:'استجابة الخادم غير مفهومة. راجع العنوان',line:'تعذر الوصول إلى الخادم. تحقق من الإنترنت والعنوان',keep:'تعذر حفظ الاشتراك على الهاتف'};
export const why=e=>WHY[e?.message]||WHY.line;
const count=n=>new Intl.NumberFormat(tongue.place).format(n),day=t=>new Intl.DateTimeFormat(tongue.place,{day:'numeric',month:'long',year:'numeric'}).format(t*1000),hour=t=>new Intl.DateTimeFormat(tongue.place,{hour:'numeric',minute:'2-digit'}).format(t*1000);
const calm=matchMedia('(prefers-reduced-motion:reduce)');
let S,app,title=null,titleTurn=0;
const arabic=s=>/[\u0600-\u06ff]/.test(s||''),episodes=n=>n===1?'حلقة جديدة':n===2?'حلقتان جديدتان':count(n)+(n<11?' حلقات جديدة':' حلقة جديدة');

/* ---- small parts ---- */
const star=r=>r?`★ ${r.toFixed(1)}`:'';
function art(r,w=300){
 if(onTv)w=w===300?210:w===480?340:w;
 const a=el('span','art'),src=pic(r.l,w),word=()=>a.prepend(el('b','',r.t));/* A television writes the name only where there is no picture. */if(!onTv||!src)word();
 if(src){const i=new Image();i.alt='';i.loading='lazy';i.decoding='async';i.onload=()=>a.classList.add('is-in');i.onerror=()=>{i.remove();if(onTv)word();};i.src=src;a.append(i);}return a;
}
/** The page of a title often has a larger picture than the list. It takes the place of the other only when it is larger. */
function sharper(stand,r,from){
 const src=pic(from,480),had=stand.querySelector('img');if(!src||from===r.l)return;const i=new Image();i.alt='';i.decoding='async';
 i.onload=async()=>{await had?.decode().catch(()=>{});if(!stand.isConnected||i.naturalHeight<=i.naturalWidth||had?.isConnected&&i.naturalWidth<=had.naturalWidth)return;had?.remove();stand.append(i);stand.classList.add('is-in');if(app.now()==='title'&&innerWidth<=innerHeight)app.poster(pic(from,720));};i.src=src;
}
/** The films of the row that one was chosen from: what the keys for the one before and the one after lead to. */
let row_=[];const beside=b=>{const c=b.parentNode?(b.parentNode.rows||[...b.parentNode.children].map(c=>c.row)).filter(r=>r?.k==='movie'):[],k=c.indexOf(b.row);row_=c.slice(Math.max(0,k-100),k+100);};
/** The same, for a page that has no elements. */
export const besideFrom=(rows,r)=>{const c=rows.filter(r=>r?.k==='movie'),k=c.indexOf(r);row_=c.slice(Math.max(0,k-100),k+100);};
export const besideOf=r=>row_.length>1&&row_.some(x=>x.i===r.i)?row_:null;
function card(r){
 const b=el('button','poster'),a=art(r);b.type='button';b.row=r;const s=lib.seen(r);if(r.r)a.append(el('em','',star(r.r)));if(s&&!s.done&&r.k==='movie'){const p=el('i','past-line');p.style.setProperty('--at',s.t/s.d*100+'%');a.append(p);}
 const n=el('strong','',r.t);n.dir='auto';b.append(a,n,el('small','',[r.y,r.h===2160?'4K':''].filter(Boolean).join(' ')||' '));b.onclick=()=>{beside(b);openTitle(r,a);};return b;
}
/** A film that was begun, as a wide picture with its line. */
function begun(s){
 const r=s.row,b=el('button','begun');b.type='button';b.row=r;const a=art(r,onTv?160:480),p=el('i','past-line');p.style.setProperty('--at',(s.done?0:s.t/s.d*100)+'%');a.append(p,Object.assign(el('span','go'),{innerHTML:icon('play')}));
 const left=Math.max(1,Math.round((s.d-s.t)/60)),n=el('strong','',r.t);n.dir='auto';b.append(a,n,el('small','',s.ep?`الموسم ${count(s.ep.s)}، الحلقة ${count(s.ep.e)}`:`متبقي ${count(left)} دقيقة`));if(decked())b.append(p);
 b.onclick=()=>{beside(b);resume(r);};let held;const drop=()=>clearTimeout(held);b.onpointerdown=()=>{held=setTimeout(()=>{sheet(r.t,box=>box.append(button('row','التفاصيل','',()=>{closeSheet();openTitle(r,a);}),button('row is-bad','إزالة من «متابعة»','',()=>{lib.unmark(r);closeSheet();paintHome();})));},520);};b.onpointerup=b.onpointercancel=b.onpointerleave=drop;b.oncontextmenu=e=>e.preventDefault();return b;
}
function channelFace(r){const b=el('button','chan-face');b.type='button';b.append(art(r,160),el('small','',r.t));b.onclick=()=>{app.go('live');tune(r);};return b;}
const sight=new IntersectionObserver(l=>{for(const e of l)if(e.isIntersecting){sight.unobserve(e.target);e.target.classList.remove('is-waiting');}},{rootMargin:'-40px'});
function rail(name,cards,more){const s=el('section','rail'),h=el('header');h.append(el('h2','',name));if(more)h.append(button('more','الكل','',more));const row=el('div','reel');row.append(...cards);cards.forEach((c,k)=>c.style.setProperty('--k',k));row.classList.add('is-waiting');sight.observe(row);s.append(h,row);return s;}
const ways=(...rows)=>{const w=el('div','ways');for(const [i,t,s,go] of rows){const b=el('button','way g');b.type='button';b.innerHTML=icon(i);const x=el('span','',t);x.append(el('small','',s));b.append(x);b.onclick=go;w.append(b);}return w;};
const top=()=>{const b=app.bar(app.logo(),el('span','ends'));b.lastChild.append(...(onTv?[]:[round('far','التحكم بالتلفاز',()=>app.go('remote'))]),round('find','ابحث',()=>app.go('find')),app.myFace());return b;};

/* ---- the first page ---- */
let lead=[],shown=0,turning=0,reading={},front=null;const stand=deck(),/** A television has the head of posters always, a phone with one of the eight colours. */decked=()=>onTv||!!document.documentElement.dataset.tone;
/** On a television the head of the first page tells of the card that is lit. */
export const headline=(r,card)=>{if(front&&app.now()==='home')front(r,card);};
export async function paintHome(){
 if(tv.home)return tv.home();const s=S.home;clearInterval(turning);
 if(!lib.now){const low=el('div','start');low.append(el('h1','','لا يوجد اشتراك بعد'),el('p','soft','ستظهر أفلامك ومسلسلاتك وقنواتك هنا بعد إضافته'),ways(...(onTv?[['phone','ربط الهاتف','لينقل اشتراكك وإعداداتك تلقائيا',()=>app.pair()]]:[]),['link','إضافة اشتراك','رابط، أو اسم وكلمة مرور',()=>app.go('join')],['seat','لدي دعوة سهرة','المشاهدة مع الأصدقاء',()=>app.go('empty')]));s.replaceChildren(top(),low,el('div','dock-gap'));app.poster('');return;}
 if(!lib.full){
  const low=el('div','start'),n=Object.values(reading).reduce((a,b)=>a+b,0);
  if(lib.failed)low.append(el('h1','','تعذر فتح المكتبة'),el('p','soft',why({message:lib.failed})),button('main','أعد المحاولة','',()=>refresh()));
  else low.append(el('h1','','جار تجهيز مكتبتك'),el('p','soft',n?`جرى تحميل ${count(n)} عنوان`:'تستغرق المرة الأولى بعض الوقت'),el('i','running'));
  s.replaceChildren(top(),low,el('div','dock-gap'));app.poster('');return;
 }
 const f=await lib.front();if(!lib.full)return;lead=f.lead;shown=Math.min(shown,Math.max(0,lead.length-1));
 const scroll=el('div','scroll'),hero=el('div','hero'),going=lib.going(),channels=lib.loved('live');scroll.append(hero);
 if(going.length)scroll.append(rail('تابع المشاهدة',going.map(begun)));
 if(channels.length)scroll.append(rail('قنواتك',channels.slice(0,20).map(channelFace),()=>{liveAsk={cat:'♥'};app.go('live');}));
 const followed=lib.followed();if(followed.length)scroll.append(rail('أعمال تتابعها',followed.slice(0,20).map(f=>{const c=card(f.row);if(f.news.length){c.querySelector('.art').append(el('i','news',count(f.news.length)));c.querySelector('small').textContent=episodes(f.news.length);}return c;})));
 const mine=[...lib.loved('movie'),...lib.loved('series')];if(mine.length)scroll.append(rail('قائمتك',mine.slice(0,20).map(card)));
 const games=el('div');scroll.append(games);todayRail().then(cards=>{if(cards)games.append(rail('مبارياتك',cards,()=>app.go('sports')));}).catch(()=>{});
 for(const x of f.shelves)scroll.append(rail(x.name,x.rows.map(card),()=>{asks[x.type]={cat:x.ask.cat||'',sort:x.ask.sort||'new'};app.go(x.type==='movie'?'movies':'series');}));
 scroll.append(el('div','dock-gap'));if(onTv){const stack=el('div','stack');stack.append(...[...scroll.children].filter(x=>x!==hero));scroll.append(stack);}const old=s.querySelector('.scroll')?.scrollTop||0;s.replaceChildren(...(onTv?[stand.glow,stand.box,hero]:decked()?[stand.glow]:[]),scroll,...(onTv?[]:[top()]));scroll.scrollTop=old;if(!onTv&&decked())hero.append(stand.box);
 const move=()=>{if(!onTv)document.documentElement.style.setProperty('--y',Math.min(900,scroll.scrollTop));s.classList.toggle('is-down',scroll.scrollTop>80);};scroll.onscroll=()=>requestAnimationFrame(move);move();
 if(!lead.length){hero.classList.add('is-empty');return;}
 const paint=(r=lead[shown])=>{
  const box=el('div','lead');const h=el('h1','',r.t);h.dir='auto';h.classList.toggle('is-long',r.t.length>22);
  const act=el('div','acts'),heart=round('heart','في قائمتك',()=>{heart.setAttribute('aria-pressed',String(lib.love(r)));note(lib.loves(r)?'أضيف إلى قائمتك':'أزيل من قائمتك');});heart.setAttribute('aria-pressed',String(lib.loves(r)));
  act.append(button('main',r.k==='movie'?lib.seen(r)&&!lib.seen(r).done?'متابعة':'تشغيل':'فتح المسلسل','',()=>r.k==='movie'?resume(r):openTitle(r)),heart,round('info','التفاصيل',()=>openTitle(r)));
  const dots=el('div','dots');lead.forEach((_,k)=>dots.append(Object.assign(el('i'),{className:k===shown?'is-on':''})));
  const kick=pieces(el('p','soft kick'),[r.k==='movie'?'فيلم':'مسلسل',r.y,star(r.r)]),told=el('p','told');told.dir='auto';box.append(h,kick,...(onTv?[told]:[]),act,dots);if(onTv||!decked())hero.replaceChildren(box);else{hero.querySelector('.lead')?.remove();hero.append(box);stand.show([0,1,2].map(d=>lead[(shown+d)%lead.length]).filter((x,k,all)=>x&&all.indexOf(x)===k));stand.light(r);}if(!onTv&&!decked()&&app.now()==='home')app.poster(pic(r.l,720));
  if(onTv){
   // What stands behind the poster is what comes next in its row.
   stand.show([r,...behind.filter(x=>x!==r&&x.l&&x.k!=='live')].slice(0,3));clearTimeout(telling);telling=setTimeout(async()=>{stand.light(r);const a=await known(r);if(!a||!box.isConnected)return;told.textContent=a.plot||'';pieces(kick,[star(r.r||a.rating||0),r.y||a.year,a.minutes?`${count(a.minutes)} دقيقة`:'',...(a.genre||[]).slice(0,2)]);},300);}
 };
 let telling=0,coming=0;var behind=lead;front=(r,card)=>{clearTimeout(coming);if(r.k!=='live'&&hero.of!==r)coming=setTimeout(()=>{hero.of=r;if(card?.parentNode){behind=[];for(let c=card.nextElementSibling;c&&behind.length<2;c=c.nextElementSibling)if(c.row)behind.push(c.row);for(let c=card.parentNode.firstElementChild;c&&c!==card&&behind.length<2;c=c.nextElementSibling)if(c.row)behind.push(c.row);}paint(r);},onTv?230:130);};const step=d=>{shown=(shown+d+lead.length)%lead.length;paint();};paint();
 const start=()=>{clearInterval(turning);turning=setInterval(()=>{if(!onTv&&app.now()==='home'&&!document.hidden&&scroll.scrollTop<60&&!document.querySelector('.back')&&!calm.matches)step(1);},9000);};start();
 let x=null,y=0;hero.onpointerdown=e=>{x=e.clientX;y=e.clientY;};hero.onpointerup=e=>{if(x!==null&&Math.abs(e.clientX-x)>50&&Math.abs(e.clientX-x)>Math.abs(e.clientY-y)*1.5){step(e.clientX>x?1:-1);start();}x=null;};hero.onpointercancel=()=>{x=null;};
}
export const showLead=()=>{if(decked())return app.poster('');if(lib.full&&lead[shown])app.poster(pic(lead[shown].l,720));else app.poster('');};

/** What the server tells of a title, asked once while the light goes over the cards. */
const facts_=new Map(),held_=new Map();/* Servers answer this slowly, and the light may go over thirty cards meanwhile: one question at a time, the last card first, and those that were passed long ago are not asked for. */
const asked_=[];let asking_=0;
function ask_(){while(asking_<2&&asked_.length){const go=asked_.pop();while(asked_.length>3){const old=asked_.shift();facts_.delete(old.k);old.ok(null);}asking_++;lib.about(go.r).then(a=>{held_.set(go.k,a);go.ok(a);},()=>{facts_.delete(go.k);go.ok(null);}).finally(()=>{asking_--;ask_();});}}
export function known(r){const k=lib.key(r);if(!facts_.has(k)){if(facts_.size>80){facts_.clear();held_.clear();}facts_.set(k,new Promise(ok=>{asked_.push({r,k,ok});}));ask_();}return facts_.get(k);}
/* ---- films and shows ---- */
const asks={movie:{cat:'',sort:'new'},series:{cat:'',sort:'new'}},NAMES={movie:'الأفلام',series:'المسلسلات'};
const SORTS=[['new','الأحدث'],['best','التقييم'],['name','الاسم']];
/** The shelves of the seller, in a line, and all of them with a search in a sheet. */
const catSheet=(all,now,go)=>sheet('الأقسام',box=>{const i=el('input','seek');i.type='search';i.placeholder='ابحث عن قسم';i.setAttribute('aria-label','ابحث عن قسم');const l=el('div','cats');const fill=()=>{const q=i.value.trim().toLowerCase();l.replaceChildren(...all.filter(c=>!q||c.name.toLowerCase().includes(q)).slice(0,300).map(c=>{const b=el('button','row');b.type='button';const n=el('span','',c.id&&c.id!=='♥'?c.name:say(c.name));n.dir='auto';b.append(n);if(c.n)b.append(el('small','',count(c.n)));b.setAttribute('aria-current',String(c.id===now));b.onclick=()=>{closeSheet();go(c.id);};return b;}));};i.oninput=fill;fill();box.append(i,l);});
function chips(cats,now,go,first=[['','الكل']]){
 const box=el('div','chips'),all=[...first.map(([id,name])=>({id,name})),...cats];box.setAttribute('role','radiogroup');box.setAttribute('aria-label','الأقسام');
 const chip=c=>{const b=button('chip',c.id&&c.id!=='♥'?c.name:say(c.name),'',()=>go(c.id));b.dir='auto';b.setAttribute('role','radio');b.setAttribute('aria-checked',String(c.id===now));return b;};
 if(cats.length>8){const b=button('chip is-all','كل الأقسام','list',()=>catSheet(all,now,go));box.append(b);}
 const near=all.slice(0,40);if(now&&!near.some(c=>c.id===now)){const c=all.find(c=>c.id===now);if(c)near.splice(1,0,c);}box.append(...near.map(chip));requestAnimationFrame(()=>box.querySelector('[aria-checked=true]')?.scrollIntoView({block:'nearest',inline:'center'}));return box;
}
/** Brings more of a long list when its end comes near. */
function endless(scroll,into,load,make){
 let from=0,total=Infinity,busy=false;const end=el('i','end');into.after(end);
 const more=async()=>{if(busy||from>=total||!end.isConnected)return;busy=true;const r=await load(from);if(!end.isConnected)return;total=r.total;from+=r.rows.length;if(!r.rows.length)total=from;into.append(...r.rows.map(make));busy=false;if(from<total&&end.getBoundingClientRect().top<scroll.getBoundingClientRect().bottom+900)more();};
 new IntersectionObserver(([e])=>{if(e.isIntersecting)more();},{root:scroll,rootMargin:'900px'}).observe(end);return more();
}
/** The wall of a television: however long the list is, only the rows near the eye are in the page. The rows are of one height (tv.css), and whole() in tv.js goes by them. */
const COLS=8,PITCH=174;
async function wall(scroll,grid,load,make){
 const rows=grid.rows=[],held=new Map();let total=Infinity,busy=null,due=0;
 const more=()=>busy||=load(rows.length).then(r=>{total=r.rows.length?r.total:rows.length;rows.push(...r.rows);busy=null;if(!grid.isConnected)return;grid.style.height=Math.ceil(rows.length/COLS)*PITCH+'px';draw();});
 const line=n=>{const l=document.createDocumentFragment(),mine=[];for(let k=n*COLS;k<Math.min(rows.length,(n+1)*COLS);k++){const c=make(rows[k]),i=c.querySelector('img');if(i)i.loading='eager';c.at=n;c.col=k%COLS;c.style.top=6+n*PITCH+'px';c.style.insetInlineStart=14+k%COLS*105+'px';mine.push(c);l.append(c);}held.set(n,mine);grid.append(l);};
 // What the eye sees is made at once. The rows around it are made one by one while there is nothing else to do, so that no key waits for them.
 const draw=()=>{
  clearTimeout(due);if(!grid.isConnected)return;const at=Math.round(scroll.scrollTop/PITCH),end=Math.ceil(rows.length/COLS),has=n=>n<0||n>=end||held.has(n)&&(held.get(n).length===COLS||n<end-1||held.get(n).length===(rows.length-1)%COLS+1);
  const put=n=>{for(const c of held.get(n)||[])c.remove();line(n);};for(const n of [at,at+1,at+2,at-1])if(!has(n))put(n);
  if(rows.length<total&&rows.length<(at+18)*COLS)void more();
  const next=[3,4,-2,5].map(d=>at+d).find(n=>!has(n));
  if(next!==undefined)due=setTimeout(()=>{if(!grid.isConnected)return;if(!has(next))put(next);draw();},90);
  else for(const [n,mine] of [...held])if((n<at-3||n>at+6)&&!mine.includes(document.activeElement)){for(const c of mine)c.remove();held.delete(n);}
 };
 grid.pitch=PITCH;
 /** The card beside another one. The places are known, so nothing is measured. */
 grid.beside=(c,down,on)=>{const n=c.at+down,col=c.col+on;if(n<0||n*COLS>=rows.length)return null;if(col<0||col>=COLS)return c;if(!held.has(n))line(n);const l=held.get(n);return l[col]||(down?l.at(-1):c);};
 scroll.addEventListener('scroll',draw,{passive:true});grid.draw=draw;await more();
}
const empty=s=>{const low=el('div','start');low.append(el('h1','',lib.now?'لا يوجد شيء هنا بعد':'أضف اشتراكك أولا'),el('p','soft',lib.now?lib.busy?'جار تحميل المكتبة':'لا يتضمن اشتراكك هذا القسم':'وسيظهر محتواه هنا'),...(lib.now?[]:[button('main','إضافة اشتراك','',()=>app.go('join'))]));s.replaceChildren(top(),low,el('div','dock-gap'));app.poster('');};
const sortSheet=type=>sheet('الترتيب',box=>box.append(choice('الترتيب حسب',SORTS,asks[type].sort,v=>{asks[type].sort=v;closeSheet();paintShelf(type);})));
export async function paintShelf(type){
 if(tv.shelf)return tv.shelf(type);
 const s=S[type==='movie'?'movies':'series'],ask=asks[type];if(!lib.sizes[type])return empty(s);
 const cats=await lib.cats(type);if(ask.cat&&!cats.some(c=>c.id===ask.cat))ask.cat='';
 const head=app.bar(el('h1','',NAMES[type]),el('span','ends'));head.lastChild.append(round('sort','الترتيب',()=>sortSheet(type)),...(onTv?[]:[round('find','ابحث',()=>app.go('find'))]));
 const scroll=el('div','scroll'),grid=el('div','grid');scroll.append(grid);
 s.replaceChildren(scroll,(()=>{const h=el('div','head-glass');h.append(head,chips(cats,ask.cat,id=>{ask.cat=id;paintShelf(type);}));return h;})());
 if(onTv)return wall(scroll,grid,from=>lib.list(type,{...ask,from,n:120}),card);
 await endless(scroll,grid,from=>lib.list(type,{...ask,from,n:60}),card);scroll.append(el('div','dock-gap'));
}

/* ---- the channels ---- */
let liveAsk={cat:''},order=[];
const eye=new IntersectionObserver(list=>{for(const e of list){if(e.isIntersecting)e.target.wait=setTimeout(()=>{eye.unobserve(e.target);e.target.guide?.();},260);else clearTimeout(e.target.wait);}});
function onAir(p){const now=Date.now()/1000,cur=p.find(x=>x.a<=now&&x.b>now);return {cur,next:p.find(x=>x.a>now),at:cur?(now-cur.a)/(cur.b-cur.a)*100:0};}
function chanRow(r){
 const w=el('div','chan'),b=el('button','chan-go'),t=el('span','chan-text'),n=el('strong','',r.t),p=el('small','','');b.type='button';n.dir='auto';p.dir='auto';t.append(n,p);b.append(art(r,160),t);w.dataset.i=r.i;w.classList.toggle('is-on',watch.row?.i===r.i&&watch.row?.k==='live');b.onclick=()=>onTv&&watch.row?.i===r.i&&watch.live?watch.full():tune(r);b.row=r;
 const h=button('love','في قنواتك','heart',()=>{h.setAttribute('aria-pressed',String(lib.love(r)));});h.setAttribute('aria-pressed',String(lib.loves(r)));let held;const drop=()=>clearTimeout(held);b.onpointerdown=()=>{held=setTimeout(()=>sheet(r.t,box=>box.append(button('row','إرسال رابط القناة','',()=>{closeSheet();void send(r);}))),520);};b.onpointerup=b.onpointercancel=b.onpointerleave=drop;b.oncontextmenu=e=>e.preventDefault();w.append(b,h);
 w.guide=async()=>{const {cur,at}=onAir(await lib.guide(r.i));if(cur){p.textContent=cur.t;w.style.setProperty('--at',at+'%');w.classList.add('has-guide');}};if(lib.now.kind==='xtream')eye.observe(w);return w;
}
/** Plays a channel in the screen over the list. A phone on its side has room for the film only. */
export async function tune(r){
 lib.last({i:r.i,acc:lib.now.id});for(const x of S.live.querySelectorAll('.chan'))x.classList.toggle('is-on',x.dataset.i===r.i);
 watch.tune(r,{step:d=>{const k=order.findIndex(x=>x.i===watch.row?.i);if(order.length>1)tune(order[(k+d+order.length)%order.length]);}});paintStage();if(watch.row&&innerHeight<=520&&innerWidth>innerHeight&&app.now()!=='watch')app.go('watch');
}
/** The channel with this number in the list that is open. */
export function number(n){const r=order[n-1];if(!r)return false;void tune(r);return true;}
export const channels=()=>order.slice(0,400).map(r=>({i:r.i,t:r.t,l:r.l||''}));
export const showLiveOf=cat=>{liveAsk={cat};if(app.now()==='live')void paintLive();else app.go('live');};
/** Opens the sheet with all the shelves of a page. */
export const openShelf=async k=>{if(!tv.home)return S[k].querySelector('.chip.is-all')?.click();if(k==='live')return catSheet([{id:'',name:say('الكل')},...await lib.cats('live')],liveAsk.cat,cat=>showLiveOf(cat));const type=k==='movies'?'movie':'series';catSheet([{id:'',name:say('الكل')},...await lib.cats(type)],asks[type].cat,cat=>{asks[type].cat=cat;paintShelf(type);});};
export const tuneTo=i=>{const r=order.find(r=>r.i===i);if(r){void tune(r);tv.reach?.(i);}return !!r;};
async function paintStage(){
 if(tv.stage)return tv.stage();
 const box=S.live.querySelector('.tv');if(!box)return;const r=watch.row?.k==='live'?watch.row:null;S.live.classList.toggle('has-tv',!!r);if(!r)return watch.place();
 const said=box.querySelector('.tv-said'),n=el('strong','',r.t),p=el('small');n.dir='auto';said.replaceChildren(n,p);watch.place();const {cur,next}=onAir(await lib.guide(r.i));if(watch.row?.i!==r.i)return;p.textContent=[cur&&`الآن: ${cur.t}`,next&&`${hour(next.a)}: ${next.t}`].filter(Boolean).join('\n');
}
export async function paintLive(){
 if(tv.live)return tv.live();const s=S.live;if(!lib.sizes.live)return empty(s);
 const cats=await lib.cats('live'),mine=lib.loved('live');if(liveAsk.cat==='♥'&&!mine.length||liveAsk.cat&&liveAsk.cat!=='♥'&&!cats.some(c=>c.id===liveAsk.cat))liveAsk.cat='';
 const head=app.bar(el('h1','','القنوات'),el('span','ends'));if(!onTv)head.lastChild.append(round('find','ابحث',()=>app.go('find')));
 const box=el('div','tv');box.dataset.say=say('اختر قناة');const hole=el('button','tv-hole');hole.type='button';hole.setAttribute('aria-label','ملء الشاشة');hole.onclick=()=>watch.full();hole.innerHTML='<i class="spin"></i>'+icon('full');const line=el('div','tv-line');line.append(el('span','tv-said'),round('close','إغلاق القناة',()=>{watch.stop();paintStage();for(const x of s.querySelectorAll('.chan.is-on'))x.classList.remove('is-on');},''));box.append(hole,line);
 const scroll=el('div','scroll'),list=el('div','chans'),side=el('div','side');scroll.append(list);side.append(head,box,chips(cats,liveAsk.cat,id=>{liveAsk.cat=id;paintLive();},[['','الكل'],...(mine.length?[['♥','قنواتك']]:[])]));s.replaceChildren(side,scroll);
 order=[];await endless(scroll,list,async from=>{const r=liveAsk.cat==='♥'?{total:mine.length,rows:from?[]:mine}:await lib.list('live',{cat:liveAsk.cat,from,n:60});order.push(...r.rows);return r;},chanRow);scroll.append(el('div','dock-gap'));paintStage();
}

/* ---- the search ---- */
let finding=0,asked='';
export function paintFind(fresh){
 if(tv.find)return tv.find(fresh);
 const s=S.find,f=el('form','find-line'),i=el('input','seek'),out=el('div','scroll');i.type='search';i.placeholder='فيلم أو مسلسل أو قناة';i.setAttribute('aria-label','ابحث');i.enterKeyHint='search';i.value=asked;f.onsubmit=e=>{e.preventDefault();i.blur();};
 const look=async()=>{
  const mine=++finding;asked=i.value;const q=asked.trim();if(q.length<2){out.replaceChildren(el('p','soft hint',lib.full?`ابحث في ${count(lib.sizes.movie+lib.sizes.series+lib.sizes.live)} عنوان`:'أضف اشتراكك أولا'));if(!lib.full)return;
   // Before a word is written, the page already has something to choose from.
   const best=await Promise.all([['movie','الأفلام الأعلى تقييما'],['series','المسلسلات الأعلى تقييما']].map(async([k,n])=>[n,(await lib.list(k,{sort:'best',from:0,n:18}).catch(()=>null))?.rows||[]]));if(mine!==finding)return;
   const loved=lib.loved('live');if(loved.length)out.append(rail('قنواتك',loved.slice(0,20).map(channelFace)));for(const [n,rows] of best)if(rows.length)out.append(rail(n,rows.map(card)));return;}
  const r=await lib.find(q);if(mine!==finding)return;out.replaceChildren();out.scrollTop=0;
  if(!r.movie.total&&!r.series.total&&!r.live.total){out.append(el('p','soft hint','لا نتائج بهذا الاسم. جرب كلمة واحدة أو الاسم بالإنجليزية'));return;}
  if(r.live.total){const row=el('div','reel');row.append(...r.live.rows.map(channelFace));const x=el('section','rail');x.append(el('header'),row);x.firstChild.append(el('h2','','قنوات'));out.append(x);}
  for(const [k,n] of [['movie','أفلام'],['series','مسلسلات']])if(r[k].total){const h=el('header','found');h.append(el('h2','',n),el('small','soft',count(r[k].total)));const g=el('div','grid');g.append(...r[k].rows.map(card));out.append(h,g);if(r[k].total>r[k].rows.length)out.append(button('row more-row','عرض الباقي','',e=>{e.target.remove();lib.list(k,{text:q,from:r[k].rows.length,n:200}).then(m=>g.append(...m.rows.map(card)));}));}
 };
 let t;i.oninput=()=>{clearTimeout(t);t=setTimeout(look,160);};f.append(round('home','رجوع',()=>app.back()),i);s.replaceChildren(f,out);look();setTimeout(()=>{if(!asked)i.focus();},350);
}

/* ---- one title ---- */
const resumeAt=s=>resumes()&&s&&!s.done&&s.t>30?s.t:0;
function flat(seasons){return seasons.flatMap(x=>x.list);}
/** Goes on from where the person stopped. A show opens its next episode. */
export async function resume(r){
 if(r.k==='movie')return watch.open(r,{at:resumeAt(lib.seen(r))});
 note('جار فتح الحلقة');const a=await lib.about(r).catch(()=>null);if(!a?.seasons.length)return openTitle(r);playShow(r,a.seasons);
}
function playShow(r,seasons,ep){
 const all=flat(seasons),s=lib.seen(r);let k=ep?all.findIndex(x=>x.i===ep.i):s?.ep?all.findIndex(x=>x.i===s.ep.i):0,at=0;if(k<0)k=0;
 if(s?.ep&&all[k].i===s.ep.i){if(s.done&&!ep)k=Math.min(k+1,all.length-1);else at=resumeAt(s);}
 watch.open(r,{ep:all[k],eps:all,at});
}
/** One episode by its numbers. Says what is missing when it cannot be told. */
export async function playPart(r,season,number){
 const a=await lib.about(r).catch(()=>null),all=flat(a?.seasons||[]);if(!all.length)return {ok:false,error:'The episodes could not be read.'};const fit=all.filter(x=>(!season||x.s===season)&&(!number||x.e===number)),many=[...new Set(fit.map(x=>x.s))];
 if(!fit.length)return {ok:false,error:'That episode is not in the library.',seasons:a.seasons.map(s=>s.n).slice(0,20)};if(!season&&many.length>1)return {ok:false,choice_needed:'More than one season has this episode.',seasons:many};playShow(r,a.seasons,fit[0]);return {ok:true,playing:r.t,season:fit[0].s,episode:fit[0].e};
}
export const openNow=()=>title?.r||null;
export function openTitle(r,from){
 title={r,a:null};const go=()=>{paintTitle();app.go('title');app.poster(pic(r.l,720));};
 if(!from||onTv||!document.startViewTransition||calm.matches)return go();
 // The picture that was pressed grows into the picture of the page.
 from.style.viewTransitionName='film';document.body.classList.add('is-morphing');
 const t=document.startViewTransition(()=>{from.style.viewTransitionName='';document.querySelector('#film').style.viewTransitionName='film';go();});
 t.finished.finally(()=>{document.querySelector('#film').style.viewTransitionName='';document.body.classList.remove('is-morphing');});t.ready.catch(()=>{});
}
/** The page of a title for a television: what is known of it, which grows while it is open, and what can be done with it. The drawing is made in screens.js. */
async function titleOnTv(fresh){
 const t=title,{r}=t;if(!fresh&&t.x)return tv.title(t.x);const mine=++titleTurn,here=()=>mine===titleTurn&&title===t,more=t.more??={},year=()=>r.y||x.a?.year;const had=held_.get(lib.key(r));if(!t.a&&had)t.a=had;
 const x=t.x={r,a:t.a,more,season:0,fresh:true,copies:[],news:new Set((lib.followed().find(f=>f.row.i===r.i)?.news||[]).map(x=>x.id)),
  story(){const s=more.story,own=x.a?.plot||'';return s&&(!own||arabic(s.plot)&&(!arabic(own)||s.plot.length>own.length*1.2))?s.plot:own||more.plot||'';},
  play(){if(r.k==='movie')watch.open({...r,e:x.a?.ext||r.e},{at:resumeAt(lib.seen(r))});else if(x.a?.seasons.length)playShow(r,x.a.seasons);else note('جار تحميل الحلقات');},
  episode:e=>playShow(r,x.a.seasons,e),follow(){if(!x.a?.seasons.length)return note('جار تحميل الحلقات');note(lib.follow(r,x.a.seasons)?'سنخبرك عند صدور حلقة جديدة':'توقفت متابعة المسلسل');tv.title(x);},evening:()=>app.evening(r,()=>x.play()),person,retry(){t.a=x.a=null;void titleOnTv(true);},
  copySheet:()=>sheet('اختر النسخة',box=>{for(const c of x.copies){const b=el('button','row');b.type='button';const w=el('span'),n=el('strong','',joined([c.h?c.h===2160?'4K':c.h+'p':'',c.dub])||'نسخة'),m=el('small','',c.raw);m.dir='auto';w.append(n,m);b.append(w);b.setAttribute('aria-current',String(c.i===r.i));b.onclick=()=>{closeSheet();watch.open(c,{at:resumeAt(lib.seen(c))||resumeAt(lib.seen(r))});};box.append(b);}})};
 tv.title(x);if(r.k==='movie')lib.copies('movie',r.i).then(c=>{x.copies=c;if(here()&&c.length>1)tv.title(x);}).catch(()=>{});
 /* What the open internet knows of it. A server that is slow or silent does not hold this up. */
 const learn=async()=>{if(more.asked||!here())return;more.asked=true;const k=await import('./knowing.js').catch(()=>null);if(!k){more.asked=false;return;}if(!here())return;
  k.know({title:r.t,year:year(),type:r.k},x.a?.cast||[],n=>{const {faces,...rest}=n;for(const [k,v] of Object.entries(rest))if(Array.isArray(v)?v.length:v)more[k]=v;if(faces)more.faces={...more.faces,...faces};if(here())tv.title(x);});
  if(r.k==='series')k.episodeScores(r.t,year()).then(e=>{if(Object.keys(e).length){more.episodes=e;if(here())tv.title(x);}});};
 const late=setTimeout(()=>void learn(),1200);
 if(!x.a){try{x.a=await lib.about(r);}catch(e){x.a={failed:e.message,seasons:[],cast:[],genre:[]};}clearTimeout(late);t.a=x.a;facts_.set(lib.key(r),Promise.resolve(x.a));held_.set(lib.key(r),x.a);if(!here())return;}
 clearTimeout(late);const last=lib.seen(r)?.ep?.s;x.season=x.a.seasons?.some(s=>s.n===last)?last:x.a.seasons?.[0]?.n||0;tv.title(x);void learn();
 if(r.k==='series'&&lib.follows(r)&&x.a.seasons.length)lib.look(r,x.a.seasons).catch(()=>{});
}
export async function paintTitle(fresh=true){
 if(tv.title)return titleOnTv(fresh);
 const {r}=title,mine=fresh?++titleTurn:titleTurn,s=S.title;let {a}=title,season=title.season;
 const scroll=el('div','scroll'),body=el('div','about'),h=el('h1','',r.t),facts=el('p','soft facts-line'),act=el('div','acts'),plot=el('p','plot is-waiting'),rest=el('div','rest'),scores=el('div','scores'),credit=button('credit','','',()=>{const u=title.more?.story?.url;if(u)shell.web(u);}),seen=()=>lib.seen(r);h.dir='auto';h.classList.toggle('is-long',r.t.length>22);
 const main=button('main','','',()=>{if(r.k==='movie')watch.open({...r,e:title.a?.ext||r.e},{at:resumeAt(seen())});else if(title.a?.seasons.length)playShow(r,title.a.seasons);else note('جار تحميل الحلقات');});
 const word=()=>{const x=seen();main.textContent=app.hosting?'عرض في السهرة':r.k==='movie'?resumeAt(x)?`متابعة من ${watch.clock(x.t)}`:'تشغيل الفيلم':x?.ep?x.done?'الحلقة التالية':`متابعة الحلقة ${count(x.ep.e)}`:'بدء المشاهدة';};
 const heart=round('heart','في قائمتك',()=>{const on=lib.love(r);heart.setAttribute('aria-pressed',String(on));note(on?'أضيف إلى قائمتك':'أزيل من قائمتك');});heart.setAttribute('aria-pressed',String(lib.loves(r)));act.append(main,heart);if(r.k==='movie'&&!app.hosting&&!onTv)act.append(saveKey(r));act.append(round('list',app.hosting?'إضافة إلى التالي أو إلى قائمة':'إضافة إلى قائمة',()=>putAway(r)));if(!onTv)act.append(round('share','إرسال الرابط',()=>send(r)));word();
 if(r.k==='series'){const bell=round('bell','متابعة المسلسل',()=>{if(!title.a?.seasons.length)return note('جار تحميل الحلقات');const on=lib.follow(r,title.a.seasons);bell.setAttribute('aria-pressed',String(on));note(on?'سنخبرك عند صدور حلقة جديدة':'توقفت متابعة المسلسل');});bell.setAttribute('aria-pressed',String(lib.follows(r)));act.append(bell);}
 if(!app.hosting)act.append(round('seat','المشاهدة مع الأصدقاء',()=>app.evening(r,()=>main.onclick())));
 if(r.k==='movie'){if(resumeAt(seen()))act.append(round('again','من البداية',()=>watch.open(r,{at:0})));
  lib.copies('movie',r.i).then(c=>{if(mine!==titleTurn||c.length<2||!act.isConnected)return;act.append(round('copies','النسخ',()=>sheet('اختر النسخة',box=>{for(const x of c){const b=el('button','row');b.type='button';const t=el('span'),n=el('strong','',joined([x.h?x.h===2160?'4K':x.h+'p':'',x.dub])||'نسخة');const m=el('small','',x.raw);m.dir='auto';t.append(n,m);b.append(t);b.setAttribute('aria-current',String(x.i===r.i));b.onclick=()=>{closeSheet();watch.open(x,{at:resumeAt(lib.seen(x))||resumeAt(seen())});};box.append(b);}})));});}
 const stand=art(r,480);stand.classList.add('stand');s.classList.toggle('is-upright',!a?.wide);body.append(h,facts,scores,act,plot,credit,rest);scroll.append(el('div','peek'),stand,body);const kept=fresh?0:s.querySelector('.scroll')?.scrollTop||0;const shine=onTv?deck():null;shine?.light(r);s.replaceChildren(...(shine?[shine.glow]:[]),scroll,app.bar(round('home','رجوع',()=>app.back()),el('span')));
 const move=()=>{if(!onTv)document.documentElement.style.setProperty('--y',Math.min(900,scroll.scrollTop));s.classList.toggle('is-down',scroll.scrollTop>80);};scroll.onscroll=()=>requestAnimationFrame(move);scroll.scrollTop=kept;move();
 const tell=()=>{pieces(facts,[r.y||a?.year,star(r.r||a?.rating||0),a?.minutes?`${count(a.minutes)} دقيقة`:'',r.k==='series'&&a?.seasons.length>1?`${count(a.seasons.length)} مواسم`:'',...(a?.genre||(r.g?[r.g.split(/[,،/]/)[0].trim()]:[])).slice(0,2)]);};tell();
 if(!a){try{a=await lib.about(r);}catch(e){a={failed:e.message,seasons:[],cast:[],genre:[]};}if(mine!==titleTurn)return;title.a=a;}
 tell();sharper(stand,r,a.art);s.classList.toggle('is-upright',!a.wide);plot.classList.remove('is-waiting');plot.dir='auto';const more=title.more??={},faces=el('div','faces'),head=el('h2','','التمثيل');faces.setAttribute('role','list');
 /** The longest story in the language of the app. The one of the seller stays until a better one comes. */
 const story=()=>{const s=more.story,own=a.plot||'',better=s&&(!own||arabic(s.plot)&&(!arabic(own)||s.plot.length>own.length*1.2)),text=better?s.plot:own||more.plot||'';plot.textContent=text||(a.failed&&r.k==='series'?why({message:a.failed}):'');plot.hidden=!plot.textContent;credit.textContent=better?['من '+s.credit.split(' ·')[0].replace('Wikipedia','ويكيبيديا'),s.translated?'ترجمة آلية':''].filter(Boolean).map(x=>say(x)).join(tongue.now==='ar'?'، ':', '):'';};
 const rated=()=>{const all=[...(more.scores||[]).map(s=>[s.name.split(' · ')[0],s.rating.toFixed(1)]),...(more.tomato?[['Rotten Tomatoes',more.tomato.display]]:[])];scores.replaceChildren(...all.map(([n,v],k)=>{const c=el('span','score');c.innerHTML=icon('star');c.append(el('b','',v),el('span','',n));c.style.setProperty('--k',k);return c;}));};
 const actors=()=>{const names=a.cast.length?a.cast:more.cast||[];head.hidden=faces.hidden=!names.length;faces.replaceChildren(...names.slice(0,16).map(n=>{const b=el('button','actor');b.type='button';const s=el('strong','',more.names?.[n]||n);s.dir='auto';b.append(face(more.names?.[n]||n,more.faces?.[n]),s);b.onclick=()=>person(more.names?.[n]||n,more.faces?.[n]);return b;}));};
 story();rated();plot.onclick=()=>plot.classList.toggle('is-open');
 // A wide screen shows the wide picture of the film.
 if(innerWidth>innerHeight&&a.wide&&app.now()==='title')app.poster(pic(a.wide,1280));
 if(r.k==='series'){
  if(!a.seasons.length)rest.append(el('p','soft','لم تصل حلقات من الخادم'),button('row','أعد المحاولة','',()=>{title.a=null;paintTitle();}));
  else{
   const news=new Set((lib.followed().find(f=>f.row.i===r.i)?.news||[]).map(x=>x.id)),last=seen()?.ep?.s;season=title.season??=a.seasons.some(x=>x.n===last)?last:a.seasons[0].n;const list=el('div','eps'),line=el('div','chips');
   const draw=()=>{const eps=seen()?.eps||{},now=seen()?.ep?.i;list.replaceChildren(...a.seasons.find(x=>x.n===title.season).list.map(x=>{
    const b=el('button','ep');b.type='button';const p=eps[x.i]||0,t=el('span'),name=episodeName(x,r.n),n=el('strong','',`الحلقة ${count(x.e)}`),m=el('small','',joined([name,x.m?`${count(x.m)} د`:'']));m.dir='auto';const mark=more.episodes?.[x.s+':'+x.e];if(mark)n.append(el('em','','★ '+mark.toFixed(1)));if(news.has(x.i))n.append(el('i','fresh','جديدة'));t.append(n,m);const a=art({l:x.l||r.l,t:String(x.e)},240);if(p){const l=el('i','past-line');l.style.setProperty('--at',p*100+'%');a.append(l);}a.append(Object.assign(el('span','go'),{innerHTML:icon(p===1?'check':'play')}));b.append(a,t);b.classList.toggle('is-now',x.i===now);b.classList.toggle('is-done',p===1);b.onclick=()=>playShow(r,title.a.seasons,x);const box=el('div','ep-box');if(onTv){/* From the sofa a card is one step. What else can be done with it opens when OK is held. */b.onpointerdown=e=>{if(!e.isTrusted)sheet(name||`الحلقة ${count(x.e)}`,s=>{const k=saveKey(r,x,'');s.append(button('main','تشغيل','',()=>{closeSheet();b.click();}),button('row',k.getAttribute('aria-label'),'down',()=>{closeSheet();k.click();}),button('row','إضافة الحلقة إلى قائمة','list',()=>{closeSheet();setTimeout(()=>putAway(r,x),320);}));});};box.append(b);return box;}
    box.append(b,saveKey(r,x,'ep-more'),round('list','إضافة الحلقة إلى قائمة أو إرسالها',()=>putAway(r,x,()=>send(r,x)),'ep-more'));return box;}));};
   if(a.seasons.length>1)for(const x of a.seasons){const c=button('chip',`الموسم ${count(x.n)}`,'',()=>{title.season=x.n;for(const y of line.children)y.setAttribute('aria-checked',String(y===c));draw();});c.setAttribute('role','radio');c.setAttribute('aria-checked',String(x.n===season));line.append(c);}
   rest.append(el('h2','',a.seasons.length>1?'المواسم':'الحلقات'),...(a.seasons.length>1?[line]:[]),...(onTv?[el('p','soft hold-word','اضغط مطولا على الحلقة لإضافتها إلى قائمة')]:[]),list);draw();more.redraw=draw;
  }
 }
 rest.append(head,faces);actors();
 if(a.director){const c=el('p','cast',a.director);c.dir='auto';rest.append(el('h2','','الإخراج'),c);}
 if(more.asked)return;more.asked=true;const year=r.y||a.year,mineNow=()=>title?.more===more&&mine===titleTurn;
 // Asked for only when the page of a title is open. Without the internet the page stays as the seller gave it.
 const k=await import('./knowing.js').catch(()=>null);if(!k||!mineNow())return;
 k.know({title:r.t,year,type:r.k},a.cast,x=>{const {faces,...rest}=x;Object.assign(more,rest);if(faces)more.faces={...more.faces,...faces};if(!mineNow())return;if(x.faces||x.cast||x.names)actors();if(x.scores||x.tomato)rated();if(x.story||x.plot)story();});
 if(r.k==='series'){k.episodeScores(r.t,year).then(e=>{if(Object.keys(e).length){more.episodes=e;if(mineNow())more.redraw?.();}});if(lib.follows(r)&&a.seasons.length)lib.look(r,a.seasons).catch(()=>{});}
}
/** The picture of an actor, or the first letter of the name until there is one. */
function face(name,photo){return art({l:photo?.url||'',t:Array.from(name)[0]||''},240);}
/** An actor, and what the subscription has of them. */
function person(name,photo){
 sheet(name,box=>{
  const top=el('div','person'),said=el('p','soft','جار البحث عن أعماله في مكتبتك'),grid=el('div','works');top.append(face(name,photo),said);box.append(top,grid);
  import('./knowing.js').then(k=>k.played(name)).then(async w=>{const rows=w.length?await lib.match(w):[];if(!box.isConnected)return;said.textContent=rows.length?`${count(rows.length)} من أعماله لديك`:w.length?'لا توجد أعمال له في اشتراكك':'لم نجد قائمة بأعماله';grid.append(...rows.slice(0,60).map(r=>{const c=card(r);c.addEventListener('click',()=>closeSheet(),{capture:true});return c;}));}).catch(()=>{said.textContent='انقطع الاتصال. أعد المحاولة';});
 });
}
export const showTitle=()=>{if(title)app.poster(pic(innerWidth>innerHeight&&title.a?.wide||title.r.l,innerWidth>innerHeight?1280:720));};

/* ---- the subscription ---- */
export function paintJoin(way='link'){
 const s=S.join,f=el('form','card g'),field=(label,x)=>{const l=el('label','',label),i=el('input');Object.assign(i,{dir:'ltr',autocapitalize:'none',spellcheck:false,autocomplete:'off',...x});l.append(i);f.append(l);return i;};f.noValidate=true;
 f.append(choice('ما نوع بياناتك؟',[['link','رابط واحد'],['parts','اسم وكلمة مرور']],way,paintJoin));let get;
 if(way==='link'){const i=field('الصق الرابط كاملا',{type:'url',placeholder:'http://…'});get=()=>address(i.value)||(note('انسخ الرابط كاملا من رسالة مزود الخدمة'),null);const p=button('row','لصق','link',async()=>{const t=await app.paste();if(t)i.value=address(t)?t.match(/https?:\/\/[^\s"'<>]+/i)[0]:t.slice(0,2000);});p.append(document.createTextNode('لصق النص المنسوخ'));f.append(...(onTv?[]:[p]),el('p','soft','رابط Xtream أو قائمة M3U، من أي مزود'));}
 else{const a=field('عنوان الخادم',{type:'url',placeholder:'http://server:8080'}),u=field('اسم المستخدم',{type:'text'}),p=field('كلمة المرور',{type:'password'});get=()=>{const url=server(a.value),user=u.value.trim(),pass=p.value.trim();if(!url||!user||!pass){note('اكتب العنوان والاسم وكلمة المرور');return null;}return {kind:'xtream',url,user,pass};};}
 const name=field('اسم للاشتراك (اختياري)',{type:'text',dir:'auto',placeholder:'اشتراكي',maxLength:40}),b=button('main','إضافة الاشتراك','',()=>{});b.type='submit';f.append(b);
 f.onsubmit=async e=>{e.preventDefault();const x=get();if(!x)return;b.disabled=true;b.textContent='جار التحقق من الخادم…';document.activeElement?.blur();try{watch.stop();await lib.join({...x,name:name.value.trim()});}catch(err){b.disabled=false;b.textContent='إضافة الاشتراك';return note(why(err));}note('');reading={};app.home();refresh();app.joined();};
 const list=el('div','list me');if(onTv){const b=button('row link-phone','','phone',()=>app.pair());b.append(document.createTextNode('الأسهل: انقله من هاتفك'));list.append(b);}list.append(f,el('p','soft',onTv?'تحفظ بياناتك مشفرة على هذا التلفاز فقط':'تحفظ بياناتك مشفرة على هذا الهاتف فقط'));s.replaceChildren(app.bar(round('home','رجوع',()=>app.back()),el('h2','','إضافة اشتراك'),el('span','gap')),list);
}
/** What can be done with one subscription. */
const accountSheet=(a,on)=>sheet(a.name,s=>{
 if(on)s.append(button('row','تحديث المكتبة الآن','again',()=>{closeSheet();note('جار تحديث المكتبة');refresh();}));else s.append(button('main','استخدام هذا الاشتراك','',async()=>{closeSheet();watch.stop();await lib.use(a);reading={};app.home();if(!lib.full||lib.old)refresh();}));
 s.append(button('row is-bad','حذف الاشتراك','bin',()=>sheet('حذف الاشتراك؟',q=>q.append(el('p','soft',onTv?'سيحذف من هذا التلفاز مع قائمتك ومواضع مشاهدتك. ولن يتأثر اشتراكك لدى مزود الخدمة':'سيحذف من هذا الهاتف مع قائمتك ومواضع مشاهدتك. ولن يتأثر اشتراكك لدى مزود الخدمة'),button('row is-bad','نعم، احذفه','',async()=>{closeSheet();watch.stop();try{await lib.part(a.id);}catch(e){return note(why(e));}app.home();if(lib.now&&!lib.full)refresh();}),button('row','إبقاء','',()=>closeSheet())))));
});
/** The subscriptions: the one in use is a ticket, and the others wait under it. */
export function accounts(){
 const box=el('div','me-part subs'),rest=el('div','me-rows');box.append(el('h2','','اشتراكاتي'));
 for(const a of lib.accounts){
  const on=a.id===lib.now?.id,left=a.until?Math.ceil((a.until*1000-Date.now())/864e5):0,n=el('strong','',a.name),until=el('small',a.until&&left<8?'is-bad':'',a.until?left<0?'انتهى':left<30?`متبقي ${count(left)} يوم`:`حتى ${day(a.until)}`:a.kind==='m3u'?'قائمة M3U':'');n.dir='auto';
  if(!on){const b=el('button','row opt'),t=el('span','opt-t');b.type='button';b.innerHTML=icon('ticket');t.append(n,until);b.append(t);b.insertAdjacentHTML('beforeend',icon('chev'));b.onclick=()=>accountSheet(a,false);rest.append(b);continue;}
  const b=el('button','pass'),head=el('span','pass-head'),facts=el('span','pass-facts');b.type='button';head.append(n,until);for(const [k,t] of [['movie','أفلام'],['series','مسلسلات'],['live','قنوات']]){const f=el('span');f.append(el('b','',count(lib.sizes[k]||0)),el('small','',t));facts.append(f);}b.append(head,facts);b.onclick=()=>accountSheet(a,true);box.append(b);
 }
 const add=opt('plus','إضافة اشتراك','',()=>app.go('join'));rest.append(add);box.append(rest);return box;
}

/* ---- reading it anew ---- */
let drawn=0;
export async function refresh(){
 if(lib.busy&&lib.busy===lib.now?.id)return;const first=!lib.full;const p=lib.refresh();if(first&&app.now()==='home')paintHome();
 try{await p;}catch(e){if(lib.full)note('تعذر تحديث المكتبة. '+why(e));}
 repaint();
}
const repaint=()=>{const n=app.now();if(n==='home')paintHome();else if(n==='movies')paintShelf('movie');else if(n==='series')paintShelf('series');else if(n==='live'&&!watch.row)paintLive();};
lib.hear(m=>{
 if(m.event==='reading'){reading[m.type]=m.n||0;const p=S.home.querySelector('.start .soft'),n=Object.values(reading).reduce((a,b)=>a+b,0);if(!lib.full&&tv.home&&Date.now()-drawn>900){drawn=Date.now();if(app.now()==='home')tv.home();}if(!lib.full&&p&&n&&Date.now()-drawn>200){drawn=Date.now();p.textContent=`جرى تحميل ${count(n)} عنوان`;}}
 if(m.event==='part'){const had=lib.sizes[m.type];lib.sizes=m.sizes;if(!had&&m.sizes[m.type])repaint();}
});
/** What the pages of a television (screens.js) share with this one. */
export const within={asks,ask(type,x){asks[type]=x;within.asks=asks;},live(x){if(x)liveAsk=x;return liveAsk;},order(x){if(x)order=x;return order;},onAir,catSheet,sortSheet,read:()=>Object.values(reading).reduce((a,b)=>a+b,0),had:r=>r?held_.get(lib.key(r))||null:null};
export function pages(x){S=x.S;app=x;app.stage=paintStage;return {paintHome,paintShelf,paintLive,paintFind,paintTitle,paintJoin};}
