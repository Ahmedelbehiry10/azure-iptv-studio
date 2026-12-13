import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matchingSources,nextVerifiedSource,sourceKey} from '../public/shared/playback-sources.js';
import {groupUnifiedResults} from '../public/shared/unified-library.js';
import {browseWorks} from '../desktop/unified-catalog.mjs';
import {compileSearch} from '../public/shared/search-plan.js';
const a={name:'Echo',year:'2020',type:'movie',id:'1',profile:'a',imdb:'tt1234567',cast:'عادل إمام'};
const b={...a,profile:'b',imdb:'tt1234568'};
const c={...a,profile:'c',name:'صدى'};
const provider=async p=>[[a,b,c].find(r=>r.profile===p.id)];
const profiles=[a,b,c].map(r=>({id:r.profile,name:r.profile}));
test('library and player separate conflicting IDs on same title and year',()=>{
 assert.equal(groupUnifiedResults([a,b]).length,2);
 assert.deepEqual(matchingSources([b],a).map(r=>r.profile),['a']);
 assert.equal(matchingSources([{...b,imdb:a.imdb,tmdb:'23'}],{...a,tmdb:'24'}).length,1);
});
test('player lookup includes translated sources even before opening unified library',async()=>{
 const result=await browseWorks(profiles,new URLSearchParams({exact:a.name,type:a.type,imdb:a.imdb}),provider);
 const alternatives=matchingSources(result.groups.flatMap(g=>g.sources),a);
 assert.deepEqual(alternatives.map(x=>x.profile),['a','c']);
 assert.equal(alternatives[1].imdb,a.imdb);
 assert.equal(nextVerifiedSource(alternatives,sourceKey(a)).profile,'c');
});
test('unambiguous crosswalk and unknown year do not require identical spellings',()=>{
 const rows=matchingSources([{...c,tmdb:'37'},{...c,profile:'d',year:'',imdb:'',tmdb:'37'}],a);
 assert.equal(rows.length,3);
 assert.equal(rows.at(-1).tentative,false);
});
test('failed probes are never retried as unmeasured fallback',()=>{
 const failed={...c,probe:{ok:false}};
 assert.equal(nextVerifiedSource([a,failed],sourceKey(a)),null);
 assert.equal(nextVerifiedSource([a,failed,{...c,profile:'d',probe:{ok:true}}],sourceKey(a)).profile,'d');
});
test('catalog and unified search agree for actor alias and reject director-only matches',async()=>{
 const data=[a,{...b,id:'2',cast:'حسن الإمام',plot:'إخراج عادل إمام'}];
 for(const q of ['Adel Emam','عادل إمام']){
   const direct=compileSearch(q).search(data,'movie').map(x=>x.row.id);
   const unified=await browseWorks([{id:'test',name:'test'}],new URLSearchParams({type:'movie',q}),async()=>data);
   assert.deepEqual(direct,['1']);
   assert.deepEqual(unified.groups.flatMap(g=>g.sources.map(x=>x.id)),direct);
 }
});