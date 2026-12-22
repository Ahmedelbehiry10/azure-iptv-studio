import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {catalogRatings,weigh} from '../desktop/catalog-ratings.mjs';
import {createCatalogIndex} from '../desktop/catalog-index.mjs';
test('few votes do not beat many, and unrated titles come last',()=>{
 const big=weigh([{name:'IMDb',rating:9,votes:1e6}]),tiny=weigh([{name:'IMDb',rating:10,votes:5}]);
 assert.ok(big>tiny);assert.equal(weigh([]),0);assert.ok(weigh([],8)>0);assert.equal(weigh([],87),0);
});
test('"highest rated" uses the ratings the app gathered, not only the provider value',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'azure-rank-'));let ratings,index;
 try{
  const rows=[{id:'1',name:'Plain',rating:'',year:'2020'},{id:'2',name:'Gathered',rating:'',year:'2021'},{id:'3',name:'Provider Only',rating:'7',year:'2022'},{id:'4',name:'Five Voters',rating:'',year:'2023'}];
  const known={Gathered:[{name:'IMDb',rating:9.1,votes:900000}],'Five Voters':[{name:'IMDb',rating:10,votes:5}]};
  ratings=catalogRatings({file:path.join(dir,'r.sqlite'),identity:{resolve:async()=>null},byId:async()=>null,fetchImpl:async()=>{throw Error('offline');},lookup:async a=>({sources:known[a.title]||[]})});
  ratings.seed('p','movie',rows);
  for(const row of rows)await ratings.score({title:row.name,type:'movie',year:row.year});
  index=await createCatalogIndex(dir);index.replace('p','movie',rows);
  assert.equal(index.page('p','movie',{sort:'rating'}).items[0].name,'Provider Only','before: only the provider value counts');
  index.rate('p','movie',items=>ratings.rank('p','movie',items));
  assert.deepEqual(index.page('p','movie',{sort:'rating'}).items.map(x=>x.name),['Gathered','Provider Only','Five Voters','Plain']);
  assert.equal(index.rate('p','movie',items=>ratings.rank('p','movie',items)),0,'nothing to rewrite the second time');
 }finally{ratings?.close();index?.close();await rm(dir,{recursive:true,force:true});}
});
