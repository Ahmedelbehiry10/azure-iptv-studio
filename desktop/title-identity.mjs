import {aliasKey,languages,localMeaning} from '../public/shared/multilingual.js';
import {discoveryIntent} from '../public/shared/discovery-intent.js';
import {readFile,writeFile,rename} from 'node:fs/promises';
const facts=(e,p)=>(e.claims?.[p]||[]).map(c=>c.mainsnak?.datavalue?.value);
export function identities({fetchImpl=fetch,file}={}){
 const map=new Map(),jobs=new Map(),miss=new Map();let save=Promise.resolve();
 function remember(x){for(const n of x.aliases){const key=aliasKey(n),xs=map.get(key)||[];if(!xs.some(v=>v.id===x.id))map.set(key,[...xs,x]);}return x;}
 const ready=file?readFile(file,'utf8').then(s=>JSON.parse(s).forEach(remember)).catch(()=>{}):Promise.resolve();
 const choose=(xs,type,year,exact)=>{const hits=xs.filter(x=>(!exact||x.mode==='title')&&(type==='all'||x.mode!=='title'||x.type===type)&&(!year||!x.year||x.year===year));const named=hits.filter(x=>x.mode!=='topic');return named.length===1?named[0]:hits.length===1?hits[0]:null;};
 async function get(params,signal){const r=await fetchImpl('https://www.wikidata.org/w/api.php?'+new URLSearchParams({format:'json',...params}),{signal,headers:{Accept:'application/json'}});if(!r.ok)throw Error('identity');return r.json();}
 async function resolve(q,{lang='ar',type='all',year='',exact=false}={}){
  if(!exact&&localMeaning(q))return localMeaning(q);await ready;const value=exact?q:discoveryIntent(q).text,text=aliasKey(value);if(text.length<2||text.length>130)return null;
  year=String(year).match(/(?:19|20)\d\d/)?.[0]||'';const known=choose(map.get(text)||[],type,year,exact);if(known)return known;
  const key=[text,lang,type,year,exact].join('|');if(miss.get(key)>Date.now())return null;if(jobs.has(key))return jobs.get(key);
  const work=(async()=>{const signal=AbortSignal.timeout(5000),ids=new Set();const results=await Promise.allSettled(languages(value,lang).slice(0,3).map(language=>get({action:'wbsearchentities',search:value,language,limit:5},signal)));
   for(const r of results)for(const v of r.value?.search||[])if(/^Q\d+$/.test(v.id)&&[v.label,v.match?.text,...(v.aliases||[])].some(n=>aliasKey(n)===text))ids.add(v.id);if(!ids.size)return null;
   const {entities}=await get({action:'wbgetentities',ids:[...ids].slice(0,9).join('|'),props:'labels|aliases|descriptions|claims'},signal),hits=[];
   for(const e of Object.values(entities||{})){const kinds=facts(e,'P31').map(x=>x.id),names=[...Object.values(e.labels||{}),...Object.values(e.aliases||{}).flat()].map(x=>x.value).filter(Boolean);if(!names.some(n=>aliasKey(n)===text))continue;
    const role=kinds.some(x=>['Q11424','Q24869','Q506240','Q24862','Q18011172'].includes(x))?'movie':kinds.some(x=>['Q5398426','Q581714','Q15416','Q21191270','Q1259759'].includes(x))?'series':kinds.includes('Q5')&&(facts(e,'P106').some(x=>['Q33999','Q10800557','Q10798782','Q2405480'].includes(x.id))||/actor|actress/i.test(e.descriptions?.en?.value||''))?'actor':!exact&&kinds.length&&!kinds.some(x=>['Q5','Q4167410','Q4167836'].includes(x))?'topic':'';
    if(!role)continue;const aliases=[...new Set([value,e.labels?.en?.value,e.labels?.ar?.value,...names].filter(Boolean))].slice(0,240);
    hits.push(remember({id:e.id,canonical:e.labels?.en?.value||value,aliases,type:role,mode:['actor','topic'].includes(role)?role:'title',imdb:facts(e,'P345').find(x=>/^tt\d+$/.test(x))||'',elcinema:facts(e,'P3135').find(x=>/^\d+$/.test(x))||'',year:facts(e,'P577').map(v=>v.time?.slice(1,5)).find(Boolean)||''}));}
   if(file&&hits.length){const unique=[...new Map([...map.values()].flat().map(x=>[x.id,x])).values()].slice(-2000);save=save.then(async()=>{await writeFile(file+'.tmp',JSON.stringify(unique),{mode:0o600});await rename(file+'.tmp',file);}).catch(()=>{});}return choose(hits,type,year,exact);
  })().catch(()=>null).then(v=>{if(!v){if(miss.size>2000)miss.clear();miss.set(key,Date.now()+180000);}return v;}).finally(()=>jobs.delete(key));jobs.set(key,work);return work;
 }
 return {resolve};
}
