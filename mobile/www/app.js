/* Infinity Studio in the hand: the invitation, the ticket, the seat and the room. One film surface goes through all of them. */
import {read,enter} from './invite.js';
import {room} from './room.js';
import {pair} from './pair.js';
import {under} from './under.js';
import {ballot} from './ballot.js';
import {hostRoom,cloudWhy} from './host.js';
import {matrix} from './party/qr.js';
import {shell} from './shell.js';
import {pages,paintHome,paintShelf,paintLive,paintFind,paintTitle,paintJoin,refresh,showLead,showTitle,openTitle,playPart,besideOf,channels as channelRows,tuneTo} from './pages.js';
import {lib,pic} from './library.js';
import {drawn} from './drawn.js';
import {watch,place,wakeKeys,trackName,trackList} from './watch.js';
import {sports,paintSports,paintPicks,keep as keepPicks} from './sports.js';
import {helper} from './helper.js';
import {downloads,paintDownloads,saves} from './downloads.js';
import {send} from './share.js';
import {lists,listsPages,paintLists,listsBack,ordered,gather,whichList,entry,titleOf} from './lists.js';
import {unpack} from './shared/share-link.js';
import {onTv,tv} from './set.js';
import {television as receive} from './receive.js';
import {remote,paintRemote,remoteBack,remoteLeft} from './remote.js';
import {own,lock} from './choices.js';
import {paintMe} from './me.js';
import {tongue,TONGUES,say,joined} from './tongue.js';
import {renewals} from './renewal.js';
import {TONES,settle as setTone,toned,logoOf} from './tones.js';
import {el,button,round,face,letter,tint,seats,choice,sheet,closeSheet,note,icon} from './ui.js';
const body=document.body,html=document.documentElement,ui=document.querySelector('#ui'),film=document.querySelector('#film'),video=film.querySelector('video'),wideScreen=()=>innerWidth>innerHeight||innerWidth>=760;
/** A television has the two looks of its first screen, one dark and one bright. What comes from a phone is worn as the nearer of them. */
const LOOKS=onTv?[['gold','الليلي'],['day','النهاري']]:[['cinema','السينما'],['gold','الليلي'],['stark','ستارك'],['gate','البوابة'],['grid','الفضائي'],['gallery','المعرض'],['day','النهاري']],worn=l=>onTv?['day','gallery'].includes(l)?'day':'gold':l;
const kept=(k,d)=>{try{return {...d,...JSON.parse(localStorage.getItem('infinity.'+k)||'{}')};}catch{return d;}},save=(k,v)=>{try{localStorage.setItem('infinity.'+k,JSON.stringify(v));}catch{}};
const me=kept('me',{name:'',avatar:0}),pref=kept('pref',{look:'gold',fit:'whole',text:'normal',small:'on',chat:'clear',saves:'ask',send:'mid',door:'ask',lobby:false});if(!pref.whole){pref.whole=1;pref.fit='whole';save('pref',pref);}pref.look=worn(pref.look);
/** Whether the phone itself is dark now. Its shell says so; a browser is asked. */
const shade=matchMedia('(prefers-color-scheme:dark)');/** A television has no night of its own: there it goes by the clock. */const late=()=>{const h=new Date().getHours();return h<6||h>=18;};let dim=onTv?late():shell.native&&!shell.dev?pref.look!=='day':shade.matches;setTone(pref,dim);let nights=kept('nights',{list:[]}).list.filter(n=>n&&n.at);
let invite=null,line=null,about={},live=null,now='home',from=[],lying=false,stream=null,tonight=null,boss=null,plan=null,server=null,mind=null;

/* ---- the screens ---- */
const section=name=>{const s=el('section','s-'+name);ui.append(s);return s;},bar=(...parts)=>{const b=el('div','bar');b.append(...parts);return b;},gap=()=>el('span','round');
const pale=look=>['day','gallery'].includes(look);let mark='';
const logo=()=>{const i=new Image();i.className='logo';i.alt='Infinity Studio';i.src=mark||(pale(html.dataset.look)?'logo-day.svg':'logo.svg');return i;};
function sign(){const css=getComputedStyle(html),of=k=>css.getPropertyValue(k).trim(),put=()=>{for(const i of document.querySelectorAll('.logo'))i.src=mark||(pale(html.dataset.look)?'logo-day.svg':'logo.svg');},tone=html.dataset.tone,look=html.dataset.look;mark='';if(!tone)return put();logoOf(of('--accent'),of('--text')).then(s=>{if(html.dataset.tone!==tone||html.dataset.look!==look)return;mark=s;put();});}
const dock=()=>el('div','dock-gap'),ROOTS={home:'home',movies:'movies',series:'series',live:'live',sports:'sports',empty:'empty',invite:'empty',nights:'empty',host:'empty',server:'empty',me:'',downloads:'',lists:''};
// A television always has its rail at hand, also in the pages that a phone reaches from others.
if(onTv)Object.assign(ROOTS,{find:'find',lists:'mine',me:'me',picks:'sports'});
const tabs=el('nav','dock g'),TABS=[['home','house','الرئيسية'],['movies','reel','أفلام'],['series','shows','مسلسلات'],['live','tv','قنوات'],['sports','ball','الرياضة'],['empty','seat','السهرة']];tabs.setAttribute('aria-label','أقسام التطبيق');tabs.append(el('i'));for(const [k,i,l] of TABS){const b=button('',l,'',()=>go(k!=='empty'?k:boss?'room':invite?'invite':k));b.dataset.k=k;b.innerHTML=icon(i)+`<b>${l}</b>`;tabs.append(b);}
const myFace=()=>{const b=face({name:me.name||'حسابي',avatar:me.avatar},'mine');const w=button('round',"حسابي",'',()=>go('me'));w.setAttribute('aria-label','حسابي');w.replaceChildren(b);return w;};
const S=Object.fromEntries(['home','movies','series','live','sports','picks','find','title','join','watch','empty','scan','invite','seat','room','nights','host','server','downloads','lists','me','remote','pair'].map(n=>[n,section(n)]));

{const mid=el('div','start'),ways=el('div','ways'),way=(i,t,s,go)=>{const b=el('button','way g');b.type='button';b.innerHTML=icon(i);const w=el('span','',t);w.append(el('small','',s));b.append(w);b.onclick=go;return b;};
 if(!onTv)ways.append(way('scan','مسح الرمز','من شاشة صديقك',()=>go('scan')));ways.append(way('link','لصق الرابط','إذا وصلك في رسالة',paste));mid.append(el('h1','','شاهدوا معا'),el('p','soft','شغل فيلما من اشتراكك ليشاهده أصدقاؤك معك في اللحظة نفسها. وإذا وصلتك دعوة فادخل بها'),button('main','بدء سهرة','',()=>{plan=null;go('host');}),ways);const top=bar(logo(),el('span','ends'));top.lastChild.append(round('globe','خادم السهرة',()=>go('server')),round('time','سهراتي',()=>go('nights')));S.empty.append(top,mid,dock('empty'));}
{const eye=el('div','eye'),cam=el('video');cam.muted=cam.playsInline=true;cam.className='cam';eye.append(el('i'));S.scan.append(cam,bar(round('home','رجوع',back),el('h2','','مسح رمز الدعوة'),gap()),eye,el('p','','وجه الكاميرا إلى الرمز الظاهر في شاشة السهرة'),button('main','لصق رابط بدلا من الرمز','',paste));}

/** Reads the clipboard, and where that is refused gives a place to paste in. */
async function paste(){
 let text='';try{text=await shell.paste();}catch{}
 if(open(text))return;
 sheet('لصق رابط الدعوة',box=>{const f=el('form','ask-link'),i=el('input');i.type='url';i.dir='ltr';i.placeholder='https://';i.setAttribute('aria-label','رابط الدعوة');f.noValidate=true;const b=button('main','فتح الدعوة','',()=>{});b.type='submit';f.append(i,b);f.onsubmit=e=>{e.preventDefault();if(open(i.value))closeSheet();else note('هذا ليس رابط دعوة. انسخه كاملا من الرسالة');};box.append(el('p','soft','انسخ الرابط كاملا من الرسالة التي وصلتك'),f);i.focus();});
}

/* ---- reading a code ---- */
let camera=null,scanning=0;
async function scan(){
 const mine=++scanning,cam=S.scan.querySelector('.cam');
 try{camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280},height:{ideal:720}},audio:false});}
 catch{if(mine===scanning)note('الكاميرا غير متاحة. اسمح باستخدامها أو الصق الرابط');return;}
 if(mine!==scanning)return dark();cam.srcObject=camera;await cam.play().catch(()=>{});
 const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true}),eye='BarcodeDetector' in window&&!shell.native?new BarcodeDetector({formats:['qr_code']}):null;let wrong='';
 while(mine===scanning){
  await new Promise(ok=>setTimeout(ok,220));if(!cam.videoWidth||mine!==scanning)continue;
  const side=Math.min(cam.videoWidth,cam.videoHeight)*.8,n=c.width=c.height=Math.min(640,Math.round(side));x.drawImage(cam,(cam.videoWidth-side)/2,(cam.videoHeight-side)/2,side,side,0,0,n,n);let text='';
  try{
   if(eye)text=(await eye.detect(c))[0]?.rawValue||'';
   else{const p=x.getImageData(0,0,n,n).data;let s='';const line=new Uint8Array(n);for(let r=0;r<n;r++){for(let i=0;i<n;i++){const k=(r*n+i)*4;line[i]=(p[k]*77+p[k+1]*150+p[k+2]*29)>>8;}s+=String.fromCharCode(...line);}text=await shell.code(btoa(s),n,n);}
  }catch{}
  if(text&&mine===scanning&&!open(text)&&text!==wrong){wrong=text;note('هذا الرمز ليس دعوة سهرة');}
 }
}
function dark(){scanning++;camera?.getTracks().forEach(t=>t.stop());camera=null;S.scan.querySelector('.cam').srcObject=null;}

/* ---- the invitation ---- */
let wished=null;
/** The film of the room from the own subscription of a guest. */
let both=null;const reel=under(video,shell,{frame:()=>film,seen:()=>['room','fill'].includes(now)||floats}),crop=()=>pref.fit==='crop';
async function openShared(w){
 // A link can start the app: the saved subscriptions are read first. Whoever has none adds one, and goes on to the same film.
 if(!lib.now){const n=wished=w;await ready;if(wished!==n)return;if(!lib.now)return go('join');}wished=null;for(let k=0;k<(lib.busy?360:40)&&!lib.sizes[w.type];k++)await new Promise(ok=>setTimeout(ok,500));
 const find=name=>lib.seek({type:w.type,titles:[name],people:[],genres:[],from:0,to:0,rating:0,sort:'',n:6}).catch(()=>null);let r=w.year?await find(`${w.name} (${w.year})`):null;if(!r?.rows.length)r=await find(w.name);const one=r?.rows[0];
 if(!one||r.near&&r.rows.length>1){note(one?`لم نجد «${w.name}» تماما، وهذه أقرب النتائج`:`«${w.name}» غير موجود في اشتراكك`);if(!one)return;}
 if(one.k==='live')return watch.tune(one,{step:null,from:'live'}),go('watch');openTitle(one);if(w.episode)playPart(one,w.season||1,w.episode).catch(()=>{});
}
function open(text){
 const w=unpack(text);if(w){if(boss||live)note('غادر السهرة أولا، ثم افتح الرابط');else void openShared(w);return true;}
 const got=read(text);if(!got)return false;if(boss){note('أنه سهرتك أولا');return true;}
 if(live){if(got.token===invite?.token)return true;leave(false);}
 line?.close(false);invite=got;about={};fresh();const asked=line;
 paintInvite();go('invite');
 asked.peek().then(a=>{if(line!==asked)return;about=a;if(a.look)wear(a.look);if(a.art)poster('data:image/jpeg;base64,'+a.art);paintInvite();});return true;
}
function fresh(){const mine=line=enter(invite,{film:s=>{if(mine!==line)return;if(both?.on)stream=s;else show(s);},lost:()=>mine===line&&lost()});}
function paintInvite(){
 const s=S.invite,low=el('div','low'),a=about;s.replaceChildren(bar(logo(),round('scan','مسح رمز',()=>go('scan'))),low,dock('empty'));
 if(a.away){low.append(el('h1','','تعذر الوصول إلى السهرة'),el('p','soft',invite.kind==='home'?'هذه الدعوة على شبكة صاحبها. اربط الهاتف بالشبكة نفسها ثم أعد المحاولة':'تحقق من الإنترنت، ومن أن السهرة ما زالت مفتوحة'),button('main','أعد المحاولة','',()=>open(invite.link)));}
 else if(a.ended)low.append(el('h1','','انتهت السهرة'),el('p','soft','أنهاها صاحبها، أو انقطع اتصالك'),button('main','العودة إلى السهرة','',()=>open(invite.link)));
 else{
  if(a.live)low.append(el('span','live','السهرة مستمرة الآن'));low.append(el('h1','',a.place||(a.host?'سهرة '+a.host:'لديك دعوة')));
  if(a.host){const who=el('div','who'),f=el('div','faces'),p=el('p','',a.title?a.host+' يدعوك لمشاهدة':a.host+' ينتظرك في الغرفة');f.append(face({name:a.host,avatar:'h'}),...(a.faces||[]).slice(0,3).map(x=>face(x)));if(a.title){const t=el('strong','',a.title);t.dir='auto';p.append(t);}who.append(f,p);low.append(who);}
  else low.append(el('p','soft','اختر اسمك ومقعدك، وسيدخلك صاحب السهرة'));
  low.append(button('main','احصل على تذكرتك','',()=>{paintSeat();go('seat');}));
 }
 const past=nights.filter(n=>n.art);if(past.length){low.append(el('h2','past-word','سهرات حضرتها'));const row=el('div','past');for(const n of past.slice(0,8)){const d=el('button');d.type='button';d.setAttribute('aria-label',n.title||'سهرة');d.style.backgroundImage=`url(${n.art})`;d.onclick=()=>go('nights');row.append(d);}low.append(row);}
}
function paintSeat(){
 const s=S.seat,a=about,tick=el('form','tick g'),facts=el('div','facts'),name=el('div','name'),h=el('h1','',a.title||a.place||say('سهرة خاصة'));h.dir='auto';name.append(h);
 for(const [k,v] of [['صاحب السهرة',a.host||say('صاحب الدعوة')],['الغرفة',a.place||say('سهرة خاصة')],['حاضرون',a.count||'']])if(v!==''){const f=el('span','',k);const b=el('b','',v);b.dir='auto';f.append(b);facts.append(f);}
 const label=el('label','','اسمك في الغرفة'),input=el('input');input.value=me.name;input.maxLength=32;input.placeholder='اكتب اسمك';input.autocomplete='nickname';input.enterKeyHint='go';label.append(input);
 const pick=el('div','pick');pick.append(el('p','soft','اختر مقعدك'),seats(me.avatar,k=>{me.avatar=k;save('me',me);}));const b=button('main','دخول السهرة','',()=>{});b.type='submit';tick.noValidate=true;
 tick.append(facts,el('div','cut'),label,pick,b);tick.onsubmit=async e=>{
  e.preventDefault();me.name=input.value.trim();if(!me.name){input.focus();return note('اكتب اسمك أولا');}save('me',me);b.disabled=true;input.blur();
  // The first tap also lets the sound of the film start.
  video.muted=false;try{await line.join({name:me.name,avatar:me.avatar});}catch(err){b.disabled=false;return note(err.status===429||err.status===409?'طلبك بانتظار الموافقة. أعد المحاولة بعد قليل':'الدعوة غير متاحة، أو انتهت السهرة');}
  sitDown();
 };
 s.replaceChildren(bar(round('home','رجوع',back),el('h2','','تذكرتك'),gap()),name,tick);
}

/* ---- an evening from this phone ---- */
const giga=b=>new Intl.NumberFormat(tongue.place,{maximumFractionDigits:b<1e10?1:0}).format(b/1e9),used=s=>`استهلكت ${giga(s.used)} من ${giga(s.limit)} ج.ب مجانية هذا الشهر`;
async function askServer(){try{server=await shell.cloud('state');}catch{server={ready:false};}return server;}
function paintServer(){
 const s=S.server,f=el('form','card g'),field=(label,x)=>{const l=el('label','',label),i=el('input');Object.assign(i,{dir:'ltr',autocapitalize:'none',spellcheck:false,autocomplete:'off',...x});l.append(i);f.append(l);return i;},state=el('p','state','جار التحقق من الاتصال');f.noValidate=true;f.append(state);
 const at=field('عنوان الخادم',{type:'url',placeholder:'https://…'}),key=field('مفتاح الخادم',{type:'password',placeholder:'٦٤ حرفا ورقما'}),paste=button('row','لصق المفتاح','link',async()=>{const t=(await shell.paste().catch(()=>'')).trim();if(/^[0-9a-f]{64}$/i.test(t))key.value=t;else note('النص المنسوخ ليس مفتاح خادم');});
 const b=button('main','تحقق واحفظ','',()=>{}),gone=button('row is-bad','مسح البيانات','',()=>sheet('مسح بيانات الخادم؟',box=>box.append(el('p','soft','ستمسح من هذا الهاتف فقط'),button('row is-bad','نعم، امسحها','',async()=>{closeSheet();server=await shell.cloud('forget').catch(()=>server);paintServer();}),button('row','إبقاء','',()=>closeSheet()))));b.type='submit';
 const tell=()=>{const x=server;state.classList.toggle('is-bad',!!x?.why);state.classList.toggle('is-good',!!x?.ready&&!x.why);state.textContent=!x?'جار التحقق من الاتصال':!x.ready?'لم تسجل بيانات بعد':x.why?cloudWhy({message:x.why}):'متصل. '+used(x);gone.hidden=!x?.ready;if(x?.ready){if(!at.value)at.value=x.address;key.placeholder='محفوظ';}};
 f.append(paste,b);f.onsubmit=async e=>{e.preventDefault();document.activeElement?.blur();b.disabled=true;b.textContent='جار التحقق…';try{server=await shell.cloud('save',{address:at.value.trim(),key:key.value.trim()});key.value='';note('نجح الاتصال، وحفظت البيانات');if(from.at(-1)==='host')back();}catch(err){note(cloudWhy(err));}b.disabled=false;b.textContent='تحقق واحفظ';tell();};
 const list=el('div','list me');list.append(f,el('p','soft','يحفظ المفتاح مشفرا على هذا الهاتف ولا يظهر مجددا. يمكنك استخدام خادم تطبيق ويندوز نفسه هنا'),button('row','كيف أجهز الخادم؟','',()=>shell.steps()),gone,dock());
 s.replaceChildren(bar(round('home','رجوع',back),el('h2','','خادم السهرة'),gap()),list);tell();askServer().then(tell);
}
function paintHost(){
 const s=S.host,r=plan?.row,f=el('form','card g'),label=el('label','','اسمك في الغرفة'),input=el('input'),state=el('button','row state');state.type='button';state.onclick=()=>go('server');f.noValidate=true;
 input.value=me.name;input.maxLength=32;input.placeholder='اكتب اسمك';input.autocomplete='nickname';label.append(input);
 const film=el('div','tonight'),name=el('strong','',r?r.t:say('ستختاره من داخل الغرفة'));name.dir='auto';film.append(el('span','soft','فيلم السهرة'),name);
 const b=button('main','فتح الغرفة','',()=>{});b.type='submit';const set=(k,v)=>{pref[k]=v;save('pref',pref);};
 f.append(label,choice('باب الغرفة',[['ask','بموافقتي'],['open','مفتوح']],pref.door,v=>set('door',v)),choice('بدء الفيلم',[[false,'مباشرة'],[true,'عند جاهزية الجميع']],pref.lobby,v=>set('lobby',v)),choice('جودة الفيلم لدى أصدقائك',[['low','توفير'],['mid','عالية'],['high','أعلى']],pref.send,v=>set('send',v)),state,b,button('row','تحديد موعد لاحق','',()=>planSheet(null,plan?.row||null)),el('p','soft','يرسل جهازك الفيلم مرة واحدة مهما كان عدد أصدقائك. يفضل استخدام Wi-Fi. اعرض ما يحق لك مشاركته فقط'));
 const tell=()=>{const x=server;state.classList.toggle('is-bad',!!x&&(!x.ready||!!x.why));state.textContent=!x?'جار التحقق من الخادم':!x.ready?'اكتب بيانات خادم السهرة':x.why?cloudWhy({message:x.why}):used(x);};
 f.onsubmit=async e=>{
  e.preventDefault();me.name=input.value.trim();if(!me.name){input.focus();return note('اكتب اسمك أولا');}save('me',me);input.blur();if(server&&!server.ready)return go('server');
  b.disabled=true;b.textContent='جار فتح الغرفة…';watch.stop();video.muted=false;let made=null;
  try{made=await hostRoom({video,face:reel,crop,name:me.name,look:pref.look,wait:pref.lobby,level:pref.send,door:pref.door,changed:what=>{if(!boss||boss!==made)return;if(what==='tracks'){reTracks?.();return;}if(what==='queue'){reQueue?.();return;}if(what==='result'){void settle(boss.result.items);return;}live?.asks();if(what!=='members'){hang();}else if(now!=='room'&&boss.asking.length)note(boss.asking[0].name+' يطلب دخول السهرة');dress();},words:text=>{subs.textContent=text;subs.hidden=!text;},over:text=>{out(false);wear(pref.look);poster('');go('empty');note(text);}});}
  catch(err){b.disabled=false;b.textContent='فتح الغرفة';return note(cloudWhy(err));}
  boss=made;line=made.line;invite={link:made.url,token:''};about={title:'',place:'',host:''};const first=plan?.start;plan=null;from=[];sitDown();dress();if(first)first();else setTimeout(()=>boss===made&&inviteSheet(),700);
 };
 s.replaceChildren(bar(round('home','رجوع',back),el('h2','','تجهيز السهرة'),gap()),Object.assign(el('div','list me')));s.lastChild.append(film,f,dock());if(r)poster(pic(r.l,720));tell();askServer().then(tell);
}
/** The picture of what plays, behind the room and while it is being opened. */
const hang=()=>{const l=boss?.film?.row.l;poster(l?pic(l,720):'');};
function inviteSheet(){
 const text=()=>(boss.film?`لنشاهد معا ${boss.film.row.t}`:'لنشاهد معا')+'\n'+boss.url;
 sheet('دعوة الأصدقاء',box=>{const c=el('canvas','code'),rows=matrix(boss.url),n=rows.length+4,u=Math.max(3,Math.floor(560/n));c.width=c.height=n*u;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#140c08';rows.forEach((row,j)=>row.forEach((on,i)=>{if(on)x.fillRect((i+2)*u,(j+2)*u,u,u);}));c.setAttribute('role','img');c.setAttribute('aria-label','رمز الدعوة');
  box.append(c,el('p','soft','يمسحون الرمز أو يفتحون الرابط، والمشاهدة من التطبيق على أندرويد'),button('main','إرسال الدعوة','',()=>shell.send(text())),button('row','نسخ الرابط','',()=>{shell.copy(boss.url);note('نسخ الرابط بنجاح');}));});
}
/* What comes after the film: the host changes the order, plays one now, or puts more behind it. */
let reQueue=null,reTracks=null;
async function settle(names){
 const mine=boss,more=new Map(),same=x=>String(x??'').replace(/\s+/g,' ').trim().slice(0,80);
 for(const n of names){let row=vote.row(n);if(!row&&!boss.queue.some(x=>same(titleOf(x))===n)){const f=lib.now?await lib.find(n).catch(()=>null):null;row=f&&[...f.movie.rows,...f.series.rows].find(r=>same(r.t)===n);}if(row)more.set(n,entry(row));}
 if(!boss||boss!==mine)return;const lost=boss.settle(names,more);note(lost.length?`غير موجود في مكتبتك: ${lost.join('، ')}`:'رتبت قائمة التشغيل بالتصويت');
}
function queueSheet(){
 const b=sheet('قائمة التشغيل',box=>{
  const now_=el('div','now-on'),rows=el('div','order'),polls=el('div','pick'),keys=el('div','two');box.append(now_,rows,polls,keys);
  reQueue=()=>{
   if(!rows.isConnected||!boss){if(rows.childElementCount)reQueue=null;return;}const q=boss.queue,ep=boss.film?.eps?.[boss.film.eps.indexOf(boss.film.ep)+1];
   now_.hidden=!boss.film;if(boss.film){const t=el('span'),s=el('strong','',boss.film.row.t);s.dir='auto';t.append(el('small','','يعرض الآن'),s);now_.replaceChildren(t);}
   const st=live?.state,open=st?.votes&&!st.votes.closed||st?.order&&!st.order.closed;polls.replaceChildren(...(q.length>1&&st&&'order' in st&&!open?[button('main','التصويت على الترتيب','',()=>{closeSheet();void line.social({op:'openOrder'});})]:[]));
   rows.replaceChildren(...q.map((x,n)=>ordered(x,n,q.length,{go:()=>{closeSheet();void boss.take(n);},move:(a,b)=>boss.move(a,b),drop:k=>boss.drop(k)})));if(!q.length)rows.append(el('p','soft',ep?`القائمة فارغة، لذا ستعرض الحلقة ${ep.e} بعد هذه`:'أضف أفلاما وحلقات، ليبدأ كل منها تلقائيا بعد انتهاء ما قبله'));
  };
  keys.append(button('row','إضافة من المكتبة','',()=>lib.now?gather('إضافة إلى التالي',{has:r=>!!boss?.queue.some(x=>x.row.i===r.i&&x.row.k===r.k),toggle:r=>{const n=boss.queue.findIndex(x=>x.row.i===r.i&&x.row.k===r.k);if(n>=0)boss.drop(n);else if(!boss.put([entry(r)])&&boss.queue.length>=60)note('امتلأت هذه القائمة');}}):go('join')),button('row','فتح قائمة محفوظة','',()=>whichList(p=>lineUp(p.rows))));
  requestAnimationFrame(()=>reQueue?.());
 });b.classList.add('is-order');
}
/** Puts titles behind the film, and says so. */
function lineUp(rows){if(!boss)return;const free=!boss.film&&!boss.busy;boss.put(rows);note(free?'سيعرض الآن':rows.length===1?`«${rows[0].row.t}» أضيف إلى التالي`:`${rows.length} عناوين أضيفت إلى التالي`);}
/** A film that was asked for while another one plays: now, or after it? */
function nowOrNext(r){if(!boss.film||!boss.shown)return void boss.share({row:r,at:0});sheet(r.t,box=>box.append(button('main','إضافة إلى التالي','',()=>{closeSheet();lineUp([entry(r)]);}),button('row','عرض الآن','',()=>{closeSheet();boss.share({row:r,at:0});})));}
/** The languages of the film that everybody watches. */
function tracksSheet(){
 sheet('لغة الصوت والترجمة',box=>{
  const area=el('div','pick');box.append(area);reTracks=()=>{
   if(!area.isConnected&&area.childElementCount||!boss){reTracks=null;return;}const t=boss.tracks;area.replaceChildren();
   if(!t){if(boss.film?.studio)area.append(el('p','soft','جار قراءة لغات الفيلم'));else if(!shell.native&&!globalThis.InfinityShell)area.append(el('p','soft','غير مدعوم هنا'));else area.append(el('p','soft','سيتوقف الفيلم لحظات لقراءة لغاته، ثم يستأنف من الموضع نفسه'),button('main','قراءة اللغات','',()=>{boss.readTracks();reTracks?.();}));return;}
   const pick=(kind,k)=>{boss.track(kind,k);for(const x of t[kind])x.on=x.k===k;};
   if(t.audio.length>1)trackList(area,'لغة الصوت',t.audio.map((x,n)=>[x.k,trackName(x,n,'صوت'),x.can]),t.audio.find(x=>x.on)?.k,k=>pick('audio',k));else area.append(el('p','soft','تحتوي هذه النسخة على صوت واحد'));
   if(t.text.length){trackList(area,'الترجمة',[['off','بدون ترجمة'],...t.text.map((x,n)=>[x.k,trackName(x,n,'ترجمة'),x.can])],t.text.find(x=>x.on)?.k||'off',k=>pick('text',k));area.append(el('p','soft','يتغير الصوت لدى الجميع، وتظهر الترجمة لديك وحدك'));}else area.append(el('p','soft','لا تحتوي هذه النسخة على ترجمة منفصلة'));
  };requestAnimationFrame(()=>reTracks?.());
 });
}
const subs=el('p','film-words');subs.hidden=true;subs.dir='auto';film.append(subs);
/** What the room votes on next. */
const vote=ballot({room:()=>live&&{state:live.state,line},helper:()=>mind.vote()});
/** The way back to the room while the person looks for a film. */
const evening=button('far g','','',()=>go('room'));evening.innerHTML=icon('seat');evening.append(el('span'));body.append(evening);
function dress(){const on=!!boss&&!['room','fill'].includes(now);body.classList.toggle('is-hosting',!!boss);evening.classList.toggle('is-on',on);if(on)evening.lastChild.textContent=boss.asking.length?boss.asking[0].name+' يطلب دخول السهرة':boss.film?.row.t?`العودة إلى السهرة: ${boss.film.row.t}`:'العودة إلى السهرة';}

/* ---- the room ---- */
function sitDown(){
 watch.stop(); tonight={at:Date.now(),title:about.title||'',place:about.place||'',host:about.host||'',art:'',link:invite.link};
 const seat=line;both?.close();both=boss?null:pair({video,lib,face:reel,crop,wanted:()=>pref.source!=='host',hold:on=>seat.hold(on),shown:()=>{video.muted=false;video.hidden=false;live?.middle();},back:()=>{video.hidden=true;live?.middle();if(stream?.active&&!seat.online)show(stream);else stream=null;}});
 live=room({root:S.room,video,line,pref,boss,mine:()=>both?.on,left:()=>leave(),keep:(k,v)=>{pref[k]=v;save('pref',pref);fit();},change:(what,v)=>{
  if(what==='full')full();if(what==='tall'){const over=now!=='fill'||bare();if(bare())chat(true);go(over?'fill':'room');}if(what==='wanted')wanted(v);if(what==='small')shrink();if(what==='word')whisper(v);if(what==='invite')inviteSheet();if(what==='vote')vote.show();if(what==='queue')queueSheet();if(what==='tracks')tracksSheet();if(what==='chat')chat();if(what==='pick'){go(lib.now?'home':'join');if(lib.now)note('اختر ما ستشاهدونه');}
  if(what==='state'){both?.take(v);if(boss)dress();else if(v.look)wear(v.look);if(boss);else if(!v.film&&stream){video.hidden=true;}else if(v.film&&stream&&video.hidden&&video.videoWidth)video.hidden=false;for(const k of ['title','place'])if(v[k])tonight[k]=v[k];if(v.host?.name&&!boss)tonight.host=v.host.name;setTimeout(tellFloat);}
 }});
 shell.awake(true);fit();go('room');
}
function show(s){
 stream=s;if(video.srcObject!==s)video.srcObject=s;video.hidden=false;live?.middle();
 video.play().catch(()=>{video.muted=true;video.play().catch(()=>{});note('المس الشاشة لتشغيل الصوت');addEventListener('pointerdown',()=>{video.muted=false;video.play().catch(()=>{});note('');},{once:true,capture:true});});
}
const fit=()=>{body.dataset.fit=pref.fit;reel.fit(crop());body.classList.toggle('big-text',pref.text==='big');body.dataset.chat=pref.chat;tv.larger?.(pref.text==='big');};
const bare=()=>body.classList.contains('is-bare');
/** The chat goes out of sight and comes back, however the phone is held. While it is away the words go over the film. */
function chat(on=bare()){body.classList.toggle('is-bare',!on);if(!on)document.activeElement?.blur?.();live?.chatMoved();live?.wake();}
/** The film over the whole glass, lying down, and never cut. The chat can still be called over it. */
function full(on=!lying){
 if(on&&innerHeight>innerWidth&&innerWidth<760){if(now==='fill')go('room');lying=true;shell.turn(true);chat(false);}
 else if(lying){lying=false;shell.turn(false);chat(true);}else chat();
 edges();
}
/** A title that the room chose or that a friend wishes: found in the library, and shown before it plays. */
async function wanted(text){
 if(!boss||!text)return;if(!lib.now)return go('join');const own=vote.row(text);if(own)return void(own.k==='movie'?nowOrNext(own):openTitle(own));const r=await lib.seek({titles:[text],people:[],genres:[],from:0,to:0,rating:0,sort:'',type:'',n:12}).catch(()=>null),rows=(r?.rows||[]).filter(x=>x.k!=='live');
 if(!rows.length)return note(`لم نجد «${text}» في اشتراكك`);if(!r.near&&rows[0].k==='movie'&&rows[0].t.trim().slice(0,80)===text)return void nowOrNext(rows[0]);
 sheet('الاختيار من مكتبتك',box=>{for(const x of rows.slice(0,8)){const b=el('button','row'),t=el('span'),n=el('strong','',x.t);b.type='button';n.dir='auto';t.append(n,el('small','',joined([x.k==='series'?'مسلسل':'فيلم',x.y])));b.append(t);b.onclick=()=>{closeSheet();if(x.k==='movie')nowOrNext(x);else openTitle(x);};box.append(b);}});
}

/* ---- the small window, over other apps ---- */
const small=el('div','small'),spoken=el('p','g');let floats=false,told='',hushing;small.append(spoken);body.append(small);small.setAttribute('aria-live','off');
/** Tells the phone what the window would show. It opens it by itself when the person goes home. */
function tellFloat(){
 const own=watch.on?watch.float:null,seen=own?own.seen:!!live&&!video.hidden&&video.videoWidth>0,what={on:seen&&pref.small==='on',can:seen,w:own?.w||video.videoWidth||16,h:own?.h||video.videoHeight||9,playing:own?own.playing:!!live?.running,mic:live?.mic||''},s=JSON.stringify(what);
 if(s!==told){told=s;shell.float(what);}
 if(!floats||own)return;const lack=!live?'توقفت السهرة. افتح التطبيق':video.hidden?'بانتظار الفيلم':'';if(lack){clearTimeout(hushing);spoken.replaceChildren(lack);small.classList.add('is-on');}else if(!hushing)small.classList.remove('is-on');
}
async function shrink(){closeSheet();if(!await shell.shrink())note('النافذة الصغيرة معطلة. فعلها من إعدادات الهاتف');}
/** What a friend writes shows for a moment in the small window too. */
function whisper(m){
 if(!floats)return;const b=el('b','',m.name);b.dir='auto';spoken.replaceChildren(b,document.createTextNode(' '+(m.media?m.media.kind==='voice'?'أرسل رسالة صوتية':'أرسل صورة':m.text)));small.classList.add('is-on');
 clearTimeout(hushing);hushing=setTimeout(()=>{hushing=0;small.classList.remove('is-on');tellFloat();},5000);
}
function floated(how){
 floats=how==='on';body.classList.toggle('is-float',floats);clearTimeout(hushing);hushing=0;small.classList.remove('is-on');if(floats)closeSheet();
 // Shutting the window is a way to say "enough": no sound goes on, and nobody hears this phone any more.
 if(how==='closed'){video.pause();watch.pause();if(live?.mic==='on'){live.pressMic();note('أوقفنا الميكروفون عند إغلاق النافذة الصغيرة');}}
 tellFloat();place();if(!floats){edges();live?.wake();if(watch.on)wakeKeys();}
}
for(const e of ['play','pause','resize','loadedmetadata'])video.addEventListener(e,()=>setTimeout(tellFloat));
shell.on('float',m=>floated(m.text));shell.on('act',m=>{if(m.text==='play'){if(watch.on)watch.toggle();else live?.toggle();}if(m.text==='mic')live?.pressMic();setTimeout(tellFloat,80);});

/** A picture of the evening, taken from the film itself, for the list of the evenings. */
function remember(){
 if(!tonight||Date.now()-tonight.at<20000&&!tonight.art)return;
 if(tonight.art)nights=[tonight,...nights.filter(n=>n.link!==tonight.link)].slice(0,24);save('nights',{list:nights});
}
function snap(){if(!tonight||video.hidden||!video.videoWidth||reel.on&&!boss)return;if(boss){const l=boss.film?.row.l,own=tonight;if(l&&own.of!==l){own.of=l;drawn(pic(l,320),320).then(a=>{own.art=a;if(tonight===own)remember();}).catch(()=>{});}return;}const c=document.createElement('canvas');c.width=320;c.height=Math.round(320*video.videoHeight/video.videoWidth);try{const x=c.getContext('2d');x.drawImage(video,0,0,c.width,c.height);const p=x.getImageData(0,0,c.width,c.height).data;let sum=0;for(let i=0;i<p.length;i+=404)sum+=p[i]+p[i+1]+p[i+2];if(sum/(p.length/404*3)>22){tonight.art=c.toDataURL('image/jpeg',.6);remember();}}catch{}}
setInterval(snap,15000);
function out(tell){
 if(live){snap();remember();}both?.close();both=null;live?.close();live=null;tonight=null;line?.close(tell);line=null;if(boss){boss=null;invite=null;about={};dress();}stream=null;video.srcObject=null;video.hidden=true;body.classList.remove('is-bare');shell.awake(false);if(lying){lying=false;shell.turn(false);}tellFloat();
}
function leave(home=true){out(true);invite=null;about={};if(home){wear(pref.look);poster('');go('empty');}}
/** The line is gone. The invitation stays, so one tap asks for the seat again. */
function lost(){
 if(!live){line?.close(false);return;}out(false);fresh();const asked=line;go('invite');
 asked.peek().then(a=>{if(line!==asked)return;if(a.host)about=a;else about.ended=true;paintInvite();if(a.host)S.invite.querySelector('.low').prepend(el('span','live is-off','انقطع الاتصال لحظة. السهرة مستمرة'));});paintInvite();
}

/* ---- the evenings, and me ---- */
let plans=kept('plans',{list:[]}).list.filter(p=>p&&p.at>Date.now()-6*3600000);
const when=at=>new Intl.DateTimeFormat(tongue.place,{weekday:'long',day:'numeric',month:'long',hour:'numeric',minute:'2-digit'}).format(at);
/** The phone tells of a planned evening ten minutes before, also while the app is shut. */
function keepPlans(){plans.sort((a,b)=>a.at-b.at);save('plans',{list:plans});shell.remind(plans.map(p=>({id:'plan-'+p.id,at:Math.max(p.at-600000,Date.now()+61000),title:say('اقترب موعد السهرة'),text:joined([p.name,when(p.at)])})).filter((x,n)=>plans[n].at>Date.now()),'plans');}
function planSheet(p=null,row=null){
 sheet('سهرة لاحقة',box=>{
  const f=el('form','ask-link'),name=el('input'),day=el('input'),b=button('main','حفظ الموعد','',()=>{}),two=n=>String(n).padStart(2,'0'),d=new Date(p?.at||Date.now()+86400000);if(!p)d.setHours(21,0,0,0);
  name.maxLength=60;name.value=p?.name||row?.t||'';name.placeholder='اسم السهرة أو الفيلم';name.setAttribute('aria-label','اسم السهرة');day.type='datetime-local';day.dir='ltr';day.setAttribute('aria-label','موعد السهرة');day.value=`${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;b.type='submit';f.noValidate=true;f.append(name,day,b);
  f.onsubmit=e=>{e.preventDefault();const at=new Date(day.value).getTime();if(!(at>Date.now()))return note('اختر موعدا لاحقا');plans=[...plans.filter(x=>x!==p),{id:p?.id||Date.now().toString(36),name:name.value.trim()||say('سهرة خاصة'),at,row:p?.row||(row?entry(row).row:null)}];keepPlans();closeSheet();note('سنذكرك قبلها بـ ١٠ دقائق');if(now==='nights')paintNights();else go('nights');};box.append(f);
 });
}
function planned(p){sheet(p.name,box=>box.append(el('p','soft',when(p.at)),button('main','بدء السهرة الآن','',()=>{closeSheet();plan={row:p.row,start:p.row&&lib.now?.id===p.row.acc?()=>p.row.k==='movie'?boss.share({row:p.row,at:0}):openTitle(p.row):null};go('host');}),button('row','إرسال الموعد إلى الأصدقاء','',()=>shell.send(`${say('سهرتنا')}: ${p.name}\n${when(p.at)}`)),button('row','تغيير الموعد','',()=>planSheet(p)),button('row is-bad','إلغاء السهرة','',()=>{plans=plans.filter(x=>x!==p);keepPlans();closeSheet();paintNights();})));}
function paintNights(){
 const list=el('div','list');for(const p of plans){const b=el('button','row plan-row'),t=el('span'),n=el('strong','',p.name);b.type='button';b.innerHTML=icon('time');n.dir='auto';t.append(n,el('small','',when(p.at)));b.append(t);b.onclick=()=>planned(p);list.append(b);}list.append(button('row','تجهيز سهرة لاحقة','',()=>planSheet()));if(!nights.length)list.append(el('p','soft','تجد هنا صورة من كل سهرة حضرتها'));
 for(const n of nights){const c=el('button','night');c.type='button';if(n.art)c.style.backgroundImage=`url(${n.art})`;const t=el('span'),s=el('strong','',n.title||n.place||say('سهرة خاصة'));s.dir='auto';t.append(s,el('small','',[n.host&&'مع '+n.host,new Intl.DateTimeFormat(tongue.place,{weekday:'long',day:'numeric',month:'long'}).format(n.at)].filter(Boolean).map(x=>say(x)).join(tongue.now==='ar'?'، ':', ')));c.append(t);
  // A room lives for four hours at most.
  c.onclick=()=>{if(Date.now()-n.at<4*3600000&&n.link)open(n.link);else sheet(n.title||'سهرة خاصة',box=>box.append(el('p','soft','انتهت هذه السهرة'),button('row is-bad','حذف من القائمة','',()=>{nights=nights.filter(x=>x!==n);save('nights',{list:nights});closeSheet();paintNights();})));};list.append(c);}
 S.nights.replaceChildren(bar(round('home','رجوع',back),el('h2','','سهراتي'),gap()),list,dock('nights'));
}
/* ---- going from one to the other ---- */
const PARTY=['host','server','empty','scan','invite','seat','room','fill','nights'];
function go(s,back=false){
 if(s===now&&s!=='home')return;if(now==='scan'&&s!=='scan')dark();closeSheet();
 // A page that stands over another one is left to where it was opened from.
 if(!back&&['find','title','join','me','nights','host','server','picks','downloads','lists','remote','pair'].includes(s)&&s!==now&&now!=='watch')from.push(now);if(ROOTS[s]&&!['me','nights','host','server','downloads','lists'].includes(s))from=[];
 const was=now;now=s;dress();document.body.dataset.s=s;if(onTv)for(const x of ui.children)x.classList.toggle('is-away',x!==S[s==='fill'?'room':s]);if(was==='live'&&s!=='watch'&&watch.live&&!watch.tv)watch.stop();
 if(PARTY.includes(s)&&!PARTY.includes(was)&&!invite)poster('');if(s==='room'&&boss&&was!=='fill')hang();if(s==='host')paintHost();if(s==='server')paintServer();if(s==='nights')paintNights();if(s==='me')paintMe(app);if(s==='downloads')paintDownloads();if(s==='lists')paintLists();if(s==='scan')scan();if(s==='remote')void paintRemote();if(was==='remote')remoteLeft();if(s==='pair')hub?.open();if(was==='pair')hub?.close();
 if(s==='home'){paintHome();showLead();}if(s==='movies')show1('movie',was);if(s==='series')show1('series',was);if(s==='live'){if(was!=='watch'||!onTv&&!S.live.firstChild)paintLive();}if(s==='sports'&&was!=='watch')paintSports();if(s==='picks')paintPicks();if(was==='picks')keepPicks().then(()=>{if(now==='sports')paintSports();});if(s==='find'&&(onTv||!back))paintFind(!back);if(s==='join')paintJoin();if(s==='title'){showTitle();if(back||was==='watch')paintTitle(false);}
 const tab=ROOTS[s];tabs.classList.toggle('is-on',s in ROOTS);[...tabs.querySelectorAll('button')].forEach((b,n)=>{if(b.dataset.k===tab){b.setAttribute('aria-current','page');tabs.style.setProperty('--n',n);}else b.removeAttribute('aria-current');});tabs.classList.toggle('is-none',!tab);
 mind?.moved(was);edges();place();tv.moved?.(s,was);
}
const show1=(type,was)=>{const s=S[type==='movie'?'movies':'series'];if(!s.querySelector('.grid')||!['title','watch','find'].includes(was))paintShelf(type);};
/** The bars of the phone stay, but not over a film that fills the screen. */
const edges=()=>floats||shell.bars(!(now==='fill'||now==='watch'||now==='room'&&innerHeight<=520&&innerWidth>innerHeight),pale(html.dataset.look)&&!['room','fill','scan','watch'].includes(now));
const PARTY_ON=['room','fill'];
/** `under` goes back in the page below the assistant, which stays. */
function back(under){
 if(document.querySelector('.view')){document.querySelector('.view').remove();return;}
 if(closeSheet()||under!=='page'&&mind.back())return;if(now==='watch')return watch.leave();if(now==='room'&&lying)return full(false);if(PARTY_ON.includes(now)&&bare()&&!onTv)return chat(true);if(now==='fill')return go('room');if(now==='room')return live?live.ask():go('empty');if(now==='seat')return go('invite');if(now==='scan')return go(invite?'invite':'empty');
 if(now==='me'&&tv.leaveMe?.())return;if(['find','title','join','me','nights','host','server','picks','downloads','lists','remote','pair'].includes(now))return now==='lists'&&listsBack()||now==='remote'&&remoteBack()||go(from.pop()||(['host','server'].includes(now)?'empty':'home'),true);
 if(now==='sports'&&tv.leaveSports?.())return;if(now==='invite'){line?.close(false);line=null;invite=null;wear(pref.look);poster('');return go('empty');}if(now==='home')shell.leave();else go('home');
}
function wear(look){look=worn(look);const tone=toned(look)?pref.tone:'',had=!!html.dataset.tone;if(!LOOKS.some(l=>l[0]===look)||html.dataset.look===look&&(html.dataset.tone||'')===tone&&body.dataset.worn)return;body.dataset.worn='1';html.dataset.look=look;if(tone)html.dataset.tone=tone;else delete html.dataset.tone;sign();if(had!==!!tone&&now==='home'&&S.home.firstChild)paintHome();document.querySelector('meta[name=theme-color]').content=getComputedStyle(html).getPropertyValue('--night').trim();mind?.look(look);edges();tv.wear?.();}
/** The picture behind everything. A new one comes up over the old one when it has arrived. */
let hung='';
function poster(src){
 if(src===hung)return;hung=src;const show=()=>{if(hung!==src)return;body.classList.toggle('has-art',!!src);(onTv?film:html).style.setProperty('--art',src?`url("${src}")`:'var(--hall)');const old=film.querySelector('i'),i=el('i');old.style.setProperty('--art',getComputedStyle(old).getPropertyValue('--art'));i.dataset.hall=src?'0':'1';if(src)i.style.setProperty('--art',`url("${src}")`);old.after(i);for(const x of film.querySelectorAll('i'))if(x!==i)setTimeout(()=>x.remove(),onTv?340:900);};
 if(!src||src.startsWith('data:'))return show();const i=new Image();i.onload=show;i.onerror=()=>{if(hung===src){hung='-';poster('');}};i.src=src;
}

/* ---- the light of the film, behind everything ---- */
const air=document.querySelector('#aura').getContext('2d');let breathed=0,still=null;
(function breathe(at=0){
 // No frame is asked for where this light is not seen: it would keep the whole page awake.
 if(onTv)return;if(document.hidden||!['seat','room','fill','invite'].includes(now))return void setTimeout(()=>breathe(performance.now()),300);
 requestAnimationFrame(breathe);if(at-breathed<100)return;breathed=at;
 if(!boss&&!reel.on&&!video.hidden&&video.videoWidth){if(video.paused)return;const from=performance.now();air.globalAlpha=.28;air.drawImage(video,0,0,32,18);still=null;breathed+=Math.min(20000,(performance.now()-from)*40);return;}
 const key=html.style.getPropertyValue('--art')+html.dataset.look;if(still===key)return;still=key;const m=/url\(["']?(.+?)["']?\)/.exec(getComputedStyle([...film.querySelectorAll('i')].at(-1)).backgroundImage);if(!m)return;const i=new Image();i.onload=()=>{air.globalAlpha=1;air.drawImage(i,0,0,32,18);};i.src=m[1];
})();
const turned=()=>{place();if(floats)return;if(now==='fill'&&wideScreen())go('room');if(document.activeElement?.tagName!=='INPUT')edges();};addEventListener('resize',turned);
shell.on('back',back);shell.on('link',m=>{if(m.text&&!open(m.text))note('هذا الرابط ليس من Infinity Studio');});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!video.hidden&&video.paused&&live?.state?.clock?.playing)video.play().catch(()=>{});});
body.append(tabs);
const app={room:reel,evenings:()=>go(boss?'room':invite?'invite':'empty'),beside:besideOf,channelRows,tuneTo,get hosting(){return !!boss;},line:{put:lineUp},queued:()=>boss?.queue.slice(0,10).map(x=>x.row.t)||[],next(){const f=boss?.film;if(!boss?.queue.length&&!f?.eps?.[f.eps.indexOf(f.ep)+1])return false;go('room');boss.next();return true;},lists,run:list=>watch.open(list[0].row,{ep:list[0].ep||null,run:{list,k:0}}),vote,quiet:on=>live?.quiet(on),share:x=>{go('room');return boss.share(x);},shareLink:async(r,s,e)=>send(r,e?{s:s||1,e}:null),play:(r,ep)=>watch.open(r,{ep,eps:ep?[ep]:null,at:(x=>x&&!x.done&&x.t>30&&(!ep||x.ep?.i===ep.i)?x.t:0)(lib.seen(r))}),download:async(r,s,e)=>{if(r.k!=='series')return saves.add(r);const all=((await lib.about(r).catch(()=>null))?.seasons||[]).flatMap(x=>x.list),x=all.find(x=>x.s===(s||1)&&x.e===e);return x?saves.add(r,x):{ok:false,error:'Say which season and episode.'};},evening:(row,start)=>{plan={row,start};go('host');},S,go,back,bar,logo,myFace,pref,now:()=>now,floats:()=>floats,poster,savePref:()=>save('pref',pref),floatChanged:()=>setTimeout(tellFloat),shrink,paste:()=>shell.paste().catch(()=>''),ask:()=>mind.open(),turnCards:by=>mind.turn(by),pair:()=>go(onTv?'pair':'remote'),home:()=>{from=[];now==='home'?paintHome():go('home');},joined:()=>{if(wished)void openShared(wished);},TONES,/** What the person chose: a look, a colour, or whether it is the day or the night. A colour alone keeps the hour. */dress(look,tone,mode){
 /* A television wears the nearer of its two, and keeps to it. */if(look)pref.look=look=worn(look);{if(tone){pref.tone=tone;if(!look&&!toned(pref.look))pref.look='gold';}if(look==='gold'||look==='day')pref.mode=mode||(look==='day'?'day':'night');else if(mode){pref.mode=mode;if(!toned(pref.look))pref.look='gold';}setTone(pref,dim);}save('pref',pref);wear(pref.look);watch.place();if(now==='me')paintMe(app,true);}};
/** The phone went from day to night, or back. */
const dusk=on=>{dim=on;if(pref.mode!=='auto'||!toned(pref.look))return;const was=pref.look;setTone(pref,dim);if(was===pref.look)return;save('pref',pref);if(html.dataset.look===was)wear(pref.look);};
if(onTv)setInterval(()=>{if(late()!==dim)dusk(late());},60000);
shell.on('dusk',m=>dusk(m.text==='1'));if(!shell.native||shell.dev)shade.addEventListener('change',()=>dusk(shade.matches));
/* The pages of a television are drawn by its own part, which a phone never asks for. */const box=onTv?await import('./tv.js'):null;app.again=()=>paintSports();if(box)await box.begin(app);
pages(app);watch.set(app);sports(app);mind=helper(app);Object.assign(app,{me,save,LOOKS,wear,fit,tellFloat,gap,dock:()=>dock('me'),mind});downloads(app);listsPages(app);wear(pref.look);poster('');fit();go('home');
// A newer version is told of only on the quiet pages, with no film and no evening.
app.free=()=>!document.hidden&&!live&&!boss&&!plan&&!watch.on&&!floats&&!document.querySelector('.back.is-on,.view,.mind.is-on')&&['home','movies','series','title','sports','empty','lists','me','downloads','nights','picks'].includes(now);app.renewal=renewals(app);
shell.ready().then(link=>{if(link&&!open(link))note('هذا الرابط ليس دعوة سهرة');});
own.set(pref,()=>save('pref',pref));let hub=null;if(onTv)hub=receive({app,press:box.press,write:box.write,around:box.around,mind,looks:LOOKS});else remote(app);
const ready=lib.start();ready.then(async any=>{if(lock.on)await lib.child(true);if(now==='home')paintHome();requestAnimationFrame(()=>setTimeout(shell.opened,60));if(any&&(!lib.full||lib.old))refresh();if(any)news();});
/** New episodes of the followed shows: now, and each half hour that the app stays open. */
const news=()=>lib.lookAll().then(n=>{if(n&&now==='home')paintHome();}).catch(()=>{});setInterval(()=>{if(!document.hidden)news();},1800000);
