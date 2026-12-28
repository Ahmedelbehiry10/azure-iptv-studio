// Calling the assistant by its name. The microphone is followed on this computer only: a short piece of what was said
// is written down here, looked at for the name, and forgotten. Nothing is sent anywhere until the name has been heard.
import {captureMicrophone,openMicrophone} from './microphone-capture.js';
import {waveform} from './voice-search.js';
import {normalizeSearchText} from './nova-search.js';
import {samePerson} from './person-names.js';

const plain=v=>normalizeSearchText(String(v||'').normalize('NFKD').replace(/\p{M}/gu,'')).trim();
// Letters that sound alike to the recogniser, and endings that it adds.
const tone=v=>plain(v).replace(/ /g,'').replace(/[ةه]$/,'ا').replace(/[صث]/g,'س').replace(/ض/g,'د').replace(/ط/g,'ت').replace(/[ذظ]/g,'ز').replace(/ق/g,'ك').replace(/ڤ/g,'ف').replace(/پ/g,'ب').replace(/چ/g,'ج').replace(/(.)\1+/g,'$1').replace(/ون$/,'').replace(/[اوي]$/,'');
function away(a,b){let row=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next;}return row[b.length];}
const CALLS=/^(?:يا|ياتي|يابي|ايه|اي|هاي|هي|هيه|اه|الو|طيب|طب|hey|hi|ok|okay|oh|yeah|ya|o)$/;
const near=(said,name)=>{const a=tone(said),b=tone(name);if(a.length<2||b.length<2)return false;if(a===b)return true;const d=away(a,b);return b.length>=7?d<=2&&a.length>4:b.length>=4&&d<=1&&a[0]===b[0];};
// "ياربكيزة" for "يا بكيزة": the call and the name in one word, with a letter too many.
const joined=(said,name)=>{const a=tone(said),b=tone(name);return a===tone('يا'+plain(name))||a===tone('ي'+plain(name))||b.length>=4&&a[0]==='ي'&&!/ /.test(said)&&['يا','ي'].some(c=>away(a,tone(c+plain(name)))<=1);};
/** Whether a sentence starts by calling the name. Gives what was said after it, or null. */
export function nameHeard(sentence,name,learned=[]){
  const words=plain(sentence).split(' ').filter(Boolean),names=[name,...learned].filter(n=>plain(n).length>1);if(!words.length||!names.length)return null;
  let from=0;while(from<2&&from<words.length-1&&CALLS.test(words[from]))from++;
  // With other sound around, the call before the name may come out as some other word or two; the name itself is then unmistakable.
  // "Goodbye Bakiza" is no call.
  const bye=STOPS.has(words.slice(0,2).filter(w=>!CALLS.test(w)).slice(0,1).join(' '));
  if(!bye)for(const start of [1,2])for(let n=1;n<=2&&start+n<=words.length;n++){const said=tone(words.slice(start,start+n).join(' '));if(said.length>=4&&names.some(x=>tone(x)===said))return words.slice(start+n).join(' ');}
  for(const start of from?[from,0]:[0])for(let n=1;n<=Math.min(4,words.length-start);n++){
    const said=words.slice(start,start+n).join(' ');
    // The recogniser often joins the call to the name: "ينور" for "يا نور".
    if(names.some(x=>near(said,x)||joined(said,x)||/[a-z]/i.test(said)!==/[a-z]/i.test(x)&&samePerson(said,x)))return words.slice(start+n).join(' ');
  }
  return null;
}
const STOPS=new Set(['سلام','يلا سلام','مع السلامه','اقفل','اقفلي','اسكت','اسكتي','اسكوت','اطفي','اطفى','اطفئ','طفي','انطفي','اتقفل','اقفل نفسك','اطفي نفسك','كفايه كلام','بطل كلام','turn off','switch off','go away','باي','باي باي','تصبح علي خير','تصبحي علي خير','bye','bye bye','goodbye','good bye','stop','stop talking','be quiet','shut up','close','go to sleep','نام','روح نام'].map(plain));
const STOP_TONES=new Set(['سلام','اقفل','اسكت','باي','اطفي'].map(tone));
const SOFT=/^(?:خلاص|طيب|طب|شكرا|متشكر|متشكره|تسلم|تمام|اوكي|يلا|ok|okay|thanks|thank you|please|بقي|بقا|لو سمحت|دلوقتي|خالص|بس|شويه|يابني|يا)$/;
/** «سلام», «اقفل» or «اسكت» by itself, with or without the name. "Close the film" is a request, not a goodbye. */
export function isGoodbye(sentence,name='',learned=[]){
  let words=plain(sentence).split(' ').filter(Boolean);if(!words.length||words.length>7)return false;
  const names=[name,...learned].filter(Boolean);
  if(names.length){const after=nameHeard(words.join(' '),name,learned);if(after!==null)words=after.split(' ').filter(Boolean);else for(let n=1;n<=3&&n<words.length;n++)if(names.some(x=>near(words.slice(-n).join(' '),x))){words=words.slice(0,-n);if(words.at(-1)==='يا')words.pop();break;}}
  while(words.length>1&&SOFT.test(words[0]))words.shift();while(words.length>1&&SOFT.test(words.at(-1)))words.pop();
  return STOPS.has(words.join(' '))||words.length===1&&STOP_TONES.has(tone(words[0]))||words.length===2&&words[0]===words[1]&&STOPS.has(words[0]);
}
/** The recogniser is told the name, so noise may come out as that name. The same sound is written down again with another
 *  name as the hint: a voice that called says something like the real one again, noise gives the other one, or nothing. */
export const DECOYS=['شمندوره','فرقيعه'];
export function reallyCalled(second,name,decoy,learned=[]){
  const words=plain(second).split(' ').filter(Boolean);if(!words.length)return false;
  if(nameHeard(second,decoy)!==null&&nameHeard(second,name,learned)===null)return false;
  return [name,...learned].filter(n=>plain(n).length>1).some(n=>{
    const want=tone(n);for(let i=0;i<Math.min(3,words.length);i++)for(let k=1;k<=3&&i+k<=words.length;k++){const said=words.slice(i,i+k).join(' '),got=tone(said.replace(/^يا ?(?=\S{2})/,''));
      if(got.length>1&&away(got,want)<=Math.floor(want.length*.45)||near(said,n)||joined(said,n)||/[a-z]/i.test(said)!==/[a-z]/i.test(n)&&samePerson(said,n))return true;}
    return false;
  });
}
/** "يا بكيزة" with the call itself in it. Noise that comes out as the hint gives the name alone, so this needs no second look, and that look is slow and refuses many a real call. */
export function plainCall(text,name,learned=[]){
  const words=plain(text).split(' ').filter(Boolean),names=[name,...learned].filter(n=>tone(n).length>=2);if(!words.length||words.length>4&&new Set(words.slice(1)).size<3)return false;
  const same=(said,n)=>tone(n).length<4?tone(said)===tone(n):near(said,n);
  for(const n of names)for(let k=1;k<=3&&k<=words.length;k++){
    if(/^(?:يا|هاي|hey|hi)$/.test(words[0])&&words.length>k&&same(words.slice(1,1+k).join(' '),n))return true;
    // The call comes out as one of these too. Any other word before the name is what is left of a film.
    if(words.length>k&&tone(n).length>=4&&/^(?:ياتي|يابي|ايه|اي|نعم|يبقي)$/.test(words[0])&&tone(words.slice(1,1+k).join(' '))===tone(n))return true;
    const said=words.slice(0,k).join(' '),a=tone(said),b=tone(n);if(a===tone('يا'+plain(n))||a===tone('ي'+plain(n))||b.length>=4&&joined(said,n))return true;
  }
  return false;
}
/** A long name, letter for letter, at the beginning. A microphone often cuts the call before it off. */
export function longName(text,name,learned=[]){const words=plain(text).split(' ').filter(Boolean);return [name,...learned].some(n=>tone(n).length>=4&&[1,2,3].some(k=>k<=words.length&&tone(words.slice(0,k).join(' '))===tone(n)));}
/** Whether a throat made this sound: the same wave comes back 75 to 400 times a second. Breath, a fan and a knock have none of it. */
export function sung(frames){
  let count=0;for(const {pcm} of frames){let best=0,power=0;const n=800;for(let i=0;i<n;i+=2)power+=pcm[i]*pcm[i];if(power/400<1e4)continue;
    for(let lag=40;lag<=213;lag+=2){let xy=0,yy=0;for(let i=0;i<n;i+=2){xy+=pcm[i]*pcm[i+lag];yy+=pcm[i+lag]*pcm[i+lag];}best=Math.max(best,xy/Math.sqrt(power*yy+1));}if(best>.6)count++;}
  return count>=3;
}
export const fitName=v=>{const n=String(v||'').replace(/[^\p{L}\p{M} ]/gu,'').replace(/\s+/g,' ').trim().slice(0,24);return tone(n).length>=2&&!STOPS.has(plain(n))&&!CALLS.test(plain(n))?n:'';};

/** Follows bursts of speech in 100 ms frames. A long one is looked at in pieces, so that a name in the middle of other sound is found too. */
export function bursts({onPiece,begin=14,first=22,pause=6,longest=80,soon=2}){
  let noise=.004,frames=[],voiced=0,quiet=0,on=false,checked=0;
  const reset=()=>{frames=[];voiced=quiet=checked=0;on=false;};
  return {reset,push(pcm,level){
    const loud=level>Math.max(.006,Math.min(.05,noise*2.8));frames.push(pcm);
    if(!on){if(!loud){noise=.95*noise+.05*level;voiced=0;}else if(++voiced>=2)on=true;if(!on&&frames.length>5)frames.shift();return;}
    if(loud){voiced++;quiet=0;}else{quiet++;noise=.995*noise+.005*level;}
    if(quiet>=pause){if(voiced>=3)onPiece(frames,true);reset();}
    // A name is short: it is looked at the moment the voice stops, not only when it has stayed silent.
    else if(quiet===soon&&voiced>=3&&frames.length<=30&&frames.length-checked>=2){checked=frames.length;onPiece(frames.slice(),false,true);}
    // The name stands at the beginning: a long sentence is looked at early, not only when it has ended.
    else if(frames.length-checked>=(checked?first:begin)){checked=frames.length;onPiece(frames.slice(),false);if(frames.length>=longest){frames=frames.slice(-12);checked=0;noise=Math.max(noise,level*.5);}}
  }};
}
/** Listens for the name whenever `wanted()` says so and nobody is being listened to. */
export function wakeListener({api,language,options,free,onWake,onMaybe=()=>{},onState=()=>{}}){
  let s=null,lesson=null,retry=0;
  const can=()=>Boolean(api?.talk&&navigator.mediaDevices?.getUserMedia),wanted=()=>{const o=options();return can()&&(Boolean(lesson)||o.wake&&Boolean(o.name))&&free();};
  const quit=t=>{t.over=true;clearTimeout(t.left);t.stop.abort();clearInterval(t.keep);t.stream?.getTracks().forEach(x=>x.stop());t.ctx?.close().catch(()=>{});};
  function stop(){const t=s;s=null;if(!t)return;quit(t);onState(false);}
  /** The microphone stays with this until the conversation has its own, so that nothing said meanwhile is lost. */
  function handOver(t,from){
    s=null;t.kept=t.recent.slice(Math.max(0,t.recent.length-(t.count-from)));t.recent=[];t.left=setTimeout(()=>quit(t),20000);onState(false);
    return ()=>{if(t.over)return [];const all=t.kept;t.kept=[];quit(t);return all;};
  }
  async function start(){
    if(s||!wanted())return;const t=s={stop:new AbortController(),busy:false,next:null,rest:0,recent:[],count:0,film:-1e9};
    try{
      await api.talk('listen');if(s!==t)return;
      t.ctx=new AudioContext({latencyHint:'playback'});t.ctx.resume().catch(()=>{});
      const stream=await openMicrophone();
      if(s!==t){stream.getTracks().forEach(x=>x.stop());return;}t.stream=stream;
      const cut=bursts({onPiece:(frames,whole,early=false)=>{if(t.next?.whole&&!whole)return;t.next={frames,whole,early,end:t.count};void check(t);}});
      await captureMicrophone(stream,t.ctx,t.stop.signal,f=>{if(t.kept){t.kept.push(f);return;}if(s!==t)return;if(f.film)t.film=t.count;t.recent.push(f);t.count++;if(t.recent.length>160)t.recent.shift();cut.push(f.pcm,f.level);},()=>{if(s===t){stop();again();}});
      if(s!==t)return;t.cut=cut;t.keep=setInterval(()=>{if(s===t)void api.talk('listen').catch(()=>{});},60000);retry=0;onState(true);
    }catch{if(s===t){stop();again();}}
  }
  // A microphone that is unplugged or in use is tried again, less and less often.
  let timer=null;function again(){clearTimeout(timer);timer=setTimeout(refresh,Math.min(60000,3000*2**retry++));}
  async function check(t){
    // One piece at a time, the latest one, and with room to breathe when the sound around never ends.
    if(t.busy||s!==t)return;const wait=t.rest-Date.now();
    // A voice that has just stopped does not wait: it may be the call.
    if(wait>0&&!(t.next?.whole||t.next?.early)){clearTimeout(t.later);t.later=setTimeout(()=>void check(t),wait);return;}
    const piece=t.next;t.next=null;if(!piece)return;t.busy=true;const at=Date.now(),o=options(),name=lesson?.name||o.name;
    try{
      const text=await api.voiceTranscribe(waveform(piece.frames,piece.frames.length),language(),true,'يا '+name);if(s!==t)return;
      if(lesson){if(piece.whole)lesson.heard(text);}
      else{
        const rest=nameHeard(text,name,o.heard);
        if(rest!==null){
          onMaybe();if(plainCall(text,name,o.heard)||t.film<piece.end-piece.frames.length-20&&longName(text,name,o.heard)&&sung(piece.frames.map(pcm=>({pcm}))))return called();
          const decoy=DECOYS.find(d=>away(tone(d),tone(name))>3)||DECOYS[0],second=await api.voiceTranscribe(waveform(piece.frames,piece.frames.length),language(),true,'يا '+decoy);if(s!==t)return;
          if(!reallyCalled(second,name,decoy,o.heard)){t.rest=Date.now()+700;return;}
          return called();
          function called(){
          // Called and nothing more: only what comes after the name goes on. Otherwise the whole sentence does, as sound.
          return onWake(rest,handOver(t,(piece.whole||piece.early)&&!rest?piece.end:piece.end-piece.frames.length));}
        }
      }
    }catch{}finally{t.busy=false;}
    const took=Date.now()-at;t.misses=piece.whole||piece.early?0:(t.misses||0)+1;t.rest=Date.now()+(t.misses>2?Math.min(t.count-t.film<60?8000:2000,took*2):0);if(t.next)void check(t);
  }
  function refresh(){clearTimeout(timer);if(wanted())void start();else stop();}
  /** Hears the name a few times, to know how this voice and this microphone say it. */
  function learn(name,onHeard){return new Promise(done=>{
    const all=[];const end=ok=>{clearTimeout(t);lesson=null;stop();refresh();done(ok?all:null);},t=setTimeout(()=>end(all.length>0),45000);
    lesson={name,cancel:()=>end(false),heard(text){const w=plain(text).split(' ').filter(x=>!CALLS.test(x)).join(' ');if(w.length<2||w.split(' ').length>3||STOPS.has(w))return onHeard(all.length,'');all.push(w);onHeard(all.length,w);if(all.length>=3)end(true);}};
    stop();refresh();
  });}
  return {refresh,stop,learn,cancel:()=>lesson?.cancel(),get on(){return Boolean(s);},get learning(){return Boolean(lesson);}};
}
