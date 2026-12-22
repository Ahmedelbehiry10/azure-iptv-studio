import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {titleArt} from '../desktop/title-art.mjs';

test('only pictures that exist are offered, asked by number alone, and remembered',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'title-art-')),file=join(dir,'a.json'),asked=[];let now=1000;
  const fetchImpl=async(url,o)=>{asked.push([url,o.method]);return {ok:!url.includes('/logo/'),status:url.includes('/logo/')?404:200};};
  try{
    const art=titleArt({fetchImpl,file,clock:()=>now}),[a,b]=await Promise.all([art.find('tt1440129'),art.find('tt1440129')]);
    assert.deepEqual(a,b);assert.equal(asked.length,3);assert.ok(asked.every(([u,m])=>m==='HEAD'&&/^https:\/\/images\.metahub\.space\/[a-z]+\/[a-z]+\/tt1440129\/img$/.test(u)));
    assert.ok(a.wide&&a.clip&&a.poster&&!a.logo);
    assert.deepEqual(await titleArt({fetchImpl,file,clock:()=>now}).find('tt1440129'),a);assert.equal(asked.length,3);
    now+=5*86400000;await art.find('tt1440129');assert.equal(asked.length,6);
    for(const bad of ['','none','tt1','../x',null])assert.deepEqual(await art.find(bad),{});assert.equal(asked.length,6);
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('a source that does not answer is asked again',async()=>{
  let down=true,n=0;const art=titleArt({fetchImpl:async()=>{n++;if(down)throw Error('offline');return {ok:true,status:200};}});
  assert.deepEqual(await art.find('tt0172495'),{});down=false;assert.ok((await art.find('tt0172495')).logo);assert.equal(n,6);
});
