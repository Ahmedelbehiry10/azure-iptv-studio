import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeScores,bestStory} from '../public/shared/content-quality.js';
import {groupUnifiedResults,sanitizeUnifiedItem} from '../public/shared/unified-library.js';
const row=(id,data={})=>({type:'movie',name:'Echo',year:'2020',profile:'p',id,...data});
test('unify translated titles and retain distinct source identifiers',()=>{
 const rows=[row('1',{imdb:'tt1234567'}),row('2',{name:'صدى',imdb:'tt1234567',tmdb:'42'}),row('3',{name:'Eco',tmdb:'42'})];
 const groups=groupUnifiedResults(rows);
 assert.equal(groups.length,1);
 assert.equal(groups[0].sources.length,3);
 assert.equal(groupUnifiedResults(rows,{collapse:false}).length,3);
});
test('conflicting identities and ambiguous remakes stay separate',()=>{
 const rows=[row('1',{imdb:'tt1234567'}),row('2',{imdb:'tt1234568'}),row('3'),row('4',{year:'1990'})];
 assert.equal(groupUnifiedResults(rows).length,4);
 assert.equal(groupUnifiedResults(rows.reverse()).length,4);
});
test('safe numeric identifiers only',()=>{
 const r=sanitizeUnifiedItem(row('1',{imdb_id:'tt1234567',tmdb:'42?token=abc'}),{id:'p'},'movie');
 assert.equal(r.imdb,'tt1234567');assert.equal(r.tmdb,undefined);
});
test('a bad first score cannot suppress a valid source',()=>{
 assert.deepEqual(mergeScores([{name:'IMDb',rating:null}],[{name:'IMDb',rating:'7,2'},{name:'Internet Movie Database',rating:8}]),[{name:'IMDb',rating:7.2}]);
});
test('prefer full story in selected language and retain credit',()=>{
 const rows=[{plot:'قصة'},{plot:'قصة أطول',credit:'A'},{plot:'A much longer plot in English'}];
 assert.equal(bestStory(rows,'ar').credit,'A');
 assert.equal(bestStory(rows,'en').plot,rows[2].plot);
 assert.equal(bestStory([{plot:'N/A'}],'ar').plot,undefined);
});
import {catalogRatings} from '../desktop/catalog-ratings.mjs';
test('title aliases resolve uniquely and refreshing a profile drops stale aliases',async t=>{
 const db=catalogRatings({file:':memory:',identity:{resolve:async()=>null},lookup:async()=>({}),byId:async id=>({sources:[{name:'IMDb',rating:id==='tt1234567'?7:9}]})});
 t.after(()=>db.close());
 const a=row('1',{imdb:'tt1234567'}),b=row('2',{imdb:'tt1234568'});
 const q={title:'Echo',year:'2020',type:'movie'};
 db.seed('p','movie',[a,b]);
 assert.deepEqual(await db.score(q),[]);
 db.seed('p','movie',[b]);
 assert.equal((await db.score(q))[0].rating,9);
 db.seed('p','movie',[a]);
 assert.equal((await db.score(q))[0].rating,7);
});