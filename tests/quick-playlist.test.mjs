import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,readdir,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {quickPlaylistRequest,quickPlaylistFilename,validateQuickPlaylist} from '../public/shared/quick-playlist.js';
import {playlistText} from '../public/shared/playlist-export.js';
const require=createRequire(import.meta.url);
const {saveM3uPlaylist}=require('../desktop/playlist-save.cjs');

test('single movie export always requests only that movie and preserves filename',()=>{
  assert.deepEqual(quickPlaylistRequest({profile:'abc',type:'movie',id:203}),{profile:'abc',type:'movie',ids:['203'],format:'m3u',includeEntries:true,query:'',category:'',maxShows:1,limit:3000,season:''});
  assert.equal(quickPlaylistFilename('Movie: A / B','movie'),'NOVA-Movie-Movie_ A _ B.m3u');
  assert.throws(()=>quickPlaylistRequest({profile:'abc',type:'movie',id:''}));
});
test('series and chosen season export use only selected ID and selected season',()=>{
  const all=quickPlaylistRequest({profile:'abc',type:'series',id:'300'});
  const season=quickPlaylistRequest({profile:'abc',type:'series',id:'300',season:'2'});
  assert.deepEqual(all.ids,['300']);assert.equal(all.season,'');
  assert.deepEqual(season.ids,['300']);assert.equal(season.season,'2');
  assert.equal(quickPlaylistFilename('Drama','series','2'),'NOVA-Series-Drama-S02.m3u');
});
test('export rejects wrong title, partial 3000 episode listing and wrong season',()=>{
  const good={entries:[{parentId:'300',url:'https://example.com/ep1',group:'Drama / Season 2'}],truncated:false};
  assert.equal(validateQuickPlaylist(good,{type:'series',id:'300',season:'2'}).length,1);
  assert.throws(()=>validateQuickPlaylist({...good,entries:[{...good.entries[0],parentId:'999'}]},{type:'series',id:'300',season:'2'}),/مختلف/);
  assert.throws(()=>validateQuickPlaylist({...good,truncated:true},{type:'series',id:'300',season:'2'}),/3000/);
  assert.throws(()=>validateQuickPlaylist({...good,entries:[{...good.entries[0],group:'Drama / Season 1'}]},{type:'series',id:'300',season:'2'}),/موسم آخر/);
});
test('desktop playlist downloads directly, never overwrites and never escapes Downloads directory',async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'nova-playlist-'));
  try {
    const payload={filename:'../my/movie.m3u',content:playlistText([{name:'Movie',group:'Drama',url:'https://example.com/a.mp4'}])};
    const a=await saveM3uPlaylist(dir,payload);
    const b=await saveM3uPlaylist(dir,payload);
    assert.notEqual(a.filePath,b.filePath);
    assert.equal(path.dirname(a.filePath),dir);
    assert.equal(path.dirname(b.filePath),dir);
    assert.equal((await readFile(a.filePath,'utf8')),payload.content);
    assert.equal((await readdir(dir)).length,2);
    await assert.rejects(saveM3uPlaylist(dir,{filename:'bad',content:'cmd.exe'}),/M3U/);
  } finally {await rm(dir,{recursive:true,force:true});}
});
test('detail views expose one-click movie, series and season M3U actions, no IDM controls',async()=>{
  const root=fileURLToPath(new URL('../public/app.js',import.meta.url));
  const js=await readFile(root,'utf8');
  assert.match(js,/data-action="quick-playlist-all"/);
  assert.match(js,/data-action="quick-playlist-season"/);
  assert.match(js,/await downloadQuickPlaylist/);
  assert.doesNotMatch(js,/(?:download-idm|download-season-idm|IDM)/i);
});
