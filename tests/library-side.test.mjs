import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFilters,filterQuery,anyFilter,rankFacet,toggleValue,namer,sideFilters,healthStrip,emptyFilters} from '../public/shared/library-side.js';
const e=v=>String(v??'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),text=(ar,en)=>en,number=String;
test('saved filters come back clean, and an empty set asks for nothing',()=>{
  assert.deepEqual(readFilters({rating:'8',quality:['2160','9'],lang:['ar','<b>'],country:['EG','egypt'],from:'1990',to:'later',missing:['story','x']}),{rating:8,quality:['2160'],from:'1990',to:'',lang:['ar'],country:['EG'],missing:['story']});
  assert.deepEqual(readFilters(undefined),emptyFilters());assert.equal(anyFilter({}),false);
  assert.deepEqual(filterQuery({rating:7,lang:['ar','en']}),{rating:7,lang:'ar,en'});assert.deepEqual(toggleValue(['a'],'a'),[]);
});
test('a long list is shortened without losing what is chosen, and unknown comes last',()=>{
  const counts={a:9,b:8,c:7,d:1,unknown:50};
  assert.deepEqual(rankFacet(counts,['d','z'],false,2),{shown:['a','b','d','z','unknown'],more:1});
  assert.equal(rankFacet(counts,[],true,2).more,0);
});
test('the side panel and the health strip escape what they show',()=>{
  const html=sideFilters({type:'movie',filters:emptyFilters(),facets:{type:{all:2,movie:2},lang:{ar:2},quality:{0:1}},escape:e,text,number,name:namer('en'),typeLabel:()=>'<i>'});
  assert.match(html,/data-facet="lang" data-value="ar" aria-pressed="false"><span>Arabic/);assert.doesNotMatch(html,/<i>/);
  assert.equal(healthStrip({works:0},{escape:e,text,number}),'');assert.match(healthStrip({works:3,story:2,rating:3,poster:0,indexed:.999},{escape:e,text,number}),/66%[\s\S]*100%[\s\S]*0%[\s\S]*99%/);
});
