import test from 'node:test';
import assert from 'node:assert/strict';
import {latestAdditions,suggestions,seasonCounts} from '../public/shared/home-discovery.js';
test('provider additions ignore unknown and future dates across both time units',()=>{
 const lists={movie:[{id:1,added:'1700000000'},{id:2,added:'none'},{id:3,added:'2024-10-12'},{id:4,added:'2099-01-01'}],series:[{id:5,added:'1700000001000'}]};
 assert.deepEqual(latestAdditions(lists,new Set(['movie:3']),12,Date.parse('2026-01-01')).map(x=>x.item.id),[5,1]);
});
test('hero respects hidden setting, keeps resume first and skips ongoing work',()=>{
 const first={type:'movie',item:{id:1,name:'A'}},lists={movie:[first.item,{id:2,name:'B'}],series:[{id:3,name:'C'}]};
 assert.deepEqual(suggestions(null,lists,new Set()),[]);
 assert.deepEqual(suggestions(first,lists,new Set(['movie:2'])).map(x=>x.item.id),[1,3]);
});
test('season tally counts only completed episodes',()=>{
 assert.deepEqual(seasonCounts([{id:1},{id:2}],id=>id===2),{done:1,total:2});
});