import test from 'node:test';
import assert from 'node:assert/strict';
import {filmMinutes,fitsMood} from '../public/shared/mood.js';
import {browseWorks,rememberFilm,clearUnified} from '../desktop/unified-catalog.mjs';
import {normalizeXtreamItems} from '../public/shared/nova-core.js';
test('round up to avoid overruns and do not guess ambiguous durations',()=>{
 assert.equal(filmMinutes({duration:'01:30:01'}),91);
 assert.equal(filmMinutes({duration_secs:5400}),90);
 assert.equal(filmMinutes({duration:'90 min'}),90);
 assert.equal(filmMinutes({duration:'90'}),0);
 assert.equal(filmMinutes({duration:'01:60:00'}),0);
 assert.equal(fitsMood('light',['comedy','horror'],'Comedy'),false);
 assert.equal(fitsMood('thrill',[],'إثارة'),true);
});
test('mood plus runtime filters sources before grouping, enriched by movie details',async()=>{
 clearUnified();
 const p={id:'qa63',name:'Fixture',kind:'xtream'};
 const load=async()=>normalizeXtreamItems([{stream_id:1,name:'One',duration_secs:5400,genre:'كوميديا'},{stream_id:2,name:'Two',duration_secs:5401,genre:'Comedy'},{stream_id:3,name:'Three'}],'movie');
 const run=()=>browseWorks([p],new URLSearchParams('mood=laugh&minutes=90'),load);
 const a=await run();
 assert.equal(a.total,1);
 assert.equal(a.groups[0].sources[0].minutes,90);
 assert.equal(a.unchecked[0].id,'3');
 rememberFilm(p,'3',{info:{duration:'01:20:00',genre:'Comedy'}});
 assert.equal((await run()).total,2);
 clearUnified();
});