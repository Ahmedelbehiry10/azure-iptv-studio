/* The language of the app. The app is written in Arabic; what a page shows is put into the chosen language as it appears.
 * Names of titles, people and rooms (dir=auto) are never touched. */
import {TRANSLATIONS} from './shared/azure-i18n.js';
import {WORDS} from './words.js';
export const TONGUES=[['ar','العربية'],['en','English'],['fr','Français'],['es','Español'],['it','Italiano']];
const COLUMN={en:1,fr:2,it:3,es:4},DATE={ar:'ar-EG-u-nu-latn',en:'en-GB',fr:'fr-FR',es:'es-ES',it:'it-IT'},arabic=/[\u0621-\u064a]/;
const read=()=>{try{const k=localStorage.getItem('infinity.tongue');return TONGUES.some(t=>t[0]===k)?k:'';}catch{return '';}},phone=()=>{const l=(globalThis.navigator?.languages||[]).map(x=>x.slice(0,2)).find(x=>TONGUES.some(t=>t[0]===x));return l||'ar';};
let now=read()||'ar',exact=new Map(),forms=[];
/** "{} في الغرفة" fits any words in the place of the braces, and those are put into the language by themselves. */
function learn(){
 exact=new Map();forms=[];const n=COLUMN[now];if(!n)return;
 for(const [ar,to] of Object.entries(TRANSLATIONS[now]||{}))if(to)exact.set(ar,to);
 for(const row of WORDS){if(!row[n])continue;if(!row[0].includes('{}')){exact.set(row[0],row[n]);continue;}
  forms.push([new RegExp('^'+row[0].split('{}').map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('(.+?)')+'$','s'),row[n],row[0].length]);}
 forms.sort((a,b)=>b[2]-a[2]);
}
const memo=new Map();
/** The words in the chosen language, or as they are when nobody wrote them down. */
export function say(text,deep=0){const to=said(text,deep);return big&&HERE.test(text)?to.replace(/الهاتف/g,'التلفاز').replace(/\bphone\b/g,'television').replace(/téléphone/g,'téléviseur').replace(/teléfono/g,'televisor').replace(/telefono/g,'televisore'):to;}
/* Where the words mean the thing that they are read on, a television calls itself by its name. */
const big=!!globalThis.navigator&&(/InfinityTV/.test(navigator.userAgent||'')||/[?&]tv=1/.test(globalThis.location?.search||'')),HERE=/(?:هذا|إعدادات|ملفات|مساحة|بصوت) الهاتف|(?:تنزيل|محفوظ|كافية|حفظ البيانات|حفظ الاشتراك|مدعوم) على الهاتف|على الهاتف، |(?:تشغيل|حذف|النوع) من الهاتف|اربط الهاتف بالشبكة نفسها/;
function said(text,deep){
 text=String(text??'');if(now==='ar'||!arabic.test(text))return text;const had=memo.get(text);if(had!==undefined)return had;
 const [,a,core,z]=/^(\s*)([\s\S]*?)(\s*)$/.exec(text);let out=exact.get(core);
 if(out===undefined&&deep<4){
  for(const [re,to] of forms){const m=re.exec(core);if(m){let k=0;out=to.replace(/\{(\d?)\}/g,(_,n)=>say(m[n?+n:++k]||'',deep+1));break;}}
  if(out===undefined&&/ · |  ·  |\n/.test(core))out=core.split(/( · |  ·  |\n)/).map(x=>say(x,deep+1)).join('');
 }
 out=out===undefined?text:a+out+z;if(memo.size>4000)memo.clear();memo.set(text,out);return out;
}
/** The name of an episode, in the chosen language. Other names are left as they are. */
export const named=t=>/^الموسم \S+، الحلقة \S+$/.test(t)?say(t):t;
/** Facts in one line, in the chosen language. */
export const joined=facts=>facts.filter(Boolean).map(x=>say(x)).join(now==='ar'?'، ':', ');
export const tongue={get now(){return now;},get date(){return DATE[now];},/** For numbers and days in the pages: the same digits as the years and the ratings beside them. */get place(){return DATE[now];},/** For ears and voices. */get voice(){return {ar:'ar-EG',en:'en-US',fr:'fr-FR',es:'es-ES',it:'it-IT'}[now];},get chosen(){return !!read();},get phone(){return phone();},
 set(k){if(!TONGUES.some(t=>t[0]===k))return;try{localStorage.setItem('infinity.tongue',k);}catch{}now=k;memo.clear();learn();if(globalThis.document){dress();}}};
const SKIP='[dir=auto],script,style,input,textarea,.said,.mine,[data-as-is]',LABELS=['aria-label','placeholder','title'];
function words(node){
 if(node.nodeType===3){if(arabic.test(node.data)&&!node.parentElement?.closest(SKIP)){const t=say(node.data);if(t!==node.data)node.data=t;}return;}
 if(node.nodeType!==1)return;for(const x of [node,...node.querySelectorAll('[aria-label],[placeholder],[title]')])for(const k of LABELS){const v=x.getAttribute?.(k);if(v&&arabic.test(v)){const t=say(v);if(t!==v)x.setAttribute(k,t);}}
 const w=document.createTreeWalker(node,4);while(w.nextNode())words(w.currentNode);
}
let eye=null;
function dress(){
 const h=document.documentElement;h.lang=now;h.dir=now==='ar'?'rtl':'ltr';eye?.disconnect();eye=null;if(now==='ar')return;words(document.body);
 eye=new MutationObserver(all=>{for(const m of all){if(m.type==='childList')for(const n of m.addedNodes)words(n);else if(m.type==='characterData')words(m.target);else{const v=m.target.getAttribute(m.attributeName);if(v&&arabic.test(v)){const t=say(v);if(t!==v)m.target.setAttribute(m.attributeName,t);}}}});
 eye.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:LABELS});
}
learn();if(globalThis.document)dress();
