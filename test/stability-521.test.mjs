import test from 'node:test';
import assert from 'node:assert/strict';
import {CatalogMemory} from '../public/shared/catalog-memory.js';
import {compileSearch} from '../public/shared/search-plan.js';
const list=n=>({at:Date.now(),items:Array(n)});
test('disk and network lists share a bounded LRU row budget',()=>{
 const cache=new CatalogMemory(3,9);
 cache.set('a',list(4)).set('b',list(4));cache.get('a');cache.set('c',list(3));
 assert.equal(cache.get('b'),undefined);assert.equal(cache.rows,7);
 cache.set('a',list(2));assert.equal(cache.rows,5);
 cache.set('huge',list(100));assert.equal(cache.size,2);
 cache.set('d',list(1)).set('e',list(1));assert.equal(cache.size,3);
 cache.clear();assert.equal(cache.rows,0);
});
test('catalog with 100000 records preserves stable order for capped and full searches',()=>{
 const rows=Array.from({length:100000},(_,id)=>({id,name:id%59===0?'Moon':'Moon '+id,type:'movie'}));
 const plan=compileSearch('Moon');
 const start=performance.now(),result=plan.search(rows,'movie',70);
 console.log('STABILITY catalog 100000 first 70 ms',Math.round(performance.now()-start));
 const reference=rows.map(row=>({row,...plan.match(row)})).sort((a,b)=>b.score-a.score);
 assert.deepEqual(result,reference.slice(0,70));
 assert.deepEqual(plan.search(rows,'movie').map(r=>r.row.id),reference.map(r=>r.row.id));
 assert.deepEqual(plan.search(rows,'movie',0),[]);
});
test('a late exact match outranks earlier partial matches',()=>{
 const plan=compileSearch('Interstellar');
 const rows=[{name:'Interstellar story'},{name:'Interstellar'}];
 assert.equal(plan.search(rows,'movie',1)[0].row,rows[1]);
});
test('a full tier of exact matches skips unseen rows only for bounded requests',()=>{
 const rows=[{name:'Moon'},{get name(){throw Error('should not be read');}}];
 assert.equal(compileSearch('moon').search(rows,'movie',1)[0].row,rows[0]);
});
