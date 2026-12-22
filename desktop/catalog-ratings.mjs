import {DatabaseSync} from 'node:sqlite';
import {createGunzip} from 'node:zlib';
import {Readable} from 'node:stream';
import {createInterface} from 'node:readline';
import {limitedText} from './tv-protocol.mjs';
import {seasonParts} from '../public/shared/series-seasons.js';
import {titleYear} from '../public/shared/media-identity.js';
const day=86400000;
const AVERAGE=6.5,TRUST=1000;
export function weigh(rows,provider=0){
  const usable=rows.filter(r=>Number(r.rating)>0&&Number(r.rating)<=10),best=usable.find(r=>r.name==='IMDb')||usable.sort((a,b)=>(b.votes||0)-(a.votes||0))[0];
  const rating=best?Number(best.rating):provider>0&&provider<=10?provider:0;
  if(!rating)return 0;
  const votes=best?Number(best.votes)||500:200;
  return (votes*rating+TRUST*AVERAGE)/(votes+TRUST);
}
export function aggregate(html){
 const data=[];for(const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{data.push(JSON.parse(m[1]));}catch{}}
 for(const entry of data.flatMap(v=>Array.isArray(v)?v:v['@graph']||[v])){
   if(![entry['@type']].flat().some(t=>['Movie','TVSeries','CreativeWork','TVSeason'].includes(t)))continue;
   const score=entry.aggregateRating,n=Number(score?.ratingValue),max=Number(score?.bestRating||10),votes=Number(score?.ratingCount||score?.reviewCount);
   if(votes>0&&n>0&&n<=max&&max>0)return {rating:Math.round(n/max*100)/10,votes};
 }
 const block=html.match(/<([a-z][\w:-]*)\b[^>]*\bitemtype\s*=\s*["']https?:\/\/schema.org\/AggregateRating\/?["'][^>]*>([\s\S]{1,5000}?)<\/\1\s*>/i)?.[2];
 if(block){
   const prop=name=>{for(const m of block.matchAll(/<([\w:-]+)\b([^>]*)>([^<]*)/g)){const attrs=m[2];if(!new RegExp('itemprop\\s*=\\s*["\\x27]'+name+'["\\x27]','i').test(attrs))continue;return Number((attrs.match(/content\s*=\s*["']([\d.]+)["']/i)?.[1]||m[3]).trim());}return NaN;};
   const n=prop('ratingValue'),votes=prop('ratingCount')||prop('reviewCount'),max=prop('bestRating')||10;if(n>0&&n<=max&&votes>0)return {rating:Math.round(n/max*100)/10,votes};
 }
 return null;
}
export function catalogRatings({file,identity,byId,lookup,fetchImpl=fetch,background=true}){
 const db=new DatabaseSync(file);db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS titles(k TEXT PRIMARY KEY,title TEXT,type TEXT,year TEXT,imdb TEXT,tmdb TEXT,rated INTEGER,at INTEGER DEFAULT 0,result TEXT DEFAULT \'[]\'); CREATE TABLE IF NOT EXISTS membership(profile TEXT,kind TEXT,k TEXT,PRIMARY KEY(profile,kind,k)); CREATE INDEX IF NOT EXISTS rating_due ON titles(rated,at); CREATE TABLE IF NOT EXISTS imdb(id TEXT PRIMARY KEY,r REAL,v INTEGER);');
 const jobs=new Map();let timer,closed=false,importing,scanning;
 const norm=a=>({title:(a.type==='series'?seasonParts(a.title||a.name).name:String(a.title||a.name||'')).trim().slice(0,150),type:a.type,year:titleYear({name:a.title||a.name,year:a.year}),imdb:/^tt\d{5,12}$/.test(a.imdb)?a.imdb:'',tmdb:/^[1-9]\d{0,9}$/.test(a.tmdb)?a.tmdb:''});
 const alias=a=>JSON.stringify([a.type,a.title.normalize('NFKC').toLowerCase(),a.year]);
 const key=a=>a.imdb||a.tmdb?JSON.stringify([a.type,a.imdb,a.tmdb]):alias(a);
 db.exec('CREATE TABLE IF NOT EXISTS work_aliases(profile TEXT,kind TEXT,alias TEXT,k TEXT, PRIMARY KEY(alias,k,profile,kind)); CREATE INDEX IF NOT EXISTS work_alias_profile ON work_aliases(profile,kind)');
 const link=db.prepare('INSERT OR IGNORE INTO work_aliases VALUES(?,?,?,?)');
 const matches=db.prepare('SELECT DISTINCT k FROM work_aliases WHERE alias=? LIMIT 2');
 function resolveKey(a){
   if(a.imdb||a.tmdb)return key(a);
   const rows=matches.all(alias(a));
   return rows.length===1?rows[0].k:key(a);
 }
 const up=db.prepare('INSERT INTO titles(k,title,type,year,imdb,tmdb,rated) VALUES(?,?,?,?,?,?,?) ON CONFLICT(k) DO UPDATE SET imdb=CASE WHEN excluded.imdb!=\'\' THEN excluded.imdb ELSE imdb END,tmdb=CASE WHEN excluded.tmdb!=\'\' THEN excluded.tmdb ELSE tmdb END,rated=MAX(rated,excluded.rated)');
 function seed(profile,kind,rows){if(closed)return;db.exec('BEGIN');try{db.prepare('DELETE FROM work_aliases WHERE profile=? AND kind=?').run(profile,kind);db.prepare('DELETE FROM membership WHERE profile=? AND kind=?').run(profile,kind);const put=db.prepare('INSERT OR IGNORE INTO membership VALUES(?,?,?)');
   for(const r of rows){const a=norm({...r,type:kind});if(a.title.length<2)continue;const k=key(a);up.run(k,a.title,kind,a.year,a.imdb,a.tmdb,Number(Number(r.rating)>0));put.run(profile,kind,k);link.run(profile,kind,alias(a),k);}db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
 async function score(args,storedKey){if(closed)return [];const a=norm(args),k=storedKey||resolveKey(a),old=db.prepare('SELECT * FROM titles WHERE k=?').get(k);
   a.imdb||=old?.imdb||'';a.tmdb||=old?.tmdb||'';const betterId=(a.imdb && a.imdb!==old?.imdb)||(a.tmdb && a.tmdb!==old?.tmdb);
   if(!betterId&&old?.at&&Date.now()-old.at<(old.result==='[]'?day:7*day))return JSON.parse(old.result);if(jobs.has(k))return jobs.get(k);
   const job=(async()=>{let ent;if(!a.imdb||/[\u0600-\u06ff]/.test(a.title))ent=await identity.resolve(a.title,{type:a.type,year:a.year,exact:true,lang:/[\u0600-\u06ff]/.test(a.title)?'ar':'en'}).catch(()=>null);if(ent&&((a.imdb&&ent.imdb&&a.imdb!==ent.imdb)||(a.tmdb&&ent.tmdb&&String(ent.tmdb)!==String(a.tmdb))))ent=null;
    a.imdb||=ent?.imdb||'';
    const scores=[];const url='https://elcinema.com/work/'+(ent?.elcinema||'')+'/';const promises=[];
    if(a.imdb&&!closed){const val=db.prepare('SELECT r,v FROM imdb WHERE id=?').get(a.imdb);if(val)scores.push({name:'IMDb',rating:val.r,votes:val.v,url:'https://www.imdb.com/title/'+a.imdb+'/'});else promises.push(byId(a.imdb,a.type).then(x=>x?.sources||[]));}
    if(ent?.elcinema&&/^\d+$/.test(ent.elcinema))promises.push((async()=>{const r=await fetchImpl(url,{signal:AbortSignal.timeout(6000),redirect:'error'});if(!r.ok){await r.body?.cancel();return [];}const value=aggregate(await limitedText(r,1250000));return value?[{...value,name:'elCinema',url}]:[];})());
    if(!scores.length)promises.push(lookup({...a,lang:/[\u0600-\u06ff]/.test(a.title)?'ar':'en'}).then(x=>x?.sources||[]));
    for(const r of await Promise.allSettled(promises))if(r.status==='fulfilled')for(const s of r.value)if(!scores.some(v=>v.name===s.name||/IMDb|Internet Movie Database/i.test(v.name)&&/IMDb|Internet Movie Database/i.test(s.name)))scores.push(s);
    if(!closed){up.run(k,a.title,a.type,a.year,a.imdb,a.tmdb,0);db.prepare('UPDATE titles SET at=?,result=? WHERE k=?').run(Date.now(),JSON.stringify(scores),k);}return scores;})().finally(()=>jobs.delete(k));jobs.set(k,job);return job;
 }
 function schedule(delay=1800){if(closed||timer||!background)return;timer=setTimeout(async()=>{timer=null;if(closed)return;try{const rows=db.prepare("SELECT * FROM titles t WHERE EXISTS(SELECT 1 FROM membership m WHERE m.k=t.k) AND (at=0 OR at < ? OR result='[]' AND at < ?) ORDER BY rated,at LIMIT 2").all(Date.now()-7*day,Date.now()-day);if(rows.length)await Promise.allSettled(rows.map(row=>score(row,row.k)));if(!closed)schedule(rows.length?1900:300000);}catch{schedule(30000);}},delay);timer.unref?.();}
 function warm(profiles,catalog){if(scanning)return scanning;scanning=(async()=>{const ids=new Set(profiles.map(p=>p.id));for(const {profile} of db.prepare('SELECT DISTINCT profile FROM membership').all())if(!ids.has(profile)){db.prepare('DELETE FROM membership WHERE profile=?').run(profile);db.prepare('DELETE FROM work_aliases WHERE profile=?').run(profile);}
   for(const p of profiles)for(const kind of ['movie','series']){if(closed)return;try{const rows=await catalog(p,kind,'');seed(p.id,kind,rows);}catch{}}
   schedule();})().finally(()=>{scanning=null;});return scanning;}
 // One comparable score per title for sorting: [item id, 0-10]. Titles with few votes are pulled toward the average,
 // so a film rated 10 by five people does not come before one rated 9 by a million.
 function rank(profile,kind,items){
   const known=new Map(),ids=new Map();
   for(const row of db.prepare("SELECT w.alias,t.k,t.imdb,t.tmdb,t.result FROM work_aliases w JOIN titles t ON t.k=w.k WHERE w.profile=? AND w.kind=?").all(profile,kind)){
     let list;try{list=JSON.parse(row.result);}catch{continue;}
     if(!list.length)continue;
     ids.set(row.k,list);known.set(row.alias,known.has(row.alias)&&known.get(row.alias)!==list?null:list);
   }
   return items.map(item=>{
     const a=norm({...item,type:kind}),rows=(a.imdb||a.tmdb?ids.get(key(a)):null)||known.get(alias(a))||[];
     return [String(item.id),weigh(rows,Number(item.rating))];
   });
 }
 function status(){return db.prepare("SELECT count(*) AS total,coalesce(sum(at>0),0) AS checked,coalesce(sum(rated=1 OR result!='[]'),0) AS rated FROM titles t WHERE EXISTS(SELECT 1 FROM membership m WHERE m.k=t.k)").get();}
 async function importIMDb(){if(importing)return importing;importing=(async()=>{const res=await fetchImpl('https://datasets.imdbws.com/title.ratings.tsv.gz',{signal:AbortSignal.timeout(180000),redirect:'error'});if(!res.ok){await res.body?.cancel();throw Error('تعذر تنزيل ملف IMDb');}
   db.exec('DROP TABLE IF EXISTS imdb_stage;CREATE TABLE imdb_stage(id TEXT PRIMARY KEY,r REAL,v INTEGER);');const put=db.prepare('INSERT INTO imdb_stage VALUES(?,?,?)');
   const src=Readable.fromWeb(res.body),unzip=createGunzip();src.on('error',e=>unzip.destroy(e));src.pipe(unzip);const reader=createInterface({input:unzip});let count=0,header=false,buffer=[];const flush=()=>{if(!buffer.length)return;db.exec('BEGIN');try{for(const row of buffer)put.run(...row);db.exec('COMMIT');buffer=[];}catch(e){db.exec('ROLLBACK');throw e;}};
   try{for await(const line of reader){if(closed)throw Error('closed');if(!header){if(line!=='tconst\taverageRating\tnumVotes')throw Error('تنسيق ملف IMDb غير صالح');header=true;continue;}const [id,score,votes]=line.split('\t'),r=Number(score),v=Number(votes);if(!/^tt\d{5,12}$/.test(id)||!(r>0&&r<=10&&Number.isSafeInteger(v)&&v>0))throw Error('صف IMDb غير صالح');buffer.push([id,r,v]);if(buffer.length>=1500)flush();count++;}
     flush();if(!count)throw Error('ملف IMDb فارغ');db.exec("BEGIN;DROP TABLE imdb;ALTER TABLE imdb_stage RENAME TO imdb;UPDATE titles SET at=0 WHERE imdb!='';COMMIT;");schedule();return {count};
   }finally{reader.close();src.destroy();unzip.destroy();if(!closed)db.exec('DROP TABLE IF EXISTS imdb_stage');}})().finally(()=>{importing=null;});return importing;}
 const imdbRow=db.prepare('SELECT r AS rating,v AS votes FROM imdb WHERE id=?'),imdb=id=>closed?null:imdbRow.get(id)||null;
 return {seed,score,rank,imdb,warm,status,importIMDb,close(){closed=true;clearTimeout(timer);db.close();}};
}
