import test from 'node:test';
import assert from 'node:assert/strict';
import {coverage,fillQueue} from '../public/shared/library-quality.js';
test('partial records count once and an empty library has no percentage',()=>{
 assert.deepEqual(coverage(3,[{missing:['تقييم','صورة']},{missing:['تقييم']}]).map(m=>m.percent),[33,66,33,100]);
 assert.equal(coverage(0,[])[0].percent,null);
});
const job=()=>({done:0,changed:0,errors:0,rows:[{missing:['تقييم']},{missing:['تقييم','صورة']}]});
const noop=()=>{};
test('queue tolerates individual network errors and preserves unsatisfied fields',async()=>{
 const j=job();
 await fillQueue(j,async row=>{if(row===j.rows[0])throw Error();return {rating:7};},noop,noop,noop);
 assert.deepEqual([j.changed,j.errors,j.done,j.running],[1,1,2,false]);
 assert.deepEqual(j.rows[1].missing,['صورة']);
});
test('cancel during request and full storage never mark work complete',async()=>{
 for(const cancel of [true,false]){
 const j=job();
 await fillQueue(j,async()=>{j.stop=cancel;return {rating:8};},()=>{throw Error();},noop,noop);
 assert.equal(j.changed,0);assert.equal(j.done,0);assert.equal(!!j.storageError,!cancel);
 }
});