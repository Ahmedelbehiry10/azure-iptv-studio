/* The player. The phone plays the film under the page; here are the keys over it, and what they do. */
import {shell} from './shell.js';
import {lib,pic} from './library.js';
import {el,button,round,choice,sheet,closeSheet,note,icon} from './ui.js';
const WHY={line:'النت قطع أو السيرفر مش بيرد',refused:'السيرفر رفض التشغيل. ممكن الاشتراك شغال على جهاز تاني',gone:'الملف ده مش موجود على السيرفر',server:'السيرفر عنده مشكلة دلوقتي',format:'الموبايل ده مش بيعرف يشغّل النوع ده'};
const two=n=>String(n).padStart(2,'0'),clock=s=>{s=Math.max(0,Math.round(s||0));const h=Math.floor(s/3600),m=Math.floor(s/60)%60;return (h?h+':'+two(m):m)+':'+two(s%60);};
let S,app,f={},tracks={},token='',row=null,ep=null,eps=null,live=false,step=null,serial=0,idle,saved=0,want=null,hold=false,lying=false,fast=1,crop=false,came='home',said='';
const $=q=>S.watch.querySelector(q),wide=()=>innerWidth>innerHeight;

function start(at){
 token=String(++serial);f={wait:true,t:at||0,d:0};tracks={};saved=Date.now();want=null;said='';
 const x=ep||row;return shell.play({account:lib.now.id,token,type:row.k,i:ep?ep.i:row.i,e:ep?ep.x||'':row.e||'',u:x.u||'',ua:x.ua||'',rf:x.rf||'',live,at:Math.round(at||0)}).then(()=>{if(fast!==1&&!live)shell.film('speed',{v:fast});shell.film('fit',{crop});shell.film('words',{v:app.pref.words||1});},()=>{f={error:'line'};paint();});
}
function keep(end){if(!row||live||!f.started||!(f.d>60))return;saved=Date.now();lib.mark(row,end?f.d:f.t,f.d,ep);}
export const watch={
 clock,get row(){return row;},get live(){return live;},get on(){return !!row;},
 /** What the small window of the phone would show. */
 get float(){return {seen:!!row&&f.started&&!f.error,w:f.w||16,h:f.h||9,playing:!!f.want};},
 set(x){S=x.S;app=x;shell.on('film',m=>{const n=JSON.parse(m.text);if(n.token===token)hear(n);});shell.on('tracks',m=>{const n=JSON.parse(m.text);if(n.token===token){tracks=n;const a=n.audio||[];if(a.length&&!a.some(t=>t.can))note('الموبايل ده مش بيعرف صوت النسخة دي. جرّب نسخة تانية');}});build();},
 /** A film or an episode, over the whole screen. */
 open(r,{ep:e=null,eps:all=null,at=0}={}){keep();row=r;ep=e;eps=all;live=false;step=null;crop=app.pref.film==='crop';if(app.now()!=='watch')came=app.now();app.poster(pic(r.l,720));app.go('watch');if(!wide()){lying=true;shell.turn(true);}start(at);paint();wakeKeys();},
 tune(r,{step:go}){keep();row=r;ep=eps=null;live=true;step=go;crop=app.pref.film==='crop';came='live';shell.awake(true);start(0);paint();},
 toggle(){if(!row)return;if(f.error)return start(live?0:f.t);const on=f.want??true;f.want=!on;shell.film(on?'pause':'play');paint();},
 pause(){if(row)shell.film('pause');},
 stop(){if(!row)return;keep();row=ep=eps=null;token='';live=false;shell.stop();shell.awake(false);place();app.floatChanged();},
 /** Leaves the whole screen. A channel goes on in the screen over its list. */
 leave(){closeSheet();if(lying){lying=false;shell.turn(false);}clearTimeout(idle);if(live&&!wide0()){app.go('live');return;}const to=came==='watch'?'home':came;this.stop();app.go(to);},
 place
};
const wide0=()=>innerHeight<=520&&wide();
/** Where the film shows through the page: over the list of the channels, or everywhere. */
export function place(){
 const now=app.now(),here=!!row&&(now==='watch'||now==='live'&&live),ground=getComputedStyle(document.documentElement).getPropertyValue('--night').trim();document.body.classList.toggle('is-native',here);if(!row)return;
 if(now==='watch'||app.floats())return shell.place({},'#000000');const hole=S.live.querySelector('.tv-hole');if(!hole)return;const r=hole.getBoundingClientRect();if(r.width)shell.place({x:r.x,y:r.y,w:r.width,h:r.height},ground);
}
function hear(n){
 const was=f;f={...n};if(want!==null){if(Math.abs(n.t-want)<3||Date.now()-hold.at>4000)want=null;else f.t=want;}
 if(!live&&f.playing&&Date.now()-saved>10000)keep();if(n.error&&n.error!==said){said=n.error;wakeKeys();}
 if(n.ended&&!was.ended){keep(true);const k=eps?eps.indexOf(ep):-1;if(k>=0&&k<eps.length-1)return next();if(eps)lib.close(row);watch.leave();return;}
 paint();if(was.want!==f.want||was.w!==f.w||was.started!==f.started)app.floatChanged();
}
function next(d=1){const k=eps.indexOf(ep)+d;if(!eps[k])return;keep();ep=eps[k];start(0);paint();}
function jump(d){if(live||!f.d)return;seek(Math.max(0,Math.min(f.d-2,(want??f.t)+d)));}
function seek(t){want=t;hold={at:Date.now()};f.t=t;shell.film('seek',{t});paint();}

/* ---- the keys ---- */
function build(){
 const s=S.watch,head=el('div','head'),line=el('div','line'),track=el('div','track'),range=el('input'),low=el('div','low');head.append(el('h2'),el('small'));
 const bar=app.bar(round('home','رجوع',()=>watch.leave()),head,el('span','ends'));bar.lastChild.append(round('small','نافذة صغيرة',()=>app.shrink()),round('gear','الصوت والترجمة',()=>options()));
 const keys=el('div','keys');keys.append(button('round jump back10','ارجع ١٠ ثواني','back',()=>jump(-10)),button('round g play','تشغيل','play',()=>watch.toggle()),button('round jump next10','قدّم ١٠ ثواني','next',()=>jump(10)));
 const zap=el('div','zap');zap.append(button('round jump','القناة اللي قبلها','up',()=>step?.(-1)),button('round jump','القناة اللي بعدها','down',()=>step?.(1)));
 Object.assign(range,{type:'range',min:0,step:1,value:0});range.setAttribute('aria-label','مكان الفيلم');range.oninput=()=>{hold=true;f.t=+range.value;paint();wakeKeys();};range.onchange=()=>{hold=false;seek(+range.value);};
 track.append(range,el('i'));line.dir='ltr';line.append(el('span','at'),track,el('span','all'));low.append(line,el('div','more'));low.lastChild.append(button('pill','الحلقة اللي بعدها','',()=>next()),button('pill fit','','',()=>{crop=!crop;app.pref.film=crop?'crop':'whole';app.savePref();shell.film('fit',{crop});paint();}));
 const say=el('div','say');say.append(el('strong'),el('p'),button('main','جرّب تاني','',()=>start(live?0:f.t)));
 s.replaceChildren(el('div','feel'),el('i','spin'),say,keys,zap,bar,low,el('div','gauge g'));feel(s.firstChild);
}
function paint(){
 if(!row)return;const s=S.watch,play=$('.play'),name=ep?`الموسم ${ep.s} · الحلقة ${ep.e}`:'';s.classList.toggle('is-live',live);s.classList.toggle('has-error',!!f.error);const stuck=!!f.wait&&!f.error;s.classList.toggle('is-stuck',stuck);S.live.classList.toggle('is-stuck',stuck);S.live.classList.toggle('has-error',!!f.error);
 const h=$('.head h2');if(h.textContent!==row.t){h.textContent=row.t;h.dir='auto';}$('.head small').textContent=name||(live?'بث مباشر':row.y||'');
 const key=f.want===false||f.error?'play':'pause';if(play.dataset.key!==key){play.dataset.key=key;play.innerHTML=icon(key);play.setAttribute('aria-label',key==='play'?'تشغيل':'إيقاف');}
 const r=$('.track input');if(!live){r.max=Math.round(f.d||1);if(hold!==true)r.value=f.t;$('.track>i').style.setProperty('--at',(f.d?f.t/f.d*100:0)+'%');$('.track>i').style.setProperty('--buffer',(f.d?Math.min(100,(f.b||0)/f.d*100):0)+'%');$('.at').textContent=clock(f.t);$('.all').textContent=clock(f.d);}
 const [nextKey,fit]=$('.more').children;nextKey.hidden=!eps||eps.indexOf(ep)>=eps.length-1;s.classList.toggle('is-ending',!nextKey.hidden&&f.d>120&&f.d-f.t<40);fit.textContent=crop?'الصورة كاملة':'املى الشاشة';
 if(f.error){$('.say strong').textContent='ما اشتغلش';$('.say p').textContent=WHY[f.error]||WHY.line;const box=S.live.querySelector('.tv-said small');if(box)box.textContent=WHY[f.error]||WHY.line;}
}
export function wakeKeys(){const s=S.watch;s.classList.remove('is-idle');clearTimeout(idle);idle=setTimeout(()=>{if(f.playing&&!document.querySelector('.back')&&hold!==true)s.classList.add('is-idle');else if(row&&app.now()==='watch')wakeKeys();},3600);}
/** One tap shows the keys, two at a side jump, and a finger up or down changes the light or the sound. */
function feel(at){
 let from=null,last=0,lastX=0,single,moved=false,sent=0;const gauge=$('.gauge');
 at.onpointerdown=e=>{from={x:e.clientX,y:e.clientY};moved=false;sent=0;at.setPointerCapture(e.pointerId);};
 at.onpointermove=async e=>{
  if(!from)return;const dy=from.y-e.clientY;if(!moved&&Math.abs(dy)<16)return;if(!moved&&Math.abs(e.clientX-from.x)>Math.abs(dy))return;moved=true;const by=dy/(innerHeight*.8)-sent;if(Math.abs(by)<.02)return;sent+=by;
  const kind=from.x<innerWidth/2?'light':'sound',v=await shell.level(kind,by);if(v===null)return;gauge.innerHTML=icon(kind);gauge.style.setProperty('--v',v*100+'%');gauge.classList.add('is-on');clearTimeout(gauge.t);gauge.t=setTimeout(()=>gauge.classList.remove('is-on'),900);
 };
 at.onpointerup=e=>{
  if(!from)return;from=null;if(moved)return;const side=e.clientX/innerWidth,now=Date.now();
  if(!live&&now-last<320&&Math.abs(e.clientX-lastX)<90&&(side<.36||side>.64)){clearTimeout(single);const d=side>.5?10:-10;jump(d);last=now;const w=el('i','wave '+(d>0?'is-right':''),(d>0?'+':'−')+'10');S.watch.append(w);setTimeout(()=>w.remove(),600);return;}
  last=now;lastX=e.clientX;const s=S.watch,idleNow=s.classList.contains('is-idle');clearTimeout(single);single=setTimeout(()=>{if(idleNow)wakeKeys();else if(f.playing)s.classList.add('is-idle');},live?0:230);
 };at.onpointercancel=()=>{from=null;};
}
const CODEC={'ac3':'Dolby','eac3':'Dolby+','eac3-joc':'Atmos','vnd.dts':'DTS','vnd.dts.hd':'DTS-HD','true-hd':'TrueHD'};
function options(){
 sheet('الصوت والترجمة',box=>{
  const group=(title,kind,rows,on)=>{const g=el('div','pick-list');g.setAttribute('role','radiogroup');g.setAttribute('aria-label',title);g.append(el('span','soft',title));for(const [k,t,can=true] of rows){const b=el('button','row');b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-checked',String(k===on));b.append(el('span','',t));if(!can)b.append(el('small','','مش مدعوم هنا'));b.onclick=()=>{shell.film('track',{kind,k});for(const x of g.querySelectorAll('.row'))x.setAttribute('aria-checked',String(x===b));};g.append(b);}box.append(g);};
  const name=(t,k,w)=>[t.lang||t.name||`${w} ${k+1}`,t.lang&&t.name&&t.name!==t.lang?t.name:'',CODEC[t.codec]||'',t.ch>2?`${t.ch-1}.1`:''].filter(Boolean).join(' · '),a=tracks.audio||[],x=tracks.text||[],v=(tracks.video||[]).filter(t=>t.h);
  if(a.length>1)group('لغة الصوت','audio',a.map((t,k)=>[t.k,name(t,k,'صوت'),t.can]),a.find(t=>t.on)?.k);
  if(x.length)group('الترجمة','text',[['off','من غير ترجمة'],...x.map((t,k)=>[t.k,name(t,k,'ترجمة'),t.can])],x.find(t=>t.on)?.k||'off');else box.append(el('p','soft','النسخة دي مفيهاش ترجمة منفصلة'));
  if(x.length)box.append(choice('حجم الترجمة',[[.8,'صغير'],[1,'عادي'],[1.35,'كبير']],app.pref.words||1,n=>{app.pref.words=n;app.savePref();shell.film('words',{v:n});}));
  if(!live)box.append(choice('السرعة',[[.75,'0.75'],[1,'عادية'],[1.25,'1.25'],[1.5,'1.5'],[2,'2']],fast,n=>{fast=n;shell.film('speed',{v:n});}));
  if(v.length>1)group('الجودة','video',[['','تلقائي'],...[...v].sort((p,q)=>q.h-p.h).map(t=>[t.k,t.h+'p',t.can])],v.filter(t=>t.on).length===1&&tracks.fixed?v.find(t=>t.on).k:'');
 });
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)keep();});
