/* The library at work, beside the page: it reads the subscription, keeps it on the phone and answers what the page asks. */
import {TYPES,cutter,front,playlist,row,shelf,shelves} from './catalog.js';
import {open,answer} from './read.js';
import {channelsFor,sortChannels} from './shared/sports-channels.js';
const base=new Promise((ok,no)=>{const q=indexedDB.open('infinity-library',1);q.onupgradeneeded=()=>q.result.createObjectStore('parts');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});
const db=async(mode,go)=>{const d=await base;return new Promise((ok,no)=>{const t=d.transaction('parts',mode),q=go(t.objectStore('parts'));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error);});};
const gone=new Set();let acc=null,parts={},ages={};
const say=(event,x)=>postMessage({event,...x}),sizes=()=>Object.fromEntries(TYPES.map(t=>[t,parts[t]?.size||0]));
/** What came in for a subscription that was put away meanwhile is kept, but not shown. */
const tell=(id,type)=>{if(acc?.id===id)say('part',{type,sizes:sizes()});};
async function keep(id,type,rows,cats){const at=Date.now();if(acc?.id===id){parts[type]=shelf(type,rows,cats);ages[type]=at;}if(gone.has(id))return;await db('readwrite',s=>s.put({at,rows,cats},id+':'+type)).catch(()=>{});}
const calls={movie:['get_vod_categories','get_vod_streams'],series:['get_series_categories','get_series'],live:['get_live_categories','get_live_streams']};
async function read(id,type){
 const [c,s]=calls[type],cats=shelves(await answer(`api/${id}/${c}`).catch(()=>[])),rows=[],seen=new Set(),each=o=>{const r=row(o,type);if(r&&!seen.has(r.i)){seen.add(r.i);rows.push(r);if(rows.length%4000===0&&acc?.id===id)say('reading',{type,n:rows.length});}};
 let failed=null;try{await open(`api/${id}/${s}`,cutter(each));}catch(e){failed=e;}
 // Some servers give their titles only shelf by shelf.
 if(!rows.length)for(let k=0;k<cats.length;k+=3){await Promise.all(cats.slice(k,k+3).map(c=>open(`api/${id}/${s}?category_id=${encodeURIComponent(c.id)}`,cutter(each)).catch(()=>{})));say('reading',{type,n:rows.length});}
 // A line that broke in the middle must not take the place of a whole library.
 if(failed&&(!rows.length||parts[type]?.size>rows.length)){if(cats.length||failed.message!=='empty')throw failed;}
 await keep(id,type,rows,cats);
}
const busy=new Map();
async function refresh({id,kind}){
 let bad=null;
 if(kind==='m3u'){const p=playlist();let n=0;await open(`api/${id}/list`,c=>{p.add(c);if(++n%40===0)say('reading',{type:'all'});});const all=p.end();if(!all.opened)throw Error('list');for(const t of TYPES){await keep(id,t,all.rows[t],all.cats[t]);tell(id,t);}}
 else for(const t of TYPES)try{await read(id,t);tell(id,t);}catch(e){bad=e;}
 if(bad&&acc?.id===id&&!TYPES.some(t=>parts[t]?.size))throw bad;
}
/** The channels of the person by what they are, so that a match finds its own. Read once for each list. */
let sorted={};
function sorts(){const l=parts.live;if(sorted.of!==l)sorted={of:l,own:l?sortChannels([{profile:acc.id,items:l.rows.map(r=>({id:r.i,name:r.n,categoryId:r.c})),categories:l.cats}]):new Map()};return sorted.own;}
const ops={
 /** For each match the channels that show it: announced or usual, each with the ones that the person has. */
 tv({matches,fixes={},seen={}}){
  const own=sorts(),find=f=>{const r=f.profile===acc?.id&&parts.live?.rows.find(r=>r.i===f.id);return r?{id:r.i,name:r.n}:null;},
   group=g=>g&&{name:g.name,options:g.options.slice(0,24).map(o=>({q:o.quality,row:parts.live.one(o.item.id)})).filter(o=>o.row)};
  return Object.fromEntries(matches.map(m=>[m.id,channelsFor(m,own,{fixes,seen,find}).map(({name,sure,fixed,fix,group:g,choices})=>({name,sure:!!sure,fixed:!!fixed,fix,group:group(g),choices:choices.slice(0,12).map(group)}))]));
 },
 async open({account}){
  gone.delete(account.id);
  if(acc?.id!==account.id){acc=account;parts={};ages={};await Promise.all(TYPES.map(async t=>{const kept=await db('readonly',s=>s.get(account.id+':'+t)).catch(()=>null);if(kept&&acc?.id===account.id){parts[t]=shelf(t,kept.rows,kept.cats);ages[t]=kept.at;}}));}
  return {sizes:sizes(),at:Math.min(...TYPES.map(t=>ages[t]||0))};
 },
 async refresh(){const a=acc;if(!a)throw Error('gone');if(!busy.has(a.id))busy.set(a.id,refresh(a).finally(()=>busy.delete(a.id)));await busy.get(a.id);return {sizes:sizes(),at:Date.now()};},
 list:({type,ask})=>parts[type]?.list(ask)||{total:0,rows:[]},
 cats:({type})=>parts[type]?.counts()||[],
 front:({day})=>front(parts,day),
 find:({text})=>Object.fromEntries(TYPES.map(t=>[t,parts[t]?.list({text,n:t==='live'?30:40})||{total:0,rows:[]}])),
 match:({works})=>['movie','series'].flatMap(t=>parts[t]?.match(works.filter(w=>w.type===t))||[]),
 copies:({type,i})=>parts[type]?.copies(i)||[],episodes:({i})=>parts.series?.episodes(i)||null,one:({type,i})=>parts[type]?.one(i)||null,
 async forget({account}){gone.add(account);if(acc?.id===account){acc=null;parts={};ages={};}await db('readwrite',s=>{for(const t of TYPES)s.delete(account+':'+t);});}
};
onmessage=async({data:{id,op,...x}})=>{try{postMessage({id,ok:await ops[op](x)});}catch(e){postMessage({id,error:e?.message||'line'});}};
