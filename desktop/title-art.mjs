// Wide picture, drawn title and clean poster of a film or series, by its IMDb number. No key and nothing about the
// subscription is sent: only that number. The answer says which pictures exist, so the page never asks for a missing one.
import {readFile,writeFile,rename} from 'node:fs/promises';
const BASE='https://images.metahub.space/',FOUND=60*86400000,MISSING=4*86400000;
const PARTS={wide:'background/medium',logo:'logo/medium',poster:'poster/large'};
export function titleArt({fetchImpl=fetch,file='',clock=Date.now}={}){
  let cache=new Map(),writes=Promise.resolve();const flying=new Map();
  const loaded=file?readFile(file,'utf8').then(t=>{cache=new Map(JSON.parse(t));}).catch(()=>{}):Promise.resolve();
  const has=async part=>{
    const r=await fetchImpl(BASE+part,{method:'HEAD',signal:AbortSignal.timeout(9000)});await r.body?.cancel?.().catch(()=>{});
    if(r.ok)return true;if(r.status===404||r.status===410)return false;throw Error('Artwork HTTP '+r.status);
  };
  const view=(imdb,row)=>{
    const out={};for(const k of Object.keys(PARTS))if(row?.[k])out[k]=BASE+PARTS[k]+'/'+imdb+'/img';
    if(out.wide)out.clip=BASE+'background/small/'+imdb+'/img';return out;
  };
  async function look(imdb){
    await loaded;const known=cache.get(imdb);
    if(known&&clock()-known.at<(known.wide&&known.logo?FOUND:MISSING))return view(imdb,known);
    if(!flying.has(imdb))flying.set(imdb,(async()=>{
      const keys=Object.keys(PARTS),got=await Promise.allSettled(keys.map(k=>has(PARTS[k]+'/'+imdb+'/img')));
      const row={at:clock()};keys.forEach((k,i)=>{row[k]=got[i].value===true;});
      // An answer that did not arrive is asked again next time, not remembered as missing.
      if(got.some(x=>x.status==='rejected'))return known||row;
      cache.delete(imdb);cache.set(imdb,row);while(cache.size>5000)cache.delete(cache.keys().next().value);
      if(file){writes=writes.then(async()=>{await writeFile(file+'.tmp',JSON.stringify([...cache]),{mode:0o600});await rename(file+'.tmp',file);}).catch(()=>{});await writes;}
      return row;
    })().finally(()=>flying.delete(imdb)));
    return view(imdb,await flying.get(imdb));
  }
  return {async find(imdb){return /^tt\d{5,12}$/.test(String(imdb||''))?look(String(imdb)):{};}};
}
