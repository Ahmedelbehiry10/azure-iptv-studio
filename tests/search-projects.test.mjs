import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSearchText, searchCatalog} from '../public/shared/nova-search.js';
import {normalizeProjects, upsertProject, removeProject, exportProject, importProject} from '../public/shared/playlist-projects.js';
import {readCachedCatalog, writeCachedCatalog, catalogCacheKey, clearCachedCatalog} from '../public/shared/catalog-cache.js';
const rows=[{id:'1',name:'أفلام إنتقام'},{id:'2',name:'المُسَلْسَل القديم'},{id:'3',name:'The Matrix Reloaded 2003'},{id:'4',name:'الرحلة النهائيّة'}];
test('Arabic normalization, diacritics and flexible token search',()=>{
  assert.equal(normalizeSearchText('الـمُسَلْسَل'), 'المسلسل');
  assert.deepEqual(searchCatalog(rows,'افلام انتقام').map(x=>x.id),['1']);
  assert.deepEqual(searchCatalog(rows,'مسلسل قديم').map(x=>x.id),['2']);
  assert.deepEqual(searchCatalog(rows,'matrix 2003').map(x=>x.id),['3']);
  assert.deepEqual(searchCatalog(rows,'الرحله النهائيه').map(x=>x.id),['4']);
  assert.deepEqual(searchCatalog(rows,'',2).map(x=>x.id),['1','2']);
});
test('Projects preserve exact manual order, can rename, import, export and delete',()=>{
  const picked=[{profile:'p1',type:'movie',id:'9',name:'Z'}, {profile:'p2',type:'series',id:'7',name:'A'}];
  let projects=upsertProject([],{id:'a',name:'قائمة الليلة',rows:picked});
  assert.deepEqual(projects[0].rows.map(x=>x.id),['9','7']);
  projects=upsertProject(projects,{id:'a',name:'قائمة السبت',rows:picked.slice().reverse()});
  assert.equal(projects.length,1);
  assert.deepEqual(projects[0].rows.map(x=>x.id),['7','9']);
  const json=exportProject(projects[0]);
  assert.ok(!json.includes('password'));
  const imported=importProject(json,'new-id');
  assert.equal(imported.id,'new-id');
  assert.deepEqual(imported.rows.map(x=>x.id),['7','9']);
  assert.deepEqual(removeProject(projects,'a'),[]);
});
test('Projects reject unsafe rows and invalid import formats',()=>{
  const projects=normalizeProjects([{id:'x',name:'Good',rows:[{profile:'p',type:'movie',id:'3',name:'A',url:'https://secret.example/?password=pass'}]}]);
  assert.equal(projects.length,1);
  assert.ok(!JSON.stringify(projects).includes('secret.example'));
  assert.throws(()=>importProject(JSON.stringify({version:1,application:'bad'}),'x'));
  assert.throws(()=>upsertProject([],{id:'new',name:'',rows:[]}));
});
test('Cache gracefully degrades when IndexedDB is not installed',async()=>{
  const key=catalogCacheKey('p1','movie','action');
  assert.equal(await readCachedCatalog(key,30),null);
  assert.equal(await writeCachedCatalog(key,[{id:'1',name:'A'}]),false);
  assert.equal(await clearCachedCatalog(),false);
});
import {chooseHlsLevel} from '../public/shared/nova-settings.js';
test('HLS quality preferences choose an available rendition reliably',()=>{
 const levels=[{height:1080,bitrate:4000000},{height:360,bitrate:650000},{height:720,bitrate:2200000}];
 assert.equal(chooseHlsLevel(levels,'auto'),-1);
 assert.equal(chooseHlsLevel(levels,'highest'),0);
 assert.equal(chooseHlsLevel(levels,'lowest'),1);
 assert.equal(chooseHlsLevel(levels,'720'),2);
 assert.equal(chooseHlsLevel(levels,'1080'),0);
 assert.equal(chooseHlsLevel([], 'highest'),-1);
});
import {removeDuplicateNames} from '../public/shared/playlist-order.js';
test('Remove duplicate titles across sources while retaining first picked order',()=>{
 const rows=[{profile:'one',type:'movie',id:'9',name:'أَفْلام الليلة'},{profile:'two',type:'movie',id:'10',name:'افلام الليله'},{profile:'two',type:'series',id:'30',name:'افلام الليلة'},{profile:'three',type:'movie',id:'11',name:'New Title'}];
 assert.deepEqual(removeDuplicateNames(rows).map(x=>x.id),['9','30','11']);
});
