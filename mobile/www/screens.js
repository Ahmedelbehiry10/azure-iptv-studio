/* The pages of a television: the first page, the films, the shows, one title, the channels and the search. They say what stands where, and Android draws it (stage.js). */
import * as st from './stage.js';
import {L,E,W,T,N,B,I,P,words,key,chip,line,poster,wide,lines,url} from './stage.js';
import {lib} from './library.js';
import {shell} from './shell.js';
import {watch} from './watch.js';
import {tv} from './set.js';
import {resumes} from './choices.js';
import {tongue,say,joined} from './tongue.js';
import {episodeName} from './catalog.js';
import {within,resume,known,openTitle,tune,refresh,besideFrom,why} from './pages.js';
import {putAway} from './lists.js';
import {saveKey} from './downloads.js';
import {send} from './share.js';
import {gameCards,arena} from './arena.js';
import {logoOf} from './tones.js';
import {lensOf} from './lens.js';
import {el,button,sheet,closeSheet,note} from './ui.js';
let app;const num=n=>new Intl.NumberFormat(tongue.place).format(n),hour=t=>new Intl.DateTimeFormat(tongue.date,{hour:'numeric',minute:'2-digit'}).format(t*1000),star=r=>r?`★ ${r.toFixed(1)}`:'';
const RAIL=[['home','house','الرئيسية'],['movies','reel','أفلام'],['series','shows','مسلسلات'],['live','tv','قنوات'],['sports','ball','الرياضة'],['empty','seat','السهرة'],['lists','heart','قوائمي'],['me','gear','مركز التحكم']];
const OF={home:'home',movies:'movies',series:'series',live:'live',sports:'sports',picks:'sports',empty:'empty',invite:'empty',seat:'empty',nights:'empty',host:'empty',server:'empty',lists:'lists',downloads:'lists',me:'me',join:'me',pair:'me'};

/* ---- what stands round every page ---- */
let marks={},on='home';
/** The logo is a picture of lines. It is made into dots once for each look. */
async function logo(){
 const css=getComputedStyle(document.documentElement),a=css.getPropertyValue('--accent').trim(),t=css.getPropertyValue('--text').trim(),look=document.documentElement.dataset.look,k=look+a;if(marks[k])return marks[k];
 const i=new Image();i.src=await logoOf(a,t)||(look==='day'?'logo-day.svg':'logo.svg');try{await i.decode();}catch{return null;}const h=222,w=Math.round(h*(i.naturalWidth||4)/(i.naturalHeight||1)),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(i,0,0,w,h);return marks[k]={u:c.toDataURL('image/png'),w:Math.round(74*w/h),ball:lensOf(look)};
}
/** The assistant as a picture, for a card. */
export const ball=()=>Object.values(marks).at(-1)&&marks[document.documentElement.dataset.look+getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()]?.ball||'';
const clock=()=>{const t=Date.now();return [new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit'}).format(t).replace(/\s?[AP]M/i,''),new Intl.DateTimeFormat(tongue.now==='ar'?'ar-EG-u-nu-latn':tongue.place,{weekday:'long',day:'numeric',month:'long'}).format(t).replace('،','')];};
export async function chrome(){
 const m=await logo(),[h,d]=clock(),wd=Math.ceil(Math.max(wide(d,23,600),wide(h,44,700)))+6,xs=1920-E-wd,xb=xs-24-92,xf=xb-16-72,here=OF[on];
 // The page that is open has a full round, and what is chosen has a ring, so the two are never taken for each other.
 const rail=RAIL.map(([k,i,name],n)=>{const sel=here===k,t=Math.ceil(wide(say(name),25,700))+44;return {id:k,x:12,y:22+n*93,w:80,h:80,r:40,lit:2,z:1.05,say:say(name),go:()=>goTo(k),...(sel?{sel:1}:{}),p:[...(sel?[{k:'g',x:0,y:0,w:80,h:80,r:40,cs:['lit','lit2'],way:[30,0,50,80]}]:[]),I(19,19,42,i,{c:sel?'on':'ink',s:1.8}),B(106,14,t,52,'card2',18,{o:1}),T(106,14,t,name,25,700,{h:52,a:'c',o:1})]};});
 // The names beside the signs go out over the page.
 st.rail([{id:'rail',k:'free',side:1,x:40,y:174,w:104,h:776,items:[no({x:0,y:0,w:104,h:776,r:52,f:'card'}),...rail],to:{up:'top'}},
  {id:'top',k:'free',side:1,x:0,y:0,w:1920,h:130,items:[...(m?[no({x:L,y:36,w:m.w,h:74,p:[P(0,0,m.w,74,m.u,0,{how:1})]})]:[]),{id:'find',x:xf,y:38,w:72,h:72,r:36,lit:2,z:1.05,say:say('بحث'),go:()=>goTo('find'),...(on==='find'?{sel:1,f:'card2'}:{}),p:[I(16,16,40,'find',{c:on==='find'?'gold':'ink'})]},
   {id:'mind',x:xb+6,y:34,w:80,h:80,r:40,lit:2,z:1.05,say:say('المساعد'),go:()=>app.ask(),p:m?.ball?[P(-19,-19,118,118,m.ball,0,{how:1})]:[{k:'g',x:8,y:8,w:64,h:64,r:32,cs:['lit','two'],way:[12,4,52,60]}]},
   no({x:xs,y:33,w:wd,h:82,p:[N(0,0,wd,h,44,700,{h:50}),N(0,48,wd,d,23,600,{h:34,c:'ink'})]})],to:{down:'!down'}}]);
}
const no=x=>({no:1,...x});
const goTo=k=>{if(k==='empty')return app.evenings();const p=st.now().page,had=kept.get(p?.id);if(p&&app.now()===k)return st.show({...p,focus:had?had.part+'/'+had.item:p.focus,enter:1});app.go(k);};

/* ---- pages, and where the light was on them ---- */
const kept=new Map();let alive=true;
/** Shows a page. The light goes where it was on it, or where it begins. */
export function page(id,parts,{focus='',...x}={}){
 const open=st.now().page?.id,had=kept.get(id),live=parts.some(p=>[p,...(p.rows||[])].some(p=>p.items?.some(i=>!i.no&&!i.off))),late=open===id&&!alive&&live;alive=live;/* A page that had nothing to choose from until now takes the light. */
 const there=had&&parts.flatMap(p=>[p,...(p.rows||[])]).some(p=>p.id===had.part&&p.items?.some(i=>i.id===had.item&&!i.no&&!i.off));
 st.show({id,parts,focus:there?had.part+'/'+had.item:focus,...(open!==id||late?{enter:1}:{}),...x});
}
export const forget=id=>kept.delete(id);
/** Facts beside each other, each a piece of its own. The first may be the stars. */
export function facts(list,x,y,most,s=26){const out=[];for(const f of list.filter(Boolean)){const t=say(String(f)),w=Math.ceil(wide(t,s,600))+4;if(x+w>most)break;out.push(N(x,y,w,t,s,600,{h:36,c:/^★/.test(t)?'gold':'soft'}));x+=w+20;}return out;}
export const factsOf=(r,a)=>[star(r.r||a?.rating||0),r.y||a?.year,...((a?.genre?.length?a.genre:r.g?[r.g.split(/[,،/]/)[0].trim()]:[]).slice(0,2)),a?.minutes?`${num(a.minutes)} دقيقة`:'',a?.seasons?.length>1?`${num(a.seasons.length)} مواسم`:''];
/** The words over the picture: the name, the facts, the story, and the keys. */
/** What others think of it: the name of each, and its mark, on a ground of its own. */
export function scores(list,x,y,most,s=24){const out=[],h=Math.round(st.tall(s,1.7));for(const [n,v] of list){const a=Math.ceil(wide(n,s,500))+4,b=Math.ceil(wide(v,s,800))+4,w=a+b+44;if(x+w>most)break;out.push(B(x,y,w,h,'card2',h/2),N(x+18,y,b,v,s,800,{h,c:'gold'}),N(x+26+b,y,a,n,s,500,{h}));x+=w+12;}return out;}
/** `low` is where the next part begins: the story takes the lines that are left above it, and nothing ever stands on another thing. */
export function hero(r,a,keys,{y=189,w=700,plot='',more=[],rates=[],by='',id='hero',n=3,low=0}={}){
 const lh=1.3,two=lines(r.t,67,800,w)>1,s=two?52:67,k=two?2:1,h1=Math.ceil(k*st.tall(s,lh)),p=[N(0,0,w,r.t,s,800,{h:h1,n:k,lh,bal:1})],f=facts([...factsOf(r,a),...more],0,h1+8,w);let h=h1+8;
 if(f.length){p.push(...f);h+=Math.max(36,st.tall(26,1.35))+10;}
 if(rates.length){const m=scores(rates,0,h+4,w);if(m.length){p.push(...m);h+=st.tall(24,1.7)+16;}}
 const one=st.tall(26,1.55),end=(by?st.tall(24,1.5)+10:0)+24+64,room=low?Math.max(1,Math.floor((low-y-h-end)/one)):n;
 if(plot){const l=Math.max(1,Math.min(n,room,lines(plot,26,500,w-60)+(n>2?1:0))),t=Math.ceil(l*one);p.push(N(0,h,w-44,plot,26,500,{h:t,n:l,lh:1.55}));h+=t;}
 if(by){h+=6;p.push(N(0,h+4,w-44,by,24,500,{h:Math.ceil(st.tall(24,1.5)),c:'soft'}));h+=st.tall(24,1.5)+4;}
 h=Math.ceil(h);return {id,k:'free',x:L,y,w,h:h+110,items:[words(0,0,w,h,...p),...line(keys,0,h+24)]};
}
const heart=r=>key('heart','heart','',()=>{const on=lib.love(r);note(on?'أضيف إلى قائمتك':'أزيل من قائمتك');tv.again?.();},{say:'في قائمتك',sel:false,c:lib.loves(r)?'hot':'ink'});
const row=(id,name,items,{h=245,gap=22,below=84,extra='',go=null}={})=>({id,k:'belt',h:75+h+below,tall:75,gx:gap,items,head:{x:0,y:0,w:W,h:50,p:[N(0,0,W*.7,say(name),34,700,{h:50}),...(extra?[N(Math.ceil(wide(say(name),34,700))+24,0,500,extra,24,600,{h:50,c:'soft'})]:[])]}});
const part=r=>{const s=lib.seen(r);return s&&!s.done&&s.d?Math.max(.03,s.t/s.d):0;};
const card=(rows,x={})=>r=>poster(r,{go:()=>{besideFrom(rows,r);openTitle(r);},part:r.k==='movie'?part(r):0,...x});
const begunHold=r=>()=>sheet(r.t,box=>box.append(button('row','التفاصيل','',()=>{closeSheet();openTitle(r);}),button('row is-bad','إزالة من «متابعة»','',()=>{lib.unmark(r);closeSheet();void tv.home();})));

/* ---- a page that has only something to say ---- */
export function plain(id,title,text,keys=[],{busy=false}={}){
 const w=1000,x=(1920-w)/2,n=Math.min(2,lines(say(title),48,800,w)),h=n*62,t=text?Math.min(3,lines(say(text),29,500,w)):0;let y=0;const items=[words(0,0,w,h+20+t*46,T(0,0,w,title,48,800,{h,n,a:'c',lh:1.28}),...(text?[T(0,h+16,w,text,29,500,{h:t*46,n:t,a:'c',c:'soft',lh:1.55})]:[]))];y=h+20+t*46+34;
 if(busy)items.push(words((w-300)/2,y,300,8,{k:'b',x:0,y:0,w:300,h:8,v:busy===true?.3:busy,c:'gold'}));
 for(const k of keys){k.x=(w-k.w)/2;k.y=y;y+=k.h+16;items.push(k);}
 /* Its own name, so that the light goes into the page which comes in its place. */page(id+'-said',[{id:'said',k:'free',x,y:Math.max(180,(1080-y)/2-20),w,h:y,items}],{focus:'said'});
}
const wayOf=(id,i,t,s,go)=>({id,w:820,h:112,r:26,f:'card',lit:1,z:1.02,go,say:say(t),p:[I(34,34,44,i,{c:'gold'}),T(108,18,680,t,30,700,{h:44}),T(108,62,680,s,24,500,{h:34,c:'soft'})]});

/* ---- the first page ---- */
let shown=null,behind=[],games=null,homeTurn=0,shelves=[];
const homeKeys=r=>[key('go','play',r.k==='movie'?part(r)?'متابعة':'تشغيل':lib.seen(r)?.ep?'متابعة':'تشغيل',()=>void resume(r)),key('info','','التفاصيل',()=>openTitle(r)),heart(r)];
function homeHero(r,a=null){return hero(r,a,homeKeys(r),{plot:a?.plot||'',n:2});}
let telling=0;
function headline(r){
 if(!r||r.k==='live'||shown===r&&st.now().page?.id==='home')return;shown=r;st.put(homeHero(r));const mine=r;clearTimeout(telling);st.art(r.l);
 known(r).then(a=>{if(shown!==mine||app.now()!=='home'||!a)return;st.put(homeHero(r,a));if(a.wide&&a.wide!==r.l)st.art(a.wide);});
}
async function home(){
 const mine=++homeTurn;
 if(!lib.now)return plain('home','لا يوجد اشتراك بعد','ستظهر أفلامك ومسلسلاتك وقنواتك هنا بعد إضافته',[wayOf('pair','phone','ربط الهاتف','لينقل اشتراكك وإعداداتك تلقائيا',()=>app.pair()),wayOf('join','link','إضافة اشتراك','رابط، أو اسم وكلمة مرور',()=>app.go('join')),wayOf('empty','seat','لدي دعوة سهرة','المشاهدة مع الأصدقاء',()=>app.go('empty'))]);
 if(!lib.full){const n=within.read();return lib.failed?plain('home','تعذر فتح المكتبة',why({message:lib.failed}),[key('again','again','أعد المحاولة',()=>refresh())]):plain('home','جار تجهيز مكتبتك',n?`جرى تحميل ${num(n)} عنوان`:'تستغرق المرة الأولى بعض الوقت',[],{busy:n?Math.min(.95,.1+n/9e4):true});}
 const f=await lib.front();if(!lib.full||mine!==homeTurn)return;const going=lib.going(),rows=[],live=r=>r.k!=='live';
 if(going.length){const all=going.map(s=>s.row);rows.push(row('going','تابع المشاهدة',going.map(s=>poster(s.row,{go:()=>{besideFrom(all,s.row);void resume(s.row);},hold:begunHold(s.row),part:s.done?0:Math.max(.03,s.t/s.d)}))));}
 const loved=lib.loved('live');if(loved.length)rows.push(row('channels','قنواتك',loved.slice(0,30).map(face),{h:150}));
 const followed=lib.followed();if(followed.length)rows.push(row('followed','أعمال تتابعها',followed.slice(0,30).map(x=>card(followed.map(y=>y.row),{news:x.news.length?num(x.news.length):''})(x.row))));
 const own=[...lib.loved('movie'),...lib.loved('series')];if(own.length)rows.push(row('own','قائمتك',own.slice(0,40).map(card(own))));
 if(games?.length)rows.push(row('games','مبارياتك',games,{h:226,gap:21}));
 for(const x of f.shelves)rows.push(row('s:'+x.name,x.name,[...x.rows.map(card(x.rows)),all_(()=>{within.ask(x.type,{cat:x.ask.cat||'',sort:x.ask.sort||'new'});app.go(x.type==='movie'?'movies':'series');})]));
 shelves=rows;const first=shown||going.find(s=>live(s.row))?.row||f.lead[0]||f.shelves.flatMap(x=>x.rows)[0];shown=first||null;const a=first?within.had(first):null;
 page('home',[...(first?[homeHero(first,a)]:[]),{id:'rows',k:'stack',x:L,y:665,w:W,h:415,gy:0,rows}],{focus:'rows',art:{u:url(a?.wide||first?.l),how:''}});
 if(first&&!a){shown=null;headline(first);}
 gameCards().then(g=>{const had=!!games?.length,now=JSON.stringify(g||[]);if(now===JSON.stringify(games||[]))return;games=g;if(app.now()==='home'&&(had||g?.length))void home();}).catch(()=>{});
}
const all_=go=>({id:'all',w:163,h:245,r:14,f:'card',lit:1,z:1.04,say:say('الكل'),go,p:[I(64,86,36,'list',{c:'gold'}),T(0,134,163,'الكل',26,700,{a:'c',h:40})]});
/** A channel by its own picture, or by its name. */
function face(r){return {id:'live:'+r.i,w:226,h:150,r:20,f:'card2',lit:2,z:1.05,say:r.t,go:()=>{app.go('live');void tune(r);},p:[P(38,16,150,84,r.l,8,{how:1}),N(16,0,194,r.t,24,700,{h:150,n:2,a:'c',e:1}),N(12,108,202,r.t,20,600,{h:32,a:'c'})]};}

/* ---- films and shows ---- */
const NAMES={movie:'الأفلام',series:'المسلسلات'},walls={};let over=0;
const chipsOf=(cats,now,go,first=[['','الكل']],more)=>{const all=[...first.map(([id,name])=>({id,name:say(name)})),...cats],near=all.slice(0,40);if(now&&!near.some(c=>c.id===now)){const c=all.find(c=>c.id===now);if(c)near.splice(1,0,c);}return [...(more?[more]:[]),...(cats.length>8?[chip('all','','كل الأقسام',()=>within.catSheet(all,now,go))].map(()=>key('all','list','كل الأقسام',()=>within.catSheet(all,now,go),{h:54})):[]),...near.map(c=>({...chip('c:'+c.id,'',c.id===now,()=>go(c.id)),...bare(c,c.id===now,()=>go(c.id))}))];};
/** The name of a shelf is the seller's own. */
const bare=(c,sel,go)=>{const w=Math.ceil(wide(c.name,26,700))+50;return {id:'c:'+c.id,w,h:54,r:27,f:'card2',lit:1,z:1.04,say:c.name,go,...(sel?{sel:1}:{}),p:[N(23,0,w-46,c.name,26,sel?800:700,{h:54,c:sel?'gold':'ink'})]};};
function told(r,a){
 if(!r)return {id:'told',k:'free',x:L,y:840,w:W,h:150,items:[]};const tw=Math.min(W*.6,Math.ceil(wide(r.t,34,800))+6);const n=a?.plot?Math.min(2,lines(a.plot,26,500,1180)):0;
 return {id:'told',k:'free',x:L,y:840,w:W,h:170,items:[words(0,0,W,160,N(0,0,tw,r.t,34,800,{h:48}),...facts(factsOf(r,a),tw+24,7,W),...(n?[N(0,58,1180,a.plot,26,500,{h:n*41,n,lh:1.55})]:[]))]};
}
async function shelf(type){
 const id=type==='movie'?'movies':'series',ask=within.asks[type];if(!lib.sizes[type])return empty(id);
 const cats=await lib.cats(type);if(ask.cat&&!cats.some(c=>c.id===ask.cat))ask.cat='';const of=JSON.stringify([ask,lib.now?.id,lib.sizes[type],lib.old]);let w=walls[type];
 if(w?.of!==of){const same=w?.at===ask.cat+ask.sort;w={of,at:ask.cat+ask.sort,rows:[],total:0};const r=await lib.list(type,{...ask,from:0,n:90});w.rows=r.rows;w.total=r.total;if(!same)forget(id);walls[type]=w;}
 if(app.now()!==id)return;const go=c=>{ask.cat=c;void shelf(type);},make=card(w.rows),title=say(NAMES[type]),x=Math.ceil(wide(title,48,800))+34;
 let busy=false;const wall={id:'wall',k:'wall',x:L,y:258,w:W,h:527,cw:163,ch:245,gx:(W-9*163)/8,gy:37,cols:9,pad:20,clip:1,total:w.total,items:w.rows.map(make),to:{up:'chips'},
  at:i=>{const mine=++over;if(!i.row)return;st.put(told(i.row,within.had(i.row)));known(i.row).then(a=>{if(mine===over&&a&&app.now()===id)st.put(told(i.row,a));});},
  async more(){if(busy||w.rows.length>=w.total)return;busy=true;const r=await lib.list(type,{...ask,from:w.rows.length,n:120}).catch(()=>null);busy=false;if(!r||walls[type]!==w||!r.rows.length)return;w.rows.push(...r.rows);if(st.now().page?.id===id)st.tail('wall',r.rows.map(make),r.total);}};
 page(id,[{id:'title',k:'free',x:L,y:157,w:x,h:62,items:[words(0,0,x,62,T(0,0,x,title,48,800,{h:62}))]},
  {id:'chips',k:'belt',x:L+x,y:161,w:W-x,h:54,gx:11,still:1,clip:1,pad:10,items:chipsOf(cats,ask.cat,go,[['','الكل']],key('sort','sort','',()=>within.sortSheet(type),{h:54,say:'الترتيب'})),to:{down:'wall'}},wall,told(w.rows[0],within.had(w.rows[0]||{}))],{focus:'wall'});
}
function empty(id){plain(id,lib.now?'لا يوجد شيء هنا بعد':'أضف اشتراكك أولا',lib.now?lib.busy?'جار تحميل المكتبة':'لا يتضمن اشتراكك هذا القسم':'وسيظهر محتواه هنا',lib.now?[]:[key('join','plus','إضافة اشتراك',()=>app.go('join'))]);}

/* ---- one title ---- */
let drawTitle=()=>{};
/** `x` is what the page of a title knows (pages.js): the row, what the seller tells, and what else is known of it. */
function title(x){
 drawTitle=()=>{
  if(app.now()!=='title')return;const {r,a,more={}}=x,series=r.k==='series',seen=lib.seen(r),at=resumes()&&seen&&!seen.done&&seen.t>30?seen.t:0,plot=x.story(),keys=[];
  const main=app.hosting?'عرض في السهرة':!series?at?`متابعة من ${watch.clock(at)}`:'تشغيل الفيلم':seen?.ep?seen.done?'الحلقة التالية':`متابعة الحلقة ${num(seen.ep.e)}`:'بدء المشاهدة';
  keys.push(key('go','play',main,()=>x.play()),heart(r),key('list','list','',()=>putAway(r),{say:'إضافة إلى قائمة'}));
  if(series)keys.push(key('bell','bell','',()=>x.follow(),{say:'متابعة المسلسل',c:lib.follows(r)?'gold':'ink'}));if(!app.hosting)keys.push(key('seat','seat','',()=>x.evening(),{say:'المشاهدة مع الأصدقاء'}));
  if(!series&&at)keys.push(key('again','again','',()=>watch.open(r,{at:0}),{say:'من البداية'}));if(x.copies?.length>1)keys.push(key('copies','copies','',()=>x.copySheet(),{say:'النسخ'}));
  const rates=[...(more.scores||[]).map(s=>[s.name.split(' · ')[0],s.rating.toFixed(1)]),...(more.tomato?[['Rotten Tomatoes',more.tomato.display]]:[])],rows=[],all={...a,genre:a?.genre?.length?a.genre:more.genre||[],minutes:a?.minutes||more.minutes||0,year:a?.year||more.year||''},made=a?.director||more.director||'';
  if(series&&a?.seasons?.length){
   const now=a.seasons.find(s=>s.n===x.season)||a.seasons[0],eps=seen?.eps||{};
   if(a.seasons.length>1)rows.push({id:'seasons',k:'belt',h:83,gx:11,still:1,items:a.seasons.map(s=>chip('n'+s.n,`الموسم ${num(s.n)}`,s===now,()=>{x.season=s.n;x.chosen=true;drawTitle();}))});
   rows.push({id:'eps',k:'belt',h:320,gx:22,items:now.list.map(e=>{const name=episodeName(e,r.n),mark=more.episodes?.[e.s+':'+e.e],p=eps[e.i]||0,news=x.news.has(e.i);return {id:'e'+e.i,w:317,h:179,r:16,lit:2,z:1.05,say:`${say('الحلقة')} ${num(e.e)} ${name||''}`,...(seen?.ep?.i===e.i?{sel:1}:{}),go:()=>x.episode(e),hold:()=>episodeHold(r,e,name,()=>x.episode(e)),
    p:[P(0,0,317,179,e.l||a.wide||r.l,16),N(0,0,317,num(e.e),60,800,{h:179,a:'c',c:'gold',e:1}),...(p&&p<1?[{k:'b',x:14,y:160,w:289,h:6,v:p,c:'gold'}]:p?[B(265,12,40,40,'#b0000000',20),I(273,20,24,'check',{c:'white',s:2.6})]:[]),N(2,194,313,name?`${num(e.e)}. ${name}`:`${say('الحلقة')} ${num(e.e)}`,26,700,{h:38,c:news?'gold':'ink'}),N(2,232,313,[news?say('جديدة'):'',e.m?say(`${num(e.m)} دقيقة`):'',mark?'★ '+mark.toFixed(1):''].filter(Boolean).join('   ')||' ',22,500,{h:32,c:'soft'})]};})});
  }
  const names=(a?.cast?.length?a.cast:more.cast||[]).slice(0,20);
  if(names.length)rows.push(row('cast','التمثيل',names.map(n=>{const s=more.names?.[n]||n,ph=more.faces?.[n];return {id:'p:'+n,w:150,h:200,r:24,lit:2,z:1.04,say:s,go:()=>x.person(s,ph),p:[P(15,8,120,120,ph?.url,60),B(15,8,120,120,'card2',60,{e:1}),N(15,8,120,Array.from(s)[0]||'',44,700,{h:120,a:'c',c:'gold',e:1}),N(4,136,142,s,20,600,{h:56,n:2,a:'c',lh:1.35,bal:1})]};}),{h:200,gap:14}));
  const bad=a?.failed&&series||a&&series&&!a.seasons?.length;
  if(bad)keys.push(key('retry','again','إعادة تحميل الحلقات',()=>x.retry()));
  const top=series?656:682;page('title',[hero(r,all,keys,{y:157,plot:plot||(bad?say('لم تصل حلقات من الخادم'):''),rates,by:made?`${say('إخراج')} ${made}`:'',w:800,n:4,low:top-16}),{id:'rows',k:'stack',x:L,y:top,w:W,h:1080-top,gy:0,rows}],{focus:'hero/go',art:{u:url(a?.wide||more.wide||r.l),how:''}});
  if(x.fresh){x.fresh=false;st.focus('hero','go');}
 };drawTitle();
}
const episodeHold=(r,e,name,play)=>sheet(name||`الحلقة ${num(e.e)}`,s=>{const k=saveKey(r,e,'');s.append(button('main','تشغيل','',()=>{closeSheet();play();}),button('row',k.getAttribute('aria-label'),'down',()=>{closeSheet();k.click();}),button('row','إضافة الحلقة إلى قائمة','list',()=>{closeSheet();setTimeout(()=>putAway(r,e),320);}));});

/* ---- the channels ---- */
export const HOLE=[1920-E-944,165,944,531,24];let guides=new Map(),liveOf='',liveTotal=0,busyLive=false,waitGuide=0;
const chanItem=(r,n)=>{const g=guides.get(r.i),cur=g?.cur,mine=watch.live&&watch.row?.i===r.i;return {id:'c'+r.i,r:19,lit:1,z:1.012,...(mine?{f:'card2',sel:1}:{}),say:r.t,row:r,go:()=>watch.live&&watch.row?.i===r.i?watch.full():void tune(r),hold:()=>chanHold(r),
 p:[N(14,0,54,num(n+1),24,600,{h:86,a:'c'}),B(82,17,84,52,'card2',11,{cl:'#26000000'}),P(88,21,72,44,r.l,4,{how:1}),N(82,17,84,Array.from(r.t.trim())[0]||'',28,700,{h:52,a:'c',c:'gold',e:1}),...(cur?[N(188,12,430,r.t,28,700,{h:40}),N(188,50,430,cur.t,21,500,{h:28,c:'soft'})]:[N(188,0,430,r.t,28,700,{h:86})]),...(lib.loves(r)?[I(600,33,20,'heart',{c:'hot'})]:[])]};};
const chanHold=r=>sheet(r.t,box=>box.append(button('row',lib.loves(r)?'إزالة من قنواتك':'إضافة إلى قنواتك','heart',()=>{lib.love(r);closeSheet();void live(true);}),button('row','إرسال رابط القناة','share',()=>{closeSheet();void send(r);}),...(watch.live?[button('row','إغلاق القناة','close',()=>{closeSheet();watch.stop();void live(true);})]:[])));
function preview(){
 const r=watch.live?watch.row:null,p=r?guides.get(r.i):null,w=944,items=[{id:'hole',x:0,y:0,w,h:531,r:24,lit:2,z:1.012,...(r?{}:{no:1,f:'card'}),say:say('ملء الشاشة'),go:()=>watch.full(),p:r?tv.trouble?[B(0,0,w,531,'card',24),T(60,0,w-120,tv.trouble,28,600,{h:531,n:3,a:'c',bal:1})]:watch.seen?.wait?[T(0,0,w,'جار التشغيل',28,700,{h:531,a:'c',c:'white'})]:[]:[I(w/2-36,190,72,'tv',{c:'gold',s:1.5}),T(0,285,w,'اختر قناة',30,700,{h:46,a:'c'})]}];
 if(r){const c=p?.cur;items.push(words(0,548,w,150,N(0,0,w,c?.t||r.t,38,800,{h:52}),...(c?[N(0,62,110,hour(c.a),23,500,{h:32,c:'soft'}),{k:'b',x:120,y:75,w:w-240,h:6,v:p.at/100,c:'gold'},N(w-110,62,110,hour(c.b),23,500,{h:32,c:'soft',a:'e'}),...(p.next?[N(0,102,w,`${say('التالي')}: ${p.next.t}`,25,500,{h:36,c:'soft'})]:[])]:[])));}
 return {id:'seen',k:'free',x:1920-E-w,y:165,w,h:700,items,to:{down:'cats'}};
}
async function live(same){
 if(!lib.sizes.live)return empty('live');const cats=await lib.cats('live'),mine=lib.loved('live'),ask=within.live();if(ask.cat==='♥'&&!mine.length||ask.cat&&ask.cat!=='♥'&&!cats.some(c=>c.id===ask.cat))ask.cat='';
 const load=from=>ask.cat==='♥'?{total:mine.length,rows:from?[]:mine}:lib.list('live',{cat:ask.cat,from,n:120}),of=JSON.stringify([ask.cat,lib.now?.id,lib.sizes.live]);let order=within.order();
 if(of!==liveOf||!same||ask.cat==='♥'){if(of!==liveOf){forget('live');guides=new Map();}const r=await load(0);liveOf=of;order=within.order(r.rows);liveTotal=r.total;}
 if(app.now()!=='live')return;const go=c=>{within.live({cat:c});void live();},pw=944;
 const list={id:'list',k:'wall',x:L-14,y:165,w:640,h:915,cw:640,ch:86,gy:6,cols:1,keep:3,pad:0,clip:1,total:liveTotal,items:order.map(chanItem),to:{end:'seen'},
  at:i=>void guideRound(i.row),async more(){if(busyLive||order.length>=liveTotal)return;busyLive=true;const at=order.length,r=await load(at);busyLive=false;if(!r.rows.length)return;order.push(...r.rows);if(st.now().page?.id==='live')st.tail('list',r.rows.map((x,k)=>chanItem(x,at+k)),r.total);}};
 page('live',[list,preview(),{id:'cats',k:'belt',x:1920-E-pw,y:905,w:pw,h:54,gx:11,still:1,clip:1,pad:10,items:chipsOf(cats,ask.cat,go,[['','الكل'],...(mine.length?[['♥','قنواتك']]:[])])}],{focus:'list',...(watch.live&&!watch.tv?{hole:HOLE}:{})});
 watch.place();const at=order.findIndex(r=>r.i===watch.row?.i);void guideRound(order[Math.max(0,at)]);
}
/** What is on the channels near the light. Each is asked for once in ten minutes. */
async function guideRound(r){
 if(!r||lib.now?.kind!=='xtream')return;const mine=++waitGuide,order=within.order(),k=order.indexOf(r),near=[0,1,-1,2,3,-2,4,5,6,7].map(d=>order[k+d]).filter(Boolean);
 for(const x of near){if(mine!==waitGuide||app.now()!=='live')return;const had=guides.get(x.i);if(had&&Date.now()-had.asked<6e5)continue;const g=within.onAir(await lib.guide(x.i).catch(()=>[]));guides.set(x.i,{...g,asked:Date.now()});if(app.now()!=='live')return;if(g.cur)one(x);if(watch.row?.i===x.i)stage();}
}
/** One line of the list, drawn anew. */
function one(r){const p=st.now().page;if(p?.id!=='live')return;const l=p.parts.find(p=>p.id==='list'),k=l?.items.findIndex(i=>i.row===r)??-1;if(k<0)return;l.items[k]=chanItem(r,k);shell.stage({text:JSON.stringify({cmd:'one',page:'live',part:'list',item:l.items[k],cw:640,ch:86})});}
let lastOn=null;
/** The screen beside the list changed: another channel, none, or one that does not play. */
function stage(){
 if(app.now()!=='live')return;const p=st.now().page;if(p?.id!=='live')return;const r=watch.live?watch.row:null,hole=r&&!watch.tv&&!tv.trouble?HOLE:undefined;
 if(JSON.stringify(p.hole)!==JSON.stringify(hole)){const {hole:_,enter,...q}=p;st.show({...q,...(hole?{hole}:{}),parts:q.parts.map(x=>x.id==='seen'?preview():x)});}else st.put(preview());
 if(lastOn!==r){for(const x of [lastOn,r])if(x)one(within.order().find(y=>y.i===x.i)||x);lastOn=r;if(r)void (async()=>{const g=within.onAir(await lib.guide(r.i).catch(()=>[]));guides.set(r.i,{...g,asked:Date.now()});if(watch.row?.i===r.i&&app.now()==='live'){st.put(preview());one(within.order().find(y=>y.i===r.i)||r);}})();}watch.place();
}

/* ---- the search ---- */
let asked='',finding=0,given=false;
async function find(fresh){
 if(fresh===true&&!given){asked='';forget('find');}given=false;
 const mine=++finding,q=asked.trim(),box={id:'box',k:'free',x:L,y:165,w:W,h:84,items:[{id:'word',w:1000,h:78,r:28,f:'card2',lit:1,z:1.01,say:say('ابحث'),field:1,put:(t,done)=>{asked=t;void find();},go:()=>st.write({v:asked,hint:'فيلم أو مسلسل أو قناة',h:78,find:1},t=>{asked=t;clearTimeout(find.t);find.t=setTimeout(()=>void find(),200);},()=>setTimeout(()=>st.focus('rows'),500)),p:[I(28,21,36,'find',{c:'gold'}),q?N(84,0,870,asked,30,600,{h:78}):T(84,0,870,'فيلم أو مسلسل أو قناة',30,500,{h:78,c:'soft'})]},...(q?[{...key('clear','close','',()=>{asked='';void find();},{h:78,say:'مسح'}),x:1018}]:[])],to:{down:'rows'}},rows=[];let said='';
 if(!lib.full)said='أضف اشتراكك أولا';
 else if(q.length<2){const loved=lib.loved('live');if(loved.length)rows.push(row('channels','قنواتك',loved.slice(0,20).map(face),{h:150}));
  for(const [k,n] of [['movie','الأفلام الأعلى تقييما'],['series','المسلسلات الأعلى تقييما']]){const l=(await lib.list(k,{sort:'best',from:0,n:24}).catch(()=>null))?.rows||[];if(l.length)rows.push(row('best'+k,n,l.map(card(l))));}}
 else{const r=await lib.find(q);if(r.live.total)rows.push(row('live','قنوات',r.live.rows.map(face),{h:150,extra:num(r.live.total)}));for(const [k,n] of [['movie','أفلام'],['series','مسلسلات']])if(r[k].total)rows.push({...row(k,n,r[k].rows.map(card(r[k].rows)),{extra:num(r[k].total)}),total:r[k].total});if(!rows.length)said='لا نتائج بهذا الاسم. جرب كلمة واحدة أو الاسم بالإنجليزية';}
 if(mine!==finding||app.now()!=='find')return;
 for(const x of rows.filter(x=>x.total)){let busy=false;x.more=async()=>{if(busy||x.items.length>=x.total)return;busy=true;const l=await lib.list(x.id,{text:q,from:x.items.length,n:60}).catch(()=>null);busy=false;if(l?.rows.length&&mine===finding&&st.now().page?.id==='find')st.tail(x.id,l.rows.map(card(l.rows)),x.total);};}
 page('find',[box,...(said?[{id:'said',k:'free',x:L,y:300,w:W,h:60,items:[words(0,0,W,50,T(0,0,W,said,28,500,{h:50,c:'soft'}))]}]:[]),{id:'rows',k:'stack',x:L,y:300,w:W,h:780,gy:0,rows}],{focus:'box/word'});
}
/** Words that come from the hand or from the assistant. */
export const ask=(t,done)=>{asked=String(t);if(app.now()!=='find'){given=true;app.go('find');}else void find();if(done)setTimeout(()=>st.focus('rows'),700);};

/* ---- the light, for the phone and for the pages ---- */
export function screens(x){
 app=x;Object.assign(tv,{home,shelf,live,stage,find,reach:i=>{if(app.now()==='live')st.focus('list','c'+i);},title,again:()=>{const n=app.now();if(n==='title')drawTitle();else if(n==='home'&&shown)st.put(homeHero(shown,within.had(shown)));},
  reTitle:()=>drawTitle(),moved(s){on=s;void chrome();/* The page of a title stands at once with what is known of it, and does not wait for a server. */if(s==='title')drawTitle();},at(i){const l=st.now().lit,p=st.now().page;if(st.now().over||!l||!p)return;if(!['rail','top'].includes(l.part))kept.set(p.id,{part:l.part,item:l.item});if(p.id==='home'&&i.row)headline(i.row);tv.lit?.();}});
 setInterval(()=>{if(!document.hidden)void chrome();},10000);
}
