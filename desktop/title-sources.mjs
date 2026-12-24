/** Where works are looked up. Every call goes through a lane that speeds up while the source answers
 *  and slows down when it complains, and "no such work" is kept apart from "the connection failed". */
import {setTimeout as sleep} from 'node:timers/promises';
import {AsyncLocalStorage} from 'node:async_hooks';
import {castNames} from '../public/shared/cast-search.js';

export class SourceDown extends Error{}
/** Work started inside urgent.run(true, …) passes the queue: somebody is looking at that title. */
export const urgent=new AsyncLocalStorage();
export function lane({max=4,start=2,gap=0}={}){
  let limit=Math.min(start,max),active=0,streak=0,free=0,rest=0;const line=[];
  function next(){
    if(active>=limit||!line.length)return;
    const job=line.shift(),now=Date.now(),at=Math.max(now,free,rest);free=at+gap;active++;
    (at>now?sleep(at-now):Promise.resolve()).then(job.task).then(value=>{if(++streak>=8){streak=0;limit=Math.min(max,limit+1);}job.done(value);},error=>{
      if(error instanceof SourceDown){streak=0;limit=Math.max(1,limit>>1);rest=Math.max(rest,Date.now()+(error.wait||0));}job.fail(error);
    }).finally(()=>{active--;next();});
    next();
  }
  const run=task=>new Promise((done,fail)=>{line[urgent.getStore()?'unshift':'push']({task,done,fail});next();});
  Object.defineProperty(run,'limit',{get:()=>limit});
  return run;
}
const text=value=>String(value||'').replace(/<[^>]*>/g,' ').replace(/&apos;|&#0?39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();

export function searchPage(html){
  const rows=new Map();for(const m of html.matchAll(/<li>\s*<a href="\/work\/(\d+)\/">([^<]+)<\/a>/g))if(!rows.has(m[1]))rows.set(m[1],{key:'el'+m[1],elcinema:m[1],imdb:'',names:[text(m[2])],year:'',votes:0});
  return [...rows.values()];
}
const COUNTRY=new Map();
for(const lang of ['en','ar']){const names=new Intl.DisplayNames([lang],{type:'region',fallback:'none'});for(let a=65;a<91;a++)for(let b=65;b<91;b++){const code=new Intl.Locale('und-'+String.fromCharCode(a,b)).region,name=names.of(code);if(name&&!COUNTRY.has(name.toLowerCase()))COUNTRY.set(name.toLowerCase(),code);}}
for(const [name,code] of [['usa','US'],['united states of america','US'],['uk','GB'],['czech republic','CZ'],['turkey','TR'],['hong kong','HK'],['palestine','PS'],['uae','AE'],['macedonia','MK'],['ivory coast','CI'],['الإمارات','AE'],['أمريكا','US'],['الولايات المتحدة الأمريكية','US'],['المملكة المتحدة','GB'],['بريطانيا','GB'],['روسيا','RU'],['كوريا الجنوبية','KR']])COUNTRY.set(name,code);
/** Country codes or names, from any source, as two-letter codes. */
export function countryCodes(value){
  return [...new Set([value].flat().filter(Boolean).flatMap(v=>String(v).split(/[,،]/)).map(v=>v.trim()).map(v=>COUNTRY.get(v.toLowerCase())||(/^[a-z]{2}$/i.test(v)?v.toUpperCase():'')).filter(Boolean))].slice(0,4);
}
const language=value=>{const v=String(value||'').toLowerCase();return v==='cn'?'zh':/^[a-z]{2}$/.test(v)&&v!=='xx'?v:'';};
/** One elCinema page answers everything about an Arabic title. */
export function workPage(html,id){
  const head=html.match(/<h1>([\s\S]*?)<\/h1>([\s\S]*?)(?:<hr class="split"|$)/);if(!head)return null;
  const names=[...head[1].matchAll(/<span class=\s*"\s*(?:left notranslate|right)"[^>]*>([\s\S]*?)<\/span>/g)].map(m=>text(m[1])).filter(Boolean),box=head[2];
  if(!names.length)return null;
  const people=heading=>{const part=box.match(new RegExp('<li>\\s*'+heading+'\\s*:?\\s*</li>([\\s\\S]*?)</ul>'))?.[1]||'';return [...part.matchAll(/<a href="\/person\/\d+\/">([^<]+)<\/a>/g)].map(m=>text(m[1]));};
  const kind=box.match(/\/index\/work\/category\/\d+">([^<]+)</)?.[1]||'',score=box.match(/التقييم\s*:\s*([\d.]+)\s*-\s*عدد\s*([\d,]+)/),rating=Number(score?.[1]),votes=Number(score?.[2]?.replaceAll(',',''));
  const story=[...box.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m=>text(m[1].replace(/<a href='#' id='read-more'>[\s\S]*?<\/a>/,''))).find(t=>t.length>=16)||'',cast=people('طاقم العمل');
  return {key:'el'+id,elcinema:String(id),imdb:'',type:/مسلسل|برنامج/.test(kind)?'series':/فيلم/.test(kind)?'movie':'',names,year:head[1].match(/\((\d{4})\)/)?.[1]||'',minutes:Number(box.match(/<li>\s*(\d{1,3})\s*دقيقة/)?.[1])||0,votes:0,full:true,
    cast,credits:cast,director:people('(?:إخراج|ﺇﺧﺮاﺝ|اخراج)'),lang:language(html.match(/\/index\/work\/language\/([a-z]{2})"/)?.[1]),country:countryCodes((html.match(/بلد الإنتاج\s*:?\s*<\/li>([\s\S]*?)<\/ul>/)?.[1]||box).match(/(?<=\/index\/work\/country\/)[a-z]{2}(?=")/g)||[]),plot:story,genre:'',credit:'elCinema',sources:rating>0&&rating<=10&&votes>0?[{name:'elCinema',rating,votes,url:'https://elcinema.com/work/'+id+'/'}]:[]};
}
export function titleSources({fetchImpl=fetch,token=()=>'',wait=1000}={}){
  const lanes={tmdb:lane({max:12,start:4,gap:28}),cinemeta:lane({max:6,start:3}),wikidata:lane({max:2,start:1,gap:400}),elcinema:lane({max:2,start:1,gap:.6*wait}),wikipedia:lane({max:2,start:1,gap:.3*wait})};
  const seen=new Map();let refused='';
  async function get(name,url,headers={},html=false){
    if(seen.has(url))return seen.get(url);
    const task=(async()=>{
      for(let round=0;;round++)try{
        return await lanes[name](async()=>{
          let r;try{r=await fetchImpl(url,{signal:AbortSignal.timeout(name==='wikidata'?30000:12000),headers:{Accept:'application/json',...headers}});}catch{throw new SourceDown(name+' unreachable');}
          if(r.ok&&html)return r.text().then(t=>t.slice(0,1500000)).catch(()=>{throw new SourceDown(name+' unreadable');});
          if(r.ok)return r.json().catch(()=>{throw new SourceDown(name+' unreadable');});
          await r.body?.cancel().catch(()=>{});
          if(r.status===404)return null;
          if([401,403].includes(r.status)){const e=Error(name+' refused');e.refused=true;throw e;}
          const e=new SourceDown(name+' HTTP '+r.status);e.wait=r.status===429?Math.min(20000,(Number(r.headers.get('retry-after'))||2)*wait):0;throw e;
        });
      }catch(error){if(!(error instanceof SourceDown)||round>=2)throw error;await sleep(wait*.4*(round+1));}
    })();
    seen.set(url,task);task.catch(()=>seen.delete(url));if(seen.size>600)seen.delete(seen.keys().next().value);
    return task;
  }
  const kind=type=>type==='series'?'tv':'movie';
  const usable=()=>Boolean(token())&&refused!==token();
  async function tmdb(path,params){
    const key=token();if(!key||refused===key)return null;
    const query=new URLSearchParams(params),headers={};if(/^[a-f0-9]{32}$/i.test(key))query.set('api_key',key);else headers.Authorization='Bearer '+key;
    try{return await get('tmdb','https://api.themoviedb.org/3/'+path+'?'+query,headers);}
    catch(error){if(error.refused){refused=key;return null;}throw error;}
  }
  const brief=(r,type)=>({key:'tmdb:'+r.id,tmdb:String(r.id),type,names:[r.title,r.name,r.original_title,r.original_name].filter(Boolean),year:String(r.release_date||r.first_air_date||'').slice(0,4),votes:Number(r.vote_count)||0,poster:r.poster_path?'https://image.tmdb.org/t/p/w185'+r.poster_path:''});
  async function tmdbSearch(title,type,lang){
    const data=await tmdb('search/'+kind(type),{query:title.slice(0,150),include_adult:'false',language:lang});
    return (data?.results||[]).slice(0,20).map(r=>brief(r,type));
  }
  async function tmdbWork(id,type,lang){
    const r=await tmdb(kind(type)+'/'+Number(id),{language:lang,append_to_response:'credits,external_ids,translations,alternative_titles'});
    if(!r||String(r.id)!==String(id))return null;
    const other=(r.translations?.translations||[]).map(t=>t.data||{}),english=(r.translations?.translations||[]).find(t=>t.iso_639_1==='en')?.data?.overview;
    const more=(r.alternative_titles?.titles||r.alternative_titles?.results||[]).map(t=>t.title);
    const work=brief(r,type),score=Number(r.vote_average);
    return {...work,names:[...new Set([...work.names,...other.flatMap(t=>[t.title,t.name]),...more].filter(Boolean))],full:true,
      minutes:type==='movie'?Number(r.runtime)||0:0,cast:(r.credits?.cast||[]).slice(0,40).flatMap(p=>p.original_name&&p.original_name!==p.name?[p.name,p.original_name]:[p.name]).filter(Boolean),credits:(r.credits?.cast||[]).slice(0,30).map(p=>p.name).filter(Boolean),
      director:(r.credits?.crew||[]).filter(p=>p.job==='Director').map(p=>p.name).concat((r.created_by||[]).map(p=>p.name)),
      imdb:/^tt\d{5,12}$/.test(r.external_ids?.imdb_id||r.imdb_id||'')?r.external_ids?.imdb_id||r.imdb_id:'',plot:text(r.overview||english),genre:(r.genres||[]).map(g=>g.name).join(', '),lang:language(r.original_language),country:countryCodes(r.origin_country?.length?r.origin_country:(r.production_countries||[]).map(c=>c.iso_3166_1)),
      sources:work.votes>0&&score>0&&score<=10?[{name:'TMDb',rating:Math.round(score*10)/10,votes:work.votes,url:'https://www.themoviedb.org/'+kind(type)+'/'+Number(id)}]:[],credit:'TMDb'};
  }
  const cine=type=>type==='series'?'series':'movie';
  async function cinemetaSearch(title,type){
    const data=await get('cinemeta','https://v3-cinemeta.strem.io/catalog/'+cine(type)+'/top/search='+encodeURIComponent(title.slice(0,120))+'.json');
    return (data?.metas||[]).filter(m=>/^tt\d+$/.test(m.id)).slice(0,20).map(m=>({key:m.id,imdb:m.id,type,names:[m.name],year:String(m.releaseInfo||m.year||'').slice(0,4),votes:0,poster:/^https:/.test(m.poster||'')?m.poster:''}));
  }
  async function cinemetaWork(id,type){
    const m=(await get('cinemeta','https://v3-cinemeta.strem.io/meta/'+cine(type)+'/'+id+'.json'))?.meta;if(!m||m.id!==id)return null;
    const score=Number(m.imdbRating),cast=castNames([m.cast].flat().filter(Boolean).map(text));
    return {key:id,imdb:id,type,names:[m.name].filter(Boolean),year:String(m.releaseInfo||m.year||'').slice(0,4),minutes:Number(String(m.runtime||'').match(/\d+/)?.[0])||0,votes:0,full:true,cast,credits:cast,director:castNames([m.director].flat().filter(Boolean).map(text)),
      plot:text(m.description),lang:'',country:countryCodes(m.country),genre:(m.genre||m.genres||[]).slice(0,6).join(', '),sources:score>0&&score<=10?[{name:'IMDb · Cinemeta',rating:score,url:'https://www.imdb.com/title/'+id+'/'}]:[],credit:'Cinemeta'};
  }
  // Arabic titles: many names in one question to Wikidata instead of four requests for each name.
  const waiting=new Map();let sending=null;
  function spellings(title){
    const out=new Set([title]);
    for(const t of [...out]){out.add(t.replace(/[أإآ]/g,'ا'));out.add(t.replace(/ه(?=\s|$)/g,'ة'));out.add(t.replace(/ة(?=\s|$)/g,'ه'));out.add(t.replace(/(^|\s)(ال)?ا(?=[\u0621-\u064a]{3})/g,'$1$2أ'));out.add(t.replace(/ي(?=\s|$)/g,'ى'));out.add(t.replace(/ى(?=\s|$)/g,'ي'));}
    for(const t of [...out])out.add(t.replace(/ه(?=\s|$)/g,'ة').replace(/(^|\s)(ال)?ا(?=[\u0621-\u064a]{3})/g,'$1$2أ'));
    return [...out].slice(0,9);
  }
  async function flush(){
    const batch=[...waiting.values()].slice(0,25);for(const job of batch)waiting.delete(job.id);
    const quote=t=>'"'+t.replace(/[\\"\n\r]/g,' ')+'"@'+(/[\u0600-\u06ff]/.test(t)?'ar':'en');
    const query='SELECT ?i ?n ?k ?imdb ?el (YEAR(?d) AS ?y) (GROUP_CONCAT(DISTINCT ?l;separator="|") AS ?names) WHERE { VALUES ?n {'+batch.flatMap(job=>spellings(job.title)).map(quote).join(' ')+'} ?i rdfs:label|skos:altLabel ?n; wdt:P31 ?t. VALUES (?t ?k) {'+
      [['movie','Q11424 Q24869 Q506240 Q24862 Q18011172 Q202866 Q229390 Q130232'],['series','Q5398426 Q581714 Q15416 Q21191270 Q1259759 Q526877 Q63952888 Q117467246']].flatMap(([k,ids])=>ids.split(' ').map(id=>'(wd:'+id+' "'+k+'")')).join(' ')+
      '} OPTIONAL{?i wdt:P345 ?imdb} OPTIONAL{?i wdt:P3135 ?el} OPTIONAL{?i wdt:P577|wdt:P580 ?d} OPTIONAL{?i rdfs:label ?l FILTER(LANG(?l) IN("ar","en"))} } GROUP BY ?i ?n ?k ?imdb ?el ?d LIMIT 2000';
    try{
      const data=await get('wikidata','https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(query),{'User-Agent':'Infinity-Studio/6.5 (desktop app)',Accept:'application/sparql-results+json'});
      const works=new Map();
      for(const b of data?.results?.bindings||[]){
        const id=b.i.value.split('/').pop(),w=works.get(id+b.k.value)||{key:id,imdb:'',elcinema:'',wikidata:id,type:b.k.value,names:[],year:'',votes:0};
        w.names=[...new Set([...w.names,b.n.value,...(b.names?.value||'').split('|')].filter(Boolean))];
        if(/^tt\d{5,12}$/.test(b.imdb?.value||'')&&!w.imdb)w.key=w.imdb=b.imdb.value;if(/^\d+$/.test(b.el?.value||''))w.elcinema=b.el.value;
        if(b.y?.value&&(!w.year||Number(b.y.value)<Number(w.year)))w.year=b.y.value;works.set(id+b.k.value,w);
      }
      for(const job of batch){const keys=new Set(spellings(job.title));job.done([...works.values()].filter(w=>w.type===job.type&&w.names.some(n=>keys.has(n))));}
    }catch(error){for(const job of batch)job.fail(error);}
  }
  /** Every film or series of exactly this name that Wikidata knows. */
  function named(title,type){
    return new Promise((done,fail)=>{
      const id=Symbol(title);waiting.set(id,{id,title:title.normalize('NFKC').slice(0,120),type,done,fail});
      if(!sending)sending=sleep(wait*.35).then(async()=>{while(waiting.size)await flush();}).finally(()=>{sending=null;});
    });
  }
  const page=path=>get('elcinema','https://elcinema.com/'+path,{Accept:'text/html','User-Agent':'Infinity-Studio/6.5'},true);
  async function elcinemaSearch(title){return searchPage(await page('search/work/?q='+encodeURIComponent(title.slice(0,100)))||'').slice(0,12);}
  async function elcinemaWork(id,type){const w=workPage(await page('work/'+Number(id)+'/')||'',id);return w&&(!w.type||w.type===type)?{...w,type}:null;}
  const FILM=/فيلم|film|movie|anime film/i,SHOW=/مسلسل|برنامج|series|television|sitcom|drama|anime|miniseries/i,bare=t=>t.replace(/\s*\([^)]*\)\s*$/,'').trim();
  /** Articles about films or series that the words find. The article's own first lines have to say that it is one. */
  async function wikiSearch(title,type,year=''){
    const lang=/[\u0600-\u06ff]/.test(title)?'ar':'en',word=lang==='ar'?type==='series'?'مسلسل':'فيلم':type==='series'?'series':'film';
    const data=await get('wikipedia','https://'+lang+'.wikipedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',generator:'search',gsrsearch:'intitle:"'+title.replace(/["\n]/g,' ').slice(0,100)+'" '+word+(year?' '+year:''),gsrlimit:'5',prop:'extracts|pageprops',exintro:'1',explaintext:'1',exlimit:'5',exchars:'900',ppprop:'wikibase_item'}),{'User-Agent':'Infinity-Studio/6.5 (desktop app)'});
    return Object.values(data?.query?.pages||{}).filter(p=>p.title&&p.extract).flatMap(p=>{
      const lead=p.extract.slice(0,260),is=type==='series'?SHOW.test(lead):FILM.test(lead)&&!/مسلسل|television series/i.test(lead);if(!is)return [];
      const made=(p.title.match(/\((?:[^)]*\s)?((?:19|20)\d{2})[^)]*\)/)||lead.match(/(?:19|20)\d{2}/))?.[1]||lead.match(/(?:19|20)\d{2}/)?.[0]||'';
      return [{key:'wiki:'+lang+p.pageid,type,names:[bare(p.title)],year:made,votes:0,full:true,cast:[],credits:[],director:[],minutes:0,genre:'',lang:'',country:[],sources:[],plot:text(p.extract).slice(0,900),credit:'Wikipedia',wikidata:p.pageprops?.wikibase_item||''}];
    });
  }
  /** The story of a work that is already known, when nobody else had one. */
  async function wikiStory({titles,year,type}){
    const same=v=>v.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\s]+/gu,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');
    for(const title of [...new Set(titles)].slice(0,2)){const hit=(await wikiSearch(title,type,year)).filter(w=>same(w.names[0])===same(title)&&(!year||!w.year||Math.abs(Number(w.year)-Number(year))<=1));if(hit.length===1&&hit[0].plot.length>=40)return hit[0];}
    return null;
  }
  return {usable,wikiSearch,wikiStory,elcinemaSearch,elcinemaWork,tmdbSearch,tmdbWork,cinemetaSearch,cinemetaWork,named,limits:()=>Object.fromEntries(Object.entries(lanes).map(([k,v])=>[k,v.limit]))};
}
