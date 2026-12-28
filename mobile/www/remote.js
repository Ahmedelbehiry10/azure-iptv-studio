/* The remote in the hand. It shows what the television shows, and changes with it: a pad of glass while the person looks round, a dial while a film runs,
 * and a drum of channels while one is on. Everything is told to the television; nothing is guessed here. */
import {shell} from './shell.js';
import {lib,pic} from './library.js';
import {watch,trackList,trackName} from './watch.js';
import {dial,worth} from './dial.js';
import {rows as choiceRows,askPin} from './choices.js';
import {pack} from './luggage.js';
import {sportsPicks} from './sports.js';
import {tongue,TONGUES,named} from './tongue.js';
import {el,button,round,choice,sheet,closeSheet,note,icon} from './ui.js';
const WHY={code:'الرقم غير صحيح. يظهر رقم جديد على شاشة التلفاز',busy:'التلفاز مشغول بهاتف آخر. أعد المحاولة بعد قليل',shut:'افتح «ربط الهاتف» في إعدادات التلفاز أولا',line:'تعذر الوصول إلى التلفاز. تأكد من أنه يعمل وعلى الشبكة نفسها',address:'هذا العنوان غير صحيح',gone:'لم يعد التلفاز يتعرف على هذا الهاتف. أعد ربطه'},why=e=>WHY[e?.message]||WHY.line;
let S,app,homes=[],home=null,on=false,view='',s=null,list=[],set=null,shown='',art='',keysFree=null,tracks=null,dragging=false,looking=0,retry=0,wantSettings=false,apps=null,free=false,still=0,quietAt=.3;
const tell=x=>shell.homeTell(x),act=(cmd,x={})=>tell({op:'do',cmd,...x}),key=k=>{tell({op:'key',k});shell.buzz('tick');},css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const two=n=>String(n).padStart(2,'0'),hms=t=>{t=Math.max(0,Math.round(t));const h=Math.floor(t/3600);return (h?h+':':'')+(h?two(Math.floor(t/60)%60):Math.floor(t/60))+':'+two(t%60);};
const tool=(i,t,go)=>{const b=button('tool','',i,()=>{shell.buzz('tick');go();});b.setAttribute('aria-label',t);b.append(el('span','',t));return b;};

/* ---- joining a television ---- */
async function look(){const n=++looking;homes=await shell.homes(true).catch(()=>[]);if(n===looking&&app.now()==='remote'&&view==='pair')pairing();return homes;}
function digits(done){
 const f=el('form','code-of'),i=el('input');Object.assign(i,{inputMode:'numeric',maxLength:4,autocomplete:'one-time-code',dir:'ltr'});i.setAttribute('aria-label','الرقم الظاهر على شاشة التلفاز');const boxes=el('div','boxes');boxes.dir='ltr';for(let k=0;k<4;k++)boxes.append(el('b'));
 const draw=()=>{const v=i.value;[...boxes.children].forEach((b,k)=>{b.textContent=v[k]||'';b.classList.toggle('is-next',k===v.length);});};i.oninput=()=>{i.value=i.value.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g,'');draw();if(i.value.length===4)f.requestSubmit();};f.noValidate=true;f.append(boxes,i);draw();f.onsubmit=e=>{e.preventDefault();if(i.value.length===4)done(i.value).finally(()=>{i.value='';draw();});};return f;
}
function ask(h){
 sheet(h.name||'التلفاز',box=>{const state=el('p','soft','اكتب الرقم الظاهر على شاشته مرة واحدة، وسيتصل بعدها تلقائيا');const f=digits(async code=>{state.textContent='جار الاتصال…';try{const made=await shell.homePair(h.id?{home:h.id}:{at:h.at},code);shell.buzz('done');closeSheet();homes=[made,...homes.filter(x=>x.id!==made.id)];note(`«${made.name}» متصل`);await open(made);firstTime();}catch(e){state.textContent=why(e);shell.buzz('no');}});box.append(state,f);setTimeout(()=>f.querySelector('input').focus(),380);});
}
function byHand(){sheet('اكتب عنوان التلفاز',box=>{const f=el('form','ask-link'),i=el('input');Object.assign(i,{dir:'ltr',inputMode:'decimal',placeholder:'192.168.1.9',autocomplete:'off'});i.setAttribute('aria-label','عنوان التلفاز');const b=button('main','متابعة','',()=>{});b.type='submit';f.noValidate=true;f.append(el('p','soft','تجده تحت الرقم على شاشة التلفاز'),i,b);f.onsubmit=e=>{e.preventDefault();const at=i.value.trim().replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));if(!/^(?:10|127|172|192)\.[\d.]+(?::\d{2,5})?$/.test(at))return note(WHY.address);closeSheet();setTimeout(()=>ask({at,name:'التلفاز'}),340);};box.append(f);i.focus();});}
function pairing(){
 view='pair';shown='';const p=S.remote,known=homes.filter(h=>h.known),fresh=homes.filter(h=>!h.known),box=el('div','list pair-page'),row=(h,small,go)=>{const b=button('row tv-row','','tv',go),t=el('span'),n=el('strong','',h.name);n.dir='auto';b.setAttribute('aria-label',h.name);t.append(n,el('small','',small));b.append(t);return b;};
 const scene=el('div','tv-scene');scene.append(el('i'));
 box.append(scene,el('h1','',known.length?'أجهزة التلفاز':fresh.length?'وجدنا تلفازك':'التحكم بالتلفاز'),el('p','soft',known.length||fresh.length?'اختر التلفاز':'افتح Infinity Studio على التلفاز، واربط الهاتف بالشبكة نفسها'));
 for(const h of known)box.append(row(h,h.here?'متاح على الشبكة':'غير ظاهر الآن',()=>open(h)));for(const h of fresh)box.append(row(h,'المرة الأولى: ستكتب رقما من شاشته',()=>ask(h)));
 if(!homes.length)box.append(el('i','spin'));box.append(button('row','إعادة البحث','',()=>{homes=homes.filter(h=>h.known);pairing();void look();}),button('row','كتابة العنوان يدويا','',byHand),button('row','تثبيت التطبيق على تلفاز أندرويد','',giftSheet));p.replaceChildren(app.bar(round('home','رجوع',()=>app.back()),el('h2','','التلفاز'),el('span','round')),box);p.className='s-remote is-pairing';
}
async function open(h){home=h;on=false;s=null;list=[];set=null;localStorage.setItem('infinity.home',h.id);shell.homeOpen(h.id);view='remote';shown='';paint();}
/** Right after the first meeting the television is empty: everything of this phone may go there at once. */
function firstTime(){setTimeout(()=>{if(on&&lib.accounts.length)sheet('هل التلفاز جديد؟',box=>box.append(el('p','soft','ننقل إليه اشتراكاتك ومظهر التطبيق وقوائمك وما بدأته، ليصبح مثل هاتفك تماما'),button('main','نقل كل شيء','',()=>{closeSheet();void moveAll();}),button('row','لاحقا','',()=>closeSheet())));},1400);}
async function moveAll(){
 note('جار نقل كل شيء إلى التلفاز');try{const {ids={}}=await shell.homeGive(['accounts','mind','cloud']);const x={op:'move',data:pack(),ids,sports:await sportsPicks()};if(JSON.stringify(x).length>3000000)delete x.data.nights;tell(x);}catch(e){note(why(e));}
}

/* ---- the app itself, for a television of Android ---- */
const GIFT={other:'هذا ليس ملف Infinity Studio للتلفاز',phone:'هذا ملف الهاتف. اختر الملف الذي يتضمن اسمه TV',full:'لا توجد مساحة كافية على الهاتف',net:'اربط الهاتف بشبكة Wi-Fi أولا',line:'تعذر تجهيز الملف'};
const NEWS={run:'جار الإرسال إلى التلفاز',ask:'وافق على التحديث من شاشة التلفاز',no:'ألغي التحديث من التلفاز',refused:'رفض التلفاز الملف',away:'فتحنا التطبيق على التلفاز. اضغط مجددا',none:'لا يمكن تحديث النسخة المثبتة على التلفاز من هنا. نزلها من المتصفح مرة واحدة',line:'توقف التحديث. تحقق من الشبكة ثم أعد المحاولة'};
let giftNews=null,giftDraw=null;
function giftSheet(){
 sheet('التطبيق على التلفاز',box=>{
  const body=el('div','gift'),news=el('p','soft gift-news');news.setAttribute('role','status');box.append(body,news);giftNews=m=>{news.replaceChildren(el('span','',NEWS[m.state]||''),...(m.state==='run'?[el('b','',` ${m.part}%`)]:[]));};
  const file=g=>button('row',g.tv?'تغيير ملف التلفاز':'اختيار ملف التلفاز','',()=>void shell.gift('pick').catch(()=>note(GIFT.line)));
  const draw=g=>{const at=el('strong','gift-at',g.at);at.dir='ltr';const up=set?.renew&&home&&on;
   body.replaceChildren(el('p','soft','افتح هذا العنوان من متصفح التلفاز أو تطبيق Downloader، والجهازان على الشبكة نفسها'),at,el('p','soft',g.tv?`ملف التلفاز ${g.tv}`:'بدون ملف التلفاز سينزل ملف الهاتف. سيعمل، لكن لن يتحكم الهاتف بالتطبيقات الأخرى'),
    ...(up&&g.tv?[button('main',`تحديث «${home.name}»`,'',()=>void shell.gift('send').catch(e=>note(GIFT[e?.message]||GIFT.line)))]:[]),...(up&&set.version?[el('p','soft',`على التلفاز الآن ${set.version}`)]:[]),file(g));};
  giftDraw=()=>shell.gift('state').then(draw,()=>{});shell.gift('open').then(draw,e=>{body.replaceChildren(el('p','soft',GIFT[e?.message]||GIFT.line));});
  const watchShut=setInterval(()=>{if(!body.isConnected){clearInterval(watchShut);giftNews=giftDraw=null;void shell.gift('close').catch(()=>{});}},1000);
 });
}

/* ---- the frame that every way of the remote stands in ---- */
const pictureOf=()=>s?.playing?.l||s?.around?.row?.l||'';
function hang(){const src=pic(pictureOf(),720);if(src===art)return;art=src;const a=S.remote.querySelector('.rm-art');if(!a)return;const i=el('i');if(src){const m=new Image();m.onload=()=>{i.style.backgroundImage=`url("${src}")`;a.append(i);for(const o of [...a.children])if(o!==i)setTimeout(()=>o.remove(),700);};m.onerror=()=>{};m.src=src;}else a.replaceChildren();}
function frame(mode,...inner){
 const p=S.remote,bar=el('div','rm-bar'),name=button('rm-name',home?.name||'','',()=>{shell.homeClose();on=false;pairing();void look();});name.dir='auto';
 bar.append(round('gear','إعدادات التلفاز',()=>settings(),''),name,round('off','إيقاف التلفاز',()=>sheet('إيقاف التلفاز؟',box=>box.append(button('main','إيقاف','',()=>{closeSheet();act('power');}),button('row','إبقاء','',()=>closeSheet()))),''));
 const deck=el('div','deck'),vol=el('div','vol'),line=el('u'),mic=button('mic-go','','mic',()=>void speak());vol.innerHTML=icon('sound');line.append(el('i'));vol.append(line);mic.setAttribute('aria-label','تحدث بما تريد');vol.setAttribute('role','slider');vol.setAttribute('aria-label','صوت التلفاز');vol.tabIndex=0;
 let from=null,sent=0;const level=v=>{v=Math.max(0,Math.min(1,v));s&&(s.vol=v);vol.style.setProperty('--v',v);if(Date.now()-sent>90){sent=Date.now();act('volume',{v});}};
 vol.onpointerdown=e=>{vol.setPointerCapture(e.pointerId);from={x:e.clientX,v:s?.vol??.5};};vol.onpointermove=e=>{if(!from)return;const d=(e.clientX-from.x)/line.clientWidth*(document.documentElement.dir==='rtl'?-1:1);level(from.v+d);};vol.onpointerup=vol.onpointercancel=e=>{if(from){sent=0;if(e.type==='pointerup'&&Math.abs(e.clientX-from.x)<8&&e.target.closest?.('svg')||e.type==='pointerup'&&Math.abs(e.clientX-from.x)<8&&Math.abs(e.clientX-(vol.firstChild.getBoundingClientRect().left+11))<26)hush();else level(s?.vol??.5);}from=null;};louder=d=>{sent=0;level((s?.vol??.5)+d);};const hush=()=>{shell.buzz('done');if((s?.vol??0)>.01){quietAt=s.vol;level(0);}else level(quietAt||.3);};vol.onkeydown=e=>{const d={ArrowUp:.05,ArrowDown:-.05}[e.key];if(d){e.preventDefault();sent=0;level((s?.vol??.5)+d);}};
 deck.append(vol,mic,round('keys','الكتابة من هنا',()=>typing(),'keys-go'));art='-';p.className='s-remote is-'+mode;p.replaceChildren(el('div','rm-art'),el('div','rm-shade'),bar,...inner,el('p','rm-off soft','جار الاتصال بالتلفاز'),deck);hang();
}
function paint(){
 if(app.now()!=='remote'||view!=='remote')return;const w=s?.playing,runs=w&&!w.error&&(w.live||w.full);if(!runs)free=false;const mode=runs&&!free?w.live?'live':'play':'pad';if(shown!==mode){shown=mode;({pad,play,live})[mode]();}
 const p=S.remote;p.classList.toggle('is-away',!on);if(s?.vol!=null){const v=p.querySelector('.vol');v.style.setProperty('--v',s.vol);if(v.dataset.mute!==String(s.vol<.01)){v.dataset.mute=String(s.vol<.01);v.querySelector('svg').outerHTML=icon(s.vol<.01?'mute':'sound');}}if(!dragging)fresh?.();hang();
}
let fresh=null,louder=()=>{};

/* ---- looking round: a ring of metal with the film in its middle, or a pad of glass for a finger that slides ---- */
const PLACES=[['movies','الأفلام'],['series','المسلسلات'],['live','القنوات'],['sports','الرياضة'],['lists','قوائم التشغيل'],['find','ابحث']];
const place=(go,name)=>button('chip',name,'',()=>{shell.buzz('tick');go==='find'?(act('go',{page:'find'}),typing()):act('go',{page:go});});
function pad(){
 const flat=localStorage.getItem('infinity.hand')==='glass',title=el('h1','rm-title'),line=el('div','jumps'),film=button('chip is-film','','',()=>{free=false;shown='';paint();}),turnOver=round('hand',flat?'حلقة الأزرار':'لوحة اللمس',()=>{localStorage.setItem('infinity.hand',flat?'ring':'glass');shown='';paint();},'pad-kind');
 line.append(film,...PLACES.map(([k,t])=>place(k,t)));
 const tools=el('div','tools');tools.append(tool('home','رجوع',()=>key('back')),tool('house','الرئيسية',()=>key('home')),tool('list','القائمة',()=>key('menu')),tool('apps','التطبيقات',()=>appsSheet()),tool('more','المزيد',()=>moreSheet()));
 const body=flat?glass():ring();frame('pad',title,body.box,turnOver,line,tools);
 fresh=()=>{const a=s?.around,w=s?.playing;title.textContent=a?.row?.t||(s?.away?'تطبيق آخر يعمل على التلفاز':a?.name||'');title.dir='auto';film.hidden=!w||!!w.error;film.textContent=w?.t||'';film.dir='auto';body.fresh(a);};
}
/** Four keys and one in the middle, that a thumb finds without looking. Held down, an arrow goes on by itself. */
function ring(){
 const box=el('div','ring'),canvas=el('canvas'),mid=el('div','ring-mid'),word=el('b'),draw=dial(canvas,document.documentElement.dataset.look,css);mid.append(word);box.append(canvas,mid);
 for(const [d,t] of [['up','up'],['down','down'],['left','up'],['right','up']]){const a=el('span','way-'+d);a.innerHTML=icon(t);box.append(a);}
 box.setAttribute('role','application');box.setAttribute('aria-label','الأسهم حول الزر، والزر للاختيار');box.tabIndex=0;box.onkeydown=arrows;
 let p=null,again,held,src='';const lamps=()=>{const w=s?.playing;return w?.d?w.at/w.d:0;},spot=way=>draw(lamps(),0,way&&{up:[0,-117],down:[0,117],left:[-117,0],right:[117,0]}[way]);
 const stop=()=>{clearTimeout(again);clearInterval(again);clearTimeout(held);p=null;mid.classList.remove('is-down');spot();};
 const go=way=>{key(way);spot(way);};
 box.onpointerdown=e=>{
  const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*340-170,y=(e.clientY-r.top)/r.height*340-170,far=Math.hypot(x,y);if(far>166)return;e.preventDefault();stop();box.setPointerCapture(e.pointerId);
  if(far<=92){p={mid:true,x:e.clientX,y:e.clientY,n:0};mid.classList.add('is-down');held=setTimeout(()=>{if(p&&!p.n){p.n=1;key('hold');shell.buzz('done');}},560);return;}
  const way=Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'down':'up';p={way};go(way);again=setTimeout(()=>{again=setInterval(()=>go(way),130);},420);
 };
 // The middle is a small pad too: a finger that slides over it moves the light.
 box.onpointermove=e=>{if(!p?.mid)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;if(Math.max(Math.abs(dx),Math.abs(dy))<40)return;clearTimeout(held);p.n++;p.x=e.clientX;p.y=e.clientY;key(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');};
 box.onpointerup=()=>{if(p?.mid&&!p.n){key('ok');shell.buzz('done');}stop();};box.onpointercancel=stop;
 spot();
 return {box,fresh(a){const row=a?.row,now=row?pic(row.l,300):'';word.textContent=row?row.t:'اختيار';word.dir='auto';if(now!==src){src=now;for(const m of [...mid.querySelectorAll('img')])m.remove();if(now){const m=new Image();m.alt='';m.onload=()=>m.classList.add('is-in');m.onerror=()=>m.remove();m.src=now;mid.append(m);}}if(!p)spot();}};
}
const arrows=e=>{const k={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'ok',Escape:'back'}[e.key];if(k){e.preventDefault();e.stopPropagation();key(k);}};
function glass(){
 const glass=el('div','pad'),row=el('div','pad-row'),word=el('p','pad-word'),spot=el('b','spot');row.dir='ltr';glass.append(row,word,spot);for(const [d,i] of [['up','up'],['down','down'],['left','up'],['right','up']]){const a=el('span','way-'+d);a.innerHTML=icon(i);glass.append(a);}
 glass.setAttribute('role','application');glass.setAttribute('aria-label','مرر إصبعك للتنقل، واضغط للاختيار');glass.tabIndex=0;glass.onkeydown=arrows;
 let p=null,held;const STEP=54;
 glass.onpointerdown=e=>{glass.setPointerCapture(e.pointerId);p={x:e.clientX,y:e.clientY,n:0,at:Date.now()};spot.classList.add('is-on');move(e);held=setTimeout(()=>{if(p&&!p.n){p.n=1;key('hold');shell.buzz('done');}},560);};
 const move=e=>{const r=glass.getBoundingClientRect();spot.style.transform=`translate(${e.clientX-r.left}px,${e.clientY-r.top}px)`;};
 glass.onpointermove=e=>{if(!p)return;move(e);const dx=e.clientX-p.x,dy=e.clientY-p.y,far=Math.max(Math.abs(dx),Math.abs(dy));if(far<STEP*(p.n?.92:.62))return;clearTimeout(held);p.n++;p.x=e.clientX;p.y=e.clientY;key(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');};
 glass.onpointerup=e=>{clearTimeout(held);spot.classList.remove('is-on');if(p&&!p.n&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<16){const r=glass.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;key(x<.14?'left':x>.86?'right':y<.14?'up':y>.86?'down':'ok');}p=null;};glass.onpointercancel=()=>{clearTimeout(held);spot.classList.remove('is-on');p=null;};
 const cards=new Map();return {box:glass,fresh(a){
  const film=a?.row,near=film?a.row_of:[];word.textContent=film?'':a?.name||'';word.dir='auto';row.classList.toggle('is-on',!!film);
  const keep=new Set();near.forEach((c,k)=>{const id=c.t+c.l;keep.add(id);let i=cards.get(id);if(!i){i=el('span','pad-card');i.append(el('b','',c.t));const src=pic(c.l,300);if(src){const m=new Image();m.alt='';m.onload=()=>i.classList.add('is-in');m.onerror=()=>m.remove();m.src=src;i.append(m);}cards.set(id,i);row.append(i);}
   // On the television the rows run from the right in Arabic, and so they do here.
   const d=(k-a.at)*(tongue.now==='ar'?-1:1);i.style.setProperty('--d',d);i.style.setProperty('--w',d?0:1);});for(const [id,i] of cards)if(!keep.has(id)){i.remove();cards.delete(id);}
 }};
}

/* ---- a film runs: the dial ---- */
function play(){
 const title=el('h1','rm-title'),sub=el('p','rm-sub soft'),box=el('div','dial'),canvas=el('canvas'),mid=button('dial-go','','play',()=>{shell.buzz('done');act('toggle');}),now=el('b','dial-at'),left=el('small','dial-left'),draw=dial(canvas,document.documentElement.dataset.look,css);now.dir=left.dir='ltr';mid.append(now,left);box.append(canvas,mid);box.setAttribute('role','slider');box.setAttribute('aria-label','موضع الفيلم');box.tabIndex=0;
 const tools=el('div','tools');tools.append(tool('home','رجوع',()=>key('back')),tool('words','الترجمة',()=>tracksSheet()),tool('playlist','القائمة',()=>lineSheet()),tool('hand','الأسهم',()=>byArrows()),tool('more','المزيد',()=>moreSheet()));
 const turns=el('div','turns'),skip=(i,t,go)=>round(i,t,()=>{shell.buzz('tick');go();},'');turns.dir='ltr';const before=skip('prevch','السابق',()=>act('previous')),after=skip('nextch','التالي',()=>act('next'));turns.append(before,skip('back','رجوع ١٠ ثوان',()=>act('jump',{d:-10})),skip('next','تقديم ١٠ ثوان',()=>act('jump',{d:10})),after);frame('play',title,sub,box,turns,tools);
 let turn=0,at=0,heard=0,p=null,held=0,raf=0;const place=()=>held&&(p||Date.now()-held<2500)?at:(s.playing.at+(s.playing.on&&!s.playing.wait?(Date.now()-heard)/1000:0));
 const paintDial=()=>{raf=0;const w=s?.playing;if(!w)return;const t=Math.min(w.d||1e9,place());draw(w.d?t/w.d:0,turn,p?.spot);now.textContent=hms(t);left.textContent=w.d?'-'+hms(w.d-t):'';box.setAttribute('aria-valuetext',hms(t));},soon=()=>{raf||=requestAnimationFrame(paintDial);};
 const angle=e=>{const r=canvas.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;return {a:Math.atan2(y,x),far:Math.hypot(x,y),x,y};};let sent=0;
 const go=()=>{held=Date.now();act('seek',{t:Math.round(at)});sent=Date.now();};
 box.onpointerdown=e=>{const w=angle(e);if(w.far<88||w.far>168||!s?.playing?.d)return;e.preventDefault();box.setPointerCapture(e.pointerId);at=place();dragging=true;p={a:w.a,rest:0,spot:[w.x/w.far*117,w.y/w.far*117]};held=Date.now();soon();};
 box.onpointermove=e=>{if(!p)return;const w=angle(e);let d=w.a-p.a;if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;p.a=w.a;turn+=d;p.spot=[w.x/w.far*117,w.y/w.far*117];p.rest+=d/(Math.PI*2)*120;const n=Math.trunc(p.rest);if(n){p.rest-=n;at=Math.max(0,Math.min(s.playing.d-3,at+n*worth(s.playing.d)));shell.buzz('tick');if(Date.now()-sent>260)go();}soon();};
 box.onpointerup=box.onpointercancel=()=>{if(!p)return;p=null;dragging=false;go();soon();};box.onkeydown=e=>{const d={ArrowRight:10,ArrowUp:60,ArrowLeft:-10,ArrowDown:-60}[e.key];if(d&&s?.playing){e.preventDefault();at=Math.max(0,place()+d);go();soon();}};
 let ran=null;fresh=()=>{const w=s?.playing;if(!w)return;heard=Date.now();title.textContent=w.t;title.dir='auto';sub.textContent=w.sub||'';before.disabled=!w.sides?.[0];after.disabled=!w.sides?.[1];const k=w.on?'pause':'play';if(ran!==k){ran=k;mid.querySelector('svg').outerHTML=icon(k);mid.setAttribute('aria-label',w.on?'إيقاف':'تشغيل');}soon();};
 const clock=setInterval(()=>{if(!box.isConnected)return clearInterval(clock);if(s?.playing?.on&&!document.hidden)soon();},500);
}
const pickSheet=(title,fill)=>{tracks=null;keysFree=fill;act('tracks');sheet(title,box=>{box.append(el('i','spin is-on'));keysFree=t=>{if(!box.isConnected)return;for(const x of [...box.children].slice(1))x.remove();fill(box,t);};});};
function tracksSheet(){pickSheet('الصوت والترجمة',(box,t)=>{
 const a=t.audio||[],x=t.text||[],v=(t.video||[]).filter(t=>t.h),go=kind=>k=>act('track',{kind,k});if(a.length>1)trackList(box,'لغة الصوت',a.map((t,k)=>[t.k,trackName(t,k,'صوت'),t.can]),a.find(t=>t.on)?.k,go('audio'));
 if(x.length)trackList(box,'الترجمة',[['off','بدون ترجمة'],...x.map((t,k)=>[t.k,trackName(t,k,'ترجمة'),t.can])],x.find(t=>t.on)?.k||'off',go('text'));else box.append(el('p','soft','لا تحتوي هذه النسخة على ترجمة منفصلة'));
 if(v.length>1)trackList(box,'الجودة',[['','تلقائي'],...[...v].sort((p,q)=>q.h-p.h).map(t=>[t.k,t.h+'p',t.can])],'',go('video'));
});}
/** What comes one after the other on the television: a press goes to it. */
function lineSheet(){pickSheet(s?.playing?.live?'القنوات':'قائمة التشغيل',(box,t)=>{const l=t.line;if(!l?.rows.length)return void box.append(el('p','soft','لا توجد قائمة قيد التشغيل'));const g=el('div','pick-list');l.rows.forEach((name,n)=>{const k=n+l.from,b=button('row',named(name),'',()=>{closeSheet();shell.buzz('done');act('pick',{k});});b.dir='auto';b.setAttribute('aria-current',String(k===l.at));g.append(b);});box.append(g);requestAnimationFrame(()=>g.querySelector('[aria-current=true]')?.scrollIntoView({block:'center'}));});}
/** The places of a film. */
function scenes(){pickSheet('المشاهد',(box,t)=>{
 const d=s?.playing?.d||0,g=el('div','marks');if(!d)return void box.append(el('p','soft','جار فتح الفيلم'));const step=d>5400?600:d>2400?300:120;for(let k=0;k<d-20;k+=step){const b=button('chip',hms(k),'',()=>{closeSheet();act('seek',{t:k});});b.dir='ltr';b.setAttribute('aria-checked',String(s.playing.at>=k&&s.playing.at<k+step));g.append(b);}box.append(g);
});}

/* ---- a channel is on: the drum ---- */
function live(){
 const told=el('p','rm-next'),drum=el('div','drum'),lines=el('div','drum-lines');drum.append(lines);drum.setAttribute('role','listbox');drum.setAttribute('aria-label','القنوات');drum.tabIndex=0;const H=88;
 const tools=el('div','tools');tools.append(tool('home','رجوع',()=>key('back')),tool('again','السابقة',()=>act('last')),tool('digits','أرقام',()=>digitsSheet()),tool('heart','المفضلة',()=>act('loved')),tool('apps','الباقات',()=>act('shelves')),tool('more','المزيد',()=>moreSheet()));const turns=el('div','turns');turns.dir='ltr';turns.append(round('prevch','القناة السابقة',()=>{shell.buzz('tick');act('previous');},''),round('nextch','القناة التالية',()=>{shell.buzz('tick');act('next');},''));frame('live',told,drum,turns,tools);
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

/* ---- what is needed now and then ---- */
/** The arrows while a film goes on: the keys of the player itself. */
const byArrows=()=>{free=true;shown='';paint();key('up');};
function moreSheet(){
 const w=s?.playing&&!s.playing.error?s.playing:null,go=(i,t,small,f)=>{const b=button('row tv-row','',i,()=>{closeSheet();shell.buzz('tick');f();}),x=el('span');b.setAttribute('aria-label',t);x.append(el('strong','',t),...(small?[el('small','',small)]:[]));b.append(x);return b;};
 sheet('المزيد',box=>{box.append(...(w?[...(shown==='pad'?[]:[go('hand','الأسهم','التنقل على شاشة التلفاز',byArrows)]),go('heart',w.loved?'إزالة من المفضلة':'إضافة إلى المفضلة','',()=>act('love')),go('phone','متابعة هنا','يتوقف على التلفاز ويتابع على الهاتف',()=>act('take')),...(w.live?[go('playlist','القنوات','',()=>setTimeout(lineSheet,320)),go('ball','المباريات','',()=>act('go',{page:'sports'}))]:[go('list','المشاهد','الانتقال إلى دقيقة محددة',()=>setTimeout(scenes,320)),go('seat','بدء سهرة','',()=>act('evening')),go('full','مقاس الصورة','ملء الشاشة أو العودة إلى المقاس الأصلي',()=>act('fit'))])]:[]),
  go('moon','مؤقت السكون',still?`سيتوقف التلفاز بعد ${still} دقيقة`:'إيقاف تلقائي بعد مدة',()=>setTimeout(sleepSheet,320)),...(s?.first?[go('plug','المداخل','HDMI والأجهزة المتصلة',()=>act('inputs')),go('gear','لوحة التحكم','الشبكة والصوت والتطبيقات',()=>act('panel'))]:[]),go('keys','الكتابة على التلفاز','',()=>setTimeout(typing,320)));});
}
function sleepSheet(){sheet('مؤقت السكون',box=>{const g=el('div','marks is-sleep');for(const m of [15,30,45,60,90,120]){const b=button('chip',`${m} دقيقة`,'',()=>{closeSheet();still=m;act('sleep',{m});note(`سيتوقف التلفاز بعد ${m} دقيقة`);});g.append(b);}box.append(g,...(still?[button('row is-bad','إلغاء مؤقت السكون','',()=>{closeSheet();still=0;act('sleep',{m:0});note('ألغي مؤقت السكون');})]:[]));});}
function digitsSheet(){sheet('رقم القناة',box=>{const at=el('p','digits-at'),g=el('div','digits');let v='',gone;at.dir=g.dir='ltr';at.setAttribute('aria-live','polite');const on=d=>{clearTimeout(gone);v=(v+d).slice(-5);at.textContent=v;key(d);gone=setTimeout(()=>{v='';at.textContent='';},1500);};for(const d of '1234567890')g.append(button('chip',d,'',()=>on(d)));box.append(at,g);});}

/* ---- the voice and the letters ---- */
let hearing=false;
async function speak(){
 const b=S.remote.querySelector('.mic-go');if(hearing){shell.deaf();return;}hearing=true;b?.classList.add('is-on');shell.buzz('done');act('volume',{v:s?.vol??.5});const box=S.remote.querySelector('.rm-off'),ear=(()=>{let last=0;return x=>{const now=Date.now();if('v' in x&&now-last<90)return;if('v' in x)last=now;act('ear',x);};})();ear({s:'on'});shell.heed=ear;const r=await shell.listen(tongue.voice).catch(()=>({why:'none'}));shell.heed=null;hearing=false;if(!r.text)ear({s:'off'});b?.classList.remove('is-on');
 if(r.text){note(r.text);act('ask',{text:r.text});}else note(r.why==='permission'?'اسمح للتطبيق باستخدام الميكروفون':r.why==='line'?'لا يوجد اتصال بالإنترنت':'لم أسمعك. أعد من فضلك');if(box)box.dataset.x='';
}
function typing(){
 sheet('الكتابة على التلفاز',box=>{const f=el('form','ask-link'),i=el('input'),b=button('main','تم','',()=>{});i.dir='auto';i.placeholder=s?.around?.field?'اكتب هنا':'ابحث عن فيلم أو قناة';i.setAttribute('aria-label',i.placeholder);i.enterKeyHint='search';b.type='submit';f.noValidate=true;let due;i.oninput=()=>{clearTimeout(due);due=setTimeout(()=>tell({op:'text',text:i.value}),220);};f.onsubmit=e=>{e.preventDefault();clearTimeout(due);tell({op:'text',text:i.value,done:true});closeSheet();};f.append(i,b);box.append(f);setTimeout(()=>i.focus(),340);});
}

/* ---- the settings of the television ---- */
const put=(k,v)=>{tell({op:'set',k,v});shell.buzz('tick');};
function settings(){view='settings';shown='';fresh=null;set=null;tell({op:'settings'});paintSettings();}
function paintSettings(){
 const p=S.remote,box=el('div','list me tv-set'),old=p.querySelector('.tv-set')?.scrollTop||0;p.className='s-remote is-settings';
 const bar=app.bar(round('home','رجوع',()=>app.back()),el('h2','','إعدادات التلفاز'),el('span','round'));
 if(!set){box.append(el('p','soft',on?'جار قراءة إعدادات التلفاز':'التلفاز غير متصل الآن'),el('i','spin is-on'));p.replaceChildren(bar,box);return;}
 const looks=el('div','looks');looks.setAttribute('role','radiogroup');looks.setAttribute('aria-label','مظهر التلفاز');for(const [k,t] of set.looks){const b=el('button');b.type='button';b.dataset.look=k;b.setAttribute('role','radio');b.setAttribute('aria-checked',String(set.look===k));b.append(el('span','',t));b.onclick=()=>{for(const x of looks.children)x.setAttribute('aria-checked',String(x===b));put('look',k);};looks.append(b);}
 const subs=el('div','tv-subs');for(const a of set.accounts){const b=el('button','row'),t=el('span'),n=el('strong','',a.name);b.type='button';n.dir='auto';t.append(n,el('small','',a.id===set.now?'يعرض الآن':'اضغط لتشغيله أو حذفه'));b.append(t);b.setAttribute('aria-current',String(a.id===set.now));b.onclick=()=>sheet(a.name,box=>box.append(...(a.id===set.now?[]:[button('main','تشغيل هذا الاشتراك','',()=>{closeSheet();put('account',a.id);})]),button('row is-bad','حذف من التلفاز','',()=>{closeSheet();put('part',a.id);})));subs.append(b);}
 subs.append(button('row add','إرسال اشتراكات هاتفي','',async()=>{try{await shell.homeGive(['accounts']);note('أضيفت الاشتراكات إلى التلفاز');setTimeout(()=>tell({op:'settings'}),900);}catch(e){note(why(e));}}));
 const copies=read(),mine=copies[home.id];
 const safe=el('div','two');safe.append(button('row',mine?`آخر نسخة احتياطية ${new Intl.DateTimeFormat(tongue.place,{day:'numeric',month:'long'}).format(mine.at)}`:'إنشاء نسخة احتياطية','',()=>{wantCopy=true;tell({op:'copy'});}),...(mine?[button('row','استعادة النسخة','',()=>sheet('استعادة النسخة على التلفاز؟',box=>box.append(el('p','soft','سيعود المظهر والخيارات والقوائم وما بدأته كما كانت يوم النسخة'),button('main','استعادة','',()=>{closeSheet();tell({op:'move',data:mine.data,sports:mine.sports,order:mine.order,hidden:mine.hidden,front:mine.front});}),button('row','لا','',()=>closeSheet()))))]:[]));
 const row=(i,t,small,go)=>{const b=button('row tv-row','',i,go),x=el('span');b.setAttribute('aria-label',t);x.append(el('strong','',t),el('small','',small));b.append(x);return b;};
 /* A television that is older than its colours says nothing of them. */const tones=el('div','tones');if(set.tones){tones.setAttribute('role','radiogroup');tones.setAttribute('aria-label','لون التلفاز');for(const [k,t] of set.tones){const b=el('button','tone'),p=el('i');b.type='button';p.dataset.look=set.look==='day'?'day':'gold';p.dataset.tone=k;p.innerHTML=icon('check');b.append(p,el('span','',t));b.setAttribute('role','radio');b.setAttribute('aria-checked',String(set.tone===k));b.onclick=()=>{for(const x of tones.children)x.setAttribute('aria-checked',String(x===b));put('tone',k);};tones.append(b);}}
 box.append(button('main','نقل كل إعدادات هاتفي إلى التلفاز','',()=>void moveAll()),el('h2','','المظهر'),looks,...(set.tones?[tones]:[]),el('h2','','الاشتراكات'),subs,el('h2','','التشغيل'),...choiceRows(set.own,(k,v)=>put(k,v)),el('h2','','التلفاز'),
  row('apps','التطبيقات وترتيبها',set.launcher?'على الشاشة الرئيسية':'افتحها من هنا',()=>orderSheet()),row('spark','المساعد',set.mind?'جاهز':'يلزم مفتاحه من هاتفك',async()=>{if(set.mind)return note('المساعد يعمل على التلفاز');try{await shell.homeGive(['mind']);note('نقل المفتاح مشفرا إلى التلفاز');setTimeout(()=>tell({op:'settings'}),900);}catch(e){note(e?.message==='none'?'اكتب مفتاح المساعد على الهاتف أولا':why(e));}}),
  row('lock','قفل الأطفال',set.lock?'متوقف':'مفتوح',()=>set.lock?put('lock',false):askPin('تفعيل قفل الأطفال',async pin=>{put('lock',pin);return true;},'اختر أربعة أرقام. ستختفي أقسام الكبار من التلفاز')),
  row('far','التحكم داخل التطبيقات الأخرى',set.hand?'مفعل':'يلزم إذن من التلفاز مرة واحدة',()=>{if(!set.hand)act('hand');note(set.hand?'التحكم يعمل داخل كل التطبيقات':'أكمل على شاشة التلفاز: فعل Infinity Studio في صفحة إمكانية الوصول');}),
  row('save','إصدار التطبيق على التلفاز',set.version||'يلزم تحديثه من المتصفح',giftSheet),
  choice('لغة التلفاز',TONGUES,set.tongue,v=>put('tongue',v)),el('h2','','نسخة احتياطية'),safe,button('row is-bad','فصل الهاتف عن التلفاز','',()=>sheet('فصل الهاتف؟',box=>box.append(el('p','soft','سيلزم رقم جديد من شاشته لإعادة الاتصال'),button('row is-bad','نعم، افصله','',()=>{closeSheet();shell.homePart(home.id);homes=homes.filter(h=>h.id!==home.id);home=null;on=false;pairing();void look();}),button('row','لا','',()=>closeSheet())))),el('div','dock-gap'));
 p.replaceChildren(bar,box);box.scrollTop=old;
}
let wantCopy=false;
const read=()=>{try{return JSON.parse(localStorage.getItem('infinity.copies'))||{};}catch{return {};}};
function keepCopy(m){if(!wantCopy)return;wantCopy=false;const all=read();all[home.id]={at:Date.now(),data:m.data,sports:m.sports,order:m.order,hidden:m.hidden,front:m.front};try{localStorage.setItem('infinity.copies',JSON.stringify(all));note('حفظت النسخة على الهاتف');}catch{note('المساحة غير كافية');}paintSettings();}
function appsSheet(){
 if(!set){wantSettings=true;tell({op:'settings'});apps=appsSheet;return;}apps=null;
 sheet('فتح على التلفاز',box=>{const g=el('div','app-grid');for(const a of set.apps){const b=button('row',a.name,'',()=>{closeSheet();act('launch',{id:a.id});});b.dir='auto';g.append(b);}if(!set.apps.length)g.append(el('p','soft','لا توجد تطبيقات أخرى'));box.append(g);set=null;});
}
function orderSheet(){
 sheet('ترتيب التطبيقات',box=>{const g=el('div','order');let l=[...set.apps];const draw=()=>g.replaceChildren(...l.map((a,n)=>{const r=el('div','order-row'),b=button('row',a.name,'',()=>{closeSheet();act('launch',{id:a.id});});b.dir='auto';const mv=(i,t,to)=>{const k=round(i,`${t} ${a.name}`,()=>{l.splice(to,0,...l.splice(n,1));draw();put('order',l.map(a=>a.id));},'');k.disabled=to<0||to>=l.length;return k;},away=round(a.hidden?'plus':'close',`${a.hidden?'إظهار':'إخفاء'} ${a.name}`,()=>{a.hidden=!a.hidden;draw();put('hidden',l.filter(a=>a.hidden).map(a=>a.id));},'');b.classList.toggle('is-away',!!a.hidden);r.append(b,mv('up','لأعلى',n-1),mv('down','لأسفل',n+1),away);return r;}));draw();box.append(el('p','soft','هذا ترتيبها على الشاشة الرئيسية. اضغط الاسم لفتحه'),g);});
}

/* ---- the line to the television ---- */
function heard(m){
 if(m.op==='state'){s=m;if(view==='remote')paint();return;}if(m.op==='away'){s={...s,playing:null,around:null,away:true,vol:m.vol??s?.vol};if(view==='remote')paint();return;}
 if(m.op==='channels'){list=m.list||[];if(view==='remote'&&shown==='live')fresh?.();return;}if(m.op==='tracks'){tracks=m;keysFree?.(m);return;}
 if(m.op==='settings'){set=m;if(apps){const go=apps;apps=null;go();}else if(view==='settings'&&!document.querySelector('.back.is-on'))paintSettings();return;}
 if(m.op==='sleep'){still=m.left||0;return;}if(m.op==='copied')return keepCopy(m);if(m.op==='moved')return note('نقل كل شيء إلى التلفاز');if(m.op==='said'){if(m.text)note(m.text);return;}
 if(m.op==='renewed'){if(giftNews)giftNews(m);else if(NEWS[m.state]&&m.state!=='run')note(NEWS[m.state]);return;}
 if(m.op==='taken')return void here(m);
}
/** The film of the television goes on in this hand. */
async function here({row,ep,eps,at,live,whose}){
 const a=lib.accounts.find(a=>whose?.mark?a.mark===whose.mark:a.id===whose?.id);if(!a)return note('هذا الاشتراك غير موجود على الهاتف');if(a!==lib.now)await lib.use(a);const r={...row,acc:a.id};shown='';
 if(live){app.go('live');watch.tune(r,{});watch.full();}else watch.open(r,{ep,eps,at});
}
/** A film of this phone goes to the television, with its place. */
export function toHome(h,x){const say=()=>tell({op:'do',cmd:'play',...x,whose:{mark:lib.now.mark||'',id:lib.now.id}});if(on&&home?.id===h.id)say();else{home=h;pending=say;shell.homeOpen(h.id);}app.go('remote');view='remote';shown='';paint();}
let pending=null;
export const knownHomes=()=>shell.homes(false).then(l=>l.filter(h=>h.known),()=>[]);
export async function paintRemote(){
 shell.homeKeys(true);
 clearInterval(retry);retry=setInterval(()=>{if(app.now()==='remote'&&home&&!on&&view!=='pair'&&!document.hidden)shell.homeOpen(home.id);},4000);
 if(home){view='remote';shown='';paint();if(!on)shell.homeOpen(home.id);return;}
 homes=await shell.homes(false).catch(()=>[]);if(app.now()!=='remote')return;const last=homes.find(h=>h.known&&h.id===localStorage.getItem('infinity.home'))||homes.filter(h=>h.known)[0];if(last&&homes.filter(h=>h.known).length)return open(last);pairing();void look();
}
export const remoteBack=()=>{if(view==='settings'){view='remote';shown='';paint();return true;}return false;};
export const remoteLeft=()=>{clearInterval(retry);shell.homeKeys(false);};
export function remote(x){
 app=x;S=x.S;shell.on('home',m=>{const n=JSON.parse(m.text);if(!home||n.home!==home.id)return;const was=on;on=!!n.on;if(n.name)home.name=n.name;if(n.why==='gone'){note(WHY.gone);home=null;homes=[];pairing();void look();return;}if(on&&!was){tell({op:'hello'});pending?.();pending=null;if(view==='settings')tell({op:'settings'});}if(view==='remote')paint();});
 shell.on('gift',m=>{if(m.text)note(GIFT[m.text]||GIFT.other);else{note('ملف التلفاز جاهز');giftDraw?.();}});
 // The keys at the side of the phone are those of the television while the remote is in the hand.
 shell.on('home-vol',m=>{if(app.now()==='remote'&&on&&view==='remote')louder(+m.text*.05);});
 shell.on('home-said',m=>{let x;try{x=JSON.parse(m.text);}catch{return;}heard(x);});
}
