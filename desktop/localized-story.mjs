import {readFile,writeFile,rename} from 'node:fs/promises';
import {cleanTitle,titleYear} from '../public/shared/media-identity.js';
import {seasonParts} from '../public/shared/series-seasons.js';

const languages=new Set(['ar','en','fr','es','it']);
const heading=/^(?:plot|synopsis|premise|storyline|plot summary|القصة|قصه الفيلم|قصة الفيلم|قصة المسلسل|الحبكة|الأحداث|ملخص القصة|synopsis détaillé|intrigue|résumé|trama|sinossi|argumento|sinopsis|historia)$/i;
const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&amp;/g,'&').replace(/[ \t]+/g,' ').trim();
function excerpt(text,max=16000){
  const raw=clean(text);if(raw.length<=max)return raw;
  const fragment=raw.slice(0,max),ends=[...fragment.matchAll(/[.!?؟。](?:\s|$)/g)];
  return ends.length&&ends.at(-1).index>max*.55?fragment.slice(0,ends.at(-1).index+1):fragment.slice(0,fragment.lastIndexOf(' '))+'…';
}
export function wikiPlot(raw){
  const lines=String(raw||'').split('\n');let mode='lead';const lead=[],story=[];
  for(const line of lines){const h=/^\s*(={2,})\s*(.+?)\s*\1\s*$/.exec(line);
    if(h){if(h[1].length===2)mode=heading.test(h[2])?'story':'other';continue;}
    if(mode==='lead')lead.push(line);else if(mode==='story')story.push(line);}
  return excerpt(story.join('\n').trim()||lead.join('\n'));
}
export function rtScore(html,url){
  const m=/<script\b(?=[^>]*\bid=["']media-scorecard-json["'])[^>]*>([\s\S]*?)<\/script>/i.exec(String(html));
  if(!m)return null;try{const c=JSON.parse(m[1]).criticsScore;if(!c||!Number(c.reviewCount||c.ratingCount))return null;
    const raw=String(c.scorePercent??c.score??'').trim();if(!/^\d{1,3}%?$/.test(raw))return null;
    const percent=Number(raw.replace('%',''));if(percent>100)return null;
    return {name:'Rotten Tomatoes',rating:percent/10,display:percent+'%',url,metric:'Tomatometer'};
  }catch{return null;}
}
const values=(e,key)=>(e?.claims?.[key]||[]).map(c=>c.mainsnak?.datavalue?.value).filter(Boolean);
const textLang=text=>/[\u0600-\u06ff]/.test(text)?'ar':'en';
export function localizedStories({fetchImpl=fetch,file}={}){
  const cache=new Map(),pending=new Map();let writes=Promise.resolve();
  const loaded=file?readFile(file,'utf8').then(t=>{for(const pair of JSON.parse(t))cache.set(...pair);}).catch(()=>{}):Promise.resolve();
  async function memo(key,fn,ttl=7*86400000){
    await loaded;const saved=cache.get(key);if(saved&&saved.until>Date.now())return saved.data;if(pending.has(key))return pending.get(key);
    const task=(async()=>{try{const data=await fn();cache.set(key,{data,until:Date.now()+(data?ttl:3600000)});if(cache.size>3500)cache.delete(cache.keys().next().value);
      if(file){writes=writes.catch(()=>{}).then(async()=>{await writeFile(file+'.tmp',JSON.stringify([...cache]),{mode:0o600});await rename(file+'.tmp',file);});}
      return data;}catch{return saved?.data||null;}finally{pending.delete(key);}})();pending.set(key,task);return task;
  }
  async function resource(url,format='json'){
    const r=await fetchImpl(url,{signal:AbortSignal.timeout(6500),headers:{'User-Agent':'Azure-IPTV-Studio/5.10 (media metadata)',Accept:format==='text'?'text/html':'application/json'}});
    if(!r.ok){await r.body?.cancel();throw Error('metadata '+r.status);}
    const reader=r.body.getReader(),parts=[];let sum=0;try{while(true){const item=await reader.read();if(item.done)break;sum+=item.value.length;if(sum>3500000)throw Error('metadata limit');parts.push(Buffer.from(item.value));}}finally{await reader.cancel().catch(()=>{});}
    const body=Buffer.concat(parts,sum).toString();return format==='text'?body:JSON.parse(body);
  }
  function identity({title,type,year}){
    const y=String(year||'').match(/(?:19|20)\d{2}/)?.[0]||titleYear({name:title});
    let name=String(title).replace(/\s*[(\[](?:19|20)\d{2}[)\]]/g,'').replace(/(?:\s*[|·]\s*|\s+)(?:4k|uhd|fhd|hd|sd|1080p|720p|2160p)\b.*$/i,'').trim();
    if(type==='series')name=seasonParts(name).name;return {name,y,key:[type,cleanTitle(name),y].join('|')};
  }
  async function entity(input){
    const {name,y,key}=identity(input),lang=textLang(name);
    return memo('work|'+key,async()=>{
      const api='https://www.wikidata.org/w/api.php?',params=new URLSearchParams({action:'wbsearchentities',search:name,language:lang,format:'json',limit:'8'});
      const hits=await resource(api+params),ids=(hits.search||[]).filter(x=>/^Q\d+$/.test(x.id)&&cleanTitle(x.match?.text||x.label)===cleanTitle(name)).map(x=>x.id);
      if(!ids.length)return null;
      const docs=await resource(api+new URLSearchParams({action:'wbgetentities',ids:ids.join('|'),props:'claims|labels|aliases|sitelinks',languages:'en|ar|fr|it|es',sitefilter:'enwiki|arwiki|frwiki|eswiki|itwiki',format:'json'}));
      const accepted=input.type==='movie'?new Set(['Q11424','Q24869','Q506240','Q130232','Q202866']):new Set(['Q5398426','Q1259759','Q15416','Q21191270']);
      const matches=Object.values(docs.entities||{}).filter(e=>values(e,'P31').some(x=>accepted.has(x.id))&&(!y||values(e,'P577').some(x=>String(x.time).slice(1,5)===String(y)))&&[...Object.values(e.labels||{}),...Object.values(e.aliases||{}).flat()].some(x=>cleanTitle(x.value)===cleanTitle(name)));
      if(matches.length!==1)return null;const e=matches[0];return {articles:Object.fromEntries([...languages].map(l=>[l,e.sitelinks?.[l+'wiki']?.title||''])),rt:values(e,'P1258').find(x=>new RegExp(input.type==='movie'?'^m/[a-z0-9_-]+$':'^tv/[a-z0-9_-]+$','i').test(x))||''};
    });
  }
  async function tomato(input){
    const {key}=identity(input);return memo('rt|'+key,async()=>{const doc=await entity(input);if(!doc?.rt)return null;
      const url='https://www.rottentomatoes.com/'+doc.rt;return rtScore(await resource(url,'text'),url);});
  }
  async function wikipedia(doc,lang){
    const article=doc?.articles?.[lang];if(!article)return null;
    const wiki='https://'+lang+'.wikipedia.org',q=new URLSearchParams({action:'query',prop:'extracts',format:'json',formatversion:'2',titles:article,explaintext:'1',exsectionformat:'wiki',exchars:'20000',redirects:'1'});
    const data=await resource(wiki+'/w/api.php?'+q),plot=wikiPlot(data.query?.pages?.[0]?.extract);
    return plot?{plot,lang,credit:'Wikipedia · CC BY-SA',url:wiki+'/wiki/'+encodeURIComponent(article.replaceAll(' ','_'))}:null;
  }
  async function translate(source,to){
    if(!source?.plot||source.lang===to)return source;const pieces=[];let item='';
    for(const word of excerpt(source.plot,15000).split(/\s+/)){
      if(Buffer.byteLength(item+' '+word)>440){if(item)pieces.push(item);item='';}item+=(item?' ':'')+word;
    }
    if(item)pieces.push(item);const translated=[];
    for(const piece of pieces){const data=await resource('https://api.mymemory.translated.net/get?'+new URLSearchParams({q:piece,langpair:source.lang+'|'+to}));
      const result=clean(data.responseData?.translatedText);if(Number(data.responseStatus)!==200||data.quotaFinished||!result||/mymemory warning/i.test(result))return null;translated.push(result);}
    return {...source,plot:translated.join(' '),lang:to,translated:true};
  }
  async function story(input,backup=async()=>null){
    const lang=languages.has(input.lang)?input.lang:'ar',{key}=identity(input);
    return memo('full-story|'+key+'|'+lang,async()=>{
      const doc=await entity(input).catch(()=>null),direct=await wikipedia(doc,lang).catch(()=>null);
      if(direct?.plot.length>=2400)return direct;
      const other=await backup();const raw=other?.plot?{...other,lang:other.lang||textLang(other.plot)}:null;
      const source=lang==='en'?raw:await wikipedia(doc,'en').catch(()=>null)||raw;
      const best=source?.lang===lang?source:source?await translate(source,lang).catch(()=>null):null;
      if(best&&(!direct||best.plot.length>direct.plot.length))return best;return direct||source||null;
    });
  }
  return {story,tomato};
}
