import {test} from 'node:test';
import assert from 'node:assert/strict';
import {browseWorks,clearUnified} from '../desktop/unified-catalog.mjs';
import {countryCodes,workPage} from '../desktop/title-sources.mjs';
const p=[{id:'fa',kind:'xtream',name:'A'},{id:'fb',kind:'xtream',name:'B'}];
const lists={
  fa:{movie:[{id:'1',name:'Heat 4K',year:'1995',logo:'https://x.test/a.jpg'},{id:'2',name:'عسل اسود',plot:'مصري راجع بلده بعد سنين طويلة'},{id:'3',name:'Nobody Knows This'}],series:[{id:'1',name:'Dark'}],live:[{id:'9',name:'News HD'}]},
  fb:{movie:[{id:'7',name:'الحرارة'}],series:[],live:[]}};
const load=async(profile,type)=>lists[profile.id][type];
const heat={rating:8.3,story:true,lang:'en',country:['US'],year:'1995',genre:'Crime',imdb:'tt0113277',tmdb:'949'};
const facts=async(profile,type)=>new Map(type==='series'?[['1',{rating:8.7,story:true,lang:'de',country:['DE'],year:'2017',genre:'Drama'}]]:profile==='fa'?[['1',heat],['2',{rating:7.5,story:false,lang:'ar',country:['EG'],year:'2010',genre:''}]]:[['7',heat]]);
const ask=(q='')=>browseWorks(p,new URLSearchParams('facets=1&'+q),load,facts);
test('two names of one certain work share one card, with every source',async()=>{
  clearUnified();const d=await ask();
  const g=d.groups.find(g=>g.sources.length===2);assert.deepEqual(g.sources.map(s=>s.profile).sort(),['fa','fb']);
  assert.deepEqual(g.facts,{rating:8.3,story:true,lang:'en',country:['US'],year:1995});
  assert.deepEqual(d.health,{works:4,story:3,rating:3,poster:1});
  assert.deepEqual(d.facets.type,{all:5,movie:3,series:1,live:1});
  assert.deepEqual(d.facets.lang,{en:1,ar:1,unknown:1,de:1});
});
test('each filter keeps its own counts and narrows the others',async()=>{
  clearUnified();let d=await ask('lang=ar');
  assert.equal(d.total,1);assert.deepEqual(d.facets.lang,{en:1,ar:1,unknown:1,de:1});assert.deepEqual(d.facets.country,{EG:1});assert.equal(d.facets.type.all,1);
  d=await ask('type=movie&rating=8');assert.deepEqual([d.total,d.facets.type.series,d.facets.type.movie],[1,1,1]);
  assert.equal((await ask('quality=2160')).total,1);assert.equal((await ask('quality=720')).groups[0].type,'live');
  assert.deepEqual((await ask('from=2000&to=2012')).groups.map(g=>g.name),['عسل اسود']);
  assert.equal((await ask('missing=rating')).groups[0].name,'Nobody Knows This');assert.equal((await ask('missing=story')).total,1);
  assert.equal((await ask('country=unknown')).total,1);assert.equal((await ask('lang=zz%27--')).total,5,'an invalid value is ignored');
  assert.equal((await ask('collection=crime')).total,1,'the genre found by the scan counts');
});
test('without the filters nothing changes for the other callers',async()=>{
  clearUnified();const d=await browseWorks(p,new URLSearchParams('type=movie'),load,facts);
  assert.equal(d.total,4);assert.equal(d.facets,undefined);assert.equal(d.groups[0].facts,undefined);
});
test('countries are read as codes, English names and Arabic names',()=>{
  assert.deepEqual(countryCodes('Germany, United States'),['DE','US']);assert.deepEqual(countryCodes(['eg','USA','UK','مصر']),['EG','US','GB']);assert.deepEqual(countryCodes('Atlantis'),[]);
  const w=workPage('<h1><span class="right" dir="rtl">س</span></h1><ul><li><a href="/index/work/category/1">فيلم</a></li></ul><hr class="split"/><ul><li>اللغة:</li><li><a href="/index/work/language/ar">العربية</a></li></ul><ul><li>بلد الإنتاج:</li><li><a href="/index/work/country/eg">مصر</a></li></ul>','4');
  assert.deepEqual([w.lang,w.country],['ar',['EG']]);
});
