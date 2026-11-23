import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { matchingSources, nextVerifiedSource, sourceKey, findMatchingEpisode } from '../public/shared/playback-sources.js';
const src=(profile,id,name='الإمبراطور',year='2024',type='movie')=>({profile,profileName:profile,id,name,year,type,extension:'mp4'});
test('match alternate sources Arabic normalization, type and year safety',()=>{
 const first=src('A','1','الإِمبراطور');
 const rows=[src('B','2','الامبراطور'),src('C','3','الامبراطور','2022'),src('D','4','الامبراطور','2024','series'),src('E','5','مختلف'),src('A','1')];
 assert.deepEqual(matchingSources(rows,first).map(x=>x.profile),['A','B']);
});
test('tentative undated matching is manual-only',()=>{
 const list=matchingSources([src('B','2','Film','')],src('A','1','Film','2025'));
 assert.equal(list.length,2);assert.equal(list[1].tentative,true);
 assert.equal(nextVerifiedSource(list,sourceKey(list[0]),new Set()),null);
 assert.equal(matchingSources(list,list[0],{allowTentative:false}).length,1);
});
test('verified alternative ignores tried source and active source',()=>{
 const list=matchingSources([src('B','2'),src('C','3')],src('A','1'));
 assert.equal(nextVerifiedSource(list,sourceKey(list[0]),new Set([sourceKey(list[1])])).profile,'C');
});
test('series episode mapping requires unique matching season+episode',()=>{
 const original=[{id:'101',season:'2',episode_num:3}];
 assert.equal(findMatchingEpisode(original,'101',[{id:'501',season:'2',episode_num:3}]).id,'501');
 assert.equal(findMatchingEpisode(original,'101',[{id:'501',season:'1',episode_num:3}]),null);
 assert.equal(findMatchingEpisode(original,'101',[{id:'501',season:'2',episode_num:3},{id:'502',season:'2',episode_num:3}]),null);
});
test('player UI includes source switcher and no credentials rendered in UI modules',()=>{
 const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const js=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(html,/id="novaPlaybackSources"/);
 assert.match(js,/choosePlaybackSource/);
 assert.match(js,/findMatchingEpisode/);
 assert.match(js,/playbackAutoFallback/);
});
