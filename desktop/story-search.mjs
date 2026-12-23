import {aliasKey,localMeaning} from '../public/shared/multilingual.js';
import {castNames,castMatch} from '../public/shared/cast-search.js';
import {groupSeasonCards} from '../public/shared/series-seasons.js';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {setImmediate as tick} from 'node:timers/promises';
import {discoveryIntent,plotMatcher,allowsWork} from '../public/shared/discovery-intent.js';
import {normalizeSearchText} from '../public/shared/nova-search.js';
import {semanticModel} from './semantic-model.mjs';

const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const vectorBytes=vec=>Buffer.from(Int8Array.from(vec,n=>Math.max(-127,Math.min(127,Math.round(n*127)))).buffer);
export function storySearch({file,profiles,catalog,describe,model=semanticModel()}){
  const db=new DatabaseSync(file);db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS docs(profile TEXT, kind TEXT, id TEXT, name TEXT, year TEXT, genre TEXT, plot TEXT, logo TEXT, ext TEXT, signature TEXT, checked INTEGER DEFAULT 0, vec BLOB, PRIMARY KEY(profile,kind,id));
    CREATE INDEX IF NOT EXISTS doc_pending ON docs(checked); CREATE TABLE IF NOT EXISTS vectors(signature TEXT PRIMARY KEY,vec BLOB);`);
  db.exec('CREATE INDEX IF NOT EXISTS doc_unread ON docs(profile) WHERE vec IS NULL AND length(plot)>=16');
  if(!db.prepare('PRAGMA table_info(docs)').all().some(c=>c.name==='cast_names')){
    db.exec("ALTER TABLE docs ADD COLUMN cast_names TEXT NOT NULL DEFAULT '';UPDATE docs SET checked=0");
  }
  const upsert=db.prepare(`INSERT INTO docs(profile,kind,id,name,year,genre,plot,logo,ext,signature,cast_names) VALUES(?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(profile,kind,id) DO UPDATE SET name=excluded.name,logo=excluded.logo,ext=excluded.ext,year=excluded.year,
    cast_names=CASE WHEN excluded.cast_names<>'' THEN excluded.cast_names ELSE docs.cast_names END,
    genre=CASE WHEN excluded.genre<>'' THEN excluded.genre ELSE docs.genre END,
    plot=CASE WHEN excluded.plot<>'' THEN excluded.plot ELSE docs.plot END,
    vec=CASE WHEN excluded.plot<>'' AND docs.signature<>excluded.signature THEN NULL ELSE docs.vec END,
    signature=CASE WHEN excluded.plot<>'' THEN excluded.signature ELSE docs.signature END`);
  const fingerprint=(plot,genre)=>createHash('sha256').update(genre+'\n'+plot).digest('hex');
  const scope=(ids)=>'profile IN ('+ids.map(()=>'?').join(',')+')';
  const snapshot=new Map(),queryVectors=new Map();let assembling=null,background=null,timer=null,closed=false,revision=0,modelFailedUntil=0;
  const active=()=>profiles().map(p=>String(p.id));
  async function lists(){
    if(assembling)return assembling;
    assembling=(async()=>{const accounts=profiles();const activeIds=active();for(const {profile} of db.prepare('SELECT DISTINCT profile FROM docs').all())if(!activeIds.includes(profile))db.prepare('DELETE FROM docs WHERE profile=?').run(profile);
      const todo=accounts.flatMap(p=>['movie','series'].map(kind=>({p,kind})));let cursor=0;
      const work=async()=>{while(!closed&&cursor<todo.length){const {p,kind}=todo[cursor++],key=p.id+':'+kind;
        if(Date.now()-(snapshot.get(key)||0)<15*60000)continue;
        try{const entries=await catalog(p,kind,'');const rows=kind==='series'?groupSeasonCards(entries):entries;if(closed||!active().includes(p.id))continue;const valid=new Set();
          for(let i=0;i<rows.length;i+=250){if(closed)return;db.exec('BEGIN');
            try{for(const r of rows.slice(i,i+250)){const id=String(r.id),name=clean(r.name).slice(0,240);if(!id||!name)continue;valid.add(id);
              const plot=clean(r.plot||r.description).slice(0,2800),genre=clean(r.genre).slice(0,160);
              upsert.run(p.id,kind,id,name,String(r.year||'').slice(0,16),genre,plot,String(r.logo||'').slice(0,1800),String(r.extension||'mp4').slice(0,8),fingerprint(plot,genre),castNames(r.cast||r.actors).join(', '));}
              db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}await tick();}
          for(const row of db.prepare('SELECT id FROM docs WHERE profile=? AND kind=?').all(p.id,kind))if(!valid.has(row.id))db.prepare('DELETE FROM docs WHERE profile=? AND kind=? AND id=?').run(p.id,kind,row.id);
          snapshot.set(key,Date.now());revision++;
        }catch{snapshot.set(key,Date.now()-14*60000);}
      }};await Promise.all([work(),work()]);})().finally(()=>{assembling=null;});return assembling;
  }
  let batches=0;
  async function processBatch(){
    const ids=active();if(!ids.length||closed)return false;
    const where=scope(ids),rows=db.prepare('SELECT * FROM docs WHERE '+where+" AND vec IS NULL AND length(plot)>=16 LIMIT 8").all(...ids);
    if(rows.length&&++batches%5!==0){
      const missing=new Map(),stored=new Map();for(const r of rows){const hit=db.prepare('SELECT vec FROM vectors WHERE signature=?').get(r.signature);if(hit)stored.set(r.signature,hit.vec);else missing.set(r.signature,r);}
      if(missing.size){const values=[...missing.values()],vecs=await model.encode(values.map(r=>(r.genre?r.genre+'. ':'')+r.plot));if(closed)return false;
        values.forEach((r,i)=>{const bytes=vectorBytes(vecs[i]);db.prepare('INSERT OR REPLACE INTO vectors VALUES(?,?)').run(r.signature,bytes);stored.set(r.signature,bytes);});}
      if(closed)return false;for(const r of rows)db.prepare('UPDATE docs SET vec=? WHERE profile=? AND kind=? AND id=? AND signature=?').run(stored.get(r.signature),r.profile,r.kind,r.id,r.signature);revision++;return true;
    }
    // Without `describe`, stories and casts arrive from the library scan through fill().
    if(!describe)return !!rows.length;
    const stale=Date.now()-7*86400000;
    const missing=db.prepare('SELECT * FROM docs WHERE '+where+' AND (length(plot)<16 OR length(cast_names)=0) AND checked<? ORDER BY checked LIMIT 3').all(...ids,stale);
    if(!missing.length)return !!rows.length;
    await Promise.all(missing.map(async r=>{const p=profiles().find(x=>x.id===r.profile);if(!p)return;
      let data;try{data=await describe(p,r);}catch{}if(closed)return;
      const plot=clean(r.plot||data?.plot).slice(0,2800),genre=clean(data?.genre||r.genre);
      db.prepare('UPDATE docs SET checked=?,plot=?,genre=?,vec=CASE WHEN signature=? THEN vec ELSE NULL END,signature=?,cast_names=? WHERE profile=? AND kind=? AND id=?').run(Date.now(),plot,genre,fingerprint(plot,genre),fingerprint(plot,genre),castNames([r.cast_names,...castNames(data?.cast||data?.actors)]).join(', '),r.profile,r.kind,r.id);revision++;
    }));return true;
  }
  const filled=db.prepare('SELECT * FROM docs WHERE profile=? AND kind=? AND id=?'),store=db.prepare('UPDATE docs SET checked=?,plot=?,genre=?,year=?,cast_names=?,vec=CASE WHEN signature=? THEN vec ELSE NULL END,signature=? WHERE profile=? AND kind=? AND id=?');
  /** The library scan's answer. A story found earlier by name alone is dropped when the work turns out to be unknown. */
  function fill({profile,kind,id},found){
    const r=closed?null:filled.get(profile,kind,id);if(!r)return;
    const keep=found.own||!found.asked&&!found.known,plot=clean(found.own&&r.plot||found.plot||(keep?r.plot:'')).slice(0,2800),genre=clean(found.genre||r.genre).slice(0,160),cast=castNames(found.cast).join(', ')||(keep?r.cast_names:''),sign=fingerprint(plot,genre);
    store.run(Date.now(),plot,genre,r.year||String(found.year||''),cast,sign,sign,profile,kind,id);revision++;if(plot.length>=16)schedule(400);
  }
  function schedule(ms=0){
    if(closed||timer||background||Date.now()<modelFailedUntil)return;timer=setTimeout(()=>{timer=null;
      background=processBatch().then(more=>{background=null;if(more)schedule(180);}).catch(()=>{background=null;modelFailedUntil=Date.now()+60000;});},ms);timer.unref?.();
  }
  async function warm(){await lists();schedule();}
  // The words of every story and the names in it, made ready once and kept until the story changes.
  const prepared=new Map();
  function words(row){
    const key=row.profile+'|'+row.kind+'|'+row.id,mark=row.signature+'|'+row.cast_names,old=prepared.get(key);if(old?.mark===mark)return old;
    const credits=castNames(row.cast_names);
    // Some providers put the cast in a sentence instead of providing a cast field.
    for(const part of (row.plot||'').matchAll(/(?:من بطولة|بطولة|starring|cast includes)\s+([^.!?؟;؛\n]{2,180})/giu)){
      const list=part[1].split(/\s+(?:و?من\s+)?(?:إخراج|اخراج|تأليف|تاليف|directed by|and directed by)/iu)[0];
      credits.push(...list.split(/\s*[,،;؛]\s*|\s+and\s+|\s+و(?=\p{L})/iu).map(x=>x.trim()));
    }
    const text=normalizeSearchText((row.plot||'')+' '+(row.genre||'')),other=aliasKey(row.genre+' '+row.plot),same=normalizeSearchText(row.genre+' '+row.plot);
    const made={mark,credits,text,body:other===same?null:other};if(prepared.size>90000)prepared.clear();prepared.set(key,made);return made;
  }
  const counted=new Map();
  function counts(ids,kind){
    if(!ids.length)return {total:0,ready:0,pending:0};
    const key=kind+'|'+ids.join(),old=counted.get(key);if(old&&(old.revision===revision||old.total>3000)&&Date.now()-old.at<4000)return old;
    const made={...count(ids,kind),at:Date.now(),revision};counted.set(key,made);return made;
  }
  function count(ids,kind){
    const r=db.prepare("SELECT count(*) total,count(vec) ready,sum(CASE WHEN vec IS NULL AND (length(plot)>=16 OR checked<?) THEN 1 ELSE 0 END) pending FROM docs WHERE "+scope(ids)+(kind==='all'?'':' AND kind=?')).get(Date.now()-7*86400000,...ids,...(kind==='all'?[]:[kind]));
    return {total:r.total,ready:r.ready,pending:r.pending||0};
  }
  /** The casts that came with the lists or with the stories. */
  function* credits(){const ids=active();if(ids.length&&!closed)for(const r of db.prepare("SELECT profile,kind,id,cast_names FROM docs WHERE length(cast_names)>0 AND "+scope(ids)).all(...ids))yield {ref:r.profile+'|'+r.kind+'|'+r.id,cast:r.cast_names,title:''};}
  // While somebody types, only the newest words matter: a search for older ones stops where it is.
  let newest='';const old=mine=>{if(mine!==null&&mine!==newest)throw Object.assign(Error('Replaced by a newer search'),{status:409});};
  async function search(raw,meaning=localMeaning(raw),{typed=false}={}){
    const mine=typed?newest=String(raw):null;
    const intent=discoveryIntent(raw),ids=active();if(meaning){intent.text=meaning.canonical;intent.actor=meaning.mode==='actor';intent.descriptive=meaning.mode==='topic';}const alternatives=(meaning?.aliases||[]).map(aliasKey);if(!ids.length||!intent.text)return {rows:[],total:0,ready:0,pending:0};
    warm().catch(()=>{});if(!counts(ids,intent.type).total&&assembling)await Promise.race([assembling,new Promise(r=>{const t=setTimeout(r,2200);t.unref?.();})]);
    schedule();const term=intent.text.slice(0,440);let q=queryVectors.get(term);
    if(intent.descriptive&&!q&&Date.now()>=modelFailedUntil){old(mine);try{[q]=await model.encode([term],true);if(queryVectors.size>=64)queryVectors.delete(queryVectors.keys().next().value);queryVectors.set(term,q);}catch{modelFailedUntil=Date.now()+60000;}}
    const candidates=[],lexical=plotMatcher(term);let actorKnown=intent.actor;
    // One word is looked for as a word of the story.
    const word=!intent.descriptive&&!intent.actor&&!meaning&&aliasKey(term).length>=3?' '+aliasKey(term)+' ':'';
    const sql='SELECT profile,kind,id,name,year,plot,genre,ext,logo,cast_names,signature,vec FROM docs WHERE '+scope(ids)+(intent.type==='all'?'':' AND kind=?');
    let from=performance.now();for(const row of db.prepare(sql).iterate(...ids,...(intent.type==='all'?[]:[intent.type]))){
      if(!allowsWork(intent.filters,row))continue;
      const known=words(row),credits=known.credits;
      const alias=meaning?.mode==='actor'&&credits.find(name=>alternatives.includes(aliasKey(name)));const found=alias?{name:alias,score:1}:castMatch(term,credits);
      const match=['topic','title'].includes(meaning?.mode)||term.includes(' ')&&found?.score===.89?null:found;
      if(match&&term.includes(' '))actorKnown=true;
      let semantic=0;if(q&&row.vec){const bytes=new Int8Array(row.vec.buffer,row.vec.byteOffset,row.vec.byteLength);let sum=0,mag=0;for(let j=0;j<q.length;j++){sum+=q[j]*bytes[j];mag+=bytes[j]*bytes[j];}semantic=sum/(Math.sqrt(mag)||1);}
      const name=aliasKey(row.name).replace(/\s+(?:19|20)\d\d$/,''),exact=meaning?.mode==='title'&&alternatives.includes(name);
      const body=' '+aliasKey(row.name)+' '+(known.body??known.text)+' ',topic=meaning?.mode==='topic'&&alternatives.some(a=>body.includes(' '+a+' '));const lex=topic ? .96 : intent.descriptive&&row.plot?lexical.ready(known.text):word&&row.plot&&(body.includes(word)||body.includes(' ال'+word.trim()+' '))?.5:0;
      const relevance=Math.max(semantic+(lex>.32?.07:0),lex);
      if(exact||match||(!intent.actor&&(word?lex>0:intent.descriptive&&(topic||row.plot)&&relevance>=.34))){
        candidates.push({score:exact?2.1:match?1+match.score:relevance,profile:row.profile,type:row.kind,id:row.id,name:row.name,year:row.year,genre:row.genre,extension:row.ext,logo:row.logo,plot:row.plot.slice(0,300),cast:row.cast_names,matchedCast:match?.name||''});
        if(candidates.length>6000){candidates.sort((a,b)=>b.score-a.score||String(a.profile).localeCompare(String(b.profile))||String(a.id).localeCompare(String(b.id)));candidates.length=3000;}
      }
      if(performance.now()-from>8){await tick();old(mine);from=performance.now();}
    }
    candidates.sort((a,b)=>b.score-a.score||String(a.profile).localeCompare(String(b.profile))||String(a.id).localeCompare(String(b.id)));const used=new Set(),rows=[];
    for(const r of candidates){if(actorKnown&&!r.matchedCast)continue;const id=r.type+normalizeSearchText(r.name)+r.year;if(used.has(id))continue;used.add(id);rows.push(r);if(rows.length===(actorKnown?2000:word?300:60))break;}
    const c=counts(ids,intent.type);return {rows,actor:actorKnown,word:Boolean(word),...c,pending:c.pending+(assembling?1:0),recommend:intent.recommend,revision,modelAvailable:!!q||!intent.descriptive};
  }
  /** How near every story in the library is to some words: 'profile|kind|id' to a number between 0 and 1. */
  async function nearness(asked){
    newest='';
    const out=new Map(),ids=active();if(!ids.length||!asked)return out;
    warm().catch(()=>{});let q=null;if(Date.now()>=modelFailedUntil)try{[q]=await model.encode([asked.slice(0,440)],true);}catch{modelFailedUntil=Date.now()+60000;}
    const lexical=plotMatcher(asked);let from=performance.now();
    for(const row of db.prepare('SELECT profile,kind,id,plot,genre,cast_names,signature,vec FROM docs WHERE '+scope(ids)).iterate(...ids)){
      let score=row.plot?lexical.ready(words(row).text):0;
      if(q&&row.vec){const bytes=new Int8Array(row.vec.buffer,row.vec.byteOffset,row.vec.byteLength);let sum=0,mag=0;for(let j=0;j<q.length;j++){sum+=q[j]*bytes[j];mag+=bytes[j]*bytes[j];}score=Math.max(score,sum/(Math.sqrt(mag)||1));}
      if(score>=.25)out.set(row.profile+'|'+row.kind+'|'+row.id,Math.min(1,score));
      if(performance.now()-from>8){await tick();from=performance.now();}
    }
    return out;
  }
  async function rankWorks(query,works){
    if(!works.length)return [];try{const selected=works.slice(0,20);
      const [q,...vectors]=await model.encode([query,...selected.map(w=>(w.name+'. '+(w.plot||w.genre||'')).slice(0,1200))],true);
      return selected.map((w,i)=>({...w,score:.75*vectors[i].reduce((sum,x,j)=>sum+x*q[j],0)+.25*(w.score||0)})).filter(w=>w.score>=.24).sort((a,b)=>b.score-a.score);
    }catch{return works;}
  }
  async function matchTitles(works){
    const ids=active();if(!ids.length||!works.length)return [];
    await lists();const key=s=>normalizeSearchText(s).replace(/\b(?:19|20)\d\d\b|\b(?:hd|fhd|uhd|4k|1080p|720p)\b/g,'').trim();
    const targets=new Map();for(const w of works)for(const n of [w.name,...(w.aliases||[])]){const k=key(n);if(k)targets.set(k,w);}
    const out=[];let i=0;for(const r of db.prepare('SELECT profile,kind,id,name,year,logo,ext,genre FROM docs WHERE '+scope(ids)).iterate(...ids)){
      const w=targets.get(key(r.name));if(w&&w.type===r.kind&&(!w.year||!r.year||Number(w.year)===Number(r.year)))out.push({...w,...r,type:r.kind,extension:r.ext,remote:false});
      if(++i%1000===0)await tick();
    }return out;
  }
  /** Has the model ready before the first question; loading it takes a second. */
  let woken=0;const wake=async()=>{if(closed||Date.now()-woken<10*60000)return;woken=Date.now();try{await model.encode(['film'],true);}catch{}};
  return {warm,wake,fill,pending:()=>closed||Date.now()<modelFailedUntil?0:db.prepare('SELECT count(*) n FROM docs WHERE vec IS NULL AND length(plot)>=16').get().n,search,credits,nearness,matchTitles,rankWorks,invalidate(){snapshot.clear();},async close(){closed=true;clearTimeout(timer);await model.close();await Promise.allSettled([assembling,background]);db.close();}};
}
