/** One queue for the whole library: each title is identified once, and that single answer fills its
 *  story, cast and rating. Progress lives in SQLite, so a scan carries on where it stopped. */
import {DatabaseSync} from 'node:sqlite';
import {setImmediate as tick} from 'node:timers/promises';
import {castNames} from '../public/shared/cast-search.js';
import {filmMinutes} from '../public/shared/film-length.js';
import {titleParts,nameKey,chooseWork,weighWork,mended} from './title-match.mjs';
import {lane,urgent,SourceDown} from './title-sources.mjs';

const MINUTE=60000,DAY=86400000,RETRY=[2,5,15,60,240,720];
const AGAIN={sure:60*DAY,likely:21*DAY,weak:14*DAY,none:14*DAY,fixed:60*DAY};
const VERSION=2;
const arabic=value=>/[\u0600-\u06ff]/.test(value);
const clean=(value,max)=>String(value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,max);

export function libraryScan({file,sources,provider=async()=>null,imdbScore=()=>null,onResult=()=>{},samePoster=async()=>null,workers=40,clock=Date.now,idle=5*MINUTE}){
  const db=new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL;PRAGMA synchronous=NORMAL;
    CREATE TABLE IF NOT EXISTS works(profile TEXT,kind TEXT,id TEXT,name TEXT NOT NULL,sort TEXT NOT NULL DEFAULT '',hint TEXT NOT NULL DEFAULT '{}',
      state TEXT NOT NULL DEFAULT '',due INTEGER NOT NULL DEFAULT 0,tries INTEGER NOT NULL DEFAULT 0,at INTEGER NOT NULL DEFAULT 0,
      imdb TEXT NOT NULL DEFAULT '',tmdb TEXT NOT NULL DEFAULT '',data TEXT NOT NULL DEFAULT '{}',ver INTEGER NOT NULL DEFAULT 0,deep INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(profile,kind,id)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS works_due ON works(deep,due,sort);
    CREATE INDEX IF NOT EXISTS works_at ON works(at);
    CREATE INDEX IF NOT EXISTS works_next ON works(deep,(at>0),(due>0),sort,due);`);
  // Both of these look at every title, so they are done once for each version of the method.
  if(db.prepare('PRAGMA user_version').get().user_version!==VERSION){
  // A better matching method looks again at everything it did not settle for certain.
  db.prepare("UPDATE works SET due=0,ver=? WHERE ver<? AND state NOT IN('sure','fixed')").run(VERSION,VERSION);
  // Titles settled before language and country were kept: only those two are asked for, after everything new.
  db.prepare("UPDATE works SET due=1,deep=(tmdb='' AND imdb='') WHERE deep=0 AND due>1 AND state IN('sure','likely','fixed') AND json_type(data,'$.lang') IS NULL AND (tmdb<>'' OR imdb<>'' OR ifnull(json_extract(data,'$.elcinema'),'')<>'')").run();
  db.exec('PRAGMA user_version='+VERSION);}
  // When a title first appeared, for "what is new". Those of the first reading of a list are not news.
  if(!db.prepare("SELECT 1 FROM pragma_table_info('works') WHERE name='seen'").get())db.exec('ALTER TABLE works ADD COLUMN seen INTEGER NOT NULL DEFAULT 0');db.exec('CREATE INDEX IF NOT EXISTS works_seen ON works(seen) WHERE seen>0');
  const one=db.prepare('SELECT * FROM works WHERE profile=? AND kind=? AND id=?');
  const put=db.prepare(`INSERT INTO works(profile,kind,id,name,sort,hint,ver,seen) VALUES(?,?,?,?,?,?,${VERSION},?) ON CONFLICT(profile,kind,id) DO UPDATE SET hint=CASE WHEN works.name=excluded.name AND json_extract(works.hint,'$.asked')=1 THEN json_patch(excluded.hint,json_object('asked',1,'other',json(ifnull(json_extract(works.hint,'$.other'),'[]')))) ELSE excluded.hint END,sort=excluded.sort,
    due=CASE WHEN works.name<>excluded.name AND works.state<>'fixed' THEN 0 ELSE works.due END,state=CASE WHEN works.name<>excluded.name AND works.state<>'fixed' THEN '' ELSE works.state END,name=excluded.name
    WHERE works.name<>excluded.name OR works.hint<>excluded.hint`);
  const done=db.prepare('UPDATE works SET state=?,due=?,deep=?,tries=0,at=?,imdb=?,tmdb=?,data=? WHERE profile=? AND kind=? AND id=?');
  const settle=db.prepare('UPDATE works SET deep=0,tries=0,due=? WHERE profile=? AND kind=? AND id=?');
  const later=db.prepare('UPDATE works SET due=?,tries=? WHERE profile=? AND kind=? AND id=?');
  const calls=lane({max:5,start:2,gap:40});
  const flying=new Map(),first=new Map();let closed=false,timer=null,running=0,deepRunning=0,failures=0,resting=0,counted=null,current='',told=null,queue=[],started=0,finished=0,paused=false;
  const keyOf=r=>r.profile+'|'+r.kind+'|'+r.id;

  /** `rows` is the subscription's whole list of one kind. */
  async function seed(profile,kind,rows){
    const valid=new Set(),known=db.prepare('SELECT 1 FROM works WHERE profile=? AND kind=? LIMIT 1').get(profile,kind),seen=known?clock():0;
    for(let i=0;i<rows.length&&!closed;i+=60){
      db.exec('BEGIN');
      try{for(const r of rows.slice(i,i+60)){
        const id=String(r.id||''),name=clean(r.name,240);if(!id||name.length<2)continue;valid.add(id);
        const hint={};for(const [k,v] of [['year',String(r.year||'').match(/(?:19|20)\d{2}/)?.[0]],['minutes',filmMinutes(r)],['cast',clean(r.cast,400)],['imdb',r.imdb],['tmdb',r.tmdb],['story',clean(r.plot||r.description,20).length>=16?1:0]])if(v)hint[k]=v;
        put.run(profile,kind,id,name,nameKey(titleParts(name,kind).title).slice(0,80),JSON.stringify(hint),seen);
      }db.exec('COMMIT');}catch(error){db.exec('ROLLBACK');throw error;}
      await tick();
    }
    if(closed||!valid.size)return;
    const gone=db.prepare('SELECT id FROM works WHERE profile=? AND kind=?').all(profile,kind).filter(r=>!valid.has(r.id));
    const drop=db.prepare('DELETE FROM works WHERE profile=? AND kind=? AND id=?');
    if(gone.length){db.exec('BEGIN');for(const r of gone)drop.run(profile,kind,r.id);db.exec('COMMIT');}
  }
  function keepProfiles(ids){for(const {profile} of db.prepare('SELECT DISTINCT profile FROM works').all())if(!ids.includes(profile))db.prepare('DELETE FROM works WHERE profile=?').run(profile);}

  /** What the subscription itself knows about this one entry. */
  async function ask(row){
    return calls(async()=>{
      let raw;try{raw=await provider(row);}catch(error){throw new SourceDown('provider: '+error.message);}
      const info=raw?.info&&!Array.isArray(raw.info)?raw.info:{},movie=raw?.movie_data||{};
      return {year:String(info.releasedate||info.releaseDate||info.release_date||movie.year||info.year||'').match(/(?:19|20)\d{2}/)?.[0]||'',minutes:row.kind==='movie'?filmMinutes(info)||filmMinutes(movie):0,
        cast:castNames(info.cast||info.actors),director:castNames(info.director),plot:clean(info.plot||info.description,2800),genre:clean(info.genre,160),other:clean(info.o_name||info.original_name,200),poster:clean([info.movie_image,info.cover_big,info.cover].find(u=>/^https?:/.test(u||''))||'',600),
        imdb:/^tt\d{5,12}$/.test(info.imdb_id||info.imdb||'')?info.imdb_id||info.imdb:'',tmdb:/^[1-9]\d{0,9}$/.test(info.tmdb_id||info.tmdb||'')?String(info.tmdb_id||info.tmdb):''};
    });
  }
  async function full(work,type,lang,deep){
    if(work.full)return work;
    if(deep&&work.elcinema){const w=await sources.elcinemaWork(work.elcinema,type);if(w)return {...w,names:[...new Set([...w.names,...(work.names||[])])],imdb:work.imdb||'',key:work.key,votes:work.votes||0,year:w.year||work.year};}
    return brief(work,type,lang);
  }
  const brief=async(work,type,lang)=>work.tmdb?sources.tmdbWork(work.tmdb,type,lang).then(w=>w?{...w,poster:w.poster||work.poster,byId:work.byId,samePoster:work.samePoster}:work):work.imdb?sources.cinemetaWork(work.imdb,type).then(w=>w?{...w,names:[...new Set([...w.names,...work.names])],byId:work.byId,samePoster:work.samePoster,poster:work.poster,elcinema:work.elcinema,votes:work.votes,year:work.year||w.year}:work):work;

  async function candidates(item,type,lang){
    const out=[];
    for(const v of item.variants){
      let rows=await sources.tmdbSearch(v.title,type,lang);
      if(rows.length===20&&v.year)rows=[...rows.filter(r=>r.year===v.year),...rows.filter(r=>r.year!==v.year)];
      out.push(...rows);
    }
    return out;
  }
  /** Compares the promising ones on every fact, not on their name only. */
  async function compare(item,rows,type,lang,deep=false){
    const first=await weigh(item,rows,type,lang,deep);if(first.state!=='weak'||!item.poster)return first;
    // The same name more than once and nothing else to go by: the poster tells which one it is.
    const alike=first.rows.filter(r=>r.score>=25&&r.work.poster),same=alike.length?await samePoster(item.poster,alike.map(r=>r.work)):null;
    return same?weigh(item,rows.map(w=>w.key===same.key?{...w,samePoster:true}:w),type,lang,deep):first;
  }
  async function weigh(item,rows,type,lang,deep){
    const hopeful=[...new Map(rows.map(w=>[w.key,w])).values()].map(w=>({w,...weighWork(item,w)})).filter(r=>!r.no&&r.score>=25).sort((a,b)=>b.score-a.score||(b.w.votes||0)-(a.w.votes||0));
    const detailed=await Promise.all(hopeful.slice(0,6).map(r=>full(r.w,type,lang,deep)));
    return chooseWork(item,[...detailed,...hopeful.slice(6).map(r=>r.w)]);
  }
  async function identify(row,deep){
    const hint=JSON.parse(row.hint||'{}'),type=row.kind,parts=titleParts(row.name,type,hint.year);
    const lang=arabic(parts.title)?'ar':'en',item={...parts,type,minutes:hint.minutes||0,cast:castNames(hint.cast),director:[]};
    let info=null;
    try{info=await ask(row);}catch(error){if(row.tries<3)throw error;}
    if(info){
      item.poster=info.poster;item.minutes||=info.minutes;item.director=info.director;if(info.cast.length)item.cast=info.cast;
      if(!item.year&&info.year){item.year=info.year;item.variants=item.variants.map(v=>v.year?v:{...v,year:info.year});}
      if(info.other&&nameKey(info.other)!==nameKey(parts.title)&&nameKey(info.other).length>1)item.variants=[...item.variants,{title:titleParts(info.other,type).title,year:item.year}];
    }
    const written=item.variants;for(const name of hint.other||[])item.variants=[...item.variants,{title:titleParts(name,type).title,year:item.year}];
    const tmdbId=hint.tmdb||info?.tmdb||'',imdbId=hint.imdb||info?.imdb||'';
    let best={state:'none'},named=[];const better=next=>{const rank=['none','weak','likely','sure'];if(rank.indexOf(next.state)>rank.indexOf(best.state))best=next;};
    // The slow second look builds on the first one instead of repeating it.
    const before=deep&&lang==='ar'&&row.at&&row.state?JSON.parse(row.data):null;
    if(before)named.push(...(before.also||[]).map(w=>({...w,type,votes:0})));
    if(!before&&sources.usable()){
      const rows=await candidates(item,type,lang);
      if(tmdbId){const same=rows.find(w=>w.tmdb===tmdbId);if(same)same.byId=true;else{const direct=await sources.tmdbWork(tmdbId,type,lang);if(direct)rows.push({...direct,byId:true});}}
      better(await compare(item,rows.map(w=>w.tmdb===tmdbId?{...w,byId:true}:w),type,lang));
    }
    if(!before&&best.state!=='sure'){
      const rows=[];
      if(imdbId){const direct=await sources.cinemetaWork(imdbId,type);if(direct)rows.push({...direct,byId:true});}
      if(lang==='en')for(const v of item.variants)rows.push(...await sources.cinemetaSearch(v.title,type));
      if(lang==='ar'||deep&&!rows.length)for(const list of await Promise.all(item.variants.slice(0,3).map(v=>sources.named(v.title,type))))named.push(...list);
      rows.push(...named);
      // The IMDb table on this computer says how well known each candidate is.
      for(const w of rows)if(w.imdb)w.votes=imdbScore(w.imdb)?.votes||w.votes||0;
      const next=await compare(item,rows.map(w=>imdbId&&w.imdb===imdbId?{...w,byId:true}:w),type,lang);
      if(next.state!=='none'&&!(best.state==='weak'&&next.state==='likely'))better(next);
    }
    if(!before&&best.state==='none'&&lang==='en'){
      // Nothing of this name: some lists write a letter twice.
      const again={...item,variants:mended(parts.title).map(title=>({title,year:item.year}))};
      if(again.variants.length){const rows=sources.usable()?await candidates(again,type,lang):[];if(!rows.length)for(const v of again.variants)rows.push(...await sources.cinemetaSearch(v.title,type));for(const w of rows)if(w.imdb&&!w.votes)w.votes=imdbScore(w.imdb)?.votes||0;
        const next=await compare({...again,title:again.variants[0].title},rows,type,lang);if(['sure','likely'].includes(next.state)&&(next.why.some(w=>['length','cast','director','poster'].includes(w))||(next.work.votes||0)>=500))better({...next,state:'likely'});}
    }
    // Nobody knew the name: the encyclopaedia is searched by its words, which also finds other spellings.
    if(!before&&sources.wikiSearch&&['none','weak'].includes(best.state)){
      const rows=await sources.wikiSearch(parts.title,type,item.year).catch(error=>{if(error instanceof SourceDown)throw error;return [];});if(rows.length){const next=await compare(item,rows,type,lang);if(['sure','likely'].includes(next.state))better(next);}
    }
    // elCinema knows most Arabic titles. It is asked slowly, and only about what the others did not answer.
    if(deep&&lang==='ar'&&best.state!=='sure'){
      const found=[...named.filter(w=>w.elcinema)];
      for(const v of item.variants.slice(0,2))for(const w of await sources.elcinemaSearch(v.title))if(!found.some(f=>f.elcinema===w.elcinema))found.push(w);
      const alike=found.filter(w=>weighWork({...item,year:''},{...w,year:''}).score>=40),facts=item.year||item.minutes||item.cast.length||item.director.length;
      // Several of the same name and nothing to tell them apart: their pages would not help.
      const next=alike.length>1&&!facts?{state:'weak'}:await compare(item,alike.slice(0,4),type,lang,true);if(next.state!=='none')better(next);
    }
    if(before&&(best.state==='none'||best.state==='weak'&&row.state==='likely'))best={state:row.state,keep:true};
    // A suggested name is only a lead: without a fact of the title's own that agrees, nothing is taken from it.
    if(hint.other?.length&&best.work&&best.state!=='sure'&&!weighWork({...item,variants:written},best.work).why.includes('name'))best={state:'weak'};
    return {item,info,best,also:named.filter(w=>w.elcinema).slice(0,6).map(({key,elcinema,imdb,names,year})=>({key,elcinema,imdb,names:names.slice(0,6),year}))};
  }
  function rate(work){
    const out=[],imdb=work.imdb&&imdbScore(work.imdb);
    if(imdb)out.push({name:'IMDb',rating:imdb.rating,votes:imdb.votes,url:'https://www.imdb.com/title/'+work.imdb+'/'});
    for(const s of work.sources||[])if(!(imdb&&/IMDb/.test(s.name)))out.push(s);
    return out;
  }
  async function finish(row,state,work,info,item,deep=true,also=[]){
    const known=['sure','likely','fixed'].includes(state)&&work,now=clock(),hint=JSON.parse(row.hint||'{}');
    const data={state,at:now,...(!deep&&also.length?{also}:{})};
    if(known){
      if(!work.full||deep&&work.elcinema&&!work.plot&&work.credit!=='elCinema')work=await full({...work,full:false},row.kind,arabic(row.name)?'ar':'en',deep);
      if(!info?.plot&&!work.plot&&sources.wikiStory){const w=await sources.wikiStory({titles:[...(work.names||[]).slice(0,2),item?.variants?.[0]?.title].filter(Boolean),year:work.year||item?.year||'',type:row.kind,imdb:work.imdb||''}).catch(()=>null);if(w)work={...work,plot:w.plot,credit:'Wikipedia'};}
      const cast=(info?.cast.length?info.cast:work.credits||work.cast||[]).slice(0,40);
      Object.assign(data,{title:work.names?.[0]||'',year:work.year||item?.year||'',minutes:work.minutes||item?.minutes||0,plot:clean(info?.plot||work.plot,2800),genre:clean(info?.genre||work.genre,160),cast,credit:info?.plot?'':work.credit||'',lang:work.lang||'',country:work.country||[],sources:rate(work),elcinema:work.elcinema||'',why:work.why||[]});
    }else Object.assign(data,{year:info?.year||item?.year||'',minutes:item?.minutes||0,plot:info?.plot||'',genre:info?.genre||'',cast:info?.cast||[],lang:'',country:[],sources:[]});
    if(closed)return data;
    // Spread the next look, so a library scanned in one evening is not due again in one evening.
    // An Arabic title that is still unknown, or known by name only, waits for the slower second look.
    const again=!deep&&(arabic(titleParts(row.name,row.kind).title)?!known||!data.plot||!data.cast.length:state==='none'),due=again?0:now+AGAIN[state]*(1+Math.random()*.4);
    done.run(state,Math.round(due),Number(again),now,known?work.imdb||'':'',known?work.tmdb||'':'',JSON.stringify(data),row.profile,row.kind,row.id);
    learn(row,state,known?work.imdb:'',known?work.tmdb:'',data);
    onResult({profile:row.profile,kind:row.kind,id:row.id},{...data,known:Boolean(known),own:Boolean(hint.story),asked:Boolean(info)});
    return data;
  }
  /** Language and country alone, for a title that is already settled. */
  async function origin(row,data){
    const tmdb=sources.usable()?row.tmdb:'',deep=!tmdb&&!row.imdb,work=tmdb||row.imdb||data.elcinema?await full({tmdb,imdb:row.imdb,names:[data.title],type:row.kind,elcinema:data.elcinema,year:data.year},row.kind,arabic(row.name)?'ar':'en',deep):null;
    if(work){data.lang=work.lang||'';data.country=work.country||[];}
    if(closed)return data;
    db.prepare('UPDATE works SET data=?,due=?,deep=0,tries=0 WHERE profile=? AND kind=? AND id=?').run(JSON.stringify(data),Math.round(Math.max(clock()+DAY,row.at+AGAIN[row.state]*(1+Math.random()*.4))),row.profile,row.kind,row.id);
    learn(row,row.state,row.imdb,row.tmdb,data);return data;
  }
  function scan(row,deep=Boolean(row.deep)){
    const key=keyOf(row);if(flying.has(key))return flying.get(key);
    const job=(async()=>{
      try{
        if(row.due===1&&row.at&&['sure','likely','fixed'].includes(row.state)){const data=JSON.parse(row.data);if(!('lang' in data)){await origin(row,data);failures=0;return data;}}
        if(row.state==='fixed'){
          const kept=JSON.parse(row.data),lang=arabic(row.name)?'ar':'en';
          if(!row.tmdb&&!row.imdb&&!kept.elcinema)return kept;
          const work=await full({tmdb:row.tmdb,imdb:row.imdb,names:[kept.title],type:row.kind,elcinema:kept.elcinema,year:kept.year},row.kind,lang,true);
          const data=await finish(row,'fixed',work,null,null);failures=0;return data;
        }
        const {best,info,item,also}=await identify(row,deep);let data;
        if(best.keep){data=JSON.parse(row.data);settle.run(Math.round(clock()+AGAIN[row.state]*(1+Math.random()*.4)),row.profile,row.kind,row.id);}
        else data=await finish(row,best.state,best.work&&{...best.work,why:best.why},info,item,deep,also);
        failures=0;finished++;return data;
      }catch(error){
        if(closed)return null;
        if(!(error instanceof SourceDown))console.warn('AZURE library scan:',error.message);
        // One question can carry many titles: when it fails, that is one failure, not one for each of them.
        if(error!==counted){failures++;counted=error;}
        // Many failures in a row mean the connection itself is down: nobody's turn is used up.
        const down=failures>8;if(down&&resting<clock())resting=clock()+Math.min(10,Math.ceil(failures/8))*MINUTE;
        later.run(clock()+(down?2:RETRY[Math.min(row.tries,RETRY.length-1)])*MINUTE,down?row.tries:row.tries+1,row.profile,row.kind,row.id);
        return null;
      }finally{flying.delete(key);}
    })();
    flying.set(key,job);return job;
  }
  // A title nobody has looked at yet goes before one that is looked at again.
  // With many waiting the ready order is read from the front; with few, only those few are put in order.
  const waiting=db.prepare('SELECT count(*) n FROM (SELECT 1 FROM works INDEXED BY works_due WHERE deep=0 AND due<=? LIMIT 1500)'),many=db.prepare('SELECT * FROM works INDEXED BY works_next WHERE deep=0 AND due<=? ORDER BY (at>0),(due>0),sort LIMIT 60'),few=db.prepare('SELECT * FROM works INDEXED BY works_due WHERE deep=0 AND due<=? ORDER BY at>0,due>0,sort LIMIT 60');
  const due={all:t=>{const {n}=waiting.get(t);return n?(n<1500?few:many).all(t):[];}},slowDue=db.prepare('SELECT * FROM works WHERE deep=1 AND due<=? ORDER BY due,sort LIMIT 24');
  function next(){
    while(first.size){const [key,ref]=first.entries().next().value;first.delete(key);const row=one.get(...ref);if(row&&row.due<=clock()&&!flying.has(key))return row;}
    if(!queue.length)queue=due.all(clock());
    while(queue.length){const row=queue.shift();if(!flying.has(keyOf(row))){const now=one.get(row.profile,row.kind,row.id);if(now&&now.due<=clock())return now;}}
    if(deepRunning<8)return slowDue.all(clock()).find(row=>!flying.has(keyOf(row)))||null;
    return null;
  }
  function pump(){
    if(closed||paused)return;
    if(resting>clock()){wake(resting-clock());return;}
    while(running<workers){
      const row=next();if(!row){if(!running)wake(soonest());return;}
      running++;started++;current=row.name;if(row.deep)deepRunning++;scan(row).finally(()=>{running--;if(row.deep)deepRunning--;setImmediate(pump);});
    }
  }
  function soonest(){const at=db.prepare('SELECT min(due) d FROM works').get().d;return at==null?idle:Math.max(1000,Math.min(idle,at-clock()));}
  function wake(ms){if(timer||closed)return;timer=setTimeout(()=>{timer=null;pump();},ms);timer.unref?.();}
  function start(){clearTimeout(timer);timer=null;pump();}
  /** Titles on the screen go first. */
  function hurry(profile,kind,ids){for(const id of ids.slice(0,120))first.set(profile+'|'+kind+'|'+id,[profile,kind,String(id)]);while(first.size>600)first.delete(first.keys().next().value);if(first.size)setImmediate(pump);}
  const view=row=>row?.at?{...JSON.parse(row.data),state:row.state,imdb:row.imdb,tmdb:row.tmdb,name:row.name}:null;
  const get=(profile,kind,id)=>closed?null:view(one.get(profile,kind,String(id)));
  /** The answer for one title, looked up now when it is still waiting. */
  async function now(profile,kind,id,limit=7000){
    const row=one.get(profile,kind,String(id));if(!row||row.at&&row.state&&!row.deep)return view(row);
    let timeout;await Promise.race([urgent.run(true,()=>scan(row,true)),new Promise(ok=>{timeout=setTimeout(ok,limit);})]);clearTimeout(timeout);
    return get(profile,kind,id);
  }
  function scores(profile,kind){const out=new Map();for(const r of db.prepare("SELECT id,state,json_extract(data,'$.sources') s FROM works WHERE profile=? AND kind=? AND at>0").all(profile,kind))out.set(r.id,JSON.parse(r.s||'[]'));return out;}
  // What the library filters by, kept in memory and kept true as answers arrive.
  const known=new Map();
  const fact=(state,imdb,tmdb,d)=>({rating:Number(d.sources?.[0]?.rating)||0,story:Boolean(d.story),lang:d.lang||'',country:d.country||[],year:d.year||'',genre:d.genre||'',minutes:Number(d.minutes)||0,...(['sure','fixed'].includes(state)?{imdb:imdb||'',tmdb:tmdb||''}:{})});
  function learn(row,state,imdb,tmdb,data){known.get(row.profile+'|'+row.kind)?.map.set(row.id,fact(state,imdb,tmdb,{...data,story:(data.plot||'').length>=16}));}
  function facts(profile,kind){
    const key=profile+'|'+kind,old=known.get(key);if(old)return old.ready;
    const entry={map:new Map()};known.set(key,entry);
    const page=db.prepare("SELECT id,state,imdb,tmdb,length(json_extract(data,'$.plot')) plot,json_extract(data,'$.sources','$.lang','$.country','$.year','$.genre','$.minutes') d FROM works WHERE profile=? AND kind=? AND id>? AND at>0 ORDER BY id LIMIT 300");
    return entry.ready=(async()=>{
      for(let last='';!closed;){
        const rows=page.all(profile,kind,last);
        for(const r of rows){const [found,lang,country,year,genre,minutes]=JSON.parse(r.d);entry.map.set(r.id,fact(r.state,r.imdb,r.tmdb,{sources:found,lang,country,year,genre,minutes,story:r.plot>=16}));}
        if(rows.length<300)break;last=rows.at(-1).id;await tick();
      }
      return entry.map;
    })();
  }
  /** The names of the people in every title of one kind. Read only when somebody is asked for by name. */
  async function people(profile,kind){
    const out=new Map(),page=db.prepare("SELECT id,json_extract(data,'$.cast') c FROM works WHERE profile=? AND kind=? AND id>? AND at>0 ORDER BY id LIMIT 300");
    for(let last='';!closed;){const rows=page.all(profile,kind,last);for(const r of rows)if(r.c&&r.c!=='[]')out.set(r.id,JSON.parse(r.c));if(rows.length<300)break;last=rows.at(-1).id;await tick();}
    return out;
  }
  /** Everyone in every title, and the name that the sources know it by. */
  async function* credits(){
    const page=db.prepare("SELECT profile,kind,id,json_extract(data,'$.cast') c,json_extract(data,'$.title') t FROM works WHERE (profile,kind,id)>(?,?,?) AND at>0 ORDER BY profile,kind,id LIMIT 200");
    for(let last=['','',''];!closed;){await tick();const rows=page.all(...last);for(const r of rows)if(r.t||r.c&&r.c!=='[]')yield {ref:r.profile+'|'+r.kind+'|'+r.id,cast:r.c?JSON.parse(r.c):[],title:r.t||''};if(rows.length<200)break;const end=rows.at(-1);last=[end.profile,end.kind,end.id];await tick();}
  }
  /** Titles that the ordinary search could not place, one row for each name. */
  function hard(limit=100){
    const seen=new Set(),rows=[];
    for(const r of db.prepare("SELECT profile,kind,id,name,hint FROM works WHERE state IN('none','weak') AND at>0 AND ifnull(json_extract(hint,'$.asked'),0)=0 ORDER BY sort").iterate()){
      const parts=titleParts(r.name,r.kind,JSON.parse(r.hint||'{}').year),key=r.kind+nameKey(parts.title)+(parts.year||'');if(seen.has(key))continue;seen.add(key);
      if(rows.length<limit)rows.push({profile:r.profile,kind:r.kind,id:r.id,title:parts.title,year:parts.year||''});
    }
    return {rows,total:seen.size};
  }
  /** Other names to look a title up by. The sources still decide whether they are the same work. */
  function suggest(profile,kind,id,names=[]){
    const row=one.get(profile,kind,String(id));if(!row||!['none','weak'].includes(row.state))return false;
    const hint={...JSON.parse(row.hint||'{}'),asked:1},other=names.map(n=>clean(n,150)).filter(n=>nameKey(n).length>1).slice(0,3);if(other.length)hint.other=other;
    db.prepare('UPDATE works SET hint=?,due=?,deep=0,tries=0 WHERE profile=? AND kind=? AND id=?').run(JSON.stringify(hint),other.length?0:row.due,profile,kind,row.id);return other.length>0;
  }
  /** How far it has come, cheap enough to ask at every search. */
  const GAPS=`state IN('sure','likely','fixed') AND at>0 AND (length(ifnull(json_extract(data,'$.plot'),''))<16 OR ifnull(json_array_length(data,'$.sources'),0)=0)`;
  /** What is still empty, and how much of that is being looked for now. */
  function gaps(){
    const r=db.prepare(`SELECT count(*) total,sum(state IN('none','weak')) unknown,sum(at>0 AND length(ifnull(json_extract(data,'$.plot'),''))<16) story,sum(at>0 AND ifnull(json_array_length(data,'$.sources'),0)=0) rating,sum(due<=${Math.floor(clock())}) waiting FROM works`).get();
    return Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v||0]));
  }
  /** Looks again for everything that is empty, once a day at most for each title. */
  function fill(){told=null;resting=0;failures=0;const n=db.prepare(`UPDATE works SET due=0,tries=0 WHERE at<? AND (state IN('none','weak') OR ${GAPS} AND state<>'fixed')`).run(Math.floor(clock()-DAY)).changes;queue=[];start();return n;}
  /** What came to the library since then: how many, and the most interesting ones. */
  function arrived(since){
    const n=k=>db.prepare('SELECT count(*) n FROM works WHERE seen>? AND kind=?').get(since,k).n;
    const rows=db.prepare(`SELECT profile,kind,id,json_extract(data,'$.title') title,json_extract(data,'$.year') year,json_extract(data,'$.minutes') minutes,json_extract(data,'$.plot') plot,json_extract(data,'$.cast[0]') cast,json_extract(data,'$.sources[0].rating') rating,ifnull(json_extract(data,'$.sources[0].votes'),0) votes FROM works WHERE seen>? ORDER BY (ifnull(rating,0)*min(votes,3000)) DESC,seen DESC LIMIT 60`).all(since),names=new Set();
    return {movies:n('movie'),series:n('series'),rows:rows.filter(r=>{const k=r.kind+nameKey(r.title||r.id);return !names.has(k)&&names.add(k);}).slice(0,10)};
  }
  const tally=db.prepare('SELECT (SELECT count(*) FROM works) total,(SELECT count(*) FROM works WHERE at>0) checked'),progress=()=>({...tally.get()});
  function status(){
    // It reads every title, so while it is asked often it answers from memory most of the time.
    const now=clock(),wall=performance.now();if(!told||wall-told.wall>told.took*30||now<told.now){const t=count();told={t,wall,now,took:performance.now()-wall};}
    const left=db.prepare('SELECT count(*) n FROM works WHERE due<=?').get(Math.floor(now)).n,{total,checked}=progress();
    return {...told.t,total,checked,left,current:running?current:'',active:running,paused,nextIn:Math.max(0,(db.prepare('SELECT min(due) d FROM works').get().d??Infinity)-now),offline:resting>now,key:Boolean(sources.usable?.()),limits:{...sources.limits?.(),provider:calls.limit}};
  }
  function count(){
    const t=db.prepare(`SELECT count(*) total,sum(at>0) checked,sum(at>0 AND deep=0 AND due<=${Math.floor(clock())}) again,sum(deep) slow,sum(json_array_length(data,'$.sources')>0) rated,sum(state='sure' OR state='fixed') sure,sum(state='likely') likely,sum(state='weak') weak,sum(state='none') missing,sum(length(json_extract(data,'$.plot'))>=16) story,sum(json_array_length(data,'$.cast')>0) cast,sum(tmdb<>'') tmdb,sum(imdb<>'') imdb FROM works`).get();
    return Object.fromEntries(Object.entries(t).map(([k,v])=>[k,v||0]));
  }
  /** Works a person can pick from when the shown one is wrong. */
  async function options(profile,kind,id,query=''){
    const row=one.get(profile,kind,String(id));if(!row)return [];
    const parts=titleParts(query||row.name,kind),lang=arabic(parts.title)?'ar':'en',rows=[];
    const tries=[...parts.variants.map(v=>()=>sources.tmdbSearch(v.title,kind,lang)),...parts.variants.map(v=>()=>sources.cinemetaSearch(v.title,kind)),()=>sources.named(parts.title,kind),...(lang==='ar'?[()=>sources.elcinemaSearch(parts.title)]:[])];
    const answers=await Promise.allSettled(tries.map(f=>f()));
    if(answers.every(a=>a.status==='rejected'))throw Error('تعذر الاتصال بمصادر البيانات');
    for(const a of answers)if(a.status==='fulfilled')rows.push(...a.value);
    const seen=new Set();return rows.filter(w=>{const k=nameKey(w.names[0]||'')+w.year;if(seen.has(k))return false;seen.add(k);return true;}).slice(0,24).map(w=>({title:w.names[0],year:w.year,poster:w.poster||'',imdb:w.imdb||'',tmdb:w.tmdb||'',wikidata:w.wikidata||'',elcinema:w.elcinema||''}));
  }
  /** pick: {imdb|tmdb|elcinema}, 'nothing' (hide wrong data) or 'auto' (decide again). */
  async function fix(profile,kind,id,pick){
    const row=one.get(profile,kind,String(id));if(!row)throw Error('العمل غير موجود في المكتبة');
    await flying.get(keyOf(row));
    if(pick==='auto'){db.prepare("UPDATE works SET state='',due=0,deep=0,at=0,tries=0,imdb='',tmdb='',data='{}' WHERE profile=? AND kind=? AND id=?").run(profile,kind,row.id);known.get(profile+'|'+kind)?.map.delete(row.id);return now(profile,kind,id,12000);}
    if(pick==='nothing'){await finish({...row,hint:'{}'},'fixed',null,{plot:'',genre:'',cast:[],year:''},null);return get(profile,kind,id);}
    const imdb=/^tt\d{5,12}$/.test(pick?.imdb||'')?pick.imdb:'',tmdb=/^[1-9]\d{0,9}$/.test(pick?.tmdb||'')?String(pick.tmdb):'',elcinema=/^\d{1,12}$/.test(pick?.elcinema||'')?String(pick.elcinema):'';
    if(!imdb&&!tmdb&&!elcinema)throw Error('اختيار غير صالح');
    const base={imdb,tmdb,elcinema,names:[clean(pick.title,200)],year:String(pick.year||'').match(/(?:19|20)\d{2}/)?.[0]||'',type:kind},work=await full(base,kind,arabic(row.name)?'ar':'en',true);
    await finish(row,'fixed',{...work,elcinema:work.elcinema||elcinema},null,null);return get(profile,kind,id);
  }
  return {gaps,fill,arrived,seed,keepProfiles,start,hurry,get,now,scores,facts,people,credits,hard,suggest,status,progress,options,fix,
    pause(value){paused=value;if(!value)start();},recheck(){told=null;resting=0;failures=0;db.prepare("UPDATE works SET due=0,tries=0 WHERE state IN('weak','none','')").run();queue=[];start();},
    async close(){closed=true;clearTimeout(timer);await Promise.allSettled([...flying.values()].map(job=>Promise.race([job,new Promise(ok=>setTimeout(ok,1500))])));db.close();}};
}
