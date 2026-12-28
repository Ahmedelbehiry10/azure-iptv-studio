/* The films that are kept on the phone. The shell brings them and tells how far they came; here is the list, and the ways into it. */
import {shell} from './shell.js';
import {lib,pic} from './library.js';
import {el,button,round,sheet,closeSheet,note,icon} from './ui.js';
const WHY={line:'انقطع الاتصال. سيستأنف التنزيل عند عودته',gone:'الملف غير موجود',refused:'رفض الخادم الطلب. قد يكون الاشتراك مستخدما على جهاز آخر',server:'توجد مشكلة في الخادم',format:'هذا الفيلم محمي ولا يمكن تنزيله',full:'لا توجد مساحة كافية على الهاتف',address:'لا يمكن تنزيل هذا الفيلم'};
const STUCK={full:'لا تكفي مساحة الهاتف لنقل الملف. أفرغ بعض المساحة وأعد المحاولة',kind:'لا يمكن جمع هذه النسخة في ملف واحد. شاهدها من التطبيق',permission:'اسمح بالوصول إلى ملفات الهاتف ثم أعد المحاولة',move:'لم يكتمل النقل. أعد المحاولة'};
/** What was told of a film that moves: once when it is there, once when it could not. */
const carried=was=>{for(const s of list){const w=was.find(x=>x.id===s.id);if(!w||!(w.moving>=0)||s.moving>=0)continue;note(s.out?'انتقل الملف إلى مجلد التنزيلات':STUCK[s.stuck]||STUCK.move);}};
const clean=s=>s.toLowerCase().replace(/[^a-z0-9]/g,''),size=b=>b>=1e9?(b/1e9).toFixed(1)+' ج.ب':Math.max(1,Math.round(b/1e6))+' م.ب',shareOf=s=>s.size>0?Math.min(100,Math.round(s.got/s.size*100)):0;
let list=[],ears=new Set(),app=null;
const hear=all=>{const was=list;list=all||[];carried(was);for(const e of [...ears])e();};
shell.on('saves',m=>{try{hear(JSON.parse(m.text));}catch{}});
const keyOf=(r,ep)=>clean((r.acc||lib.now?.id||'')+r.k+(ep||r).i);
/** How the shell is asked for a film or an episode. The page of a film knows its ending better than the list does, and the server has no other file. */
async function wanted(r,ep){
 const x=ep?{...ep}:{...r},{t,i,l,y,k,u,ua,rf}=r,more=!ep&&!u&&(!r.acc||r.acc===lib.now?.id)?await lib.about(r).catch(()=>null):null;if(!ep)x.e=more?.ext||r.e;
 const row={t,i,l,y,k,e:ep?r.e:x.e,u,ua,rf,acc:r.acc||lib.now.id,...(ep?{ep:{i:ep.i,s:ep.s,e:ep.e,x:ep.x,u:ep.u,m:ep.m}}:{})};
 return {minutes:ep?.m||more?.minutes||0,ask:{account:row.acc,type:k,i:x.i,e:ep?x.x||'':x.e||'',u:x.u||'',ua:x.ua||'',rf:x.rf||'',title:ep?`${t} ${ep.s}×${ep.e}`:t,row}};
}
const TALL={best:4320,1080:1080,720:720,480:480},tallName=h=>{const n=[2160,1440,1080,720,576,480,360,240].find(s=>Math.abs(s-h)<=s*.05)||h;return n===2160?'4K':n+'p';};
/** Everything that a title can be had in: the pictures inside its own file, and the other copies of the film in the subscription. */
async function offersOf(r,ep){
 const x=await wanted(r,ep),near=!ep&&r.k==='movie'&&!r.u&&x.ask.account===lib.now?.id;
 const [own,all]=await Promise.all([shell.saveOffers(x.ask),near?lib.copies('movie',r.i).catch(()=>[]):[]]),self=all.find(c=>c.i===r.i),out=[],seen=new Set();
 for(const o of own?.list||[]){const name=o.h?tallName(o.h):o.rate>0?(o.rate/1e6).toFixed(1)+' Mbps':'';if(!name||seen.has(name))continue;seen.add(name);out.push({h:o.h,name,dub:self?.dub||'',more:x.minutes&&o.real?'حوالي '+size(o.real/8*x.minutes*60):'',row:r,how:{tall:o.h||TALL.best,rate:o.rate}});}
 if(!out.length){const h=self?.h||r.h||0;out.push({h,name:h?tallName(h):'الجودة الأصلية',dub:self?.dub||'',more:own?.size?size(own.size):'',row:r,how:{tall:TALL.best}});}
 const mine=self?.dub||'';for(const c of all)if(c.i!==r.i)out.push({h:c.h||0,name:[c.h?tallName(c.h):'نسخة',c.dub].filter(Boolean).join('، '),dub:c.dub||'',more:c.raw,row:c,how:{tall:TALL.best,of:r.i}});
 return {all:out.map((o,n)=>[o,n]).sort(([a,m],[b,n])=>b.h-a.h||m-n).map(([o])=>o),mine};
}
/** The one that the settings ask for: the best that is not taller, or else the smallest there is. A copy in another language is never taken by itself. */
export function chosen({all,mine},want){const fit=all.filter(o=>o.h&&o.dub===mine);return fit.find(o=>o.h<=want*1.05)||fit.at(-1)||all.find(o=>!o.how.of);}
async function begin(r,ep,key){
 const tell=(x,text='بدأ التنزيل. تجده في «تنزيلاتي»')=>note(x.ok?text:WHY[x.why]||'تعذر بدء التنزيل');if(key.dataset.busy)return;key.dataset.busy='1';
 try{
  note('جار البحث عن الجودات المتاحة…');const have=await offersOf(r,ep),{all}=have,want=TALL[app.pref.saves],go=async(o,text)=>tell(await saves.add(o.row,ep,o.how),text);if(!key.isConnected)return;
  if(want)return void await go(chosen(have,want));if(all.length===1)return void await go(all[0],'تتوفر جودة واحدة فقط. بدأ التنزيل');note('');
  sheet('جودة التنزيل',box=>{for(const o of all){const b=button('row','','',()=>{closeSheet();void go(o);}),t=el('span'),m=el('small','',o.more);m.dir='auto';t.append(el('strong','',o.name));if(o.more)t.append(m);b.append(t);box.append(b);}box.append(el('p','soft','يمكنك تثبيت جودة محددة من الإعدادات'));});
 }finally{delete key.dataset.busy;}
}
export const saves={
 async start(){hear(await shell.saves());},get list(){return list;},hear(go){ears.add(go);return()=>ears.delete(go);},
 /** The copy that was taken for this title: its own, or another one of the same film that was chosen on its page. */
 of(r,ep){const id=keyOf(r,ep),acc=r.acc||lib.now?.id;return list.find(s=>s.id===id)||!ep&&list.find(s=>s.row?.of===r.i&&s.row.k===r.k&&s.row.acc===acc)||null;},
 /** The number of the copy that lies on the phone, for the player. */
 done(r,ep){const s=this.of(r,ep);return s?.state==='done'?s.id:'';},
 async add(r,ep=null,how=null){
  if(r.k==='live'||ep===null&&r.k==='series')return {ok:false,error:'Only a film or an episode can be downloaded.'};const had=this.of(r,ep);if(had?.state==='done')return {ok:true,already:true};
  how||={tall:TALL[app?.pref.saves]||1080};const x=await wanted(r,ep);
  try{await shell.save({...x.ask,tall:how.tall||0,rate:how.rate||0,row:{...x.ask.row,tall:how.tall||0,rate:how.rate||0,...(how.of?{of:how.of}:{})}});hear(await shell.saves());return {ok:true};}catch(err){return {ok:false,error:'The phone could not begin the download.',why:err.message};}
 },
 /** One that did not come is asked for as if it were new, since its address may have been wrong. */
 again(s){const {ep,of,tall,rate,...r}=s.row||{};return (s.state==='lost'||!s.got)&&r.k?this.add(r,ep||null,{tall:tall||1080,rate,of}):shell.saveDo(s.id,'go').catch(()=>{});}
};
const play=s=>{const {ep,of,tall,rate,...r}=s.row;app.play(r,ep||null);};
/** What stands on a button of a title: nothing yet, how far it came, or that it is there. */
export function saveKey(r,ep=null,cls='g'){
 const b=round('save','تنزيل على الهاتف',()=>{const s=saves.of(r,ep);if(s)return about(s);void begin(r,ep,b);},cls);b.classList.add('save-key');
 const draw=()=>{if(!b.isConnected&&b.dataset.seen){off();return;}if(b.isConnected)b.dataset.seen='1';const s=saves.of(r,ep),state=s?.state||'',key=state==='done'?'check':'save';if(b.dataset.key!==key){b.dataset.key=key;b.innerHTML=icon(key);}b.dataset.state=state;b.style.setProperty('--at',(s?shareOf(s):0)+'%');b.setAttribute('aria-label',!s?'تنزيل على الهاتف':state==='done'?'محفوظ على الهاتف':`جار التنزيل ${shareOf(s)}%`);};
 const off=saves.hear(draw);draw();return b;
}
/** Into the Downloads folder of the phone, where every other app finds it. The app goes on playing it from there. */
const move=s=>{closeSheet();void shell.saveDo(s.id,'move').then(async()=>hear(await shell.saves()),e=>note(STUCK[e.message]||STUCK.move));};
function about(s){
 sheet(s.title,box=>{const go=(t,cmd,cls='')=>box.append(button('row '+cls,t,'',()=>{closeSheet();void shell.saveDo(s.id,cmd).catch(()=>{});}));
  if(s.state==='done'){box.append(button('main','تشغيل من الهاتف','',()=>{closeSheet();play(s);}));if(s.moving>=0||s.out)box.append(el('p','soft',s.out?'الملف في مجلد التنزيلات':'جار النقل إلى مجلد التنزيلات'));else box.append(button('row','نقل إلى مجلد التنزيلات','save',()=>move(s)));}else if(s.state==='run'||s.state==='wait')go('إيقاف مؤقت','rest');else box.append(button('row','استئناف التنزيل','',()=>{closeSheet();void saves.again(s);}));
  if(app.now()!=='downloads')box.append(button('row','كل تنزيلاتي','',()=>{closeSheet();app.go('downloads');}));go(s.state==='done'?'حذف من الهاتف':'إلغاء التنزيل','remove','is-bad');});
}
const WORD=s=>s.state==='done'?s.moving>=0?`جار النقل إلى مجلد التنزيلات ${s.moving}%`:s.out?`${size(s.size)}، في مجلد التنزيلات`:size(s.size):s.state==='run'?[shareOf(s)+'%',s.size>0?`${size(s.got)} من ${size(s.size)}`:size(s.got),s.speed>0?size(s.speed)+' في الثانية':''].filter(Boolean).join('، '):s.state==='wait'?'في الانتظار':s.state==='rest'?`متوقف عند ${shareOf(s)}%`:WHY[s.why]||'توقف التنزيل';
export function paintDownloads(){
 const s=app.S.downloads,rows=el('div','kept'),sum=el('p','soft'),hint=el('p','soft kept-hint','اضغط ضغطة طويلة على الفيديو لنقله إلى مجلد التنزيلات'),scroll=el('div','scroll'),had=new Map();scroll.append(sum,hint,rows,el('div','dock-gap'));s.replaceChildren(app.bar(round('home','رجوع',()=>app.back()),el('h2','','تنزيلاتي'),el('span','round')),scroll);
 const draw=()=>{
  if(!rows.isConnected){off();return;}const all=[...list].sort((a,b)=>(a.state==='done')-(b.state==='done')||b.at-a.at),done=all.filter(x=>x.state==='done');
  sum.textContent=!all.length?'لا توجد تنزيلات. افتح أي فيلم أو حلقة واضغط زر التنزيل لتشاهد دون اتصال':done.length?`${done.length===1?'عمل واحد':done.length===2?'عملان':done.length+(done.length<11?' أعمال':' عمل')} على الهاتف، ${size(done.reduce((n,x)=>n+x.size,0))}`:'';hint.hidden=!done.some(x=>!x.out);
  for(const [id,w] of had)if(!all.some(x=>x.id===id)){w.remove();had.delete(id);}
  all.forEach((x,n)=>{let w=had.get(x.id);if(!w){w=el('div','kept-row');const b=el('button','kept-go'),a=el('span','art'),t=el('span'),h=el('strong','',x.title);b.type='button';h.dir='auto';a.append(el('b','',x.row?.t||''));const src=pic(x.row?.l,240);if(src){const i=new Image();i.alt='';i.onload=()=>a.classList.add('is-in');i.onerror=()=>i.remove();i.src=src;a.append(i);}t.append(h,el('small'),el('i','kept-line'));b.append(a,t);
    // A long press gives what else can be done with it.
    let held,far=null,opened=false;const drop=()=>clearTimeout(held);b.onpointerdown=e=>{opened=false;far=[e.clientX,e.clientY];held=setTimeout(()=>{opened=true;b.ask?.();},500);};b.onpointermove=e=>{if(far&&Math.hypot(e.clientX-far[0],e.clientY-far[1])>9)drop();};b.onpointerup=b.onpointercancel=b.onpointerleave=drop;b.oncontextmenu=e=>{e.preventDefault();if(!opened){drop();opened=true;b.ask?.();}};b.addEventListener('click',e=>{if(opened){opened=false;e.stopImmediatePropagation();}},true);const k=round('pause','',()=>{},'');w.append(b,k);had.set(x.id,w);}
   if(rows.children[n]!==w)rows.insertBefore(w,rows.children[n]||null);w.dataset.state=x.moving>=0?'run':x.state;w.style.setProperty('--at',(x.moving>=0?x.moving:shareOf(x))+'%');w.querySelector('small').textContent=WORD(x);const b=w.firstChild,k=w.lastChild,done=x.state==='done',runs=x.state==='run'||x.state==='wait',name=done?'bin':runs?'pause':'play';
   b.ask=()=>about(x);k.hidden=x.moving>=0;b.onclick=()=>done?play(x):about(x);if(k.dataset.key!==name){k.dataset.key=name;k.innerHTML=icon(name);k.setAttribute('aria-label',done?'حذف من الهاتف':runs?'إيقاف مؤقت':'استئناف التنزيل');}
   k.onclick=()=>done?sheet('حذف من الهاتف؟',box=>{const p=el('p','soft',x.title);p.dir='auto';box.append(p,...(x.out?[el('p','soft','سيحذف الملف من مجلد التنزيلات أيضا')]:[]),button('row is-bad','نعم، احذفه','',()=>{closeSheet();void shell.saveDo(x.id,'remove').catch(()=>{});}),button('row','إبقاء','',()=>closeSheet()));}):void(runs?shell.saveDo(x.id,'rest').catch(()=>{}):saves.again(x));});
 };const off=saves.hear(draw);draw();
}
export function downloads(x){app=x;void saves.start();}
