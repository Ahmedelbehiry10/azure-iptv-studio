import {normalizeSearchText} from './nova-search.js';

export function castNames(value){
  const entries=Array.isArray(value)?value:[value];
  const all=entries.flatMap(e=>{
    const raw=typeof e==='string'?e:e?.name||e?.person?.name||'';
    return raw.split(/\s*[,،;؛|\n]\s*/).map(s=>s.trim()).filter(s=>s.length>=2&&s.length<=100&&!/^(?:n\/a|unknown|null)$/i.test(s));
  });
  return [...new Set(all)].slice(0,80);
}

// Cross-script matching applies only to complete, multi-part credited names.
const letter={ا:'a',ب:'b',ت:'t',ث:'th',ج:'g',ح:'h',خ:'kh',د:'d',ذ:'z',ر:'r',ز:'z',س:'s',ش:'sh',ص:'s',ض:'d',ط:'t',ظ:'z',ع:'a',غ:'gh',ف:'f',ق:'k',ك:'k',ل:'l',م:'m',ن:'n',ه:'h',و:'w',ي:'y',پ:'p',ڤ:'v',چ:'ch',گ:'g',ء:''};
function sound(word){
  return [...word].map(c=>letter[c]??c).join('').replace(/ph/g,'f').replace(/ck/g,'k').replace(/c(?=[ei])/g,'s').replace(/c/g,'k').replace(/q/g,'k').replace(/p/g,'b').replace(/v/g,'f').replace(/j/g,'g').replace(/[aeiouwy]/g,'').replace(/(.)\1+/g,'$1');
}
export function castMatch(term,names){
  const q=normalizeSearchText(term),qw=q.split(' ');
  if(q.length<2||qw.length>6)return null;
  let best=null;
  for(const name of castNames(names)){
    const n=normalizeSearchText(name),nw=n.split(' ');
    let score=0;
    if(q===n)score=1;
    else if(q.length>=3&&qw.every(w=>nw.includes(w)))score=.89;
    else if(qw.length>=2&&nw.length>=2&&/\p{Script=Arabic}/u.test(q)!==/\p{Script=Arabic}/u.test(n)){
      const shape=qw.map(sound);
      const other=nw.map(sound);
      if(shape.length===other.length&&shape.join('').length>=3&&shape.every((w,i)=>w&&w===other[i])&&[...qw,...nw].every(w=>w.length>=2))score=.86;
    }
    if(score&&(!best||score>best.score))best={name,score};
  }
  return best;
}
