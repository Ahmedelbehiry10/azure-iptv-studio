import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {runBackground,hasWork,plainArgs,FLAG}=createRequire(import.meta.url)('../desktop/background-index.cjs');
const base={total:10,checked:10,slow:0,active:0,nextIn:5e9,meaning:0};
const run=(states,more={})=>new Promise(ok=>{let i=0;const seen=[],paused=[];const job=runBackground({every:1,index:{start:async()=>{},pause:v=>paused.push(v),state:()=>states[Math.min(i++,states.length-1)]},onState:s=>seen.push(s),onDone:()=>ok({seen,paused}),...more});more.job?.(job);});
test('it closes by itself once nothing is left, and not before',async()=>{
  const {seen}=await run([{...base,checked:3,active:4,nextIn:0},{...base,checked:9,slow:2,nextIn:1000},base]);assert.equal(seen.length,3);
  assert.equal(hasWork(base),false);assert.equal(hasWork({...base,nextIn:60000}),true);assert.equal(hasWork({...base,total:0,nextIn:0}),false);
});
test('on battery it waits, then carries on',async()=>{
  let n=0;const {paused,seen}=await run([base],{onBattery:()=>n++<3});assert.deepEqual(paused,[true,false]);assert.equal(seen.filter(s=>s.paused).length,3);
});
test('a search index that stops moving does not keep it open for ever',async()=>{
  let t=0;const {seen}=await run([{...base,meaning:7}],{clock:()=>t+=50000});assert.ok(seen.length>1&&seen.length<6);
});
test('stopping it ends quietly and the flag is not passed on',async()=>{
  let done=false;const job=runBackground({every:1,index:{start:async()=>{},pause(){},state:()=>({...base,nextIn:0})},onDone:()=>{done=true;}});await job.ready;job.stop();await new Promise(ok=>setTimeout(ok,20));assert.equal(done,false);
  assert.deepEqual(plainArgs(['app.exe',FLAG,'--x']),['--x']);
});
