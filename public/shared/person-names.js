// One person, however the credits write the name: with or without spaces, in Arabic or in Latin letters.
import {aliasKey} from './multilingual.js';

const isArabic=s=>/[\u0621-\u064a]/.test(s);
// How each Arabic letter is usually written in Latin letters. Short vowels are not written in Arabic, so any may stand between.
const SHORT='(?:ee|[aeiouy])?',LETTER={ب:'[bp]+',ت:'t+',ث:'(?:th|t|s)',ج:'(?:dj|g+|j+)',ح:'h+',خ:'(?:kh|ch|h)',د:'d+',ذ:'(?:dh|th|z|d)',ر:'r+',ز:'[zs]+',س:'(?:s+|c)',ش:'(?:sh|ch|sch)',ص:'s+',ض:'(?:dh|d+)',ط:'t+',ظ:'(?:z|dh|th)',غ:'(?:gh|g)',ف:'(?:f+|v|ph)',ق:'(?:q|k|g|c)',ك:'(?:ck|k+|c+|ch|q)',ل:'l+',م:'m+',ن:'n+g?',ه:'h',پ:'p+',ڤ:'v+',چ:'(?:ch|j)',گ:'g+',
  ا:'[ae]{1,2}h?',ي:'(?:[ae]?[iy]{1,2}|e{1,2}|ie|ia|j)',و:'(?:[aou]{0,2}w|[ou][aou]?|a[ou]|v)',ع:"(?:3|[aeou]{0,2})"};
/** A pattern of the Latin spellings of an Arabic name. */
function latin(name){
  const key=aliasKey(name);let out='';
  for(const [w,word] of key.split(' ').entries()){
    let rest=word;
    if(/^عبدال./.test(rest)){out+='a?bd(?:[aeiou]{0,2}l{1,2})?';rest=rest.slice(5);if(rest==='ه'||rest==='له'){out+='[ae]h?';continue;}}
    else if(w&&/^ال.{2}/.test(rest)){out+='(?:[aeu]l{0,2}|[aeu][srnztd])?';rest=rest.slice(2);}
    [...rest].forEach((c,i,all)=>{
      const first=i===0,last=i===all.length-1;
      if(first&&c==='ا'){out+='[aeiou]{1,2}';return;}
      if(first&&c==='ي'){out+='(?:[yij]|e)[aeiou]{0,2}';return;}
      if(first&&c==='و'){out+='(?:w|v|ou|o)'+SHORT;return;}
      if(last&&c==='ه'){out+='(?:[aei]?h|[ae])?';return;}
      if(last&&c==='ي'){out+=all.length===2?'(?:e{1,2}|ie|e?y|e?i|ih)':'(?:ee|ie|e?y|e?i|ih|a)';return;}
      if(last&&!/[اويع]/.test(c)){out+=(LETTER[c]||'')+'e?';return;}
      if(c==='ي'&&i===1&&all.length===3){out+='(?:[ae]?[iy]{1,2}|e{1,2}|ie|a)';return;}
      out+=(LETTER[c]||'')+(/[اويع]/.test(c)||all[i+1]==='ا'?'':SHORT);
    });
  }
  return new RegExp('^'+out+'$');
}
// The Latin letters that a name may start with, to leave most names out before they are compared.
const FIRST={ا:'aeiou',ع:'aeiou',ب:'bp',ت:'t',ث:'ts',ج:'dgj',ح:'h',خ:'kch',د:'d',ذ:'dtz',ر:'r',ز:'zs',س:'sc',ش:'sc',ص:'s',ض:'d',ط:'t',ظ:'zdt',غ:'g',ف:'fvp',ق:'qkgc',ك:'kcq',ل:'l',م:'m',ن:'n',ه:'h',و:'wvo',ي:'yije',پ:'p',ڤ:'v',چ:'cj',گ:'g'};
/** A name made ready to be compared with many others. */
export function readyName(name){
  const words=aliasKey(name),ar=isArabic(name);return {name,words,key:words.replace(/ /g,''),ar,flat:ar?'':words.replace(/[^a-z0-9]/g,''),full:words.includes(' ')};
}
const ready=n=>typeof n==='string'?readyName(n):n;
/** A test for the spellings of one name. Different alphabets are compared by sound, and only for full names or long single ones. */
function matcher(q){
  const enough=n=>n.full===q.full&&(n.full||(n.ar?n:q).key.length>3);
  if(q.ar&&(q.full||q.key.length>3)){const re=latin(q.name);return n=>n.key===q.key||!n.ar&&enough(n)&&re.test(n.flat);}
  if(!q.ar&&q.flat)return n=>n.key===q.key||n.ar&&enough(n)&&(FIRST[n.key[0]]||'').includes(q.flat[0])&&Math.abs(n.key.length-q.flat.length)<n.key.length&&latin(n.name).test(q.flat);
  return n=>n.key===q.key;
}
export const samePerson=(a,b)=>matcher(readyName(a))(readyName(b));
function slip(a,b){
  if(Math.min(a.length,b.length)<8||Math.abs(a.length-b.length)>1)return false;if(a.length>b.length)return slip(b,a);
  let i=0;while(i<a.length&&a[i]===b[i])i++;if(i===a.length)return true;
  return a.length===b.length?a.slice(i+1)===b.slice(i+1)||a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2):a.slice(i)===b.slice(i+1);
}
/** Every spelling, among `names`, of the people that were asked for. `asked` holds one or more spellings of them. */
export function spellings(asked,names){const steps=looking(asked,names);for(;;){const s=steps.next();if(s.done)return s.value;}}
/** The same in small parts, with `rest` between them. */
export async function spellingsEased(asked,names,rest){const steps=looking(asked,names);let from=performance.now();for(;;){const s=steps.next();if(s.done)return s.value;if(performance.now()-from>8){await rest();from=performance.now();}}}
function* looking(asked,names){
  const list=(Array.isArray(asked)?asked:[asked]).map(ready).filter(n=>n.key.length>1),all=Array.isArray(names)?names.map(ready):[...names].map(ready),out=new Set();
  const add=function*(wanted){const tests=wanted.map(matcher);let i=0;for(const n of all){if(!out.has(n)&&tests.some(t=>t(n)))out.add(n);if(++i%400===0)yield;}};
  yield* add(list);
  // Nobody of that name: one slip of the keyboard or of the ear is forgiven.
  if(!out.size)for(const n of all)if(n.full&&list.some(q=>q.full&&slip(q.key,n.key)))out.add(n);
  // What one alphabet leads to leads back to the other spellings of it: Adel Emam, عادل إمام, Adel Imam.
  const seed=new Map([...list,...out].filter(n=>n.ar).map(n=>[n.key,n]));if(out.size&&seed.size&&seed.size<=4)yield* add([...seed.values()]);
  return new Set([...out].map(n=>n.name));
}
