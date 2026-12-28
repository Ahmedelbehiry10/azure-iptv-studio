/* The control centre of a television. Each card tells how a thing stands now, and opens the choices of it. What the television says of itself comes a moment later, and the card is told again. */
import {L,E,W,T,N,B,I,P,words,key,line,wide} from './stage.js';
import * as st from './stage.js';
import {shell} from './shell.js';
import {lib} from './library.js';
import {own,ROWS,lock} from './choices.js';
import {TONES} from './tones.js';
import {tongue,say} from './tongue.js';
import {ball} from './screens.js';
const kept=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch{return null;}},num=(n,o)=>new Intl.NumberFormat(tongue.place,o).format(n),date=(t,o)=>new Intl.DateTimeFormat(tongue.date,o).format(t);
const room=n=>n>=1e9?`${num(n/1e9,{maximumFractionDigits:n<1e10?1:0})} GB`:`${num(Math.round(n/1e6))} MB`;
let box=null,hub=null,asked=0,tries=false,cleans=false;
/** A part of a ring, from the top and with the hands of the clock, whichever way the page runs. */
function arc(r,cx,part){
 const way=st.rtl()?-1:1,p=Math.min(.9999,Math.max(.012,part));let d='';for(let i=0;i<=48;i++){const a=2*Math.PI*p*i/48;d+=`${i?'L':'M'}${(cx+way*Math.sin(a)*r).toFixed(1)} ${(cx-Math.cos(a)*r).toFixed(1)}`;}return d;
}
/** The line of the last try, from left to right on every page. */
function curve(v,w,h){
 const top=Math.max(...v)*1.05,low=Math.min(...v)*.6,at=v.map((n,i)=>[(st.rtl()?w-i/(v.length-1)*w:i/(v.length-1)*w),h-(n-low)/(top-low||1)*h]);let d=`M${at[0][0].toFixed(1)} ${at[0][1].toFixed(1)}`;
 for(let i=1;i<at.length;i++){const [a,b]=[at[i-1],at[i]],m=(a[0]+b[0])/2;d+=`C${m.toFixed(1)} ${a[1].toFixed(1)} ${m.toFixed(1)} ${b[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;}return d;
}
export function centre({page,part,again,into,row,go,app}){
 if(Date.now()-asked>8000){asked=Date.now();shell.box().then(b=>{box={...box,...b};again();},()=>{});shell.hub().then(h=>{hub=h;again();},()=>{});}
 const pref=app.pref,all=own.all,word=k=>ROWS.find(r=>r[0]===k)?.[2].find(a=>a[0]===all[k])?.[1]||'',told=(t,name)=>{const b=[...part(t)?.querySelectorAll('button')||[]].find(b=>{const n=(b.querySelector('.opt-t')?.textContent||'').trim();return n===name||n===say(name);});return (b?.querySelector('.opt-v')?.textContent||'').trim();};
 const G=28,R=28,out=[],card=(id,x,y,w,h,says,open,p)=>out.push({id,x,y,w,h,r:R,f:'card',lit:2,z:1.02,say:says.map(s=>say(String(s))).filter(Boolean).join(', '),go:open,p});
 const head=(w,i,t,v)=>{const vw=v?Math.min(w*.45,Math.ceil(wide(say(v),23,500))+6):0;return [I(30,29,34,i,{c:'gold'}),T(80,22,w-110-vw-10,t,29,700,{h:48}),...(v?[T(w-30-vw,22,vw,v,23,500,{h:48,a:'e',c:'soft'})]:[])];};
 /** What a press does is written as a key, which is the card itself. */
 const act=(x,y,t)=>{const w=Math.ceil(wide(say(t),24,700))+52;return [B(x,y,w,56,'card2',28),B(x,y,w,56,'line',28,{s:2}),T(x,y,w,t,24,700,{h:56,a:'c'})];};
 /* the subscription */
 const a=lib.now,left=a?.until?Math.ceil((a.until*1000-Date.now())/864e5):0,w1=Math.round((W-2*G)*.355),w2=Math.round((W-2*G)*.3),w3=W-2*G-w1-w2,x2=w1+G,x3=x2+w2+G,h1=302;
 const s=[...head(w1,'ticket','الاشتراك',!a?'':a.until?left<0?'انتهى':left<8?'ينتهي قريبا':'فعال':'فعال')];
 if(a){
  const d=152,ex=218,ew=w1-ex-30;if(a.until){s.push({k:'l',x:36,y:106,w:d,h:d,d:arc(d/2-8,d/2,1),s:13,c:'card2'},{k:'l',x:36,y:106,w:d,h:d,d:arc(d/2-8,d/2,Math.max(0,left)/365),s:13,c:left<8?'hot':'gold'},N(36,106,d,num(Math.max(0,left)),42,800,{h:d,a:'c'}));}
  else s.push(B(36,106,d,d,'card2',d/2),I(36+46,106+46,60,'ticket',{c:'gold'}));
  s.push(N(ex,104,ew,a.name,29,700,{h:46}),...(a.until?[T(ex,152,ew,'الأيام المتبقية',24,600,{h:38}),T(ex,190,ew,`حتى ${date(a.until*1000,{day:'numeric',month:'long',year:'numeric'})}`,24,500,{h:38,c:'soft'})]:[T(ex,152,ew,'بلا تاريخ انتهاء معلن',24,500,{h:38,c:'soft'})]),...(a.lines?[T(ex,a.until?228:190,ew,`عدد الأجهزة: ${num(a.lines)}`,24,500,{h:38,c:'soft'})]:[]));
 }else s.push(T(30,110,w1-60,'لم يضف اشتراك بعد',26,600,{h:44}),...act(30,206,'إضافة اشتراك'));
 card('sub',0,0,w1,h1,['الاشتراك',a?.name||'',a?.until?`متبقي ${left} يوم`:''],()=>a?into('اشتراكاتي'):go('join'),s);
 /* the line */
 const v=kept('infinity.speed'),net={wifi:'Wi-Fi',cable:'سلكي',mobile:'شبكة الهاتف'}[box?.net]||'',m=[...head(w2,'wifi','الاتصال',net)];
 if(tries)m.push(T(30,110,w2-60,'جار قياس السرعة',26,600,{h:44}),{k:'b',x:30,y:180,w:w2-60,h:8,v:.35,c:'gold'});
 else if(v?.v){const n=num(v.v,{maximumFractionDigits:v.v<10?1:0}),nw=Math.ceil(wide(n,52,800))+8;m.push(N(30,96,nw,n,52,800,{h:66}),T(30+nw+10,104,w2-nw-70,'ميجابت في الثانية',24,500,{h:56,c:'soft'}),...(v.line?.length>2?[{k:'l',x:30,y:182,w:w2-60,h:62,d:curve(v.line,w2-60,62),s:5,c:'gold'}]:[]),T(30,254,w2-60,'اضغط لإعادة القياس',21,500,{h:32,c:'soft'}));}
 else m.push(T(30,104,w2-60,'اعرف سرعة الإنترنت على هذا التلفاز',26,600,{h:80,n:2,lh:1.4}),...act(30,206,'قياس السرعة'));
 card('net',x2,0,w2,h1,['الاتصال',net,v?.v?`${v.v} ${say('ميجابت في الثانية')}`:'',tries?'جار قياس السرعة':'قياس السرعة'],()=>{if(tries)return;tries=true;again();shell.box('speed').then(b=>{if(b.v){try{localStorage.setItem('infinity.speed',JSON.stringify({v:b.v,line:b.line,at:Date.now()}));}catch{}}else st.note('تعذر قياس السرعة. تحقق من الإنترنت');},()=>st.note('تعذر قياس السرعة. تحقق من الإنترنت')).finally(()=>{tries=false;again();});},m);
 /* the phone */
 const ph=hub?.phones||[],live=ph.find(p=>p.on),mine=live||ph[0];
 card('phone',x3,0,w3,h1,['الهاتف المقترن',mine?.name||'',live?'متصل':''],()=>go('pair'),[...head(w3,'phone','الهاتف المقترن',live?'متصل':mine?'غير متصل':''),...(mine?[N(30,104,w3-60,mine.name||'',28,700,{h:44})]:[T(30,104,w3-60,'لا يوجد هاتف بعد',28,700,{h:44})]),T(30,150,w3-60,ph.length>1?`عدد الهواتف: ${num(ph.length)}`:'يتحكم بالتلفاز ويكتب بدلا منك',24,500,{h:38,c:'soft'}),...act(30,216,mine?'إدارة الهواتف':'اقتران جديد')]);
 /* the short ones */
 const y2=h1+G,h2=172,w5=(W-4*G)/5,tone=TONES.find(t=>t[0]===pref.tone)?.[1]||'',mode=pref.mode==='auto'?'تلقائي':pref.look==='day'?'نهاري':'ليلي';
 [['sleep','moon','مؤقت السكون',told('التلفاز','مؤقت السكون')||'غير مفعل',()=>row('التلفاز','مؤقت السكون')],['look','brush','المظهر',`${say(tone)}${tongue.now==='ar'?'، ':', '}${say(mode)}`,()=>into('مظهر التطبيق')],['text','letters','حجم النص',pref.text==='big'?'كبير':'عادي',()=>row('العرض واللغة','حجم النص')],['sound','sound','الصوت والترجمة',word('audio'),()=>into('المشاهدة')],['lock','lock','قفل الأطفال',lock.on?'مفعل':'غير مفعل',()=>into('الحماية')]].forEach(([id,i,t,now,open],n)=>card(id,n*(w5+G),y2,w5,h2,[t,now],open,[I(26,22,36,i,{c:'gold'}),T(26,66,w5-52,t,27,700,{h:46}),T(26,112,w5-52,now,23,500,{h:38,c:'soft'})]));
 /* room, the assistant, copies and versions */
 const y3=y2+h2+G,h3=232,full=box?.total?1-box.free/box.total:0;
 card('room',0,y3,w1,h3,['التخزين',box?.total?`متاح ${room(box.free)}`:''],()=>{if(cleans)return;cleans=true;again();shell.box('clean').then(b=>{const was=box?.cache||0;box={...box,...b};st.note(was>1e6?`أزيلت ملفات مؤقتة حجمها ${room(Math.max(0,was-(b.cache||0)))}`:'لا توجد ملفات مؤقتة تستحق التنظيف');},()=>{}).finally(()=>{cleans=false;again();});},[...head(w1,'disk','التخزين',box?.total?`متاح ${room(box.free)}`:''),{k:'b',x:30,y:92,w:w1-60,h:16,v:full,c:full>.92?'hot':'gold'},...act(30,142,cleans?'جار التنظيف':'تنظيف الملفات المؤقتة'),...(box?.cache>1e6?[T(w1-190,142,160,room(box.cache),23,500,{h:56,a:'e',c:'soft'})]:[])]);
 const voice=told('المساعد','المحادثة الصوتية'),b=ball();card('mind',x2,y3,w2,h3,['المساعد',voice],()=>into('المساعد'),[...(b?[P(22,42,148,148,b,0,{how:1})]:[I(60,80,72,'spark',{c:'gold'})]),T(184,70,w2-206,'المساعد',29,700,{h:46}),T(184,116,w2-206,voice||'غير مفعل',24,500,{h:40,c:'soft'})]);
 const copied=kept('infinity.copied'),fresh=app.renewal.word();card('new',x3,y3,w3,h3,['النسخ والتحديث',fresh||app.renewal.now()],()=>into('التحديثات'),[...head(w3,'copies','النسخ والتحديث',''),T(30,92,w3*.6,'آخر نسخة احتياطية',25,600,{h:44}),T(w3*.6,92,w3*.4-30,copied?date(copied,{day:'numeric',month:'long'}):'لا يوجد',24,500,{h:44,a:'e',c:'soft'}),T(30,146,w3*.45,'إصدار التطبيق',25,600,{h:44}),T(w3*.45,146,w3*.55-30,fresh||app.renewal.now()||'',24,fresh?700:500,{h:44,a:'e',c:fresh?'gold':'soft'})]);
 const t=say('مركز التحكم'),tx=Math.ceil(wide(t,48,800))+36,keys=line([['حسابي','me'],['العرض واللغة','globe'],['التلفاز','tv']].map(([n,i])=>key('k:'+n,i,n,()=>into(n),{h:54,s:25})),0,0,13);
 page('me',[{id:'title',k:'free',x:L,y:149,w:tx,h:62,items:[words(0,0,tx,62,T(0,0,tx,t,48,800,{h:62}))]},{id:'more',k:'belt',x:L+tx,y:153,w:W-tx,h:54,gx:13,still:1,items:keys,to:{down:'cards'}},{id:'cards',k:'free',x:L,y:236,w:W,h:y3+h3,items:out}],{focus:'cards/sub'});
}
