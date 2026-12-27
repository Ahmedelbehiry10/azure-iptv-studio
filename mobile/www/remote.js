/* The remote in the hand. It shows what the television shows, and changes with it: a pad of glass while the person looks round, a dial while a film runs,
 * and a drum of channels while one is on. Everything is told to the television; nothing is guessed here. */
import {shell} from './shell.js';
import {lib,pic} from './library.js';
import {watch,trackList,trackName} from './watch.js';
import {dial,worth} from './dial.js';
import {rows as choiceRows,askPin} from './choices.js';
import {pack} from './luggage.js';
import {sportsPicks} from './sports.js';
import {tongue,TONGUES} from './tongue.js';
import {el,button,round,choice,sheet,closeSheet,note,icon} from './ui.js';
const WHY={code:'الرقم مش صح. فيه رقم جديد على شاشة التليفزيون',busy:'التليفزيون مشغول بموبايل تاني. جرّب بعد شوية',shut:'افتح «وصّل موبايلك» في إعدادات التليفزيون الأول',line:'مش واصلين للتليفزيون. اتأكد إنه شغال وعلى نفس الواي فاي',address:'العنوان ده مش مظبوط',gone:'التليفزيون نسي الموبايل ده. وصّله من جديد'},why=e=>WHY[e?.message]||WHY.line;
let S,app,homes=[],home=null,on=false,view='',s=null,list=[],set=null,shown='',art='',keysFree=null,tracks=null,dragging=false,looking=0,retry=0,wantSettings=false,apps=null;
const tell=x=>shell.homeTell(x),act=(cmd,x={})=>tell({op:'do',cmd,...x}),key=k=>{tell({op:'key',k});shell.buzz('tick');},css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const two=n=>String(n).padStart(2,'0'),hms=t=>{t=Math.max(0,Math.round(t));const h=Math.floor(t/3600);return (h?h+':':'')+(h?two(Math.floor(t/60)%60):Math.floor(t/60))+':'+two(t%60);};
const tool=(i,t,go)=>{const b=button('tool','',i,()=>{shell.buzz('tick');go();});b.setAttribute('aria-label',t);b.append(el('span','',t));return b;};

/* ---- joining a television ---- */
async function look(){const n=++looking;homes=await shell.homes(true).catch(()=>[]);if(n===looking&&app.now()==='remote'&&view==='pair')pairing();return homes;}
function digits(done){
 const f=el('form','code-of'),i=el('input');Object.assign(i,{inputMode:'numeric',maxLength:4,autocomplete:'one-time-code',dir:'ltr'});i.setAttribute('aria-label','الرقم اللي على شاشة التليفزيون');const boxes=el('div','boxes');boxes.dir='ltr';for(let k=0;k<4;k++)boxes.append(el('b'));
 const draw=()=>{const v=i.value;[...boxes.children].forEach((b,k)=>{b.textContent=v[k]||'';b.classList.toggle('is-next',k===v.length);});};i.oninput=()=>{i.value=i.value.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g,'');draw();if(i.value.length===4)f.requestSubmit();};f.noValidate=true;f.append(boxes,i);draw();f.onsubmit=e=>{e.preventDefault();if(i.value.length===4)done(i.value).finally(()=>{i.value='';draw();});};return f;
}
function ask(h){
 sheet(h.name||'التليفزيون',box=>{const state=el('p','soft','اكتب الرقم اللي ظاهر على شاشته. مرة واحدة بس، وبعدها هيتوصّل لوحده');const f=digits(async code=>{state.textContent='بنوصّل…';try{const made=await shell.homePair(h.id?{home:h.id}:{at:h.at},code);shell.buzz('done');closeSheet();homes=[made,...homes.filter(x=>x.id!==made.id)];note(`«${made.name}» اتوصل`);await open(made);firstTime();}catch(e){state.textContent=why(e);shell.buzz('no');}});box.append(state,f);setTimeout(()=>f.querySelector('input').focus(),380);});
}
function byHand(){sheet('اكتب عنوان التليفزيون',box=>{const f=el('form','ask-link'),i=el('input');Object.assign(i,{dir:'ltr',inputMode:'decimal',placeholder:'192.168.1.9',autocomplete:'off'});i.setAttribute('aria-label','عنوان التليفزيون');const b=button('main','كمّل','',()=>{});b.type='submit';f.noValidate=true;f.append(el('p','soft','هتلاقيه تحت الرقم على شاشة التليفزيون'),i,b);f.onsubmit=e=>{e.preventDefault();const at=i.value.trim().replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));if(!/^(?:10|127|172|192)\.[\d.]+(?::\d{2,5})?$/.test(at))return note(WHY.address);closeSheet();setTimeout(()=>ask({at,name:'التليفزيون'}),340);};box.append(f);i.focus();});}
function pairing(){
 view='pair';shown='';const p=S.remote,known=homes.filter(h=>h.known),fresh=homes.filter(h=>!h.known),box=el('div','list pair-page'),row=(h,small,go)=>{const b=button('row tv-row','','tv',go),t=el('span'),n=el('strong','',h.name);n.dir='auto';b.setAttribute('aria-label',h.name);t.append(n,el('small','',small));b.append(t);return b;};
 const scene=el('div','tv-scene');scene.append(el('i'));
 box.append(scene,el('h1','',known.length?'تليفزيوناتك':fresh.length?'لقينا تليفزيونك':'ريموت التليفزيون'),el('p','soft',known.length||fresh.length?'اختار التليفزيون':'افتح Infinity Studio على التليفزيون، ووصّل الموبايل على نفس الواي فاي'));
 for(const h of known)box.append(row(h,h.here?'موجود على الشبكة':'مش ظاهر دلوقتي',()=>open(h)));for(const h of fresh)box.append(row(h,'أول مرة: هتكتب رقم من شاشته',()=>ask(h)));
 if(!homes.length)box.append(el('i','spin'));box.append(button('row','دوّر تاني','',()=>{homes=homes.filter(h=>h.known);pairing();void look();}),button('row','اكتب العنوان بإيدك','',byHand),button('row','نزّل التطبيق على تليفزيون أندرويد','',giftSheet));p.replaceChildren(app.bar(round('home','رجوع',()=>app.back()),el('h2','','التليفزيون'),el('span','round')),box);p.className='s-remote is-pairing';
}
async function open(h){home=h;on=false;s=null;list=[];set=null;localStorage.setItem('infinity.home',h.id);shell.homeOpen(h.id);view='remote';shown='';paint();}
/** Right after the first meeting the television is empty: everything of this phone may go there at once. */
function firstTime(){setTimeout(()=>{if(on&&lib.accounts.length)sheet('التليفزيون جديد؟',box=>box.append(el('p','soft','ننقل له اشتراكاتك وشكل التطبيق وقوايمك واللي بدأته، ويبقى زي موبايلك بالظبط'),button('main','انقل كل حاجة','',()=>{closeSheet();void moveAll();}),button('row','لأ، بعدين','',()=>closeSheet())));},1400);}
async function moveAll(){
 note('بننقل كل حاجة للتليفزيون');try{const {ids={}}=await shell.homeGive(['accounts','mind','cloud']);const x={op:'move',data:pack(),ids,sports:await sportsPicks()};if(JSON.stringify(x).length>3000000)delete x.data.nights;tell(x);}catch(e){note(why(e));}
}

/* ---- the app itself, for a television of Android ---- */
const GIFT={other:'الملف ده مش ملف Infinity Studio للتليفزيون',phone:'ده ملف الموبايل. اختار الملف اللي في اسمه TV',full:'مساحة الموبايل خلصت',net:'وصّل الموبايل بالواي فاي الأول',line:'ما قدرناش نجهّز الملف'};
const NEWS={run:'بينزل على التليفزيون',ask:'وافق على التحديث من شاشة التليفزيون',no:'التحديث اتلغى من التليفزيون',refused:'التليفزيون رفض الملف',away:'فتحنا التطبيق على التليفزيون. دوس تاني',none:'النسخة اللي على التليفزيون مش بتتحدّث من هنا. نزّلها من المتصفح مرة',line:'التحديث وقف. اتأكد من الواي فاي وجرّب تاني'};
let giftNews=null,giftDraw=null;
function giftSheet(){
 sheet('التطبيق على التليفزيون',box=>{
  const body=el('div','gift'),news=el('p','soft gift-news');news.setAttribute('role','status');box.append(body,news);giftNews=m=>{news.replaceChildren(el('span','',NEWS[m.state]||''),...(m.state==='run'?[el('b','',` ${m.part}%`)]:[]));};
  const file=g=>button('row',g.tv?'غيّر ملف التليفزيون':'اختار ملف التليفزيون','',()=>void shell.gift('pick').catch(()=>note(GIFT.line)));
  const draw=g=>{const at=el('strong','gift-at',g.at);at.dir='ltr';const up=set?.renew&&home&&on;
   body.replaceChildren(el('p','soft','افتح العنوان ده من متصفح التليفزيون أو من تطبيق Downloader، والاتنين على نفس الواي فاي'),at,el('p','soft',g.tv?`ملف التليفزيون ${g.tv}`:'من غير ملف التليفزيون هينزل ملف الموبايل. هيشتغل، بس الريموت مش هيحرّك التطبيقات التانية'),
    ...(up&&g.tv?[button('main',`حدّث «${home.name}»`,'',()=>void shell.gift('send').catch(e=>note(GIFT[e?.message]||GIFT.line)))]:[]),...(up&&set.version?[el('p','soft',`على التليفزيون دلوقتي ${set.version}`)]:[]),file(g));};
  giftDraw=()=>shell.gift('state').then(draw,()=>{});shell.gift('open').then(draw,e=>{body.replaceChildren(el('p','soft',GIFT[e?.message]||GIFT.line));});
  const watchShut=setInterval(()=>{if(!body.isConnected){clearInterval(watchShut);giftNews=giftDraw=null;void shell.gift('close').catch(()=>{});}},1000);
 });
}

/* ---- the frame that every way of the remote stands in ---- */
const pictureOf=()=>s?.playing?.l||s?.around?.row?.l||'';
function hang(){const src=pic(pictureOf(),720);if(src===art)return;art=src;const a=S.remote.querySelector('.rm-art');if(!a)return;const i=el('i');if(src){const m=new Image();m.onload=()=>{i.style.backgroundImage=`url("${src}")`;a.append(i);for(const o of [...a.children])if(o!==i)setTimeout(()=>o.remove(),700);};m.onerror=()=>{};m.src=src;}else a.replaceChildren();}
function frame(mode,...inner){
 const p=S.remote,bar=el('div','rm-bar'),name=button('rm-name',home?.name||'','',()=>{shell.homeClose();on=false;pairing();void look();});name.dir='auto';
 bar.append(round('gear','إعدادات التليفزيون',()=>settings(),''),name,round('off','اقفل التليفزيون',()=>sheet('تقفل التليفزيون؟',box=>box.append(button('main','اقفله','',()=>{closeSheet();act('power');}),button('row','لأ، سيبه','',()=>closeSheet()))),''));
 const deck=el('div','deck'),vol=el('div','vol'),line=el('u'),mic=button('mic-go','','mic',()=>void speak());vol.innerHTML=icon('sound');line.append(el('i'));vol.append(line);mic.setAttribute('aria-label','قول عاوز إيه');vol.setAttribute('role','slider');vol.setAttribute('aria-label','صوت التليفزيون');vol.tabIndex=0;
 let from=null,sent=0;const level=v=>{v=Math.max(0,Math.min(1,v));s&&(s.vol=v);vol.style.setProperty('--v',v);if(Date.now()-sent>90){sent=Date.now();act('volume',{v});}};
 vol.onpointerdown=e=>{vol.setPointerCapture(e.pointerId);from={x:e.clientX,v:s?.vol??.5};};vol.onpointermove=e=>{if(!from)return;const d=(e.clientX-from.x)/line.clientWidth*(document.documentElement.dir==='rtl'?-1:1);level(from.v+d);};vol.onpointerup=vol.onpointercancel=()=>{if(from){sent=0;level(s?.vol??.5);}from=null;};vol.onkeydown=e=>{const d={ArrowUp:.05,ArrowDown:-.05}[e.key];if(d){e.preventDefault();sent=0;level((s?.vol??.5)+d);}};
 deck.append(vol,mic,round('keys','اكتب من هنا',()=>typing(),'keys-go'));art='-';p.className='s-remote is-'+mode;p.replaceChildren(el('div','rm-art'),el('div','rm-shade'),bar,...inner,el('p','rm-off soft','بنوصّل بالتليفزيون'),deck);hang();
}
function paint(){
 if(app.now()!=='remote'||view!=='remote')return;const w=s?.playing,mode=w&&!w.error&&(w.live||w.full)?w.live?'live':'play':'pad';if(shown!==mode){shown=mode;({pad,play,live})[mode]();}
 const p=S.remote;p.classList.toggle('is-away',!on);if(s?.vol!=null)p.querySelector('.vol').style.setProperty('--v',s.vol);if(!dragging)fresh?.();hang();
}
let fresh=null;

/* ---- looking round: a pad of glass ---- */
function pad(){
 const title=el('h1','rm-title'),glass=el('div','pad'),row=el('div','pad-row'),word=el('p','pad-word'),spot=el('b','spot');row.dir='ltr';glass.append(row,word,spot);for(const [d,i] of [['up','up'],['down','down'],['left','up'],['right','up']]){const a=el('span','way-'+d);a.innerHTML=icon(i);glass.append(a);}
 glass.setAttribute('role','application');glass.setAttribute('aria-label','حرّك صباعك عشان تتنقل، ودوس عشان تختار');glass.tabIndex=0;glass.onkeydown=e=>{const k={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'ok',Escape:'back'}[e.key];if(k){e.preventDefault();e.stopPropagation();key(k);}};
 let p=null,held;const STEP=54;
 glass.onpointerdown=e=>{glass.setPointerCapture(e.pointerId);p={x:e.clientX,y:e.clientY,n:0,at:Date.now()};spot.classList.add('is-on');move(e);held=setTimeout(()=>{if(p&&!p.n){p.n=1;key('hold');shell.buzz('done');}},560);};
 const move=e=>{const r=glass.getBoundingClientRect();spot.style.transform=`translate(${e.clientX-r.left}px,${e.clientY-r.top}px)`;};
 glass.onpointermove=e=>{if(!p)return;move(e);const dx=e.clientX-p.x,dy=e.clientY-p.y,far=Math.max(Math.abs(dx),Math.abs(dy));if(far<STEP*(p.n?.92:.62))return;clearTimeout(held);p.n++;p.x=e.clientX;p.y=e.clientY;key(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');};
 glass.onpointerup=e=>{clearTimeout(held);spot.classList.remove('is-on');if(p&&!p.n&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<16){const r=glass.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;key(x<.14?'left':x>.86?'right':y<.14?'up':y>.86?'down':'ok');}p=null;};glass.onpointercancel=()=>{clearTimeout(held);spot.classList.remove('is-on');p=null;};
 const tools=el('div','tools');tools.append(tool('home','رجوع',()=>key('back')),tool('house','الرئيسية',()=>key('home')),tool('list','القايمة',()=>key('menu')),tool('apps','التطبيقات',()=>appsSheet()));frame('pad',title,glass,tools);
 const cards=new Map();fresh=()=>{
  const a=s?.around,film=a?.row,near=film?a.row_of:[];title.textContent=film?.t||'';title.dir='auto';word.textContent=film?'':s?.away?'التليفزيون في تطبيق تاني':a?.name||'';word.dir='auto';row.classList.toggle('is-on',!!film);
  const keep=new Set();near.forEach((c,k)=>{const id=c.t+c.l;keep.add(id);let i=cards.get(id);if(!i){i=el('span','pad-card');i.append(el('b','',c.t));const src=pic(c.l,300);if(src){const m=new Image();m.alt='';m.onload=()=>i.classList.add('is-in');m.onerror=()=>m.remove();m.src=src;i.append(m);}cards.set(id,i);row.append(i);}
   // On the television the rows run from the right in Arabic, and so they do here.
   const d=(k-a.at)*(tongue.now==='ar'?-1:1);i.style.setProperty('--d',d);i.style.setProperty('--w',d?0:1);});for(const [id,i] of cards)if(!keep.has(id)){i.remove();cards.delete(id);}
 };
}

/* ---- a film runs: the dial ---- */
function play(){
 const title=el('h1','rm-title'),sub=el('p','rm-sub soft'),box=el('div','dial'),canvas=el('canvas'),mid=button('dial-go','','play',()=>{shell.buzz('done');act('toggle');}),now=el('b','dial-at'),left=el('small','dial-left'),draw=dial(canvas,document.documentElement.dataset.look,css);now.dir=left.dir='ltr';mid.append(now,left);box.append(canvas,mid);box.setAttribute('role','slider');box.setAttribute('aria-label','مكان الفيلم');box.tabIndex=0;
 const tools=el('div','tools');tools.append(tool('home','رجوع',()=>key('back')),tool('words','الترجمة',()=>tracksSheet()),tool('list','المشاهد',()=>scenes()),tool('seat','ابدأ سهرة',()=>act('evening')),tool('phone','كمّله هنا',()=>act('take')));frame('play',title,sub,box,tools);
 let turn=0,at=0,heard=0,p=null,held=0,raf=0;const place=()=>held&&(p||Date.now()-held<2500)?at:(s.playing.at+(s.playing.on&&!s.playing.wait?(Date.now()-heard)/1000:0));
 const paintDial=()=>{raf=0;const w=s?.playing;if(!w)return;const t=Math.min(w.d||1e9,place());draw(w.d?t/w.d:0,turn,p?.spot);now.textContent=hms(t);left.textContent=w.d?'-'+hms(w.d-t):'';box.setAttribute('aria-valuetext',hms(t));},soon=()=>{raf||=requestAnimationFrame(paintDial);};
 const angle=e=>{const r=canvas.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;return {a:Math.atan2(y,x),far:Math.hypot(x,y),x,y};};let sent=0;
 const go=()=>{held=Date.now();act('seek',{t:Math.round(at)});sent=Date.now();};
 box.onpointerdown=e=>{const w=angle(e);if(w.far<88||w.far>168||!s?.playing?.d)return;e.preventDefault();box.setPointerCapture(e.pointerId);at=place();dragging=true;p={a:w.a,rest:0,spot:[w.x/w.far*117,w.y/w.far*117]};held=Date.now();soon();};
 box.onpointermove=e=>{if(!p)return;const w=angle(e);let d=w.a-p.a;if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;p.a=w.a;turn+=d;p.spot=[w.x/w.far*117,w.y/w.far*117];p.rest+=d/(Math.PI*2)*120;const n=Math.trunc(p.rest);if(n){p.rest-=n;at=Math.max(0,Math.min(s.playing.d-3,at+n*worth(s.playing.d)));shell.buzz('tick');if(Date.now()-sent>260)go();}soon();};
 box.onpointerup=box.onpointercancel=()=>{if(!p)return;p=null;dragging=false;go();soon();};box.onkeydown=e=>{const d={ArrowRight:10,ArrowUp:60,ArrowLeft:-10,ArrowDown:-60}[e.key];if(d&&s?.playing){e.preventDefault();at=Math.max(0,place()+d);go();soon();}};
 let ran=null;fresh=()=>{const w=s?.playing;if(!w)return;heard=Date.now();title.textContent=w.t;title.dir='auto';sub.textContent=w.sub||'';const k=w.on?'pause':'play';if(ran!==k){ran=k;mid.querySelector('svg').outerHTML=icon(k);mid.setAttribute('aria-label',w.on?'إيقاف':'تشغيل');}soon();};
 const clock=setInterval(()=>{if(!box.isConnected)return clearInterval(clock);if(s?.playing?.on&&!document.hidden)soon();},500);
}
const pickSheet=(title,fill)=>{tracks=null;keysFree=fill;act('tracks');sheet(title,box=>{box.append(el('i','spin is-on'));keysFree=t=>{if(!box.isConnected)return;for(const x of [...box.children].slice(1))x.remove();fill(box,t);};});};
function tracksSheet(){pickSheet('الصوت والترجمة',(box,t)=>{
 const a=t.audio||[],x=t.text||[],v=(t.video||[]).filter(t=>t.h),go=kind=>k=>act('track',{kind,k});if(a.length>1)trackList(box,'لغة الصوت',a.map((t,k)=>[t.k,trackName(t,k,'صوت'),t.can]),a.find(t=>t.on)?.k,go('audio'));
 if(x.length)trackList(box,'الترجمة',[['off','من غير ترجمة'],...x.map((t,k)=>[t.k,trackName(t,k,'ترجمة'),t.can])],x.find(t=>t.on)?.k||'off',go('text'));else box.append(el('p','soft','النسخة دي مفيهاش ترجمة منفصلة'));
 if(v.length>1)trackList(box,'الجودة',[['','تلقائي'],...[...v].sort((p,q)=>q.h-p.h).map(t=>[t.k,t.h+'p',t.can])],'',go('video'));
});}
/** The places of a film, or the episodes of a show. */
function scenes(){pickSheet('المشاهد',(box,t)=>{
 if(t.eps?.length>1){const g=el('div','pick-list');for(const e of t.eps){const b=button('row',`الموسم ${e.s}، الحلقة ${e.e}`,'',()=>{closeSheet();act('episode',{i:e.i});});b.setAttribute('aria-current',String(e.i===t.ep));g.append(b);}box.append(g);requestAnimationFrame(()=>g.querySelector('[aria-current=true]')?.scrollIntoView({block:'center'}));return;}
 const d=s?.playing?.d||0,g=el('div','marks');if(!d)return void box.append(el('p','soft','الفيلم لسه بيفتح'));const step=d>5400?600:d>2400?300:120;for(let k=0;k<d-20;k+=step){const b=button('chip',hms(k),'',()=>{closeSheet();act('seek',{t:k});});b.dir='ltr';b.setAttribute('aria-checked',String(s.playing.at>=k&&s.playing.at<k+step));g.append(b);}box.append(g);
});}

/* ---- a channel is on: the drum ---- */
function live(){
 const told=el('p','rm-next'),drum=el('div','drum'),lines=el('div','drum-lines');drum.append(lines);drum.setAttribute('role','listbox');drum.setAttribute('aria-label','القنوات');drum.tabIndex=0;const H=88;
 const tools=el('div','tools');tools.append(tool('home','رجوع',()=>key('back')),tool('again','اللي فاتت',()=>act('last')),tool('heart','المفضلة',()=>act('loved')),tool('ball','الماتشات',()=>act('go',{page:'sports'})),tool('apps','الباقات',()=>act('shelves')));frame('live',told,drum,tools);
 let pos=0,p=null,raf=0,speed=0,aim=null,known='',near=-1,chosen=0;const rows=new Map(),clampPos=v=>Math.max(-.4,Math.min(list.length-.6,v));
 const draw=()=>{raf=0;const c=Math.round(pos),keep=new Set();if(c!==near){if(near>=0&&dragging)shell.buzz('tick');near=c;}
  for(let k=Math.max(0,c-3);k<=Math.min(list.length-1,c+3);k++){keep.add(k);let r=rows.get(k);if(!r){r=el('div','ch');const n=el('bdi','',String(k+1)),t=el('span','',list[k].t);t.dir='auto';r.append(n,t);r.onclick=()=>{if(moved)return;aim=k;run();pick(k);};rows.set(k,r);lines.append(r);}const d=k-pos,a=d*.5,w=Math.max(0,1-Math.abs(d));r.style.transform=`translateY(${Math.sin(a)*205}px) perspective(700px) rotateX(${-a*57}deg)`;r.style.opacity=Math.max(0,Math.min(1,1.05-Math.abs(d)*.36));r.style.setProperty('--w',w.toFixed(3));}
  for(const [k,r] of rows)if(!keep.has(k)){r.remove();rows.delete(k);}
  if(!p&&aim!==null){const d=aim-pos;if(Math.abs(d)>.004){pos+=d*.2;raf=requestAnimationFrame(draw);}else{pos=aim;aim=null;}}};
 const run=()=>{raf||=requestAnimationFrame(draw);},pick=k=>{const c=list[k];if(c&&c.i!==s?.playing?.i){chosen=Date.now();act('tune',{i:c.i});shell.buzz('done');}};let moved=false;
 drum.onpointerdown=e=>{p={y:e.clientY,at:pos,t:Date.now(),last:e.clientY};moved=false;speed=0;aim=null;};
 drum.onpointermove=e=>{if(!p)return;if(!moved&&Math.abs(e.clientY-p.y)<8)return;if(!moved){moved=true;dragging=true;drum.setPointerCapture(e.pointerId);}const t=Date.now();speed=speed*.6+(p.last-e.clientY)/Math.max(8,t-p.t)*.4;p.t=t;p.last=e.clientY;pos=clampPos(p.at+(p.y-e.clientY)/H);run();};
 drum.onpointerup=drum.onpointercancel=()=>{if(!p)return;p=null;if(!moved)return;dragging=false;const throwBy=Math.max(-18,Math.min(18,speed*3.2));aim=Math.max(0,Math.min(list.length-1,Math.round(pos+throwBy)));run();pick(aim);setTimeout(()=>{moved=false;},0);};
 drum.onkeydown=e=>{const d={ArrowDown:1,ArrowUp:-1}[e.key];if(d){e.preventDefault();e.stopPropagation();aim=Math.max(0,Math.min(list.length-1,Math.round(aim??pos)+d));run();pick(aim);}};
 fresh=()=>{const w=s?.playing;if(!w)return;told.textContent=w.next||'بث مباشر';told.dir='auto';drum.classList.toggle('is-alone',!list.length);if(!list.length)lines.dataset.name=w.t;const id=list.length+(list[0]?.i||''),first=known!==id;if(first){known=id;rows.clear();lines.replaceChildren();near=-1;}if(!p&&Date.now()-chosen>2500||first){const k=list.findIndex(c=>c.i===w.i);if(k>=0){if(first)pos=k;else if(Math.round(aim??pos)!==k)aim=k;}}run();};
}

/* ---- the voice and the letters ---- */
let hearing=false;
async function speak(){
 const b=S.remote.querySelector('.mic-go');if(hearing){shell.deaf();return;}hearing=true;b?.classList.add('is-on');shell.buzz('done');act('volume',{v:s?.vol??.5});const box=S.remote.querySelector('.rm-off'),r=await shell.listen(tongue.voice).catch(()=>({why:'none'}));hearing=false;b?.classList.remove('is-on');
 if(r.text){note(r.text);act('ask',{text:r.text});}else note(r.why==='permission'?'اسمح للتطبيق بالمايك':r.why==='line'?'النت مش واصل':'ما سمعتكش. قول تاني');if(box)box.dataset.x='';
}
function typing(){
 sheet('اكتب على التليفزيون',box=>{const f=el('form','ask-link'),i=el('input'),b=button('main','تمام','',()=>{});i.dir='auto';i.placeholder=s?.around?.field?'اكتب هنا':'دوّر على فيلم أو قناة';i.setAttribute('aria-label',i.placeholder);i.enterKeyHint='search';b.type='submit';f.noValidate=true;let due;i.oninput=()=>{clearTimeout(due);due=setTimeout(()=>tell({op:'text',text:i.value}),220);};f.onsubmit=e=>{e.preventDefault();clearTimeout(due);tell({op:'text',text:i.value,done:true});closeSheet();};f.append(i,b);box.append(f);setTimeout(()=>i.focus(),340);});
}

/* ---- the settings of the television ---- */
const put=(k,v)=>{tell({op:'set',k,v});shell.buzz('tick');};
function settings(){view='settings';shown='';fresh=null;set=null;tell({op:'settings'});paintSettings();}
function paintSettings(){
 const p=S.remote,box=el('div','list me tv-set'),old=p.querySelector('.tv-set')?.scrollTop||0;p.className='s-remote is-settings';
 const bar=app.bar(round('home','رجوع',()=>app.back()),el('h2','','إعدادات التليفزيون'),el('span','round'));
 if(!set){box.append(el('p','soft',on?'بنقرا إعدادات التليفزيون':'التليفزيون مش متوصل دلوقتي'),el('i','spin is-on'));p.replaceChildren(bar,box);return;}
 const looks=el('div','looks');looks.setAttribute('role','radiogroup');looks.setAttribute('aria-label','شكل التليفزيون');for(const [k,t] of set.looks){const b=el('button');b.type='button';b.dataset.look=k;b.setAttribute('role','radio');b.setAttribute('aria-checked',String(set.look===k));b.append(el('span','',t));b.onclick=()=>{for(const x of looks.children)x.setAttribute('aria-checked',String(x===b));put('look',k);};looks.append(b);}
 const subs=el('div','tv-subs');for(const a of set.accounts){const b=el('button','row'),t=el('span'),n=el('strong','',a.name);b.type='button';n.dir='auto';t.append(n,el('small','',a.id===set.now?'شغال دلوقتي':'دوس عشان تشغّله أو تشيله'));b.append(t);b.setAttribute('aria-current',String(a.id===set.now));b.onclick=()=>sheet(a.name,box=>box.append(...(a.id===set.now?[]:[button('main','شغّل الاشتراك ده','',()=>{closeSheet();put('account',a.id);})]),button('row is-bad','شيله من التليفزيون','',()=>{closeSheet();put('part',a.id);})));subs.append(b);}
 subs.append(button('row add','ابعت اشتراكات موبايلي','',async()=>{try{await shell.homeGive(['accounts']);note('الاشتراكات بقت على التليفزيون');setTimeout(()=>tell({op:'settings'}),900);}catch(e){note(why(e));}}));
 const copies=read(),mine=copies[home.id];
 const safe=el('div','two');safe.append(button('row',mine?`آخر نسخة ${new Intl.DateTimeFormat(tongue.place,{day:'numeric',month:'long'}).format(mine.at)}`:'اعمل نسخة احتياطية','',()=>{wantCopy=true;tell({op:'copy'});}),...(mine?[button('row','رجّع النسخة','',()=>sheet('ترجّع النسخة للتليفزيون؟',box=>box.append(el('p','soft','الشكل والاختيارات والقوايم واللي بدأته هيرجعوا زي يوم النسخة'),button('main','رجّعها','',()=>{closeSheet();tell({op:'move',data:mine.data,sports:mine.sports,order:mine.order});}),button('row','لأ','',()=>closeSheet()))))]:[]));
 const row=(i,t,small,go)=>{const b=button('row tv-row','',i,go),x=el('span');b.setAttribute('aria-label',t);x.append(el('strong','',t),el('small','',small));b.append(x);return b;};
 box.append(button('main','انقل كل إعدادات موبايلي للتليفزيون','',()=>void moveAll()),el('h2','','الشكل'),looks,el('h2','','الاشتراكات'),subs,el('h2','','التشغيل'),...choiceRows(set.own,(k,v)=>put(k,v)),el('h2','','التليفزيون'),
  row('apps','التطبيقات وترتيبها',set.launcher?'على الشاشة الرئيسية':'افتحها من هنا',()=>orderSheet()),row('spark','المساعد',set.mind?'جاهز':'محتاج مفتاحه من موبايلك',async()=>{if(set.mind)return note('المساعد شغال على التليفزيون');try{await shell.homeGive(['mind']);note('المفتاح اتنقل مقفول للتليفزيون');setTimeout(()=>tell({op:'settings'}),900);}catch(e){note(e?.message==='none'?'اكتب مفتاح المساعد على الموبايل الأول':why(e));}}),
  row('lock','قفل الأطفال',set.lock?'مقفول':'مفتوح',()=>set.lock?put('lock',false):askPin('اقفل على الأطفال',async pin=>{put('lock',pin);return true;},'اختار أربع أرقام. الأقسام اللي للكبار هتختفي من التليفزيون')),
  row('far','التحكم جوا التطبيقات التانية',set.hand?'شغال':'محتاج إذن مرة واحدة من التليفزيون',()=>{if(!set.hand)act('hand');note(set.hand?'الريموت شغال جوا كل التطبيقات':'كمّل على شاشة التليفزيون: شغّل Infinity Studio في صفحة الوصول');}),
  row('save','نسخة التطبيق على التليفزيون',set.version||'محتاجة تحديث من المتصفح',giftSheet),
  choice('لغة التليفزيون',TONGUES,set.tongue,v=>put('tongue',v)),el('h2','','نسخة احتياطية'),safe,button('row is-bad','افصل الموبايل عن التليفزيون','',()=>sheet('تفصله؟',box=>box.append(el('p','soft','هتحتاج رقم جديد من شاشته عشان توصّله تاني'),button('row is-bad','أيوه، افصله','',()=>{closeSheet();shell.homePart(home.id);homes=homes.filter(h=>h.id!==home.id);home=null;on=false;pairing();void look();}),button('row','لأ','',()=>closeSheet())))),el('div','dock-gap'));
 p.replaceChildren(bar,box);box.scrollTop=old;
}
let wantCopy=false;
const read=()=>{try{return JSON.parse(localStorage.getItem('infinity.copies'))||{};}catch{return {};}};
function keepCopy(m){if(!wantCopy)return;wantCopy=false;const all=read();all[home.id]={at:Date.now(),data:m.data,sports:m.sports,order:m.order};try{localStorage.setItem('infinity.copies',JSON.stringify(all));note('النسخة اتحفظت على الموبايل');}catch{note('المساحة مش مكفية');}paintSettings();}
function appsSheet(){
 if(!set){wantSettings=true;tell({op:'settings'});apps=appsSheet;return;}apps=null;
 sheet('افتح على التليفزيون',box=>{const g=el('div','app-grid');for(const a of set.apps){const b=button('row',a.name,'',()=>{closeSheet();act('launch',{id:a.id});});b.dir='auto';g.append(b);}if(!set.apps.length)g.append(el('p','soft','مش لاقيين تطبيقات تانية'));box.append(g);set=null;});
}
function orderSheet(){
 sheet('ترتيب التطبيقات',box=>{const g=el('div','order');let l=[...set.apps];const draw=()=>g.replaceChildren(...l.map((a,n)=>{const r=el('div','order-row'),b=button('row',a.name,'',()=>{closeSheet();act('launch',{id:a.id});});b.dir='auto';const mv=(i,t,to)=>{const k=round(i,`${t} ${a.name}`,()=>{l.splice(to,0,...l.splice(n,1));draw();put('order',l.map(a=>a.id));},'');k.disabled=to<0||to>=l.length;return k;};r.append(b,mv('up','طلّع',n-1),mv('down','نزّل',n+1));return r;}));draw();box.append(el('p','soft','ده ترتيبها على الشاشة الرئيسية. دوس على الاسم يفتح'),g);});
}

/* ---- the line to the television ---- */
function heard(m){
 if(m.op==='state'){s=m;if(view==='remote')paint();return;}if(m.op==='away'){s={...s,playing:null,around:null,away:true,vol:m.vol??s?.vol};if(view==='remote')paint();return;}
 if(m.op==='channels'){list=m.list||[];if(view==='remote'&&shown==='live')fresh?.();return;}if(m.op==='tracks'){tracks=m;keysFree?.(m);return;}
 if(m.op==='settings'){set=m;if(apps){const go=apps;apps=null;go();}else if(view==='settings'&&!document.querySelector('.back.is-on'))paintSettings();return;}
 if(m.op==='copied')return keepCopy(m);if(m.op==='moved')return note('كل حاجة اتنقلت للتليفزيون');if(m.op==='said'){if(m.text)note(m.text);return;}
 if(m.op==='renewed'){if(giftNews)giftNews(m);else if(NEWS[m.state]&&m.state!=='run')note(NEWS[m.state]);return;}
 if(m.op==='taken')return void here(m);
}
/** The film of the television goes on in this hand. */
async function here({row,ep,eps,at,live,whose}){
 const a=lib.accounts.find(a=>whose?.mark?a.mark===whose.mark:a.id===whose?.id);if(!a)return note('الاشتراك ده مش على الموبايل');if(a!==lib.now)await lib.use(a);const r={...row,acc:a.id};shown='';
 if(live){app.go('live');watch.tune(r,{});watch.full();}else watch.open(r,{ep,eps,at});
}
/** A film of this phone goes to the television, with its place. */
export function toHome(h,x){const say=()=>tell({op:'do',cmd:'play',...x,whose:{mark:lib.now.mark||'',id:lib.now.id}});if(on&&home?.id===h.id)say();else{home=h;pending=say;shell.homeOpen(h.id);}app.go('remote');view='remote';shown='';paint();}
let pending=null;
export const knownHomes=()=>shell.homes(false).then(l=>l.filter(h=>h.known),()=>[]);
export async function paintRemote(){
 clearInterval(retry);retry=setInterval(()=>{if(app.now()==='remote'&&home&&!on&&view!=='pair'&&!document.hidden)shell.homeOpen(home.id);},4000);
 if(home){view='remote';shown='';paint();if(!on)shell.homeOpen(home.id);return;}
 homes=await shell.homes(false).catch(()=>[]);if(app.now()!=='remote')return;const last=homes.find(h=>h.known&&h.id===localStorage.getItem('infinity.home'))||homes.filter(h=>h.known)[0];if(last&&homes.filter(h=>h.known).length)return open(last);pairing();void look();
}
export const remoteBack=()=>{if(view==='settings'){view='remote';shown='';paint();return true;}return false;};
export const remoteLeft=()=>{clearInterval(retry);};
export function remote(x){
 app=x;S=x.S;shell.on('home',m=>{const n=JSON.parse(m.text);if(!home||n.home!==home.id)return;const was=on;on=!!n.on;if(n.name)home.name=n.name;if(n.why==='gone'){note(WHY.gone);home=null;homes=[];pairing();void look();return;}if(on&&!was){tell({op:'hello'});pending?.();pending=null;if(view==='settings')tell({op:'settings'});}if(view==='remote')paint();});
 shell.on('gift',m=>{if(m.text)note(GIFT[m.text]||GIFT.other);else{note('ملف التليفزيون جاهز');giftDraw?.();}});
 shell.on('home-said',m=>{let x;try{x=JSON.parse(m.text);}catch{return;}heard(x);});
}
