// What a person does with a mouse, a keyboard or a remote, done for the assistant: it reads what can be pressed on
// the screen, presses it, writes and chooses. Passwords, keys and account addresses are neither read nor written.
import {aliasKey} from './multilingual.js';

const CONTROLS='button,a[href],input,select,textarea,summary,[role=button],[role=tab],[role=option],[role=switch],[contenteditable=true]';
/** Things that cannot be taken back: the person has to say yes to them first. */
const LASTING=/حذف|احذف|امسح|مسح|إزالة|ازالة|تفريغ|إعادة ضبط|اعادة ضبط|استعادة|استرجاع|قطع الربط|تسجيل الخروج|\b(?:delete|remove|clear|reset|restore|erase|disconnect|sign out|log ?out)\b/i;
const HARMLESS=/المفضلة|المتابعة|الفلتر|الفلاتر|البحث|favou?rite|follow|filter|search/i;
const LASTING_ACT=/(?:^|-)(?:delete|clear|remove|reset|restore|disconnect|dedupe)(?:-|$)/;
export const isLasting=(name,act='')=>LASTING_ACT.test(act)&&!/^(?:favorite|source)/.test(act)||LASTING.test(name)&&!HARMLESS.test(name);
const NO=/^(?:لا|لأ|لاا+|مش|بلاش|استنى|استني|سيبه|سيبها|الغي|إلغاء|no|nope|don'?t|wait|cancel)(?=\s|$|[،,.!])/i;
export const saysNo=words=>NO.test(String(words||'').trim());
const tidy=(v,max)=>String(v||'').replace(/\s+/g,' ').trim().slice(0,max);
/** Addresses, e-mails and the names of accounts never leave the page. */
export function hidePrivate(value,accounts=[]){
  let s=String(value||'');accounts.forEach((name,i)=>{if(name&&name.trim().length>1)s=s.replace(new RegExp('(?<![\\p{L}\\p{N}])'+name.trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','gu'),'اشتراك '+(i+1));});
  return s.replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi,'…').replace(/\S+@\S+\.\S+/g,'…').replace(/•{2,}\S*/g,'•').replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g,'…').replace(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+|\/\S*)/gi,'…').replace(/\b[0-9a-f]{2}(?::[0-9a-f]{2}){5}\b/gi,'…');
}
/** `over` gives the layers of another page than the one of Windows, and `hidden` its private fields. */
export function appHands({over=null,hidden=()=>false,accounts=()=>[],talkUi='#talkScene,.talk-mini,[data-talk]',lastWords=()=>({turn:0,words:''}),settle=450}={}){
  let list=[],asked=null,agreed=0;const doc=document;
  const seen=el=>el.isConnected&&!el.closest('[hidden],.hidden')&&(el.checkVisibility?.({visibilityProperty:true})??true)&&el.getClientRects().length>0;
  /** Only what lies on top can be pressed, as for a person. */
  function layers(){
    if(over)return over();
    const pop=[...doc.querySelectorAll(':popover-open')],dialog=[...doc.querySelectorAll('dialog[open]')].at(-1);if(dialog)return [dialog];
    const shown=id=>{const n=doc.getElementById(id);return n&&!n.classList.contains('hidden')?n:null;},mini=doc.body.classList.contains('mini-playback'),player=shown('playerModal'),top=shown('profileModal')||(mini?null:player)||shown('detailsModal');
    return top?[...pop,top]:[...pop,...(player?[player]:[]),...[doc.querySelector('#globalResults:not([hidden])')||doc.querySelector('#mainView'),doc.querySelector('.sidebar'),doc.querySelector('header')].filter(Boolean)];
  }
  const secret=el=>hidden(el)||el.type==='password'||el.type==='file'||Boolean(el.closest('[data-assistant-key]'))||/url|user|pass|key|token|pin|secret|epg|notes/i.test(el.id+' '+(el.name||''))&&el.matches('input,textarea')&&Boolean(el.closest('#profileModal,form,.settings-row,dialog'))&&!/search|query/i.test(el.id);
  const byHand=el=>el.matches('[data-assistant=connect],[data-assistant=other],[data-tv-pin],[type=submit]')&&Boolean(el.closest('#profileForm,[data-assistant-key],dialog'))||el.matches('[data-assistant=connect],[data-assistant=other]')||el.matches('[data-drive=connect]');
  function nameOf(el){
    const by=el.getAttribute('aria-labelledby')?.split(' ').map(id=>doc.getElementById(id)?.textContent||'').join(' '),label=el.labels?.[0]&&el.labels[0].cloneNode(true);label?.querySelectorAll('select,option,input,textarea').forEach(n=>n.remove());
    const row=el.closest('.setting-row,.assist-row')?.querySelector('strong')?.textContent;
    return tidy(hidePrivate(el.getAttribute('aria-label')||by||label?.textContent||(el.matches('input,select,textarea')?row||el.placeholder||el.title:el.innerText||el.title||el.querySelector('img[alt]')?.alt||''),accounts()),70);
  }
  function describe(el,n){
    const d={n,name:nameOf(el)},tag=el.tagName;
    if(secret(el)){d.kind='private, the person fills it in';return d;}
    if(tag==='SELECT'){d.kind='choice';d.now=tidy(hidePrivate(el.selectedOptions[0]?.text,accounts()),40);d.options=[...el.options].slice(0,14).map(o=>tidy(hidePrivate(o.text,accounts()),34));}
    else if(['checkbox','radio'].includes(el.type)||el.getAttribute('role')==='switch'){d.kind='switch';d.on=el.checked??el.getAttribute('aria-checked')==='true';}
    else if(el.type==='range'){d.kind='slider';d.now=Number(el.value);d.from=Number(el.min||0);d.to=Number(el.max||100);}
    else if(el.matches('input:not([type=button],[type=submit],[type=reset]),textarea,[contenteditable=true]')){d.kind='text';if(el.value)d.now=tidy(hidePrivate(el.value,accounts()),40);}
    const on=el.getAttribute('aria-pressed')??el.getAttribute('aria-selected');if(on==='true')d.on=true;
    if(el.disabled||el.getAttribute('aria-disabled')==='true')d.off=true;return d;
  }
  function gather(){
    const all=new Set();for(const layer of layers())for(const el of layer.querySelectorAll(CONTROLS))if(!el.closest(talkUi)&&!el.closest('[inert],[aria-hidden=true]')&&el.type!=='hidden'&&seen(el))all.add(el);
    const near=el=>{const r=el.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;},rows=[...all].filter(el=>nameOf(el)||secret(el));
    return [...rows.filter(near),...rows.filter(el=>!near(el))];
  }
  /** `part` 1 is what is in front of the person; the further parts lie outside the view. */
  function look(part=1,{size=45}={}){
    if(part<=1||!list.length)list=gather();const from=(Math.max(1,part)-1)*size,rows=list.slice(from,from+size).map((el,i)=>describe(el,from+i+1));
    const layer=layers().find(n=>!n.matches('header,.sidebar')),head=layer&&[...layer.querySelectorAll('h1,h2,[role=heading]')].find(seen),message=doc.querySelector('#toast:not(.hidden)');
    const open=layer?.id==='profileModal'||layer?.querySelector('input[type=password]')?'':tidy(hidePrivate(layer?.innerText,accounts()),420);
    return {screen:tidy(hidePrivate(head?.textContent||layer?.getAttribute('aria-label'),accounts()),80),...(message?{message:tidy(hidePrivate(message.textContent,accounts()),160)}:{}),...(open&&part<=1?{text:open}:{}),controls:rows,...(list.length>from+size?{more_in_part:Math.max(1,part)+1}:{})};
  }
  const wait=ms=>new Promise(done=>setTimeout(done,ms));
  /** What cannot be undone needs a yes that was said after the question. */
  function allowed(key,what,confirmed){
    const {turn,words}=lastWords();if(Date.now()-agreed<12000)return null;
    if(confirmed&&asked?.key===key&&turn>asked.turn&&!saysNo(words)){asked=null;agreed=Date.now();return null;}
    asked={key,turn};return {ok:false,confirm_needed:what,note:'Ask the person to confirm this. Only after a clear yes, do the same again with confirmed true.'};
  }
  /** Runs something of the app. Its own questions are answered by the person's yes, or reported when there was none. */
  async function guarded(act){
    const real=window.confirm;let question='';window.confirm=words=>{if(Date.now()-agreed<12000)return true;question=tidy(hidePrivate(words,accounts()),200);return false;};
    try{await act();await wait(settle);}finally{window.confirm=real;}
    return question;
  }
  /** One control by the words on it. Nothing is guessed when several could be meant. */
  function called(words){
    const key=aliasKey(words);if(!key)return 0;list=gather();const names=list.map(el=>aliasKey(nameOf(el))),exact=names.flatMap((n,i)=>n===key?[i+1]:[]),near=exact.length?exact:names.flatMap((n,i)=>n.includes(key)?[i+1]:[]);return near.length===1?near[0]:0;
  }
  async function press(n,confirmed=false,words=''){
    if(!n&&words){n=called(words);if(!n)return {ok:false,error:'No single control has these words. Press one of these by its number.',...look()};}
    const el=list[n-1];if(!el||!seen(el))return {ok:false,error:'That control is not on the screen now. Look again.',...look()};
    const name=nameOf(el);if(secret(el)||byHand(el))return {ok:false,error:'The person has to do this one by hand: it is about signing in or a private key.'};
    if(el.disabled)return {ok:false,error:'This control is switched off now.'};
    if(isLasting(name,[...Object.values(el.dataset)].join(' '))){const stop=allowed('press:'+name,name,confirmed);if(stop)return stop;}
    el.scrollIntoView({block:'nearest'});el.focus?.({preventScroll:true});
    const question=await guarded(()=>el.click());if(question){asked={key:'press:'+name,turn:lastWords().turn};return {ok:false,confirm_needed:question,note:'Ask the person. After a clear yes, press the same control again with confirmed true.'};}
    return {ok:true,pressed:name,...look(1,{size:28})};
  }
  const same=(a,b)=>aliasKey(a)===aliasKey(b),has=(a,b)=>aliasKey(a).includes(aliasKey(b));
  /** The option that was meant, by its words, its value or its place. */
  function option(select,wanted){
    const all=[...select.options].filter(o=>!o.disabled),w=String(wanted).trim();
    return all.find(o=>o.value===w||same(o.text,w))||all.find(o=>aliasKey(w)&&has(o.text,w))||all.find(o=>Number.isFinite(Number.parseFloat(w))&&Number.parseFloat(o.value)===Number.parseFloat(w))||null;
  }
  const put=(el,value)=>{Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));};
  async function write(n,value){
    const el=list[n-1];if(!el||!seen(el))return {ok:false,error:'That control is not on the screen now. Look again.',...look()};
    if(secret(el))return {ok:false,error:'This field is private. The person fills it in by hand.'};
    const v=String(value??'').slice(0,300);
    if(el.tagName==='SELECT'){const o=option(el,v);if(!o)return {ok:false,error:'No such choice.',options:describe(el,n).options};el.value=o.value;el.dispatchEvent(new Event('change',{bubbles:true}));}
    else if(['checkbox','radio'].includes(el.type)){const on=!/^(?:off|false|0|no|لا|مقفول|اقفل)$/i.test(v.trim());if(el.checked!==on){const q=await guarded(()=>el.click());if(q)return {ok:false,confirm_needed:q};}}
    else if(el.type==='range'){if(!Number.isFinite(Number(v)))return {ok:false,error:'Give a number.'};put(el,String(Math.min(Number(el.max||100),Math.max(Number(el.min||0),Number(v)))));el.dispatchEvent(new Event('change',{bubbles:true}));}
    else if(el.matches('input,textarea')){el.focus({preventScroll:true});put(el,v);el.dispatchEvent(new Event('change',{bubbles:true}));if(el.type!=='search')el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true}));}
    else return {ok:false,error:'Nothing can be written there. Press it instead.'};
    await wait(settle);return {ok:true,...look(1,{size:28})};
  }
  function scroll(way){
    const layer=layers().find(n=>!n.matches('header,.sidebar')),box=[layer,...(layer?.querySelectorAll('*')||[])].find(n=>n&&seen(n)&&n.scrollHeight>n.clientHeight+40&&/auto|scroll/.test(getComputedStyle(n).overflowY)&&n.clientHeight>innerHeight*.35),target=box||doc.scrollingElement,smooth=doc.documentElement.dataset.motion==='off'?'instant':'smooth';
    const page=(box?box.clientHeight:innerHeight)*.8;if(way==='top'||way==='bottom')target.scrollTo({top:way==='top'?0:target.scrollHeight,behavior:smooth});else target.scrollBy({top:way==='scroll_up'?-page:page,behavior:smooth});
    return {ok:true};
  }
  return {look,press,write,scroll,option,allowed,guarded,layers};
}
