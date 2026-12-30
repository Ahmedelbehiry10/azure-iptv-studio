import test,{after} from 'node:test';import assert from 'node:assert/strict';
const kept=new Map();globalThis.localStorage={getItem:k=>kept.get(k)??null,setItem:(k,v)=>kept.set(k,String(v))};
globalThis.window??=globalThis;globalThis.document??={querySelector:()=>null};
const {net}=await import('../mobile/www/net.js'),{shelf}=await import('../mobile/www/catalog.js').catch(()=>({}));
// The pauses of the board do not hold the process open, so the tests do.
const alive=setInterval(()=>{},1000);after(()=>clearInterval(alive));
test('a page of the internet comes through the shell with its status, in whatever parts it arrives',async()=>{
 const parts=['{"sta','tus":200,"wait":0}\nسل','ام'].map(s=>new TextEncoder().encode(s)),old=globalThis.fetch;let asked='';
 globalThis.fetch=async u=>{asked=u;return new Response(new ReadableStream({start(c){for(const p of parts)c.enqueue(p);c.close();}}));};
 try{const r=await net('https://ar.wikipedia.org/w/api.php?a=1&b=2');assert.equal(r.status,200);assert.equal(await r.text(),'سلام');assert.equal(asked,'net?u='+encodeURIComponent('https://ar.wikipedia.org/w/api.php?a=1&b=2'));
  globalThis.fetch=async()=>new Response('{"status":0,"why":"line"}\n');await assert.rejects(net('https://elcinema.com/'),TypeError);
 }finally{globalThis.fetch=old;}
});
test('Wikipedia is asked again after it said that there were too many questions, and by two at most at once',async()=>{
 const old=globalThis.fetch;let now=0,most=0,n=0;globalThis.fetch=async()=>{most=Math.max(most,++now);await new Promise(ok=>setTimeout(ok,15));now--;return new Response(++n===1?'{"status":429,"wait":1}\n':'{"status":200}\n[]');};
 try{const all=await Promise.all([1,2,3,4,5].map(k=>net('https://en.wikipedia.org/?'+k)));assert.ok(all.every(r=>r.status===200));assert.equal(n,6);assert.equal(most,2);}finally{globalThis.fetch=old;}
});
if(shelf)test('the works of an actor are found by any of their names, and only in their year',()=>{
 const s=shelf('movie',[{i:'1',n:'AR | الفيل الأزرق (2014) FHD'},{i:'2',n:'Inception (2010)'},{i:'3',n:'Inception (1999)'}],[]);
 assert.deepEqual(s.match([{name:'The Blue Elephant',aliases:['الفيل الأزرق'],year:2014},{name:'Inception',year:2010},{name:'Nothing',year:2010}]).map(r=>r.i),['1','2']);
});
test('the third page of the matches is asked only for what is followed, where the line is paid by its size',async()=>{
 const {sportsBoard}=await import('../desktop/sports-board.mjs'),{mkdtemp}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 for(const [books,most] of [['mine',1],['all',40]]){const asked=new Set(),b=sportsBoard({dir:await mkdtemp(join(tmpdir(),'b-')),pause:0,books,fetchImpl:async u=>{const m=/sports\/(.+?)\/scoreboard/.exec(u);if(m){asked.add(m[1]);return Response.json({events:[]});}return new Response('');}});await b.choose({leagues:['eng1'],teams:[]});await b.renew();if(books==='mine')assert.deepEqual([...asked],['soccer/eng.1']);else assert.ok(asked.size>most);}
});
