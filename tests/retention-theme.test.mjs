import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {CatalogMemory} from '../public/shared/catalog-memory.js';
const read=file=>fs.readFileSync(new URL('../public/'+file,import.meta.url),'utf8');
const src=read('app.js');
function part(start,end){return src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)))}
function catalog(){
 const pending=[],writes=[];
 const app={activeProfile:'p',profiles:[{id:'p',kind:'xtream'}],inflight:new Map(),catalogCache:new CatalogMemory()};
 const ctx={app,pending,writes,settings:{catalogCacheMinutes:5},catalogCacheKey:()=>1,
  makeUrl:x=>x,readCachedCatalog:async()=>null,writeCachedCatalog:(_,items)=>writes.push(items),
  request:()=>new Promise(resolve=>pending.push(resolve))};
 vm.runInNewContext(part('function resetCatalogMemory','async function getCategories'),ctx);
 return ctx;
}
test('clear during fetch keeps stale results out of memory and disk',async()=>{
 const c=catalog(),old=c.getCatalog('movie');await new Promise(resolve=>setImmediate(resolve));
 c.resetCatalogMemory();
 const next=c.getCatalog('movie','', 'p',{forceRefresh:true});
 c.pending[0](['old']);await old;
 assert.equal(c.app.inflight.size,1);
 assert.equal(c.app.catalogCache.rows,0);assert.equal(c.writes.length,0);
 c.pending[1](['new']);await next;
 assert.deepEqual(c.writes,[['new']]);assert.equal(c.app.inflight.size,0);
});
test('force refresh supersedes an earlier pending fetch',async()=>{
 const c=catalog(),fetch=()=>c.getCatalog('movie','','p',{forceRefresh:true});
 const old=fetch(),fresh=fetch();
 assert.equal(c.pending.length,2);
 c.pending[1](['new']);await fresh;c.pending[0](['old']);await old;
 assert.deepEqual(await c.getCatalog('movie'),['new']);assert.deepEqual(c.writes,[['new']]);
});
test('the playlists page lets go of the rows it searched when it is left or its finder is closed',()=>{
 const page=fs.readFileSync(new URL('../public/shared/playlists-view.js',import.meta.url),'utf8');
 assert.match(page,/leave\(\)\{seq\+\+;find\.rows=\[\];art\.clear\(\);/);
 assert.match(page,/else\{seq\+\+;find\.rows=\[\];part\('\.pl-find'\)/);
 assert.match(src,/if\(app.view==='playlist'\)lists\.leave\(\)/);
});
test('repeated catalog churn respects both existing memory budgets',()=>{
 const cache=new CatalogMemory();
 for(let n=0;n<1500;n++){
  cache.set(n,{items:Array(500+n%13*500)});
  assert.ok(cache.rows<=100000&&cache.size<=30);
 }
 cache.clear();assert.equal(cache.rows,0);assert.equal(cache.size,0);
});
function luminance(hex){
 const channels=hex.match(/../g).map(s=>parseInt(s,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 return channels.reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
}
for(const theme of ['light','midnight'])test(theme+' filter contrast',t=>{
 const css=(read('azure-core.css')+read('azure-theme.css')).split('html[data-theme='+theme+']{').at(-1).split('}')[0];
 const value=name=>luminance(css.split('--'+name+':#')[1].slice(0,6));
 const fg=1.05/(value('control-fill')+.05);
 const a=value('focus'),b=value('surface'),ring=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
 t.diagnostic('text '+fg.toFixed(2)+' focus '+ring.toFixed(2));
 assert.ok(fg>=4.5&&ring>=3);
});
test('the Iron Man theme does not ask again and again for a picture that its server does not give',()=>{
 const stark=read('azure-stark.js');
 assert.match(stark,/gone\.set\(c\.art,performance\.now\(\)\+6e5\)/);
 assert.match(stark,/offered\(\)\.find\(usable\)/);
 assert.doesNotMatch(stark,/removeAttribute\('data-stark-plain'\);give/);
});
