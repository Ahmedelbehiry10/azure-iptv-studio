import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcile} from '../public/shared/follow.js';
test('first snapshot is quiet and episode number survives provider ID churn',()=>{
 const a=reconcile(null,{1:[{id:1,episode_num:1}]});
 assert.equal(a.added.length,0);
 const b=reconcile(a.record,{1:[{id:2,episode_num:1},{id:3,episode_num:2}],2:[{id:4,episode_num:1}]});
 assert.deepEqual(b.added.map(x=>x.id),['3','4']);
 assert.deepEqual(b.newSeasons,['2']);
 const c=reconcile(b.record,{2:[{id:4,episode_num:1}]});
 assert.equal(reconcile(c.record,{1:[{id:1,episode_num:1}]}).added.length,0);
 assert.throws(()=>reconcile(c.record,{}));
});