/* A newer version of the app. For three days the person chooses when. After that it is put in place at once, but never into a film or an evening. */
import {shell} from './shell.js';
import {tongue,say} from './tongue.js';
import {el,button,sheet,closeSheet,note} from './ui.js';
const DAY=20*3600000,LATE='infinity.renewal';
/** What the page shows for what the shell says. `began` is whether an attempt is under way, `failed` how many went wrong. */
export function lines(v,failed=0){
 const runs=v.state==='run'||v.state==='ask',days=Math.max(1,Math.ceil((v.left||0)/86400000));
 return {runs,pass:!v.must||failed>0&&!runs,
  text:runs?'سيغلق التطبيق لحظات لتثبيت النسخة الجديدة':v.state==='line'?'تعذر تنزيل التحديث. تحقق من الإنترنت ثم أعد المحاولة':v.state==='refused'?'تعذر تثبيت التحديث على هذا الجهاز':v.state==='no'?'لم يكتمل التثبيت. اختر «التحديث الآن» ووافق على سؤال Android':v.leave===false?'سيطلب Android إذن التثبيت مرة واحدة، ثم تتم التحديثات تلقائيا':v.must?'انتهت مهلة التأجيل، ويبدأ التحديث الآن':'اختر الوقت المناسب لك',
  days:runs||v.must||v.state!=='new'?'':days,main:v.state==='run'?'جار التنزيل':v.state==='ask'?'جار التثبيت':'التحديث الآن'};
}
export function renewals(app){
 let v={version:'',state:'none'},box=null,draw=()=>{},failed=0,began=false,free=0;
 const news=()=>v.news?.[tongue.now]||v.news?.ar||'';
 const take=()=>{began=true;shell.renewal('take').catch(()=>{});};
 function page(){
  failed=0;const held=()=>v.must&&!failed;
  box=sheet('تحديث التطبيق',b=>{
   b.classList.add('renewal');const name=el('strong','renewal-to',v.version),said=el('p','soft'),days=el('p','renewal-days'),what=el('p','renewal-news',news()),bar=el('progress'),main=button('main','','',take),late=button('row','لاحقا','',()=>{if(v.must)free=Date.now()+6*3600000;else try{localStorage.setItem(LATE,String(Date.now()));}catch{}closeSheet(true);});
   name.dir='ltr';bar.max=100;what.dir='auto';what.hidden=!news();said.setAttribute('role','status');
   draw=()=>{const l=lines(v,failed);said.textContent=l.text;days.hidden=!l.days;if(l.days)days.replaceChildren(el('span','','الأيام المتبقية قبل التحديث التلقائي'),el('b','',String(l.days)));main.textContent=l.main;main.disabled=l.runs;bar.hidden=!l.runs;if(v.state==='ask')bar.removeAttribute('value');else bar.value=v.part||0;late.hidden=!l.pass;late.textContent=v.must?'المتابعة الآن':'لاحقا';};
   draw();b.append(name,said,days,what,bar,main,late);
  },held);
  if(v.must)take();
 }
 /** Only while nothing is watched and nothing else is open. */
 function look(){
  if(box&&!box.isConnected)box=null;
  if(!v.version||box||!app.free())return;
  let late=0;try{late=Number(localStorage.getItem(LATE))||0;}catch{}
  if(v.must?Date.now()>free:Date.now()-late>DAY)page();
 }
 const heard=x=>{v=x;if(began&&/^(line|refused|no)$/.test(v.state)){began=false;failed++;}if(box?.isConnected)draw();app.told?.();};
 shell.on('renewal',({text})=>{heard(JSON.parse(text));look();});
 if(shell.native){shell.renewal('state').then(x=>{heard(x);setTimeout(look,4000);},()=>{});setInterval(look,20000);}
 return {
  /** What the settings say of it. */
  word:()=>v.version?say(`النسخة ${v.version} متاحة`):'',now:()=>v.now||'',
  async open(){note('جار البحث عن تحديث');const m=await shell.renewal('check').catch(()=>null);if(m)heard(m);note(v.version?'':m?.heard?'لديك أحدث نسخة':'تعذر البحث عن تحديث. تحقق من الإنترنت');if(v.version){if(box?.isConnected)return;page();}}
 };
}
