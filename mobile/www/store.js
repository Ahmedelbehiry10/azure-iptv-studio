/* The library at work, beside the page: it reads the subscription, keeps it on the phone and answers what the page asks. */
import {TYPES,cutter,decent,front,playlist,row,shelf,shelves} from './catalog.js';
import {open,answer} from './read.js';
import {genresOf} from './desktop/smart-search.mjs';
import {readyName,spellings} from './shared/person-names.js';
import {channelsFor,sortChannels} from './shared/sports-channels.js';
const base=new Promise((ok,no)=>{const q=indexedDB.open('infinity-library',1);q.onupgradeneeded=()=>q.result.createObjectStore('parts');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});
const db=async(mode,go)=>{const d=await base;return new Promise((ok,no)=>{const t=d.transaction('parts',mode),q=go(t.objectStore('parts'));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error);});};
const gone=new Set();let acc=null,parts={},ages={},whole={},child=false;
/** With the lock for children on, what is meant for adults is not in the library at all. */
const put=(t,rows,cats)=>{whole[t]={rows,cats};const x=child?decent(rows,cats):whole[t];parts[t]=shelf(t,x.rows,x.cats);};
const say=(event,x)=>postMessage({event,...x}),sizes=()=>Object.fromEntries(TYPES.map(t=>[t,parts[t]?.size||0]));
/** What came in for a subscription that was put away meanwhile is kept, but not shown. */
const tell=(id,type)=>{if(acc?.id===id)say('part',{type,sizes:sizes()});};
async function keep(id,type,rows,cats){const at=Date.now();if(acc?.id===id){put(type,rows,cats);ages[type]=at;}if(gone.has(id))return;await db('readwrite',s=>s.put({at,rows,cats},id+':'+type)).catch(()=>{});}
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
 child({on}){if(child!==!!on){child=!!on;for(const t of TYPES)if(whole[t])put(t,whole[t].rows,whole[t].cats);}return {sizes:sizes()};},
 /** For each match the channels that show it: announced or usual, each with the ones that the person has. */
 tv({matches,fixes={},seen={}}){
  const own=sorts(),find=f=>{const r=f.profile===acc?.id&&parts.live?.rows.find(r=>r.i===f.id);return r?{id:r.i,name:r.n}:null;},
   group=g=>g&&{name:g.name,options:g.options.slice(0,24).map(o=>({q:o.quality,row:parts.live.one(o.item.id)})).filter(o=>o.row)};
  return Object.fromEntries(matches.map(m=>[m.id,channelsFor(m,own,{fixes,seen,find}).map(({name,sure,fixed,fix,group:g,choices})=>({name,sure:!!sure,fixed:!!fixed,fix,group:group(g),choices:choices.slice(0,12).map(group)}))]));
 },
 async open({account}){
  gone.delete(account.id);
  if(acc?.id!==account.id){acc=account;parts={};ages={};whole={};await Promise.all(TYPES.map(async t=>{const kept=await db('readonly',s=>s.get(account.id+':'+t)).catch(()=>null);if(kept&&acc?.id===account.id){put(t,kept.rows,kept.cats);ages[t]=kept.at;}}));}
  return {sizes:sizes(),at:Math.min(...TYPES.map(t=>ages[t]||0))};
 },
 async refresh(){const a=acc;if(!a)throw Error('gone');if(!busy.has(a.id))busy.set(a.id,refresh(a).finally(()=>busy.delete(a.id)));await busy.get(a.id);return {sizes:sizes(),at:Date.now()};},
 list:({type,ask})=>parts[type]?.list(ask)||{total:0,rows:[]},
 cats:({type})=>parts[type]?.counts()||[],
 front:({day})=>front(parts,day),
 find({text}){
  const out=Object.fromEntries(TYPES.map(t=>[t,parts[t]?.list({text,n:t==='live'?30:40})||{total:0,rows:[]}]));
  if(!TYPES.some(t=>out[t].total))for(const t of TYPES){const rows=parts[t]?.guess(text,12)||[];out[t]={total:rows.length,rows,near:true};}return out;
 },
 match:({works})=>['movie','series'].flatMap(t=>parts[t]?.match(works.filter(w=>w.type===t))||[]),
 /** What the assistant looks for. It names works that would fit, and hears which of them are here; conditions alone go through the whole library. */
 seek({land='',type,titles=[],people=[],works=[],genres=[],from=0,to=0,rating=0,sort='',n=12}){
  const kinds=type==='live'?['live']:type==='all'?titles.length?['movie','series','live']:['movie','series']:[type],year=/\s*[([]?((?:19|20)\d\d)[)\]]?\s*$/,ok=r=>(!rating||r.r>=rating)&&(!from&&!to||r.y&&(!from||+r.y>=from)&&(!to||+r.y<=to)),rows=[],seen=new Set(),lack=[];
  const add=r=>{const k=r.k+r.i;if(!seen.has(k)&&ok(r)){seen.add(k);rows.push(r);}};
  // The works of a person: the ones that the internet knows, and the ones where the seller wrote the name down.
  if(people.length){
   for(const k of kinds)(parts[k]?.match(works.filter(w=>w.type===k))||[]).forEach(add);
   for(const k of kinds){const p=parts[k];if(!p)continue;const of=people.map(readyName),cast=new Map();p.some(r=>{if(r.w&&!cast.has(r.w))cast.set(r.w,r.w.split(/\s*[,،|/]\s*/).filter(x=>x.length>2));return false;},{n:0});
    if(cast.size){const good=spellings(of,new Set([...cast.values()].flat()));if(good.size)p.some(r=>!!r.w&&cast.get(r.w).some(x=>good.has(x)),{sort:'new',n:80}).rows.forEach(add);}}
   if(!rows.length)for(const t of titles)for(const k of kinds)(parts[k]?.match([{name:t.replace(year,'').trim()||t,year:0}])||[]).forEach(add);
   rows.sort(sort==='best'?(a,b)=>b.r-a.r:sort==='new'||!sort?(a,b)=>(+b.y||0)-(+a.y||0):()=>0);return {total:rows.length,rows:rows.slice(0,Math.max(n,20)),lack:[]};
  }
  if(titles.length){
   let near=true;for(const t of titles){const y=year.exec(t)?.[1],name=t.replace(year,'').trim()||t,of=kinds.filter(k=>k!=='live');let hits=of.flatMap(k=>parts[k]?.match([{name,year:+y||0}])||[]);
    // A year that is told wrong does not hide a film whose name is right, and neither does a name that is written a little otherwise.
    if(!hits.length&&y&&titles.length<4)hits=of.flatMap(k=>parts[k]?.match([{name,year:0}])||[]);
    if(!hits.length&&(titles.length<4||type==='live'))hits=kinds.flatMap(k=>parts[k]?.list({text:name,n:k==='live'?6:4}).rows||[]);
    if(hits.length)near=false;if(!hits.length&&(titles.length<4||name.includes(' ')))hits=kinds.flatMap(k=>parts[k]?.guess(name,titles.length<4?4:1)||[]);
    hits.forEach(add);if(!hits.length)lack.push(t);}
   return {total:rows.length,rows:rows.slice(0,Math.max(n,14)),lack,...(near&&rows.length?{near}:{})};
  }
  const LANDS={tr:/ترك|turk/i,eg:/مصر|egypt/i,ar:/عرب|مصر|خليج|سور|لبنان|arab|egypt/i,in:/هند|بوليو|india|bollywood|hindi/i,kr:/كور|korea/i,en:/جنب|مريك|english|\bEN\b|hollywood|foreign|\bUS\b/i,fr:/فرنس|french|français|\bFR\b/i,es:/سبان|spanish|español|\bES\b/i,gulf:/خليج|gulf/i,sy:/سور|syria/i};let total=0;const each=[];for(const k of kinds){const p=parts[k];if(!p)continue;const of=new Map(p.cats.map(c=>[c.id,genresOf(c.name)])),there=land&&new Set(p.cats.filter(c=>LANDS[land]?.test(c.name)).map(c=>c.id)),fits=r=>(!there||there.has(r.c)||r.cs?.some(c=>there.has(c)))&&(!genres.length||genres.some(g=>(r.g?genresOf(r.g):of.get(r.c)||[]).includes(g))),got=p.some((r,name)=>fits(r)&&(!rating||r.r>=rating&&r.r<10)&&(!from&&!to||(y=>y&&(!from||y>=from)&&(!to||y<=to))(+(r.y||name.match(/(?<!\d)(?:19|20)\d\d(?!\d)/g)?.at(-1)||0))),{sort:sort||(k==='live'?'':'best'),n});total+=got.total;each.push(got.rows);}
  for(let k=0;rows.length<n&&each.some(l=>l[k]);k++)for(const l of each)if(l[k])rows.push(l[k]);return {total,rows:rows.slice(0,n),lack};
 },
 copies:({type,i})=>parts[type]?.copies(i)||[],episodes:({i})=>parts.series?.episodes(i)||null,one:({type,i})=>parts[type]?.one(i)||null,
 async forget({account}){gone.add(account);if(acc?.id===account){acc=null;parts={};ages={};whole={};}await db('readwrite',s=>{for(const t of TYPES)s.delete(account+':'+t);});}
};
onmessage=async({data:{id,op,...x}})=>{try{postMessage({id,ok:await ops[op](x)});}catch(e){postMessage({id,error:e?.message||'line'});}};
