import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rewriteM3u} from '../server.mjs';
import {parseOmdbRatings, ratingsSummary, createRatingsService} from '../desktop/ratings.mjs';
const txt=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('5.3: HLS segments with query-only URLs receive FFmpeg-compatible extensions, and no local file access',()=>{
 const p={id:'sub_1'};
 const manifest='#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-KEY:METHOD=AES-128,URI="https://edge.example/key?id=3"\n#EXTINF:2.0,\nchunk?location=local&token=abc\n#EXTINF:2.0,\nother.ts?x=1\n';
 const out=rewriteM3u(manifest,'https://edge.example/stream/index.m3u8',p,'a'.repeat(48));
 assert.match(out,/\/segment\.ts\?u=/);
 assert.match(out,/\/segment\.ts\?u=https%3A%2F%2Fedge\.example%2Fstream%2Fchunk/);
 assert.match(out,/\/segment\.ts\?u=https%3A%2F%2Fedge\.example%2Fstream%2Fother\.ts/);
 assert.match(out,/URI="\/api\/external-proxy\/a{48}\/segment\.key\?u=/);
 assert.doesNotMatch(out,/file:\/\//);
});

test('5.3: external ratings normalize sources and calculate documented equal-weight mean',()=>{
 const r=parseOmdbRatings({Ratings:[{Source:'Internet Movie Database',Value:'8.4/10'},{Source:'Rotten Tomatoes',Value:'91%'},{Source:'Metacritic',Value:'75/100'}]});
 assert.deepEqual(r.map(x=>x.rating),[8.4,9.1,7.5]);
 assert.equal(ratingsSummary(r).average,8.3);
});

test('5.3: metadata ratings use only closely matched verified title/year from official APIs',async()=>{
 const calls=[];
 const mock=async url=>{calls.push(String(url));return {ok:true,json:async()=>String(url).includes('themoviedb')?{results:[{title:'Other Movie',vote_average:9.9,vote_count:800,release_date:'2020-01-01'},{title:'Sample Movie',vote_average:8,vote_count:500,release_date:'2020-01-01'}]}:{Response:'True',Title:'Sample Movie',Year:'2020',Ratings:[{Source:'Internet Movie Database',Value:'6.0/10'}]}};};
 const service=createRatingsService({fetchImpl:mock,tmdbKey:'tmdb-test-token',omdbKey:'omdb-test-token'});
 const value=await service.lookup({title:'Sample Movie',year:2020,type:'movie'});
 assert.equal(value.average,7);
 assert.equal(value.sources.length,2);
 assert.equal(value.configured.tmdbConfigured,true);
 assert.equal(calls.length,2);
 const again=await service.lookup({title:'Sample Movie',year:2020,type:'movie'});
 assert.equal(again.average,7); assert.equal(calls.length,2,'cached');
 service.setKeys({tmdbKey:'',omdbKey:''});
 assert.equal((await service.lookup({title:'Sample Movie',year:2020,type:'movie'})).average,null);
});

test('5.3: two themes, dark brand, side playlist, resume season, and five languages are wired',()=>{
 const app=txt('public/app.js'),html=txt('public/index.html'),css=txt('public/azure-core.css')+txt('public/azure-theme.css'),locale=txt('public/shared/azure-i18n.js');
 assert.match(html,/id="azureSideHandle"/);
 assert.match(html,/id="azureQueueSearch"/);
 assert.match(app,/azure\.seriesProgress\.v1/);
 assert.match(app,/resume-series/);
 assert.match(app,/مواسم منفصلة من نفس الاشتراك/);
 assert.match(css,/nova-sidebar-collapsed \.nova-player-layout/);
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) 0px/);
 assert.match(css,/azure-a-icon-dark\.png/);
 assert.match(css,/\.cinema-timeline\{direction:ltr/);
 for(const lang of ['ar','en','fr','it','es'])assert.match(locale,new RegExp("'"+lang+"'"));
 assert.doesNotMatch(html,/data-view="epg"/);
 assert.doesNotMatch(html,/id="epgPanel"/);
 assert.match(html,/By Ahmed EL-Behiry/);
});

test('5.3: HLS variant playlists with opaque URLs retain an m3u8 suffix',()=>{
 const variant='#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1200000\nvariant?quality=720\n#EXTINF:3,\nchunk?location=local\n';
 const result=rewriteM3u(variant,'https://edge.example/master.m3u8',{id:'p'},'b'.repeat(48));
 assert.match(result,/segment\.m3u8\?u=https%3A%2F%2Fedge\.example%2Fvariant/);
 assert.match(result,/segment\.ts\?u=https%3A%2F%2Fedge\.example%2Fchunk/);
});
