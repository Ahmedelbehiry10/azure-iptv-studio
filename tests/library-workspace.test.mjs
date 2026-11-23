import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createOfflineLibrary} from '../desktop/offline-library.mjs';
import {publicMetadata} from '../desktop/public-metadata.mjs';
import {episodeSearch} from '../desktop/episode-search.mjs';
import {groupSeasonCards} from '../public/shared/series-seasons.js';
import {groupUnifiedResults} from '../public/shared/unified-library.js';

test('picked folders, Drive pin and downloads survive restart, disconnection and seeking',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'azure-offline-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const drive=join(dir,'drive'),local=join(dir,'local');await mkdir(drive);await mkdir(local);
 await writeFile(join(drive,'فيلم.mp4'),'0123456789');await writeFile(join(local,'episode.mkv'),'example');await writeFile(join(local,'cover.png'),'image');
 const library=createOfflineLibrary(join(dir,'state'));await library.addFolder(drive,'drive');
 await Promise.all([library.addFolder(local),library.addFiles([join(local,'episode.mkv')],'download')]);
 const rows=await library.list();assert.equal(rows.length,2);assert.ok(rows.every(r=>!r.path));
 const remote=rows.find(r=>r.source==='drive');assert.equal(remote.available,false);
 await Promise.all([library.keep(remote.id),library.keep(remote.id)]);await rm(drive,{recursive:true});
 const copy=createOfflineLibrary(join(dir,'state'));assert.equal((await copy.list()).find(r=>r.id===remote.id).available,true);
 assert.deepEqual(await copy.refresh(),['drive']);
 const server=http.createServer((req,res)=>copy.stream(remote.id,req,res));await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port;
 const range=await fetch(url,{headers:{range:'bytes=2-5'}});const body=await range.text();assert.equal(range.status,206,body);assert.equal(body,'2345');
 assert.equal((await fetch(url,{headers:{range:'bytes=22-'}})).status,416);
 assert.equal((await fetch(url,{method:'HEAD'})).headers.get('content-length'),'10');
});
test('provider seasons coalesce in Arabic and English, with distinct remakes',()=>{
 const shows=[['A S02 (2020)','2'],['A Season 1 (2020)','1'],['A Season 1 (2001)','4'],['ليلى الموسم الثاني','5'],['ليلى الموسم الأول','6']].map(([name,id])=>({name,id,profile:'p',type:'series'}));
 const cards=groupSeasonCards(shows);assert.equal(cards.length,3);assert.deepEqual(cards[0].seasonVariants.map(x=>x.id),['1','2']);
 assert.equal(cards[2].name,'ليلى');assert.deepEqual(cards[2].seasonVariants.map(x=>x.id),['6','5']);
 const groups=groupUnifiedResults(shows);assert.equal(groups.length,3);assert.ok(groups.some(g=>g.name==='A'&&g.sources.length===2));
});
test('external sources require title/year match, keep their scales and cache persisted values',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'azure-meta-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 let count=0;const file=join(dir,'data');const fetchImpl=async url=>{
  count++;return Response.json(url.includes('/catalog/')?{metas:[{id:'tt123',name:'Example',year:2010},{id:'tt124',name:'Example',year:2020}]}:{meta:{id:'tt123',imdbRating:'8.2',description:'A synopsis.'}});
 };
 const input={title:'Example (2010)',type:'movie'};const service=publicMetadata({fetchImpl,file});
 const [a,b]=await Promise.all([service.lookup(input),service.lookup(input)]);assert.equal(a.plot,'A synopsis.');assert.equal(a.sources[0].rating,8.2);assert.deepEqual(a,b);assert.equal(count,2);
 const saved=publicMetadata({file,fetchImpl:()=>{throw Error('offline')}});assert.deepEqual(await saved.lookup(input),a);
 const ambiguous=await service.lookup({title:'Example',type:'movie'});assert.equal(ambiguous.plot,undefined);
});
test('episode lookup retains searchable titles offline and respects account scope',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'azure-episodes-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'index.json'),index=episodeSearch(file),p={id:'one',kind:'xtream'};
 await index.put(p.id,'33','ليلة',{'2':[{id:72,episode_num:7,title:'الجسر',container_extension:'mkv'}]});
 await index.flush();const reopened=episodeSearch(file);
 assert.equal((await reopened.query('الجسر',[p]))[0].id,'72');assert.equal((await reopened.query('S02E07',[p]))[0].parentId,'33');
 assert.deepEqual(await reopened.query('الجسر',[]),[]);await reopened.remove('one');assert.deepEqual(await reopened.query('الجسر',[p]),[]);await reopened.flush();
});
test('different season release years belong to the right production of a remade show',()=>{
 const rows=[['C S02','2017'],['C S01','2015'],['C S01','2024'],['C S02','2025']].map(([name,year],i)=>({id:String(i+1),name,year,profile:'p',type:'series'}));
 assert.deepEqual(groupSeasonCards(rows).map(c=>c.seasonVariants.map(x=>x.id)),[['2','1'],['3','4']]);
 assert.deepEqual(groupUnifiedResults(rows).map(g=>g.sources.length),[2,2]);
});
