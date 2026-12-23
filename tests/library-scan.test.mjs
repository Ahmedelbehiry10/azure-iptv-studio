import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {titleParts,chooseWork,mended} from '../desktop/title-match.mjs';
import {posterMatch} from '../desktop/poster-match.mjs';
import {indexReport} from '../public/shared/index-report.js';
import {titleSources,lane,SourceDown,workPage,searchPage} from '../desktop/title-sources.mjs';
import {libraryScan} from '../desktop/library-scan.mjs';
import {storySearch} from '../desktop/story-search.mjs';

test('subscription marks are removed and a trailing year is read both ways',()=>{
  for(const [raw,title] of [['[D] Ramy','Ramy'],['Alien Covenant[SD]','Alien Covenant'],['HD محارب','محارب'],['E.T. the Extra-Terrestrial FR','E.T. the Extra-Terrestrial'],['(AC) حجر جهنم','حجر جهنم'],['فيلم الرسالة','الرسالة'],['AR - The Crown','The Crown'],['راجعين ياهوا FHD H265','راجعين ياهوا'],['SEE','SEE'],['1917','1917'],['[REC]','[REC]']])assert.equal(titleParts(raw,/Ramy|محارب|جهنم/.test(raw)?'series':'movie').title,title,raw);
  assert.deepEqual(titleParts('Mithya (2022)').variants,[{title:'Mithya',year:'2022'}]);
  assert.deepEqual(titleParts('Brazil 1985').variants,[{title:'Brazil 1985',year:''},{title:'Brazil',year:'1985'}]);
  assert.equal(titleParts('Blade Runner 2049').variants.length,1,'a future year is part of the name');
});
const film=(key,name,more={})=>({key,tmdb:key,names:[name],year:'',votes:0,...more});
test('a name alone does not decide between works; length, year and cast do',()=>{
  const works=[film('1','Sabrina',{year:'1954',minutes:113,votes:1200,cast:['Audrey Hepburn','Humphrey Bogart']}),film('2','Sabrina',{year:'1995',minutes:127,votes:900,cast:['Harrison Ford','Julia Ormond']})];
  const ask=more=>chooseWork({...titleParts('Sabrina'),type:'movie',...more},works);
  assert.equal(ask({}).state,'weak');
  assert.deepEqual([ask({minutes:127}).state,ask({minutes:127}).work.key],['sure','2']);
  assert.equal(ask({cast:['Audrey Hepburn','Humphrey Bogart']}).work.key,'1');
  assert.equal(chooseWork({...titleParts('Sabrina (1995)'),type:'movie'},works).work.key,'2');
  assert.equal(chooseWork({...titleParts('Sabrina (2018)'),type:'movie'},works).state,'none','another year is another film');
  assert.notEqual(chooseWork({...titleParts('The Squad House'),type:'movie',minutes:45},[film('9','The Squad House',{minutes:120,votes:9000})]).state,'sure','a very different length is not confirmed');
});
test('a lane speeds up while answers arrive and slows down after a refusal',async()=>{
  const run=lane({max:6,start:2});await Promise.all(Array.from({length:40},()=>run(async()=>1)));assert.equal(run.limit,6);
  await assert.rejects(run(async()=>{throw new SourceDown('busy');}));assert.equal(run.limit,3);
});
test('an elCinema page gives year, length, people, score and story',()=>{
  const html=`<h1><span class="left notranslate" dir="rtl">كيف الحال</span><span class="left"> (2006) </span><span class= "right" dir="ltr">Keif Al-Hal</span></h1>
   <a title="التقييم : 4.8 - عدد 35 صوت"></a><ul><li><a href="/index/work/category/1">فيلم</a></li><li>97 دقيقة</li></ul><p>يحكي الفيلم عن حياة أسرة سعودية<a href='#' id='read-more'>...اقرأ المزيد</a><span class='hide'> بين جيلين.</span></p>
   <ul><li>ﺇﺧﺮاﺝ:</li><li><a href="/person/1/">إيزادور مسلم</a></li></ul><ul><li>طاقم العمل:</li><li><a href="/person/2/">ميس حمدان</a></li></ul><hr class="split"/><a href="/person/9/">غريب</a>`;
  const w=workPage(html,'7');assert.deepEqual([w.type,w.year,w.minutes,w.cast,w.director,w.sources[0].rating,w.sources[0].votes],['movie','2006',97,['ميس حمدان'],['إيزادور مسلم'],4.8,35]);
  assert.equal(w.plot,'يحكي الفيلم عن حياة أسرة سعودية بين جيلين.');assert.deepEqual(w.names,['كيف الحال','Keif Al-Hal']);assert.equal(workPage('<title>404</title>','7'),null);
  assert.deepEqual(searchPage('<li><a href="/work/5/">إبراهيم الأبيض</a></li>')[0].elcinema,'5');
});

const reply=value=>({ok:value!==null,status:value===null?404:200,headers:new Headers(),json:async()=>value,text:async()=>'',body:{cancel:async()=>{}}});
/** A small TMDb; every other site knows nothing. */
function world(films,state={}){
  const calls=[];
  return {calls,fetchImpl:async(url)=>{
    calls.push(url);if(state.offline)throw Error('offline');const u=new URL(url);
    if(u.host!=='api.themoviedb.org')return reply(u.host.includes('wikidata')?{results:{bindings:[]}}:{metas:[]});
    const row=f=>({id:f.id,title:f.title,release_date:f.year+'-01-01',vote_count:f.votes??100,vote_average:f.rating??7});
    if(u.pathname.includes('/search/'))return reply({results:films.filter(f=>f.title.toLowerCase()===u.searchParams.get('query').toLowerCase()).map(row)});
    const f=films.find(x=>String(x.id)===u.pathname.split('/').pop());
    return reply(f?{...row(f),runtime:f.minutes,original_language:'en',origin_country:['US'],overview:f.plot||'A story long enough to keep.',external_ids:{imdb_id:f.imdb},credits:{cast:(f.cast||[]).map(name=>({name})),crew:[]}}:null);
  }};
}
const wait=async(check,ms=6000)=>{const end=Date.now()+ms;while(!check()){if(Date.now()>end)throw Error('timed out');await new Promise(ok=>setTimeout(ok,15));}};
async function folder(t){const dir=await mkdtemp(join(tmpdir(),'azure-scan-'));t.after(()=>rm(dir,{recursive:true,force:true,maxRetries:4}));return dir;}
const FILMS=[{id:1,title:'Sabrina',year:1954,minutes:113,imdb:'tt0047437',cast:['Audrey Hepburn']},{id:2,title:'Sabrina',year:1995,minutes:127,imdb:'tt0114319',cast:['Harrison Ford']},{id:3,title:'Kidnap',year:2017,minutes:95,imdb:'tt1458169'}];

test('one pass fills story, cast and rating, uses the file length, and survives a restart',async t=>{
  const dir=await folder(t),net=world(FILMS),results=[];let asked=0;
  const make=()=>libraryScan({file:join(dir,'w.sqlite'),sources:titleSources({fetchImpl:net.fetchImpl,token:()=>'token',wait:1}),imdbScore:id=>id==='tt0114319'?{rating:6.3,votes:50000}:null,
    provider:async row=>{asked++;return {info:row.id==='a'?{duration_secs:127*60}:{duration_secs:95*60,plot:'The provider wrote this story itself.'}};},onResult:(w,d)=>results.push([w.id,d.state])});
  let scan=make();await scan.seed('p','movie',[{id:'a',name:'Sabrina [D]'},{id:'b',name:'Kidnap [SD]'},{id:'c',name:'Unheard Of Thing'}]);scan.start();
  await wait(()=>scan.status().checked===3&&!scan.status().slow);
  const a=scan.get('p','movie','a');assert.deepEqual([a.state,a.imdb,a.year,a.cast,a.sources[0]],['sure','tt0114319','1995',['Harrison Ford'],{name:'IMDb',rating:6.3,votes:50000,url:'https://www.imdb.com/title/tt0114319/'}]);
  assert.equal(scan.get('p','movie','b').plot,'The provider wrote this story itself.');assert.equal(scan.get('p','movie','c').state,'none');assert.deepEqual(new Set(results.map(r=>r[0])),new Set(['a','b','c']));
  await scan.close();const before=asked;scan=make();scan.start();await new Promise(ok=>setTimeout(ok,80));assert.equal(asked,before,'finished work is not repeated');
  await scan.seed('p','movie',[{id:'a',name:'Sabrina [D]'},{id:'d',name:'Kidnap'}]);scan.start();await wait(()=>scan.status().checked===2);assert.equal(asked,before+1,'only the new title is looked up');
  assert.equal(scan.get('p','movie','b'),null);await scan.close();
});
test('a lost connection is retried in minutes and never recorded as "no data"',async t=>{
  const dir=await folder(t),state={offline:true},net=world(FILMS,state);let clock=Date.now();
  const scan=libraryScan({file:join(dir,'w.sqlite'),sources:titleSources({fetchImpl:net.fetchImpl,token:()=>'token',wait:1}),clock:()=>clock});
  await scan.seed('p','movie',[{id:'b',name:'Kidnap',year:'2017'}]);assert.equal(await scan.now('p','movie','b'),null);assert.equal(scan.status().checked,0);
  state.offline=false;clock+=3*60000;scan.start();await wait(()=>scan.status().checked===1);assert.equal(scan.get('p','movie','b').state,'sure');await scan.close();
});
test('a person can choose the right work, hide wrong data, or let the app decide again',async t=>{
  const dir=await folder(t),net=world(FILMS),scan=libraryScan({file:join(dir,'w.sqlite'),sources:titleSources({fetchImpl:net.fetchImpl,token:()=>'token',wait:1})});
  await scan.seed('p','movie',[{id:'a',name:'Sabrina'}]);assert.equal((await scan.now('p','movie','a')).state,'weak');
  const options=await scan.options('p','movie','a');assert.deepEqual(options.map(o=>o.year),['1954','1995']);
  const fixed=await scan.fix('p','movie','a',options[0]);assert.deepEqual([fixed.state,fixed.imdb],['fixed','tt0047437']);
  await scan.seed('p','movie',[{id:'a',name:'Sabrina HD renamed'}]);assert.equal(scan.get('p','movie','a').state,'fixed','a choice is kept');
  assert.deepEqual((await scan.fix('p','movie','a','nothing')).sources,[]);await assert.rejects(scan.fix('p','movie','a',{imdb:'x'}));
  await scan.seed('p','movie',[{id:'a',name:'Sabrina'}]);assert.equal((await scan.fix('p','movie','a','auto')).state,'weak');await scan.close();
});
test('the search index takes the answer and drops a story that belonged to another work',async t=>{
  const dir=await folder(t),index=storySearch({file:join(dir,'d.sqlite'),profiles:()=>[{id:'p'}],catalog:async(_,k)=>k==='movie'?[{id:'1',name:'One'},{id:'2',name:'Two',plot:'The list itself carried this story.'}]:[],model:{encode:async rows=>rows.map(()=>[1,0]),close:async()=>{}}});
  await index.warm();index.fill({profile:'p',kind:'movie',id:'1'},{known:true,asked:true,plot:'Lions guard the river at night.',cast:['Mona Zaki']});
  let found=await index.search('Mona Zaki');assert.equal(found.rows[0]?.id,'1');
  index.fill({profile:'p',kind:'movie',id:'1'},{known:false,asked:true,plot:'',cast:[]});index.fill({profile:'p',kind:'movie',id:'2'},{known:false,asked:true,own:true,plot:'',cast:[]});
  found=await index.search('Mona Zaki');assert.equal(found.rows.length,0);
  assert.equal((await index.search('film about the list itself carried this story')).rows[0]?.id,'2');await index.close();
});
test('titles settled before language and country were kept get only those two, without losing anything',async t=>{
  const {DatabaseSync}=await import('node:sqlite');
  const dir=await folder(t),net=world(FILMS),file=join(dir,'w.sqlite');let asked=0;
  const make=()=>libraryScan({file,sources:titleSources({fetchImpl:net.fetchImpl,token:()=>'token',wait:1}),provider:async()=>{asked++;return {info:{duration_secs:95*60}};}});
  let scan=make();await scan.seed('p','movie',[{id:'b',name:'Kidnap [SD]'}]);scan.start();await wait(()=>scan.status().checked===1);await scan.close();
  const db=new DatabaseSync(file);db.exec("UPDATE works SET data=json_set(json_remove(data,'$.lang','$.country'),'$.plot','My own story is kept as it is.');PRAGMA user_version=0");db.close();
  const before=asked;scan=make();assert.equal((await scan.facts('p','movie')).get('b').lang,'');scan.start();
  await wait(()=>scan.get('p','movie','b').lang==='en');const row=scan.get('p','movie','b');
  assert.deepEqual([row.country,row.plot,row.state],[['US'],'My own story is kept as it is.','sure']);assert.equal(asked,before,'the subscription is not asked again');
  assert.deepEqual((await scan.facts('p','movie')).get('b').country,['US']);await scan.close();
  scan=make();assert.ok(scan.status().nextIn>3600000,'it is not due again');await scan.close();
});
test('new titles go before ones that are looked at again, and one failed question does not stop everything',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'scan-order-')),order=[];let down=null,scan;
  const twin=(n,k)=>({key:n+k,tmdb:n+k,names:[n],year:'',votes:9,full:true,cast:[],director:[],credits:[],sources:[]});
  const sources={usable:()=>true,tmdbSearch:async t=>{order.push(t);if(down)throw down;return [twin(t,1),twin(t,2)];},tmdbWork:async()=>null,cinemetaSearch:async()=>[],cinemetaWork:async()=>null,named:async()=>[],elcinemaSearch:async()=>[],elcinemaWork:async()=>null};
  const until=async f=>{for(let i=0;i<300&&!f();i++)await new Promise(r=>setTimeout(r,10));assert.ok(f());};
  try{
    scan=libraryScan({file:join(dir,'a.sqlite'),sources,workers:1});const row=n=>({id:n,name:n});
    await scan.seed('p','movie',['Aaa','Bbb','Ccc'].map(row));scan.start();await until(()=>scan.status().checked===3);
    await scan.seed('p','movie',['Aaa','Bbb','Ccc','Yyy','Zzz'].map(row));order.length=0;scan.recheck();assert.ok(scan.status().again>=1);await until(()=>scan.status().checked===5);
    assert.deepEqual(order.slice(0,2),['Yyy','Zzz']);
    await scan.close();
    // Twenty titles in one question that fails: the others are still looked up at once.
    order.length=0;down=new SourceDown('busy');scan=libraryScan({file:join(dir,'b.sqlite'),sources,workers:1});
    await scan.seed('p','movie',Array.from({length:20},(_,i)=>row('Film '+String.fromCharCode(65+i))));scan.start();await until(()=>order.length>=20);assert.equal(scan.status().offline,false);
  }finally{await scan.close();await rm(dir,{recursive:true,force:true});}
});
test('marks of other languages go, dots become spaces, and one wrong letter with the same length is enough',()=>{
  for(const [raw,title] of [['Only Fools Rush In RU','Only Fools Rush In'],['REC2 SP','REC2'],['Police Story 2 [as]','Police Story 2'],['Beyond The Edge [V]','Beyond The Edge'],['The.Kerala.Story.2.Goes.Beyond','The Kerala Story 2 Goes Beyond'],['S.W.A.T.','S.W.A.T.'],['It','It']])assert.equal(titleParts(raw).title,title);
  const ask=(name,works,more={})=>chooseWork({...titleParts(name),type:'movie',...more},works);
  assert.equal(ask('Django Unchaine [D]',[film('1','Django Unchained',{minutes:165,votes:9000})],{minutes:166}).state,'likely');
  assert.equal(ask('Django Unchaine',[film('1','Django Unchained',{minutes:165,votes:9000})]).state,'weak','the length has to agree');
  assert.notEqual(ask('Star Warrior 2',[film('1','Star Warrior 3',{minutes:100,votes:900})],{minutes:100}).state,'likely','another number is another film');
  assert.equal(ask('The Two Towers',[film('1','The Two Towers',{minutes:179,votes:9000})],{minutes:236}).state,'likely','a longer cut');
  assert.deepEqual(mended('The Bearr'),['The Bear']);assert.deepEqual(mended('الشك'),[]);
});
test('the poster decides between works of one name, and an unclear picture decides nothing',async t=>{
  const picture=seed=>{let x=seed;return Uint8Array.from({length:272},()=>(x=x*48271%2147483647)&255);},a=picture(11),b=picture(9001),pics={'https://l/a':a,'https://t/1':b,'https://t/2':a.map(v=>v*.9),'https://t/3':a,'https://l/flat':new Uint8Array(272)};
  const match=posterMatch({fetchImpl:async url=>({ok:true,headers:new Headers(),arrayBuffer:async()=>pics[url].buffer.slice(0)}),read:async bytes=>bytes}),w=n=>({key:n,poster:'https://t/'+n});
  assert.equal((await match('https://l/a',[w('1'),w('2')])).key,'2');assert.equal(await match('https://l/a',[w('2'),w('3')]),null,'two alike');
  assert.equal(await match('https://l/a',[w('1')]),null);assert.equal(await match('https://l/flat',[w('1')]),null);assert.equal(await match('',[w('1')]),null);
  const dir=await folder(t),net=world(FILMS.slice(0,2)),asked=[];
  const scan=libraryScan({file:join(dir,'w.sqlite'),sources:titleSources({fetchImpl:async(...x)=>{const r=await net.fetchImpl(...x),j=r.json;return {...r,json:async()=>{const d=await j();for(const m of d?.results?.length?d.results:[])m.poster_path='/'+m.id;return d;}};},token:()=>'token',wait:1}),
    provider:async()=>({info:{movie_image:'https://l/a'}}),samePoster:async(logo,works)=>{asked.push(logo,works.length);return works.find(x=>x.tmdb==='2');}});
  await scan.seed('p','movie',[{id:'a',name:'Sabrina'}]);const found=await scan.now('p','movie','a');assert.deepEqual([found.state,found.year],['sure','1995']);assert.deepEqual(asked,['https://l/a',2]);
  assert.equal(scan.status().left,0);await scan.close();
});
test('the indexing says whether it works, waits or has finished',()=>{
  const tools={label:x=>x,number:String},base={total:100,checked:100,left:0,active:0,weak:5,missing:2,key:true};
  assert.deepEqual([indexReport(base,[],tools).state,indexReport(base,[],tools).working],['done',false]);
  const busy=indexReport({...base,left:40,active:3,current:'Sabrina'},[{at:0,left:60},{at:60000,left:40}],tools);
  assert.equal(busy.working,true);assert.match(busy.head,/40/);assert.match(busy.now,/Sabrina.*2/);assert.equal(busy.part,.6);
  assert.equal(indexReport({...base,offline:true},[],tools).state,'waiting');
});
