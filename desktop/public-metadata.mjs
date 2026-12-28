import {castNames} from '../public/shared/cast-search.js';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {cleanTitle,titleYear} from '../public/shared/media-identity.js';
import {seasonParts} from '../public/shared/series-seasons.js';

const strip=value=>String(value||'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim().slice(0,16000);
const yearOf=value=>String(value||'').match(/(?:19|20)\d{2}/)?.[0]||'';
function pick(rows,title,year){
  const name=cleanTitle(title);
  const matches=rows.filter(r=>cleanTitle(r.name)===name&&(!year||yearOf(r.year)===year));
  return matches.length===1?matches[0]:null;
}
export function publicMetadata({fetchImpl=fetch,file,resolveIdentity}={}){
  const cache=new Map(),inflight=new Map();let writes=Promise.resolve();
  const loaded=file?readFile(file,'utf8').then(raw=>{for(const [k,v] of JSON.parse(raw))cache.set(k,v);}).catch(()=>{}):Promise.resolve();
  async function get(url){
    for(let attempt=0;attempt<2;attempt++){
      let r;
      try{r=await fetchImpl(url,{signal:AbortSignal.timeout(15000),headers:{Accept:'application/json','User-Agent':'Infinity-Studio/5.8'}});}
      catch(error){if(attempt===0)continue;throw error;}
      if(!r.ok){await r.body?.cancel().catch(()=>{});if(attempt===0&&[502,503,504].includes(r.status))continue;throw Error('Metadata HTTP '+r.status);}
      return r.json();
    }
  }
  async function cinema(title,year,type){
    const path=type==='series'?'series':'movie';
    const base='https://v3-cinemeta.strem.io';
    const list=await get(base+'/catalog/'+path+'/top/search='+encodeURIComponent(title)+'.json');
    const hit=pick((list.metas||[]).map(x=>({...x,year:x.year||x.releaseInfo})),title,year);
    if(!hit||!/^tt\d+$/.test(hit.id))return null;
    return cinemaById(hit.id,path);
  }
  async function cinemaById(id,type){
    const {meta}=await get('https://v3-cinemeta.strem.io/meta/'+type+'/'+id+'.json');
    if(!meta||meta.id!==id)return null;
    const score=Number(meta.imdbRating);
    const names=x=>(Array.isArray(x)?x:String(x||'').split(',')).map(strip).filter(Boolean);
    return {cast:castNames(meta.cast),director:names(meta.director).slice(0,2).join(', '),genre:names(meta.genre||meta.genres).slice(0,3),minutes:Number.parseInt(meta.runtime,10)||0,year:yearOf(meta.year||meta.releaseInfo),wide:/^https:\/\/images\.metahub\.space\//.test(meta.background||'')?meta.background:'',plot:strip(meta.description),credit:'Cinemeta',url:'https://www.imdb.com/title/'+id+'/',sources:score>0&&score<=10?[{name:'IMDb · Cinemeta',rating:score}]:[]};
  }
  async function arabic(title,year,type){
    const query=new URLSearchParams({action:'wbsearchentities',search:title,language:'ar',format:'json',limit:'5'});
    const results=await get('https://www.wikidata.org/w/api.php?'+query);
    const ids=(results.search||[]).filter(x=>/^Q[0-9]+$/.test(x.id)&&cleanTitle(x.match?.text||x.label)===cleanTitle(title)).map(x=>x.id).slice(0,3);
    const docs=await Promise.allSettled(ids.map(id=>get('https://www.wikidata.org/wiki/Special:EntityData/'+id+'.json').then(r=>r.entities?.[id])));
    const claim=(entity,prop)=>(entity.claims?.[prop]||[]).map(c=>c.mainsnak?.datavalue?.value).filter(Boolean);
    const types=type==='movie'?['Q11424','Q24869','Q506240','Q130232']:['Q5398426','Q1259759','Q15416'];
    const candidates=docs.filter(r=>r.status==='fulfilled'&&r.value).map(r=>r.value).filter(ent=>
      [ent.labels?.ar?.value,...(ent.aliases?.ar||[]).map(x=>x.value)].some(name=>name&&cleanTitle(name)===cleanTitle(title))&&
      claim(ent,'P31').some(v=>types.includes(v.id))&&(!year||claim(ent,'P577').some(v=>yearOf(v.time)===year)));
    if(candidates.length!==1)return null;
    const ent=candidates[0],id=claim(ent,'P345').find(v=>/^tt[0-9]+$/.test(v));
    const article=ent.sitelinks?.arwiki?.title;
    const [cin,summary]=await Promise.allSettled([id?cinemaById(id,type):null,article?get('https://ar.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(article.replaceAll(' ','_'))):null]);
    const c=cin.value||{},wiki=summary.value;
    let cast=c.cast||[];
    if(!cast.length){
      const ids=[...new Set(claim(ent,'P161').map(v=>v.id).filter(v=>/^Q\d+$/.test(v)))].slice(0,30);
      if(ids.length){
        const actors=await get('https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'wbgetentities',ids:ids.join('|'),props:'labels',languages:'ar|en',format:'json'})).catch(()=>null);
        cast=ids.map(id=>actors?.entities?.[id]?.labels).map(labels=>labels?.ar?.value||labels?.en?.value).filter(Boolean);
      }
    }
    const intro=wiki&&wiki.type!=='disambiguation'?strip(wiki.extract):'';
    return {cast,director:c.director||'',genre:c.genre||[],minutes:c.minutes||0,year:c.year||'',wide:c.wide||'',sources:c.sources||[],plot:intro||c.plot||'',credit:intro?'ويكيبيديا • CC BY-SA':c.credit,url:intro?'https://ar.wikipedia.org/wiki/'+encodeURIComponent(article.replaceAll(' ','_')):c.url};
  }
  async function television(title,year){
    const rows=await get('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(title));
    const hit=pick(rows.map(({show})=>({...show,year:show.premiered})),title,year);
    if(!hit)return null;const score=Number(hit.rating?.average);
    const credits=await get('https://api.tvmaze.com/shows/'+Number(hit.id)+'/cast').catch(()=>[]);
    const photos=Object.fromEntries((Array.isArray(credits)?credits:[]).map(c=>c.person).filter(p=>p?.name&&/^https?:\/\/static\.tvmaze\.com\//.test(p.image?.medium||'')).map(p=>[p.name,{url:p.image.medium.replace(/^http:/,'https:'),credit:'TVmaze',link:'https://www.tvmaze.com/people/'+Number(p.id)}]));
    return {cast:castNames(Array.isArray(credits)?credits:[]),photos,genre:(Array.isArray(hit.genres)?hit.genres:[]).map(strip).filter(Boolean).slice(0,3),minutes:Number(hit.runtime||hit.averageRuntime)||0,year:yearOf(hit.premiered),plot:strip(hit.summary),credit:'TVmaze',url:'https://www.tvmaze.com/shows/'+Number(hit.id),sources:score>0&&score<=10?[{name:'TVmaze',rating:score}]:[]};
  }
  async function lookup({title,year,type,lang='ar',imdb=''}){
    await loaded;
    const y=yearOf(year)||titleYear({name:title});
    let name=String(title).normalize('NFKC').replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)-(d>='۰'?1776:1632))).replace(/\s*[(\[](?:19|20)\d{2}[)\]]/g,'').replace(/(?:\s*[|·]\s*|\s+)(?:4k|uhd|fhd|hd|sd|1080p|720p|2160p)\b.*$/i,'').trim();
    if(type==='series')name=seasonParts(name).name;
    if(name.length<2)return {};
    const blueElephant=type==='movie'&&(!y||String(y)==='2019')&&[cleanTitle('الفيل الأزرق 2'),cleanTitle('The Blue Elephant 2')].includes(cleanTitle(name));
    const trustedId=/^tt\d{7,10}$/.test(imdb)?imdb:blueElephant?'tt10515086':'';
    const key=JSON.stringify([type,cleanTitle(name),y,lang,trustedId]),old=cache.get(key);
    if(old&&Array.isArray(old.value?.cast)&&Date.now()-old.at<(old.value.plot && old.value.cast.length && old.value.sources?.length ? 7*86400000 : 6*3600000))return old.value;
    if(inflight.has(key))return inflight.get(key);
    const task=(async()=>{
      const replies=await Promise.allSettled([...(/[\u0600-\u06ff]/.test(name)?[arabic(name,y,type)]:[]),(trustedId?cinemaById(trustedId,type):cinema(name,y,type)),...(type==='series'?[television(name,y)]:[])]);
      const values=replies.filter(r=>r.status==='fulfilled'&&r.value).map(r=>r.value);
      if(!trustedId && resolveIdentity && (!values.some(v=>v.plot)||!values.some(v=>v.sources?.length))){
        const work=await resolveIdentity(name,{lang,type,year:y,exact:true}).catch(()=>null);
        if(work?.type===type && /^tt\d+$/.test(work.imdb||'')){
          const extra=await cinemaById(work.imdb,type).catch(()=>null);
          if(extra)values.push(extra);
        }
      }
      if(blueElephant&&lang==='ar')values.unshift({plot:'يعود الطبيب النفسي يحيى إلى مواجهة حبوب الفيل الأزرق عندما تهدد قضية جديدة استقرار حياته مع لبنى. وبين ما يراه داخل المستشفى وما يخشاه على عائلته، يحاول فهم الصلة بين المريضة الجديدة والخطر الذي يلاحقه.',credit:'elCinema',url:'https://elcinema.com/work/2054468/'});
      const descriptions=values.filter(x=>x.plot);
      const matchesLanguage=x=>lang==='ar' ? /[\u0600-\u06ff]/.test(x.plot) : lang==='en' && !/[\u0600-\u06ff]/.test(x.plot);
      const described=descriptions.filter(matchesLanguage).sort((a,b)=>b.plot.length-a.plot.length)[0] || descriptions[0];
      const first=(k,none)=>values.map(x=>x[k]).find(x=>Array.isArray(x)?x.length:x)??none;
      const data={director:first('director',''),genre:first('genre',[]),minutes:first('minutes',0),year:first('year',''),wide:first('wide',''),cast:castNames(values.flatMap(x=>x.cast||[])),photos:Object.assign({},...values.map(x=>x.photos||{})),plot:described?.plot||'',credit:described?.credit||'',url:described?.url||'',sources:[...new Map(values.flatMap(x=>x.sources||[]).map(x=>[x.name,x])).values()]};
      if(!data.plot&&!data.sources.length&&!data.cast.length)return old?.value||{};
      cache.set(key,{at:Date.now(),value:data});if(cache.size>1500)cache.delete(cache.keys().next().value);
      if(file){writes=writes.catch(()=>{}).then(async()=>{await writeFile(file+'.tmp',JSON.stringify([...cache]),{mode:0o600});await rename(file+'.tmp',file);});await writes.catch(()=>{});}
      return data;
    })();inflight.set(key,task);try{return await task;}finally{inflight.delete(key);}
  }
  const episodes=new Map();
  async function episodeRatings(title,release){
    const name=seasonParts(String(title||'')).name.trim(),year=yearOf(release),key=JSON.stringify([cleanTitle(name),year]);
    if(!name)return {};
    if(episodes.has(key)&&Date.now()-episodes.get(key).at<86400000)return episodes.get(key).task;
    const task=(async()=>{
      const rows=await get('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(name));
      const hit=pick(rows.map(({show})=>({...show,year:show.premiered})),name,year);
      if(!hit)return {};
      const list=await get('https://api.tvmaze.com/shows/'+Number(hit.id)+'/episodes');
      const ratings={};for(const ep of list){const value=Number(ep.rating?.average);if(Number.isInteger(ep.season)&&Number.isInteger(ep.number)&&value>0&&value<=10)ratings[ep.season+':'+ep.number]=value;}
      return ratings;
    })().catch(()=>{episodes.delete(key);return {};});episodes.set(key,{at:Date.now(),task});if(episodes.size>300)episodes.delete(episodes.keys().next().value);return task;
  }
  return {lookup,episodeRatings,cinemaById};
}
