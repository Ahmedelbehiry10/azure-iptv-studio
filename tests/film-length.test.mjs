import test from 'node:test';
import assert from 'node:assert/strict';
import {filmMinutes,lengthText} from '../public/shared/film-length.js';
import {tidyPlot} from '../public/shared/content-quality.js';
import {browseWorks,rememberFilm,clearUnified} from '../desktop/unified-catalog.mjs';
import {normalizeXtreamItems} from '../public/shared/nova-core.js';
test('runtime: rounds up, reads fractions, does not guess ambiguous values',()=>{
 assert.equal(filmMinutes({duration:'01:30:01'}),91);
 assert.equal(filmMinutes({duration:'01:55:43.600'}),116);
 assert.equal(filmMinutes({duration_secs:5400}),90);
 assert.equal(filmMinutes({duration:'90 min'}),90);
 assert.equal(filmMinutes({duration:'90'}),0);
 assert.equal(filmMinutes({duration:'01:60:00'}),0);
});
test('runtime is written the way people say it',()=>{
 assert.equal(lengthText({duration:'01:55:43.600'}),'ساعة و56 دقيقة');
 assert.equal(lengthText({duration_secs:7200}),'ساعتان');
 assert.equal(lengthText({duration_secs:300}),'5 دقائق');
 assert.equal(lengthText({duration:'01:55:43.600'},'en'),'1h 56m');
 assert.equal(lengthText({duration:'00:00:00'}),'');
});
test('a story cut inside a character ends at its last whole sentence',()=>{
 assert.equal(tidyPlot('جملة أولى طويلة. جملة ثانية كاملة.\n\n\uFFFD...'),'جملة أولى طويلة. جملة ثانية كاملة.');
 assert.equal(tidyPlot('قصة بدون نقطة واضح\uFFFD...'),'قصة بدون نقطة…');
 assert.equal(tidyPlot('Fine story.'),'Fine story.');
});
test('maximum runtime filters sources, completed by the film details',async()=>{
 clearUnified();
 const p={id:'qa63',name:'Fixture',kind:'xtream'};
 const load=async()=>normalizeXtreamItems([{stream_id:1,name:'One',duration_secs:5400},{stream_id:2,name:'Two',duration_secs:5401},{stream_id:3,name:'Three'}],'movie');
 const run=()=>browseWorks([p],new URLSearchParams('minutes=90'),load);
 const a=await run();
 assert.equal(a.total,1);assert.equal(a.groups[0].sources[0].minutes,90);assert.equal(a.unchecked[0].id,'3');
 rememberFilm(p,'3',{info:{duration:'01:20:00.5'}});
 assert.equal((await run()).total,2);
 clearUnified();
});
