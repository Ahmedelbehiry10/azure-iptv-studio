/* The page of the person: who they are, their subscription, and every choice of the app with what it is set to now beside it. */
import {shell} from './shell.js';
import {onTv} from './set.js';
import {lib} from './library.js';
import {own,ROWS,lock,askPin} from './choices.js';
import {tongue,TONGUES,joined} from './tongue.js';
import {accounts} from './pages.js';
import {TONES,MODES,toned} from './tones.js';
import {el,button,round,face,icon,choice,sheet,closeSheet,note,opt,flip,pick,TINT} from './ui.js';
const calm=matchMedia('(prefers-reduced-motion: reduce)'),html=document.documentElement;
const group=(title,...rows)=>{const s=el('div','me-part');s.append(el('h2','',title));const g=el('div','me-rows');g.append(...rows.filter(Boolean));s.append(g);return s;};
/** One of a few: the row says which, and a sheet lets another one be taken. */
const one=(i,title,all,now,go)=>{const word=()=>all.find(a=>a[0]===now())?.[1]||all[0][1],r=opt(i,title,word(),()=>pick(title,all,now(),v=>{go(v);r.tell(word());}));return r;};

/** When the television is to go to sleep, as far as this page set it. */
let stillTill=0;

/** `stay` leaves the page where it was: only what is chosen has changed. */
export function paintMe(app,stay=false){
 const was=stay&&app.S.me.querySelector('.scroll')?.scrollTop||0;
 const {S,me,pref,save}=app,scroll=el('div','scroll'),page=el('div','me-page'),who=el('div','me-who'),set=el('div','me-set');
 /* who */
 const seat=el('div','me-seat'),name=el('h1'),top=el('div','me-top');name.dir='auto';
 const tell=()=>{seat.replaceChildren(face({name:me.name||'؟',avatar:me.avatar}));if(me.name){name.dir='auto';name.textContent=me.name;}else{name.removeAttribute('dir');name.textContent='أضف اسمك';}};tell();
 const change=()=>sheet('الاسم والمقعد',box=>{
  const label=el('label','','اسمك في السهرات'),input=el('input'),row=el('div','me-tints'),keep=()=>{save('me',me);tell();for(const b of row.children)b.replaceChildren(face({name:me.name||'؟',avatar:+b.dataset.k}));};
  Object.assign(input,{value:me.name,maxLength:32,placeholder:'اكتب اسمك',enterKeyHint:'done'});input.oninput=()=>{me.name=input.value.trim();keep();};input.onkeydown=e=>{if(e.key==='Enter')closeSheet();};label.append(input);
  row.setAttribute('role','radiogroup');row.setAttribute('aria-label','لون مقعدك');TINT.forEach((c,k)=>{const b=el('button');b.type='button';b.dataset.k=k;b.setAttribute('role','radio');b.setAttribute('aria-label',`مقعد ${k+1}`);b.setAttribute('aria-checked',String(k===me.avatar));b.onclick=()=>{me.avatar=k;for(const x of row.children)x.setAttribute('aria-checked',String(x===b));keep();};row.append(b);});
  const f=el('div','ask-link');f.append(label,el('p','soft','لون مقعدك'),row,button('main','تم','',()=>closeSheet()));box.append(f);keep();
 });
 top.append(seat,name,round('pen','تعديل الاسم والمقعد',change));
 const keys=el('div','me-keys'),key=(i,t,to)=>{const b=button('me-key','','',()=>app.go(to));b.innerHTML=`<i class="g">${icon(i)}</i>`;b.append(el('span','',t));return b;};
 keys.append(onTv?key('phone','ربط الهاتف','pair'):key('far','التلفاز','remote'),...(onTv?[]:[key('save','التنزيلات','downloads')]),key('playlist','القوائم','lists'),key('time','سهراتي','nights'));
 who.append(top,keys,accounts());
 /* the look: every one is a picture, and the page changes from the place that was touched */
 /** The page changes from the place that was touched. */
 const turn=(p,wear)=>{
  if(onTv||calm.matches||!document.startViewTransition)return wear();
  const r=p.getBoundingClientRect();html.style.setProperty('--tx',r.x+r.width/2+'px');html.style.setProperty('--ty',r.y+r.height/2+'px');html.classList.add('is-dressing');document.startViewTransition(wear).finished.finally(()=>html.classList.remove('is-dressing'));
 };
 const looks=el('div','me-looks');looks.setAttribute('role','radiogroup');looks.setAttribute('aria-label',onTv?'مظهر التطبيق':'مظاهر أخرى');
 for(const [k,t] of app.LOOKS.filter(l=>onTv||!toned(l[0]))){
  const b=el('button'),p=el('i');b.type='button';p.dataset.look=k;p.innerHTML=icon('check');b.setAttribute('role','radio');b.setAttribute('aria-checked',String(pref.look===k));b.append(p,el('span','',t));
  b.onclick=()=>{if(pref.look!==k)turn(p,()=>app.dress(k));};looks.append(b);
 }
 const shape=el('div','me-part');shape.append(el('h2','','مظهر التطبيق'));
 {
  const mine=toned(pref.look),mode=el('div','mode'),tones=el('div','tones');mode.setAttribute('role','radiogroup');mode.setAttribute('aria-label','نهاري أو ليلي');tones.setAttribute('role','radiogroup');tones.setAttribute('aria-label','لون التطبيق');
  for(const [k,t] of MODES){const b=button('',t,'',()=>{if(!mine||pref.mode!==k)turn(b,()=>app.dress('','',k));});b.setAttribute('role','radio');b.setAttribute('aria-checked',String(mine&&pref.mode===k));mode.append(b);}
  for(const [k,t] of TONES){const b=el('button','tone'),p=el('i');b.type='button';p.dataset.look=pref.look==='day'?'day':'gold';p.dataset.tone=k;p.innerHTML=icon('check');b.append(p,el('span','',t));b.setAttribute('role','radio');b.setAttribute('aria-checked',String(mine&&pref.tone===k));b.onclick=()=>{if(!mine||pref.tone!==k)turn(p,()=>app.dress('',k));};tones.append(b);}
  shape.append(mode,tones);if(!onTv)shape.append(el('h3','','مظاهر أخرى'));
 }
 if(!onTv)shape.append(looks);
 /* the choices */
 const kept=(k,after)=>v=>{pref[k]=v;save('pref',pref);after?.();},row=k=>ROWS.find(r=>r[0]===k),mine=(i,k)=>{const [,t,all]=row(k);return one(i,t,all,()=>own.all[k],v=>own.take(k,v));};
 const lines=()=>{const n=own.all,word=k=>row(k)[2].find(a=>a[0]===n[k])?.[1];return n.subs==='off'?word('subs'):joined([word('subs'),word('words')]);};
 const text=opt('words','الترجمة',lines(),()=>sheet('الترجمة',box=>{
  const seen=el('div','me-words'),line=el('p','','هكذا تظهر الترجمة على الفيلم');seen.append(line);
  const look=()=>{const n=own.all;line.style.fontSize=17*n.words+'px';line.classList.toggle('is-plate',n.plate);seen.classList.toggle('is-off',n.subs==='off');text.tell(lines());};look();
  box.append(seen,...['subs','words','plate'].map(k=>choice(row(k)[1],row(k)[2],own.all[k],v=>{own.take(k,v);look();})));
 }));
 const child=flip('lock','قفل الأطفال',()=>lock.on,()=>{const done=async ok=>{if(ok){child.tell();void lib.child(lock.on).then(()=>{if(lib.now)note('حدثت المكتبة');});}return ok;};lock.on?askPin('فتح قفل الأطفال',async p=>done(await lock.open(p)),'الرقم الذي استخدمته للقفل'):askPin('تفعيل قفل الأطفال',async p=>done(await lock.shut(p)),'اختر أربعة أرقام. ستختفي أقسام الكبار');});
 /** What belongs to the television itself. How it stands is asked of the shell, and comes a moment later. */
 const box=()=>{
  let minutes=stillTill>Date.now()?Math.ceil((stillTill-Date.now())/60000):0;const times=[0,15,30,45,60,90,120].map(m=>[m,m?`${m} دقيقة`:'غير مفعل']),still=()=>minutes?`${minutes} دقيقة`:'غير مفعل';
  const sleep=opt('moon','مؤقت السكون',still(),()=>pick('مؤقت السكون',times,times.some(t=>t[0]===minutes)?minutes:-1,async m=>{
   if(!await shell.rest(m).catch(()=>false)){note('يلزم إذن من التلفاز مرة واحدة');return void setTimeout(()=>shell.hand(),1800);}minutes=m;stillTill=m?Date.now()+m*60000:0;sleep.tell(still());}));
  const phones=opt('phone','الهواتف المتصلة','',()=>app.go('pair')),hand=opt('far','التحكم داخل التطبيقات الأخرى','',()=>shell.hand());
  shell.hub().then(h=>{phones.tell(String((h.phones||[]).filter(p=>p.on).length));hand.tell(h.hand?'مفعل':'غير مفعل');},()=>{});
  return group('التلفاز',sleep,phones,hand,opt('gear','إعدادات التلفاز','',()=>shell.appsPage()));
 };
 set.append(shape,
  ...(onTv?[box()]:[]),
  group('العرض واللغة',one('globe','لغة التطبيق',TONGUES,()=>tongue.now,k=>{if(tongue.now!==k){tongue.set(k);location.reload();}}),one('letters','حجم النص',[['normal','عادي'],['big','كبير']],()=>pref.text,kept('text',app.fit))),
  group('المساعد',...app.mind.rows()),
  group('المشاهدة',mine('sound','audio'),text,mine('hd','quality'),one('full','عرض الفيلم',[['crop','ملء الشاشة'],['whole','الصورة كاملة']],()=>pref.fit,kept('fit',app.fit)),
   flip('again','متابعة الفيلم من حيث توقف',()=>own.all.resume,()=>own.take('resume',!own.all.resume)),
   shell.small&&!onTv&&flip('small','نافذة صغيرة عند الخروج',()=>pref.small==='on',()=>kept('small',app.tellFloat)(pref.small==='on'?'off':'on'))),
  shell.native&&group('التحديثات',...(()=>{const now=opt('info','النسخة الحالية',app.renewal.now(),()=>void app.renewal.open()),seek=opt('again','البحث عن تحديث',app.renewal.word(),()=>void app.renewal.open());app.told=()=>{now.tell(app.renewal.now());seek.tell(app.renewal.word());};return [now,seek];})()),
  group(onTv?'الحماية':'التنزيل والحماية',!onTv&&one('save','جودة التنزيل',[['ask','اسأل دائما'],['best','الأعلى'],['1080','1080p'],['720','720p'],['480','480p']],()=>pref.saves,kept('saves')),child));
 page.append(who,set,app.dock());scroll.append(page);
 const bar=app.bar(round('home','رجوع',app.back),el('h2','',onTv?'مركز التحكم':'حسابي'),app.gap()),hall=el('div','me-hall');
 // The hall goes up more slowly than the page, and the head of the page comes when the name has gone under it.
 scroll.onscroll=()=>{const y=scroll.scrollTop;hall.style.setProperty('--y',Math.min(y,400));S.me.classList.toggle('is-down',y>70);};S.me.classList.remove('is-down');
 S.me.replaceChildren(hall,scroll,bar);who.classList.toggle('is-held',onTv&&who.lastElementChild.getBoundingClientRect().bottom-who.getBoundingClientRect().top<scroll.clientHeight-86);looks.querySelector('[aria-checked=true]')?.scrollIntoView({block:'nearest',inline:'center'});scroll.scrollTop=was;
}
