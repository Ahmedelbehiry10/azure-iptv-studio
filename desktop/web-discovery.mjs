import {discoveryIntent,allowsWork,plotMatcher} from '../public/shared/discovery-intent.js';
import {castMatch} from '../public/shared/cast-search.js';
import {normalizeSearchText} from '../public/shared/nova-search.js';

const wikidata='https://www.wikidata.org/w/api.php';
const tmdb='https://api.themoviedb.org/3/';
const header={'User-Agent':'Azure-IPTV-Studio/5.12 (https://github.com/Ahmedelbehiry10/azure-iptv-studio)','Accept':'application/json'};
const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const url=(base,params)=>base+'?'+new URLSearchParams(params);
const arabic=s=>/\p{Script=Arabic}/u.test(s);
const year=s=>Number(String(s||'').match(/(?:19|20)\d\d/)?.[0])||0;
const movieIds=new Set(['Q11424','Q24869','Q506240','Q202866','Q24862','Q229390','Q93204','Q18011172','Q29168811']);
const seriesIds=new Set(['Q5398426','Q581714','Q1259759','Q21191270','Q15416','Q1107','Q117467246']);
const ids=(entity,prop)=>(entity?.claims?.[prop]||[]).map(c=>c.mainsnak?.datavalue?.value?.id).filter(Boolean);
const strictName=(name,aliases)=>{const hit=castMatch(name,aliases);return hit&&(hit.score===1||hit.score===.86);};
const creditsSource='https://elcinema.com/person/1048597/filmography';
const starter={names:['عادل إمام','Adel Imam','Adel Emam'],rows:[
 ['الإرهاب والكباب','Terrorism and Kebab',1992],['النوم في العسل','Sleeping in Honey',1996],['رسالة إلى الوالي','A Message to the Governor',1998]
].map(([name,en,year])=>({name,aliases:[en],year,type:'movie',source:creditsSource,provider:'elCinema',matchedCast:'عادل إمام'}))};

export function webDiscovery({fetchImpl=fetch,token=()=>'',matchTitles=async()=>[],rankWorks=async(q,rows)=>rows,plan=async()=>null}={}){
 const cache=new Map(),running=new Map();
 async function json(target,options={}){
   const {headers,...extra}=options;
   const res=await fetchImpl(target,{...extra,headers:{...header,...headers},signal:AbortSignal.timeout(5500)});
   if(!res.ok){await res.body?.cancel();throw Error('metadata '+res.status);}
   return res.json();
 }
 async function entities(values,lang){
   if(!values.length)return {};
   return (await json(url(wikidata,{action:'wbgetentities',ids:values.join('|'),props:'claims|labels|aliases|descriptions',languages:lang+'|en|ar',format:'json'}))).entities||{};
 }
 async function person(name,language,type){
   if(!name.includes(' '))return null;
   const result=await json(url(wikidata,{action:'wbsearchentities',search:name,language,uselang:language,limit:4,format:'json'}));
   const candidates=(result.search||[]).map(x=>x.id).filter(x=>/^Q\d+$/.test(x));const people=await entities(candidates,language);
   for(const id of candidates){
     const p=people[id],names=[...Object.values(p?.labels||{}),...Object.values(p?.aliases||{}).flat()].map(v=>v.value);
     if(!ids(p,'P31').includes('Q5')||!strictName(name,names))continue;
     const known=ids(p,'P106').some(v=>['Q33999','Q10800557','Q10798782','Q2405480','Q2259451','Q970153','Q488205'].includes(v))||Object.values(p.descriptions||{}).some(x=>/actor|actress|ممث[لة]/i.test(x.value));
     if(!known)continue;
     const sparql='SELECT DISTINCT ?w ?kind ?ar ?en ?date WHERE { ?w wdt:P161 wd:'+id+'. ?w wdt:P31/wdt:P279* ?kind. VALUES ?kind { wd:Q11424 wd:Q5398426 } OPTIONAL { ?w rdfs:label ?ar FILTER(LANG(?ar)="ar") } OPTIONAL { ?w rdfs:label ?en FILTER(LANG(?en)="en") } OPTIONAL {?w wdt:P577 ?date} } LIMIT 100';
     let rows=[];try{const data=await json(url('https://query.wikidata.org/sparql',{format:'json',query:sparql}));rows=data.results.bindings.map(b=>{
       const k=b.kind.value.endsWith('/Q11424')?'movie':'series';
       return {name:(language==='ar'?b.ar?.value:b.en?.value)||b.en?.value||b.ar?.value,aliases:[b.en?.value,b.ar?.value].filter(Boolean),type:k,year:year(b.date?.value),provider:'Wikidata',source:'https://www.wikidata.org/wiki/'+b.w.value.split('/').at(-1),matchedCast:p.labels[language]?.value||name};
     }).filter(w=>w.name&&(type==='all'||type===w.type));}catch{}
     return {actor:true,rows};
   }return null;
 }
 async function tmdbCredits(name,language,type){
   const key=token();if(!key)return null;
   const get=(path,params)=>json(url(tmdb+path,{language,...params,...(/^[a-f\d]{32}$/i.test(key)?{api_key:key}:{})}),{headers:/^[a-f\d]{32}$/i.test(key)?{}:{Authorization:'Bearer '+key}});
   const found=await get('search/person',{query:name});const p=(found.results||[]).find(x=>strictName(name,[x.name,x.original_name])&&(!x.known_for_department||x.known_for_department==='Acting'));
   if(!p)return null;
   const result=await get('person/'+p.id+'/combined_credits',{});
   return {actor:true,rows:(result.cast||[]).filter(w=>['movie','tv'].includes(w.media_type)).map(w=>({name:w.title||w.name,aliases:[w.original_title||w.original_name].filter(Boolean),type:w.media_type==='tv'?'series':'movie',year:year(w.release_date||w.first_air_date),logo:w.poster_path?'https://image.tmdb.org/t/p/w342'+w.poster_path:'',plot:w.overview||'',source:'https://www.themoviedb.org/'+w.media_type+'/'+w.id,provider:'TMDB',matchedCast:p.name})).filter(w=>type==='all'||w.type===type)};
 }
 async function wiki(intent,language){
   const words=intent.text.split(' ').filter(w=>w.length>2&&!['بتدور','بيحاول','اللي','واحد','where','that','something','شخص','بيكون','بيحكي'].includes(w));
   if(!words.length)return [];
   const site='https://'+language+'.wikipedia.org',kind=language==='ar'?(intent.type==='series'?'مسلسل':'فيلم'):(intent.type==='series'?'television series':'film');
   const data=await json(url(site+'/w/api.php',{action:'query',format:'json',formatversion:2,generator:'search',gsrsearch:[kind,...words.slice(0,8)].join(' '),gsrlimit:12,prop:'extracts|pageprops|pageimages',exintro:1,explaintext:1,exsentences:5,piprop:'thumbnail',pithumbsize:320,ppprop:'wikibase_item'}));
   const pages=(data.query?.pages||[]).filter(p=>/^Q\d+$/.test(p.pageprops?.wikibase_item));const facts=await entities(pages.map(p=>p.pageprops.wikibase_item),language);
   const compare=plotMatcher(intent.text);
   return pages.flatMap(p=>{
     const obj=facts[p.pageprops.wikibase_item],kinds=ids(obj,'P31'),description=clean(obj?.descriptions?.[language]?.value||obj?.descriptions?.en?.value);
     const type=kinds.some(k=>seriesIds.has(k))?'series':kinds.some(k=>movieIds.has(k))?'movie':null;
     if(!type||intent.type!=='all'&&intent.type!==type)return [];
     const name=p.title.replace(/\s*\([^)]*\)\s*$/,''),plot=clean(p.extract),aliases=Object.values(obj.labels||{}).map(x=>x.value),score=compare(plot+' '+description);
     if(!plot&&!description)return [];
     return [{name,aliases,type,year:year(obj.claims?.P577?.[0]?.mainsnak?.datavalue?.value?.time)||year(description),logo:p.thumbnail?.source||'',plot,genre:description,score,source:site+'/?curid='+p.pageid,provider:'Wikipedia'}];
   }).sort((a,b)=>b.score-a.score);
 }
 async function retrieve(query,language){
   const intent=discoveryIntent(query),term=intent.text,lang=arabic(term)?'ar':'en',rows=[];let actor=intent.actor;
   const seeded=strictName(term,starter.names);if(seeded){actor=true;rows.push(...starter.rows.filter(w=>intent.type==='all'||intent.type===w.type));}
   const possibleName=term.split(' ').length>=2&&term.split(' ').length<=4&&!intent.recommend&&!/(?:بيحكي|بيسافر|سفر|سرقه|بنك|زمن|travel|heist|movie about)/i.test(term);
   const refined=!actor&&intent.descriptive&&term.split(' ').length>=4?await plan(query):null;
   const performed=refined?.actor&&normalizeSearchText(query).includes(normalizeSearchText(refined.actor))?refined.actor:term;
   if(refined?.actor&&performed!==term)actor=true;
   const canAsk=actor||possibleName;
   const second=refined?.en&&!actor?wiki({...intent,text:refined.en},'en'):Promise.resolve([]);

   const settled=await Promise.allSettled([canAsk?person(performed,lang,intent.type):null,canAsk?tmdbCredits(performed,language,intent.type):null,!actor&&intent.descriptive?wiki({...intent,text:refined?.[lang]||term},lang):[],second]);
   for(const item of settled.slice(0,2))if(item.status==='fulfilled'&&item.value?.actor){actor=true;rows.push(...item.value.rows);}
   if(!actor){const candidates=settled.slice(2).flatMap(s=>s.status==='fulfilled'?s.value:[]);rows.push(...await rankWorks(term,candidates));}
   const seen=new Set(),allowed=rows.filter(w=>{const key=w.type+normalizeSearchText(w.name)+w.year;if(seen.has(key)||!allowsWork(intent.filters,w))return false;seen.add(key);return true;}).slice(0,60);
   return {actor,rows:allowed,unavailable:settled.some(x=>x.status==='rejected')};
 }
 return async function search(query,language='ar'){
   language=['ar','en','fr','it','es'].includes(language)?language:'ar';const key=language+':'+normalizeSearchText(query);let hit=cache.get(key);
   if(!hit||hit.until<Date.now()){
     if(!running.has(key))running.set(key,retrieve(query,language).then(value=>{if(cache.size>220)cache.delete(cache.keys().next().value);cache.set(key,{value,until:Date.now()+(value.unavailable?45000:3600000)});return value;}).finally(()=>running.delete(key)));
     hit={value:await running.get(key)};
   }
   const result=hit.value,linked=await matchTitles(result.rows);const known=new Set(linked.map(x=>x.source+'|'+x.matchedCast+'|'+normalizeSearchText(x.aliases?.[0]||x.name)));
   return {...result,rows:[...linked,...result.rows.filter(x=>!known.has(x.source+'|'+x.matchedCast+'|'+normalizeSearchText(x.aliases?.[0]||x.name))).map(w=>({...w,remote:true}))]};
 };
}

