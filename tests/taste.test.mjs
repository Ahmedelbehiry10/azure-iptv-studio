import test from 'node:test';
import assert from 'node:assert/strict';
import {tasteOf,matchTaste,diverse} from '../public/shared/taste.js';
import {browseWorks,clearUnified} from '../desktop/unified-catalog.mjs';
test('personal picks ignore accidental starts and bridge Arabic and English across sources',()=>{
 const {weights,examples}=tasteOf([
  {item:{name:'short',genre:'Drama'},state:{position:1,duration:100}},
  {item:{name:'film',genre:'كوميديا'},state:{position:90,duration:100}},
  {item:{name:'show',genre:'أكشن'},favorite:true}]);
 assert.equal(weights.has('drama'),false);
 const m=matchTaste([{genre:'Action'},{genre:'Action, Comedy'}],weights);
 assert.equal(m.score,9);
 assert.equal(examples.get(m.genre).name,'show');
 assert.equal(examples.get('comedy').name,'film');
});
test('keep less common matches visible without dropping the best',()=>{
 const picks=diverse([5,4,3,2,1].map(rank=>({rank,genre:rank===1?'crime':'action'})),4);
 assert.deepEqual(picks.map(x=>x.rank),[5,4,3,1]);
});
test('personal ranking includes the final source page',async()=>{
 clearUnified();
 const data=await browseWorks([{id:'fixture62',name:'test',kind:'xtream'}],new URLSearchParams('type=movie&taste=2:action&taste=5:comedy&limit=1&collapse=0'),async()=>Array.from({length:110},(_,i)=>({id:String(i+1),name:'Movie '+i,genre:i===109?'كوميديا':'Action'})));
 assert.equal(data.total,110);
 assert.equal(data.groups[0].sources[0].id,'110');
 clearUnified();
});