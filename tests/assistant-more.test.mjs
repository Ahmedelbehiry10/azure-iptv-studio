import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {echoFilter} from '../public/shared/echo-filter.js';import {isDue,dayWords,dailyCheck} from '../public/shared/daily-check.js';
import {readStep,callStep,typedRules,spokenRules} from '../desktop/assistant-chat.mjs';import {libraryScan} from '../desktop/library-scan.mjs';import {titleSources} from '../desktop/title-sources.mjs';
const N=1600,noise=(seed,n)=>{let s=seed;return Float32Array.from({length:n},()=>{s=(s*16807)%2147483647;return s/1073741823-1;});};
const smooth=(x,k)=>{let v=0;return x.map(a=>v+=(a-v)*k);},frame=(x,i)=>Int16Array.from(x.subarray(i*N,(i+1)*N),v=>Math.max(-1,Math.min(1,v))*32767),power=f=>Math.sqrt(f.reduce((a,v)=>a+v*v,0)/f.length);
test('the sound of the film is taken out of the microphone, a voice stays, and nothing changes in a quiet room',()=>{
  const film=smooth(noise(7,N*90),.35),echo=new Float32Array(film.length);for(let i=900;i<film.length;i++)echo[i]=.35*film[i-900]+.12*film[Math.max(0,i-2300)];
  const f=echoFilter();let before=0,after=0,n=0;for(let i=0;i<90;i++){f.playing(frame(film,i),i*100);const mic=frame(echo,i);for(const out of f.clean(mic,i*100))if(i>60){before+=power(mic);after+=power(out.pcm);n++;}}
  assert.ok(n>20);assert.ok(after<before*.35,'left '+(after/before).toFixed(2));
  const quiet=echoFilter(),mic=frame(noise(3,N*2),0),same=quiet.clean(mic,0);assert.equal(same.length,1);assert.deepEqual([...same[0].pcm.slice(0,40)],[...mic.slice(0,40)]);
});
test('the day is looked at once, and told in plain words',async()=>{
  const now=Date.UTC(2026,11,24);assert.ok(isDue(undefined,now));assert.ok(!isDue(now-36e5,now));assert.ok(isDue(now-21*36e5,now));assert.ok(isDue(now+9e9,now),'a clock that was wrong');
  const t={text:(ar,en)=>en,number:String};assert.equal(dayWords({fresh:{count:{movies:0,series:0}}},t),'');assert.equal(dayWords({fresh:{count:{movies:3,series:1}},episodes:['A','B','C'],ending:[{name:'Home',days:4}],down:['Old']},t),'New: 3 films and 1 series. New episodes of A and B. Home ends in 4 days. Old does not answer');
  const kept=new Map(),store={getItem:k=>kept.get(k)??null,setItem:(k,v)=>kept.set(k,v)};let ready=false,told=0;const d=dailyCheck({request:async()=>({ready,fresh:{count:{movies:1,series:0},titles:[]},gaps:{}}),store,onNews:()=>{told++;},clock:()=>now});
  await d.check();assert.equal(told,0,'the library is still being read');ready=true;await d.check();await d.check();assert.equal(told,1);assert.ok(d.unread);d.read();assert.ok(!d.unread);
});
test('the assistant works the cards, the playlists and the report with known words only',()=>{
  assert.deepEqual((({tool,move,refs})=>({tool,move,refs}))(callStep('cards',{move:'compare',refs:[1,2,'x',-4]})),{tool:'cards',move:'compare',refs:[1,2]});assert.equal(callStep('cards',{move:'format'}).move,'next');
  const p=readStep({tool:'playlist',list:'delete',text:'العيلة',confirmed:'yes'});assert.deepEqual([p.list,p.confirmed,p.refs],['delete',false,[]]);assert.equal(callStep('playlist',{list:'wipe'}).list,'names');assert.equal(readStep({tool:'news'}).tool,'news');
  assert.match(typedRules(2026,'نور',null,'Leda'),/You are a young woman/);assert.match(spokenRules(2026,{speaker:'Charon'}),/You are a man/);assert.doesNotMatch(typedRules(2026),/You are a (?:young wo)?man/);assert.match(spokenRules(2026,{speaker:'Leda'}),/professional, composed/);
});
test('what came later is news, the first reading is not, and what is empty is looked for again',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'day-'));let now=Date.UTC(2026,11,1);const none=async()=>[],lib=libraryScan({file:join(dir,'l.sqlite'),clock:()=>now,workers:0,sources:{tmdbSearch:none,cinemetaSearch:none,named:none,elcinemaSearch:none},provider:async()=>null});
  try{
    const row=(id,name)=>({id,name});await lib.seed('p','movie',[row('1','Heat'),row('2','Dune')]);assert.equal(lib.arrived(0).movies,0);
    now+=864e5;await lib.seed('p','movie',[row('1','Heat'),row('2','Dune'),row('3','Arrival')]);assert.equal(lib.arrived(now-1).movies,1);assert.equal(lib.arrived(now).movies,0);assert.equal(lib.arrived(now-1).rows[0].id,'3');
    assert.equal(lib.gaps().total,3);lib.fill();
  }finally{await lib.close();await rm(dir,{recursive:true,force:true});}
});
test('the encyclopaedia gives a story only for the film that is meant',async()=>{
  const pages={1:{pageid:1,title:'الناظر (فيلم)',extract:'الناظر هو فيلم كوميدي مصري إنتاج سنة 2000 من إخراج شريف عرفة وبطولة علاء ولي الدين.'},2:{pageid:2,title:'الناظر',extract:'الناظر وظيفة في المدارس.'}};
  const s=titleSources({wait:1,fetchImpl:async()=>new Response(JSON.stringify({query:{pages}}),{headers:{'content-type':'application/json'}})});
  const rows=await s.wikiSearch('الناظر','movie');assert.equal(rows.length,1);assert.deepEqual([rows[0].names[0],rows[0].year],['الناظر','2000']);
  assert.match((await s.wikiStory({titles:['الناظر'],year:'2000',type:'movie'})).plot,/علاء ولي الدين/);assert.equal(await s.wikiStory({titles:['الناظر'],year:'1985',type:'movie'}),null);assert.equal(await s.wikiStory({titles:['الناظر'],year:'2000',type:'series'}),null);
});
