// The works of an actor or a director, from the open pages of elCinema: hundreds of titles for one person, each by its Arabic and its
// English name. Asked for one person at a time, and kept for a month.
import {readFile,writeFile,rename} from 'node:fs/promises';
import {normalizeSearchText} from '../public/shared/nova-search.js';
import {samePerson} from '../public/shared/person-names.js';
const HOME='https://elcinema.com/',KEEP=30*864e5,KINDS={'فيلم':'movie','مسرحية':'movie','مسلسل':'series'};
const text=h=>h.replace(/<[^>]*>/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)%1114112)).replace(/&#x27;/gi,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
/** The people of a page of results, the nearest first. */
export function peopleOf(html){const seen=new Set(),out=[];for(const m of String(html).matchAll(/<a href="\/(?:en\/)?person\/(\d+)\/?"[^>]*>([^<]{2,80})<\/a>/g))if(!seen.has(m[1])){seen.add(m[1]);out.push({id:m[1],name:text(m[2])});}return out;}
/** The works of one person: number, name, year and kind. */
export function worksOf(html){
  const seen=new Set(),out=[];
  for(const m of String(html).matchAll(/<li><a href="\/(?:en\/)?work\/(\d+)\/?">([^<]+)<\/a><\/li>\s*<li>\s*(?:((?:18|19|20)\d\d)\s*-?\s*)?([^<]*)<\/li>(?:\s*<li>([^<]*)<\/li>)?/g)){
    if(seen.has(m[1])||/أرشيفية|archive/i.test(m[5]||''))continue;seen.add(m[1]);out.push({id:m[1],name:text(m[2]),year:Number(m[3])||0,kind:text(m[4])});}
  return out;
}
export function filmCredits({fetchImpl=fetch,file}={}){
  const kept=new Map(),jobs=new Map();let save=Promise.resolve();
  const ready=file?readFile(file,'utf8').then(s=>{for(const [k,v] of JSON.parse(s))kept.set(k,v);}).catch(()=>{}):Promise.resolve();
  async function page(path){const r=await fetchImpl(HOME+path,{signal:AbortSignal.timeout(12000),headers:{Accept:'text/html','Accept-Language':'ar','User-Agent':'Infinity-Studio/6.5'}});if(!r.ok){await r.body?.cancel().catch(()=>{});throw Error('credits '+r.status);}return (await r.text()).slice(0,3e6);}
  async function read(name){
    const key=normalizeSearchText(name),all=peopleOf(await page((/[\u0621-\u064a]/.test(name)?'':'en/')+'search/?q='+encodeURIComponent(name))).slice(0,8);
    // A name that sounds otherwise is somebody else.
    const who=all.find(p=>normalizeSearchText(p.name)===key)||all.find(p=>samePerson(p.name,name));if(!who)return null;
    const [ar,en]=await Promise.all([page('person/'+who.id+'/filmography'),page('en/person/'+who.id+'/filmography').catch(()=>'')]),other=new Map(worksOf(en).map(w=>[w.id,w.name]));
    return {name:who.name,rows:worksOf(ar).filter(w=>KINDS[w.kind]).map(w=>({name:w.name,aliases:[other.get(w.id)].filter(n=>n&&n!==w.name),type:KINDS[w.kind],year:w.year}))};
  }
  /** null when nobody of that name is known there. */
  return async function credits(name){
    name=String(name||'').replace(/\s+/g,' ').trim().slice(0,80);const key=normalizeSearchText(name);if(key.length<3)return null;await ready;
    const had=kept.get(key);if(had&&Date.now()-had.at<(had.is?KEEP:3*864e5))return had.is;
    if(!jobs.has(key))jobs.set(key,read(name).then(async is=>{kept.set(key,{at:Date.now(),is});while(kept.size>120)kept.delete(kept.keys().next().value);if(file){save=save.then(async()=>{await writeFile(file+'.tmp',JSON.stringify([...kept]),{mode:0o600});await rename(file+'.tmp',file);}).catch(()=>{});}return is;}).finally(()=>jobs.delete(key)));
    return jobs.get(key);
  };
}

