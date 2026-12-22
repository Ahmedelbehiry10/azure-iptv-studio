import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {latestAdditions,suggestions} from '../public/shared/home-discovery.js';
const src=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
function home(hidden=[],order=['latest','movie','series','live','recent']){
 const movie=Array.from({length:45},(_,id)=>({id:id+1,added:1700000000+id,name:'m'+id}));
 const main={},built=[],recent=[{type:'movie',profile:'p',item:movie[43]}];
 const app={search:'',activeProfile:'p',recent,homeLists:{movie,series:[{id:45}],live:[]}};
 const noop=()=>{};
 const ctx={app,settings:{showHero:false},profile:()=>true,queueMicrotask:noop,checkFollows:noop,
 historyArt:()=>1,homeSelection:()=>({feature:null,continuing:[],history:recent,exclude:new Set()}),
 suggestions,latestAdditions,shelfLayout:()=>({hidden,order}),homeWords:()=>['latest'],
 typeLabel:String,t:String,groupSeasonCards:x=>x,homeShelf:(name,html)=>html,
 card:(item,type)=>{built.push(type);return type+':'+item.id+' '},resumeTile:noop,moodPanel:()=>'',followShelf:()=>'',homeSpotlight:()=>'',dayDeck:()=>false,paintSpotlight:noop,observeShelves:noop,
 smart:{entry:()=>''},royalLaunch:()=>'',royalTopShelf:()=>'',
 $:id=>id==='#mainView'?main:null};
 vm.runInNewContext(src.slice(src.indexOf('function renderHome()'),src.indexOf('async function loadIndexedPage'))+';renderHome()',ctx);
 return {cards:main.innerHTML.match(/(?:movie|series):\d+/g)||[],built};
}
test('visible shelves share IDs within type only and keep recent',()=>{
 const {cards}=home();
 assert.equal(new Set(cards).size,cards.length);
 assert.ok(cards.includes('series:45')&&cards.includes('movie:45'));
 assert.equal(cards.at(-1),'movie:44');
});
test('hidden rows do not build cards or reserve titles',()=>{
 const {built,cards}=home(['movie','recent']);
 assert.equal(built.filter(x=>x==='movie').length,12);
 assert.ok(cards.includes('movie:44'));
});
test('moving movies before latest fills both with distinct titles',()=>{
 const {cards}=home([],['movie','latest','series','live','recent']);
 assert.equal(cards.length,28);
 assert.equal(new Set(cards).size,28);
});
test('top rated shelf ranks movies and series by provider rating, ten at most',()=>{
 const rows=(prefix,n)=>Array.from({length:n},(_,i)=>({id:prefix+i,name:prefix+i,rating:String((i*7)%10)}));
 const app={homeLists:{movie:rows('m',9),series:rows('s',9),live:rows('l',4)}};
 const ctx={app,label:String,e:String,corrected:x=>x,card:(item,type)=>`[${type}:${item.id}:${item.rating}]`,
  homeShelf:(title,html)=>`<section class="nova-home-section library-shelf ">${html}</section>`};
 vm.runInNewContext(src.slice(src.indexOf('function royalTopShelf()'),src.indexOf('function homeShelf(')),ctx);
 const html=vm.runInNewContext('royalTopShelf()',ctx);
 const ranks=[...html.matchAll(/\[(movie|series):\w+:(\d)\]/g)];
 assert.equal(ranks.length,10);
 const scores=ranks.map(m=>+m[2]);
 assert.deepEqual(scores,[...scores].sort((a,b)=>b-a));
 assert.ok(ranks.every(m=>m[1]!=='live'));
 assert.match(html,/royal-top-shelf/);
 assert.match(html,/data-rank="1"/);
 app.homeLists={movie:rows('m',2),series:[],live:[]};
 assert.equal(vm.runInNewContext('royalTopShelf()',ctx),'');
});
test('closing global search cancels only its pending work',()=>{
 const pending=new Set(),listeners={},input={value:'test',addEventListener:(_,cb)=>listeners.global=cb,removeAttribute(){},setAttribute(){}};
 const ctx={document:{addEventListener:(_,cb)=>listeners.local=cb},$:()=>input,
  clearTimeout:id=>pending.delete(id),setTimeout:fn=>{pending.add(fn);return fn},
  app:{},unified:{seq:0},globalRevision:0,searchAbort:null,libraryAbort:null,
  smart:{isOpen:()=>false},searchUnifiedLibrary(){},showGlobalResults(){}};
 vm.runInNewContext(src.slice(src.indexOf('let searchDelay'),src.indexOf("$('#profileSelect').addEventListener('change'"))+
 src.slice(src.indexOf('function hideGlobalResults()'),src.indexOf('function isEpisodeResult')),ctx);
 listeners.local({target:{id:'unifiedQuery',value:'فيلم'}});
 listeners.global();
 assert.equal(pending.size,2);
 ctx.hideGlobalResults();
 assert.equal(pending.size,1);
 assert.ok(!pending.has(ctx.showGlobalResults));
});
test('player skips identical health indicator writes',()=>{
 let writes=0,seconds=2;
 const track=()=>new Proxy({},{set(obj,k,v){writes++;obj[k]=v;return true}});
 const nodes={'#novaBufferFill':{style:track()},'#novaBufferLabel':track()};
 const ctx={app:{nativeActive:true,nativeState:{buffer:5}},$:id=>nodes[id],prettyTime:String,cinemaPosition:()=>seconds,cinemaDuration:()=>90};
 vm.runInNewContext(src.slice(src.indexOf('function updatePlayerHealth()'),src.indexOf('\n}',src.indexOf('function updatePlayerHealth()'))+2),ctx);
 ctx.updatePlayerHealth();ctx.updatePlayerHealth();
 assert.equal(writes,2);
 seconds++;ctx.updatePlayerHealth();assert.equal(writes,3);
});
