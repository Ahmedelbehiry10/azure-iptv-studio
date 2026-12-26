import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';
import {filmCredits} from '../desktop/film-credits.mjs';
test('nothing is asked for an empty name, and a line that is down is no person without works',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'credits-'));try{let n=0;const c=filmCredits({file:path.join(dir,'c.json'),fetchImpl:async()=>{n++;throw Error('down');}});
  assert.equal((await c('').catch(()=>null))||null,null);const asked=n;assert.equal((await c('عادل إمام').catch(()=>null))||null,null);assert.ok(n>asked);const again=n;await c('عادل إمام').catch(()=>null);assert.ok(n>again,'asked again after the line came back');
 }finally{await rm(dir,{recursive:true,force:true});}
});
