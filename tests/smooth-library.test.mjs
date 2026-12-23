import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createCatalogIndex} from '../desktop/catalog-index.mjs';
import {eased} from '../desktop/breathe.mjs';
import {voiceLine} from '../desktop/voice-line.mjs';
import {spellings,spellingsEased} from '../public/shared/person-names.js';
const {backendLink}=createRequire(import.meta.url)('../desktop/backend-link.cjs');

function pair(api){
  let a,b;const over=v=>structuredClone(v);
  a=backendLink(m=>{const c=over(m);queueMicrotask(()=>b.receive(c));},{});
  b=backendLink(m=>{const c=over(m);queueMicrotask(()=>a.receive(c));},api);
  return {a,b};
}
test('the window reaches the library process: values, reasons, callbacks and stop signals',async()=>{
  const {a}=pair({deep:{add:(x,y)=>x+y},fail(){throw Object.assign(Error('لا'),{reason:'limit',status:429});},
    connect:async(open,{other})=>[await open('https://x'),other],wait:(_n,signal)=>new Promise((_,no)=>signal.addEventListener('abort',()=>no(Error('stopped')))),hold:({signal})=>new Promise(ok=>signal.addEventListener('abort',()=>ok('held')))});
  assert.equal(await a.remote.deep.add(2,3),5);
  await assert.rejects(a.remote.fail(),e=>e.message==='لا'&&e.reason==='limit'&&e.status===429);
  assert.deepEqual(await a.remote.connect(async u=>u+'/ok',{other:true}),['https://x/ok',true]);
  const stop=new AbortController(),job=a.remote.wait(1,stop.signal);setTimeout(()=>stop.abort(),5);await assert.rejects(job,/stopped/);
  const two=new AbortController(),held=a.remote.hold({signal:two.signal});setTimeout(()=>two.abort(),5);assert.equal(await held,'held');
  await assert.rejects(a.remote.constructor(),/Unknown/);await assert.rejects(a.remote.deep.toString(),/Unknown/);
  const never=a.remote.wait(1,new AbortController().signal);a.lose(Error('gone'));await assert.rejects(never,/gone/);await assert.rejects(a.remote.deep.add(1,1),/gone/);
});
test('a refreshed list takes the place of the old one at once and is readable all the while',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'azure-slot-'));
  try{
    const index=await createCatalogIndex(dir),rows=(n,word)=>Array.from({length:n},(_,i)=>({id:String(i+1),name:word+' '+i,rating:String(i%10)}));
    index.replace('p','movie',rows(900,'Old'));
    for(const word of ['New','Newer']){
      const before=index.page('p','movie',{limit:1}).items[0].name;let turns=0,done=false;
      const work=index.refresh('p','movie',rows(1200,word)).then(n=>{done=true;return n;});
      while(!done){const page=index.page('p','movie',{limit:1});if(!done)assert.ok(page.items[0].name===before&&[900,1200].includes(page.total)||page.items[0].name===word+' 0');turns++;await new Promise(setImmediate);}
      assert.equal(await work,1200);assert.ok(turns>3);
      const page=index.page('p','movie',{limit:2,query:word});assert.equal(page.total,1200);assert.equal(page.items[0].name,word+' 0');assert.equal(index.snapshot('p','movie').count,1200);
    }
    assert.equal(index.rate('p','movie',()=>[['5',9.9]]),1);assert.equal(index.page('p','movie',{sort:'rating',limit:1}).items[0].id,'5');
    index.forget('p');assert.equal(index.page('p','movie').total,0);index.close();
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('long work gives way to others and loses nothing',async()=>{
  let others=0,on=true;(function turn(){others++;if(on)setImmediate(turn);})();
  let sum=0;await eased(Array.from({length:300},(_,i)=>i),i=>{sum+=i;const t=performance.now();while(performance.now()-t<.2);});on=false;
  assert.equal(sum,44850);assert.ok(others>3);
  const names=['Adel Emam','عادل إمام','Adel Imam','Tom Hanks',...Array.from({length:900},(_,i)=>'Someone '+i)];
  assert.deepEqual([...await spellingsEased(['عادل امام'],names,async()=>{})],[...spellings(['عادل امام'],names)]);
});
test('a conversation runs beside the window and reports its length to the library',async()=>{
  const told=[],seen=[];let emit;
  const line=voiceLine({prepare:async a=>({key:'k',model:'m',rules:a.now}),ended:async(...a)=>{told.push(a);}},{session:o=>{emit=o.emit;return {o};},reader:{speak(){},close(){}}});
  const {o}=await line.start({now:'x'},e=>seen.push(e));assert.equal(o.model,'m');assert.equal(o.rules,'x');
  emit({type:'ready'});emit({type:'tool',id:'1',name:'find',args:{}});emit({type:'closed',reason:'ended',used:{heard:1,said:2}});
  assert.equal(seen.length,3);assert.ok('step' in seen[1]);assert.deepEqual(told,[[{heard:1,said:2},'ended',true]]);
});
test('a newer typed search takes the place of an older one, other searches go on',async()=>{
  const {storySearch}=await import('../desktop/story-search.mjs'),dir=await mkdtemp(join(tmpdir(),'azure-typed-'));
  const list=Array.from({length:3000},(_,i)=>({id:String(i+1),name:'Film '+i,genre:'Comedy',plot:'A long story about funny friends who travel together, number '+i+'. '+'word '.repeat(60)}));
  const works=storySearch({file:join(dir,'s.sqlite'),profiles:()=>[{id:'p'}],catalog:async(_p,kind)=>kind==='movie'?list:[],model:{encode:async t=>t.map(()=>new Float32Array(8).fill(.3)),close:async()=>{}}});
  try{
    await works.warm();
    const first=works.search('funny friends',undefined,{typed:true}),other=works.search('friends who travel'),last=works.search('funny friends travel',undefined,{typed:true});
    await assert.rejects(first,e=>e.status===409);assert.ok((await other).rows.length);assert.ok((await last).rows.length);
    assert.ok((await works.nearness('funny friends')).size>1000);
  }finally{await works.close();await rm(dir,{recursive:true,force:true});}
});
