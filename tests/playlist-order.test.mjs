import test from 'node:test';
import assert from 'node:assert/strict';
import { selectionKey, normalizeSelection, addSelection, removeSelection, shiftSelection, moveSelection, sortSelection, groupedSelections, restoreEntryOrder } from '../public/shared/playlist-order.js';
import { playlistText } from '../public/shared/playlist-export.js';

const pick=(profile,type,id,name)=>({profile,type,id,name,sourceName:profile});
test('Playlist selections preserve click order and do not collide across subscriptions or types',()=>{
  let rows=[];
  rows=addSelection(rows,pick('one','movie','123','Beta'));
  rows=addSelection(rows,pick('two','movie','123','Alpha'));
  rows=addSelection(rows,pick('one','live','123','Live'));
  rows=addSelection(rows,pick('one','movie','123','Beta'));
  assert.equal(rows.length,3);
  assert.deepEqual(rows.map(x=>x.name),['Beta','Alpha','Live']);
  assert.notEqual(rows[0].key,rows[1].key);
  assert.notEqual(rows[0].key,rows[2].key);
});
test('Manual movement and restore selection order work deterministically',()=>{
  let rows=[];
  for(const [id,name] of [['3','Gamma'],['1','Alpha'],['2','Beta']])rows=addSelection(rows,pick('p','movie',id,name));
  rows=shiftSelection(rows,rows[2].key,-1);
  assert.deepEqual(rows.map(x=>x.id),['3','2','1']);
  rows=moveSelection(rows,rows[2].key,rows[0].key);
  assert.deepEqual(rows.map(x=>x.id),['1','3','2']);
  assert.deepEqual(sortSelection(rows,'picked').map(x=>x.id),['3','1','2']);
  assert.deepEqual(sortSelection(rows,'name').map(x=>x.id),['1','2','3']);
  assert.deepEqual(removeSelection(rows,rows[1].key).map(x=>x.id),['1','2']);
});
test('Reassemble export entries in exact mixed-source manual order, preserving episodes per show',()=>{
  let rows=[];
  rows=addSelection(rows,pick('sourceA','movie','10','Film Z'));
  rows=addSelection(rows,pick('sourceB','live','20','Channel'));
  rows=addSelection(rows,pick('sourceA','series','30','Show'));
  rows=addSelection(rows,pick('sourceA','movie','11','Film A'));
  rows=moveSelection(rows,rows[3].key,rows[1].key);
  const grouped=groupedSelections(rows);
  assert.deepEqual(grouped.map(x=>[x.profile,x.type,x.ids]),[['sourceA','movie',['10','11']],['sourceB','live',['20']],['sourceA','series',['30']]]);
  const out=restoreEntryOrder(rows,[
    {profile:'sourceA',type:'movie',entries:[{parentId:'10',name:'Z',url:'https://test.local/z.mp4'},{parentId:'11',name:'A',url:'https://test.local/a.mp4'}]},
    {profile:'sourceA',type:'series',entries:[{parentId:'30',name:'S01E01',url:'https://test.local/e1.mp4'},{parentId:'30',name:'S01E02',url:'https://test.local/e2.mp4'}]},
    {profile:'sourceB',type:'live',entries:[{parentId:'20',name:'Channel',url:'https://test.local/c.ts'}]}
  ]);
  assert.deepEqual(out.map(x=>x.name),['Z','A','Channel','S01E01','S01E02']);
  const m3u=playlistText(out);
  assert.deepEqual([...m3u.matchAll(/https:\/\/test\.local\/([^\r\n]+)/g)].map(x=>x[1]),['z.mp4','a.mp4','c.ts','e1.mp4','e2.mp4']);
  assert.deepEqual(playlistText(out,'txt').trim().split(/\r?\n/).map(x=>x.split('/').pop()),['z.mp4','a.mp4','c.ts','e1.mp4','e2.mp4']);
});
test('Persisted selection normalizer drops invalid and duplicate entries without URLs',()=>{
  const rows=normalizeSelection([pick('x','movie','1','A'),pick('x','movie','1','A duplicate'),{profile:'',type:'movie',id:'2'}, {profile:'x',type:'bad',id:'3'}]);
  assert.equal(rows.length,1);
  assert.equal(rows[0].key,selectionKey('x','movie','1'));
});
