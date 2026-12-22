/** Licensed official metadata APIs. No scraping, no invented ratings. */
const clean = x => String(x||'').normalize('NFKC').toLocaleLowerCase().replace(/[\p{P}\p{S}]+/gu,' ').replace(/\s+/g,' ').trim();
const normalizeRating = (raw,scale=10) => {
  const num=Number(raw);return Number.isFinite(num)&&num>0&&num<=scale ? Math.round((num/scale)*100)/10 : null;
};
export function parseOmdbRatings(data){
  const sources=[];const seen=new Set();
  const rows=Array.isArray(data?.Ratings)?data.Ratings:[];
  for(const row of rows){
    const label=String(row?.Source||'').trim();const value=String(row?.Value||'').trim();
    if(!label||seen.has(label))continue;
    let rating=null;
    if(/^\d+(?:\.\d+)?\/10$/.test(value))rating=normalizeRating(value.split('/')[0]);
    else if(value==='0%'&&label==='Rotten Tomatoes')rating=0;
    else if(/^\d+(?:\.\d+)?%$/.test(value))rating=normalizeRating(Number(value.slice(0,-1)),100);
    else if(/^\d+(?:\.\d+)?\/100$/.test(value))rating=normalizeRating(value.split('/')[0],100);
    if(rating!==null){sources.push({name:label,rating});seen.add(label);}
  }
  if(sources.length===0&&data?.imdbRating&&data.imdbRating!=='N/A'){
    const rating=normalizeRating(data.imdbRating);if(rating!==null)sources.push({name:'IMDb',rating});
  }
  return sources;
}
export function ratingsSummary(sources){
  const rows=sources.filter(x=>x&&typeof x.name==='string'&&Number.isFinite(x.rating)&&(x.rating>0||x.rating===0&&x.name==='Rotten Tomatoes')&&x.rating<=10);
  const average=rows.length?Math.round(rows.reduce((sum,x)=>sum+x.rating,0)/rows.length*10)/10:null;
  return {average,sources:rows,method:'equal weight after normalizing ratings to 0–10'};
}
function titleMatches(a,b){const one=clean(a),two=clean(b);return one.length>=2&&two.length>=2&&one===two;}
function yearMatches(expected,actual){const e=Number(String(expected||'').match(/\d{4}/)?.[0]);const a=Number(String(actual||'').match(/\d{4}/)?.[0]);return !e||!a||Math.abs(e-a)<=1;}
async function getJson(url,options,fetchImpl,timeout=7000){
  const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),timeout);
  try{const response=await fetchImpl(url,{...options,signal:ctrl.signal});if(!response.ok)return null;return await response.json();}
  finally{clearTimeout(timer);}
}
export function createRatingsService({fetchImpl=fetch,tmdbKey='',omdbKey='',ttlMs=24*3600_000}={}){
  const cached=new Map();
  const getKeys=()=>({tmdbConfigured:Boolean(tmdbKey),omdbConfigured:Boolean(omdbKey)});
  const setKeys=keys=>{tmdbKey=String(keys.tmdbKey||'').trim();omdbKey=String(keys.omdbKey||'').trim();cached.clear();return getKeys();};
  async function lookup({title,year='',type='movie',lang='ar',imdb='',tmdb=''}={}){
    if(type!=='movie'&&type!=='series')return ratingsSummary([]);
    const q=String(title||'').trim().slice(0,150);
    if(q.length<2||q.length>150) return ratingsSummary([]);
    const cacheKey=JSON.stringify([q,year,type,lang,imdb,tmdb]);const hit=cached.get(cacheKey);
    if(hit&&hit.until>Date.now())return hit.value;
    const cast=new Set(),photos={};
    const sources=[];let plot='',credit='',url='',plotLang='';
    if(tmdbKey){
      try{
        const endpoint=type==='series'?'tv':'movie';
        const params=new URLSearchParams({query:q,include_adult:'false',language:['en','ar','it','es','fr'].includes(lang)?lang:'ar'});
        const requestedYear=String(year||'').match(/\d{4}/)?.[0];
        if(requestedYear)params.set(type==='series'?'first_air_date_year':'year',requestedYear);
        const headers={Accept:'application/json'};if(/^[a-f0-9]{32}$/i.test(tmdbKey))params.set('api_key',tmdbKey);else headers.Authorization='Bearer '+tmdbKey;
        const direct=/^[1-9]\d{0,9}$/.test(tmdb);
        if(direct){params.delete('query');params.delete('include_adult');}
        const route=direct?endpoint+'/'+tmdb:'search/'+endpoint;
        const out=await getJson('https://api.themoviedb.org/3/'+route+'?'+params,{headers},fetchImpl);
        const match=direct?(String(out?.id)===tmdb?out:null):(out?.results||[]).find(r=>(titleMatches(q,r.title||r.name)||titleMatches(q,r.original_title||r.original_name))&&yearMatches(year,r.release_date||r.first_air_date));
        if(match?.overview){plot=String(match.overview).slice(0,16000);credit='TMDb';plotLang=lang;if(match.id)url='https://www.themoviedb.org/'+endpoint+'/'+Number(match.id);}
        const rating=normalizeRating(match?.vote_average);
        if(rating!==null&&Number(match?.vote_count)>0)sources.push({name:'TMDb',rating});
        if(match?.id && !plot && lang!=='en'){
          const fallbackParams=new URLSearchParams({language:'en'});
          if(params.has('api_key'))fallbackParams.set('api_key',params.get('api_key'));
          const fallback=await getJson('https://api.themoviedb.org/3/'+endpoint+'/'+match.id+'?'+fallbackParams,{headers},fetchImpl).catch(()=>null);
          if(fallback?.id===match.id && fallback.overview){
            plot=String(fallback.overview).slice(0,16000);plotLang='en';credit='TMDb';
            url='https://www.themoviedb.org/'+endpoint+'/'+match.id;
          }
        }
        if(match?.id){
          const options=new URLSearchParams({language:params.get('language')});
          if(params.has('api_key'))options.set('api_key',params.get('api_key'));
          const credits=await getJson('https://api.themoviedb.org/3/'+endpoint+'/'+Number(match.id)+'/credits?'+options,{headers},fetchImpl);
          for(const actor of (credits?.cast||[]).slice(0,40))if(actor.name){cast.add(actor.name);if(/^\/[\w-]+\.(?:jpg|png)$/.test(actor.profile_path||''))photos[actor.name]={url:'https://image.tmdb.org/t/p/w185'+actor.profile_path,credit:'TMDb'};}
        }
      }catch{/* API offline/limited; do not invent scores */}
    }
    if(omdbKey){
      try{
        const params=new URLSearchParams({apikey:omdbKey,t:q,plot:'full',type:type==='series'?'series':'movie'});
        if(/^tt\d{5,12}$/.test(imdb)){params.delete('t');params.set('i',imdb);}
        const y=String(year||'').match(/\d{4}/)?.[0];if(y)params.set('y',y);
        const out=await getJson(`https://www.omdbapi.com/?${params}`,{},fetchImpl);
        if(out?.Response==='True'&&(params.has('i')?out.imdbID===imdb: titleMatches(q,out.Title)&&yearMatches(year,out.Year))){sources.push(...parseOmdbRatings(out).map(r=>({...r,display:out.Ratings?.find(x=>x.Source===r.name)?.Value})));
          for(const name of String(out.Actors||'').split(',').map(n=>n.trim()))if(name&&name!=='N/A')cast.add(name);
          if(!plot&&out.Plot&&out.Plot!=='N/A'){plot=String(out.Plot).slice(0,16000);credit='OMDb';plotLang='en';if(/^tt[0-9]+$/.test(out.imdbID))url='https://www.imdb.com/title/'+out.imdbID+'/';}}
      }catch{/* no ratings returned if unavailable */}
    }
    const result={...ratingsSummary(sources),cast:[...cast],photos,plot,credit,url,plotLang,configured:getKeys(),at:new Date().toISOString()};
    cached.set(cacheKey,{value:result,until:Date.now()+(sources.length&&plot?ttlMs:Math.min(ttlMs,300000))});
    if(cached.size>200)cached.delete(cached.keys().next().value);
    return result;
  }
  return {lookup,setKeys,getKeys};
}
