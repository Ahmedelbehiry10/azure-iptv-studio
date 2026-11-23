import test from 'node:test';
import assert from 'node:assert/strict';
import {addSelection,updateSelectionMetadata,customizeOrderedEntries,moveSelection} from '../public/shared/playlist-order.js';
import {upsertProject,exportProject,importProject} from '../public/shared/playlist-projects.js';
import {playlistText} from '../public/shared/playlist-export.js';

test('v4.6: custom label/group persist through project backup and preserve manually chosen export order',()=>{
  let rows=[];
  rows=addSelection(rows,{profile:'server1',type:'series',id:'7',name:'Old Show'});
  rows=addSelection(rows,{profile:'server2',type:'movie',id:'9',name:'Old Movie'});
  rows=updateSelectionMetadata(rows,rows[0].key,{alias:'My Show',group:'عائلي'});
  rows=updateSelectionMetadata(rows,rows[1].key,{alias:'My Movie',group:'أفلام الجمعة'});
  rows=moveSelection(rows,rows[1].key,rows[0].key);
  const saved=upsertProject([],{id:'project-1',name:'قائمتي',rows})[0];
  const imported=importProject(exportProject(saved));
  assert.deepEqual(imported.rows.map(x=>[x.id,x.alias,x.group]),[['9','My Movie','أفلام الجمعة'],['7','My Show','عائلي']]);
  const entries=customizeOrderedEntries(imported.rows,[
    {profile:'server1',type:'series',entries:[
      {parentId:'7',name:'Old Show - S01E01',group:'Old Show / Season 1',url:'https://example.org/ep1'},
      {parentId:'7',name:'Old Show - S01E02',group:'Old Show / Season 1',url:'https://example.org/ep2'}]},
    {profile:'server2',type:'movie',entries:[{parentId:'9',name:'Old Movie',group:'Old',url:'https://example.org/movie'}]}
  ]);
  assert.deepEqual(entries.map(x=>x.name),['My Movie','My Show - S01E01','My Show - S01E02']);
  assert.deepEqual(entries.map(x=>x.group),['أفلام الجمعة','عائلي','عائلي']);
  const m3u=playlistText(entries);
  assert.ok(m3u.indexOf('https://example.org/movie')<m3u.indexOf('https://example.org/ep1'));
  assert.match(m3u,/group-title="عائلي"/);
});
test('v4.6: editing fields removes control characters, never persists URLs, and retains IDs',()=>{
  const first=addSelection([],{profile:'srv',type:'movie',id:'100',name:'Movie',url:'https://secret-url.example'});
  const rows=updateSelectionMetadata(first,first[0].key,{alias:'عنوان\nخطير',group:'مجموعة\rجديدة'});
  assert.equal(rows[0].alias,'عنوان خطير');
  assert.equal(rows[0].group,'مجموعة جديدة');
  const project=upsertProject([],{id:'abc',name:'test',rows})[0];
  assert.doesNotMatch(exportProject(project),/secret-url/);
  assert.equal(project.rows[0].id,'100');
});
