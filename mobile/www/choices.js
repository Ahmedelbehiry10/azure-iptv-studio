/* How the person likes a film to start: its language, its words, its picture, and whether it goes on where it stopped. The same on a phone and on a television. */
import {el,button,choice,sheet,closeSheet,note} from './ui.js';
export const CHOICES={audio:['','ar','en'],subs:['','off','ar','en'],quality:['','2160','1080','720'],resume:[true,false],words:[.8,1,1.35],plate:[false,true]};
const ARABIC=/عرب|arab|^ar/i,ENGLISH=/نجليز|engl|^en/i,speaks=(t,l)=>(l==='ar'?ARABIC:ENGLISH).test(t.lang||'')||(l==='ar'?ARABIC:ENGLISH).test(t.name||'');
let pref={},keep=()=>{};
export const resumes=()=>pref.resume!==false;
/** The tracks that a film should start with, out of the ones that it has. Nothing is chosen that the device cannot decode. */
export function wanted(n,p=pref){
 const out=[],audio=(n.audio||[]).filter(t=>t.can),text=(n.text||[]).filter(t=>t.can),video=(n.video||[]).filter(t=>t.can&&t.h);
 if(p.audio&&audio.length>1){const t=audio.find(t=>speaks(t,p.audio));if(t&&!t.on)out.push(['audio',t.k]);}
 if(p.subs==='off'){if(text.some(t=>t.on))out.push(['text','off']);}else if(p.subs){const t=text.find(t=>speaks(t,p.subs));if(t&&!t.on)out.push(['text',t.k]);}
 if(p.quality&&video.length>1){const t=[...video].sort((a,b)=>b.h-a.h).find(t=>t.h<=+p.quality*1.1);if(t)out.push(['video',t.k]);}
 return out;
}
export const own={
 set(p,save){pref=p;keep=save;},
 tracks(n,choose){for(const [kind,k] of wanted(n))choose(kind,k);},
 /** One choice, checked against the ones that there are. */
 take(k,v){if(!CHOICES[k]?.includes(v))return false;pref[k]=v;keep();return true;},
 get all(){return {audio:pref.audio||'',subs:pref.subs||'',quality:pref.quality||'',resume:resumes(),words:pref.words||1,plate:!!pref.plate};}
};
export const ROWS=[['audio','لغة الصوت',[['','زي الفيلم'],['ar','عربي'],['en','إنجليزي']]],['subs','الترجمة',[['','زي الفيلم'],['ar','عربي'],['en','إنجليزي'],['off','من غيرها']]],['quality','جودة الصورة',[['','أعلى جودة'],['1080','1080'],['720','توفير']]],['words','حجم الترجمة',[[.8,'صغير'],[1,'عادي'],[1.35,'كبير']]],['plate','خلفية الترجمة',[[false,'من غيرها'],[true,'غامقة']]],['resume','لما ترجع لفيلم',[[true,'كمّل'],[false,'من الأول']]]];
/** The choices as a part of a page. `now` and `go` belong to this device, or to a television that is far away. */
export const rows=(now,go)=>ROWS.map(([k,t,all])=>choice(t,all,now[k],v=>go(k,v)));

/* ---- the lock for children ---- */
const digest=async pin=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('infinity:'+pin)))].map(b=>b.toString(16).padStart(2,'0')).join('');
export const lock={get on(){return !!pref.child;},async shut(pin){if(!/^\d{4}$/.test(pin))return false;pref.child=await digest(pin);keep();return true;},async open(pin){if(pref.child&&pref.child!==await digest(pin))return false;pref.child='';keep();return true;},free(){pref.child='';keep();}};
export function askPin(title,go,hint='أربع أرقام'){
 sheet(title,box=>{const f=el('form','ask-link'),i=el('input','pin'),b=button('main','تمام','',()=>{});Object.assign(i,{type:'password',inputMode:'numeric',maxLength:4,autocomplete:'off',dir:'ltr',placeholder:'••••'});i.setAttribute('aria-label',hint);b.type='submit';f.noValidate=true;f.append(el('p','soft',hint),i,b);f.onsubmit=async e=>{e.preventDefault();const v=i.value.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));if(!/^\d{4}$/.test(v))return note('اكتب أربع أرقام');if(await go(v))closeSheet();else{i.value='';note('الرقم مش صح');}};box.append(f);i.focus();});
}
export function lockRow(changed){
 const b=button('row','','',()=>lock.on?askPin('افتح قفل الأطفال',async p=>{const ok=await lock.open(p);if(ok){tell();changed(false);}return ok;},'الرقم اللي قفلت بيه'):askPin('اقفل على الأطفال',async p=>{const ok=await lock.shut(p);if(ok){tell();changed(true);}return ok;},'اختار أربع أرقام. الأقسام اللي للكبار هتختفي'));
 const tell=()=>{b.textContent=lock.on?'قفل الأطفال مقفول':'قفل الأطفال مفتوح';};tell();return b;
}
