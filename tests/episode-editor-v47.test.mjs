import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { addSelection, setEpisodeOrder, customizeOrderedEntries, normalizeSelection } from '../public/shared/playlist-order.js';
import { upsertProject, exportProject, importProject } from '../public/shared/playlist-projects.js';
import { playlistText } from '../public/shared/playlist-export.js';
const require=createRequire(import.meta.url);
const {hwndFromBuffer,viewportRect}=require('../desktop/native-embed.cjs');
const {mpvArgs}=require('../desktop/mpv.cjs');
const src='http://127.0.0.1:4173/api/external/'+'a'.repeat(48);
function prepared(){
  let rows=addSelection([],{profile:'alpha',type:'series',id:'21',name:'برنامج كبير'});
  rows=addSelection(rows,{profile:'beta',type:'movie',id:'91',name:'فيلم'});
  return setEpisodeOrder(rows,rows[0].key,[{id:'403',season:'2',number:'3',title:'الأخيرة'},{id:'401',season:'1',number:'1',title:'الأولى'}]);
}
const fetched=[{profile:'alpha',type:'series',entries:[
  {parentId:'21',episodeId:'401',name:'برنامج كبير - S01E01',group:'Series',url:'https://test.invalid/e401'},
  {parentId:'21',episodeId:'402',name:'برنامج كبير - S01E02',group:'Series',url:'https://test.invalid/e402'},
  {parentId:'21',episodeId:'403',name:'برنامج كبير - S02E03',group:'Series',url:'https://test.invalid/e403'}
]},{profile:'beta',type:'movie',entries:[{parentId:'91',name:'فيلم',group:'Movie',url:'https://test.invalid/m91'}]}];
test('4.7: custom episode order and filter survives backup and exported M3U exactly',()=>{
 const rows=prepared(), project=upsertProject([],{id:'p1',name:'خطة',rows})[0];
 const file=exportProject(project);
 assert.doesNotMatch(file,/test.invalid|https?:\/\//);
 const recovered=importProject(file).rows;
 assert.deepEqual(recovered[0].episodeOrder.map(x=>x.id),['403','401']);
 const out=customizeOrderedEntries(recovered,fetched);
 assert.deepEqual(out.map(x=>x.episodeId||x.parentId),['403','401','91']);
 const m3u=playlistText(out);
 assert.ok(m3u.indexOf('/e403')<m3u.indexOf('/e401'));
 assert.ok(m3u.indexOf('/e401')<m3u.indexOf('/m91'));
 assert.doesNotMatch(m3u,/e402/);
});
test('4.7: fail closed if a selected episode is unavailable',()=>{
 const rows=prepared();
 assert.throws(()=>customizeOrderedEntries(rows,[{...fetched[0],entries:fetched[0].entries.slice(0,2)},fetched[1]]),/تعذر العثور/);
});
test('4.7: restoring entire series clears selection but keeps project and item order',()=>{
 const rows=prepared();const all=setEpisodeOrder(rows,rows[0].key,[],false);
 assert.equal(all[0].episodeMode,'all');assert.deepEqual(all[0].episodeOrder,[]);
 assert.equal(customizeOrderedEntries(all,fetched).length,4);
});
test('4.7: episode editor normalizes duplicate ids and never persists stream URLs',()=>{
 const rows=setEpisodeOrder(prepared(),prepared()[0].key,[{id:'401',url:'http://secret',title:'A\nB'}, {id:'401',title:'Duplicate'}, {id:'402',season:'1',number:'2'}]);
 assert.equal(rows[0].episodeOrder.length,2);
 assert.equal(rows[0].episodeOrder[0].title,'A B');
 assert.doesNotMatch(JSON.stringify(normalizeSelection(rows)),/secret/);
});
test('4.7: valid uint32 Windows HWND only and viewport bounded by content region',()=>{
 const buf=Buffer.alloc(8);buf.writeUInt32LE(0xF0000100,0);
 assert.equal(hwndFromBuffer(buf),0xF0000100);
 assert.deepEqual(viewportRect({x:50,y:30,width:1200,height:650},{x:100,y:200,width:1000,height:700}),{x:150,y:230,width:950,height:650});
 assert.throws(()=>viewportRect({x:-30,y:0,width:110,height:100},{x:0,y:0,width:700,height:400}),/صغيرة/);
 assert.throws(()=>hwndFromBuffer(Buffer.alloc(8)),/غير صالح/);
});
test('4.7: native MPV --wid argument is allowlisted and keeps playback grant after -- separator',()=>{
 const args=mpvArgs(src,12345);
 assert.ok(args.includes('--wid=12345'));
 assert.equal(args.at(-2),'--');assert.equal(args.at(-1),src);
 assert.ok(!mpvArgs(src).some(x=>x.startsWith('--wid')));
 assert.throws(()=>mpvArgs(src,-1),/غير صالح/);
 assert.throws(()=>mpvArgs(src,2**40),/غير صالح/);
});
