/** Who is in which title, and the original names of the titles, kept ready so that a name brings everything at once. */
import {setImmediate as tick} from 'node:timers/promises';
import {castNames} from '../public/shared/cast-search.js';
import {readyName,spellingsEased} from '../public/shared/person-names.js';

/** `credits()` gives rows of {ref,cast,title}; `stamp()` changes when they do. */
export function peopleIndex({credits,stamp=()=>0,clock=Date.now,age=5*60000}){
  let now=null,making=null;
  async function make(){
    const mark=stamp(),names=new Map(),titles=[];let from=performance.now();
    for await(const {ref,cast,title} of credits()){
      for(const name of castNames(cast)){let e=names.get(name);if(!e)names.set(name,e={...readyName(name),refs:new Set()});e.refs.add(ref);}
      if(title){const words=readyName(title).words;if(words)titles.push({words:' '+words+' ',ref});}
      if(performance.now()-from>8){await tick();from=performance.now();}
    }
    now={mark,at:clock(),people:[...names.values()],names,titles};
  }
  /** What is there is used at once; a newer list is made behind it. */
  async function current(){
    if(!making&&(!now||now.mark!==stamp()&&clock()-now.at>age))making=make().finally(()=>{making=null;});
    if(!now)await making;else making?.catch(()=>{});
    return now;
  }
  const gather=(index,names)=>{const refs=new Map();for(const n of names)for(const r of index.names.get(n).refs)if(!refs.has(r))refs.set(r,n);return refs;};
  return {
    warm:()=>current().then(()=>{},()=>{}),
    /** `known`: a name in full. Otherwise the names that hold every word that was asked for. */
    async find(asked,{part=false}={}){
      const index=await current(),names=[...await spellingsEased(asked,index.people,tick)];if(names.length||!part)return {known:names.length>0,names,refs:gather(index,names)};
      const words=[asked].flat().map(a=>readyName(a).words.split(' ').filter(Boolean)).filter(w=>w.length&&w.length<4&&w.join('').length>=3);
      const some=words.length?index.people.filter(p=>{const has=' '+p.words+' ';return words.some(list=>list.every(w=>has.includes(' '+w+' ')));}).map(p=>p.name):[];
      return {known:false,names:some,refs:gather(index,some)};
    },
    /** Titles that the sources know under another name than the provider's. */
    async titled(asked){const index=await current(),k=readyName(asked).words;return new Set(k.length<3?[]:index.titles.filter(t=>t.words.includes(' '+k+' ')).map(t=>t.ref));}
  };
}
