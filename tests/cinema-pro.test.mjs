import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seekTarget,seekSliderValue,bufferFraction,queueFromCatalog,shiftQueue,nextQueueIndex,normalizedBookmarks} from '../public/shared/cinema-pro.js';
const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');

test('cinema player timeline uses stable 0..1000 mapping and rejects unseekable live media',()=>{
 assert.equal(seekTarget(250,200),50);
 assert.equal(seekTarget(800,NaN),null);
 assert.equal(seekTarget(-200,100),0);
 assert.equal(seekTarget(1900,100),100);
 assert.equal(seekSliderValue(50,200),250);
 assert.equal(seekSliderValue(12,0),0);
 const ranges={length:2,start:i=>i===0?0:40,end:i=>i===0?12:70};
 assert.equal(bufferFraction(ranges,50,100),.7);
 assert.equal(bufferFraction(ranges,25,100),.25);
});
test('cinema queue preserves episode identity and custom order',()=>{
 const show={id:10,name:'مسلسل تجريبي'};
 const episodes=[{id:101,season:1,episode:1,title:'الحلقة الأولى',container_extension:'mp4'},{id:102,season:1,episode:2,title:'الحلقة الثانية',container_extension:'mkv'},{id:201,season:2,episode:1,title:'الحلقة الثالثة'}];
 const q=queueFromCatalog('series',show,101,episodes);
 assert.deepEqual(q.map(r=>r.id),['101','102','201']);
 assert.equal(q[1].ext,'mkv');
 const moved=shiftQueue(q,2,0);
 assert.deepEqual(moved.map(r=>r.id),['201','101','102']);
 assert.equal(nextQueueIndex(moved,'101',-1),0);
 assert.equal(nextQueueIndex(moved,'102',1),-1);
 assert.deepEqual(q.map(r=>r.id),['101','102','201']);
});
test('cinema movie and channel queues do not include duplicate catalogue items',()=>{
 const one={id:1,name:'One',url:'http://secret/private'};
 const q=queueFromCatalog('movie',one,1,[],[one,{id:1,name:'repeat'},{id:2,name:'Two'}]);
 assert.deepEqual(q.map(x=>x.id),['1','2']);
 assert.equal(q[0].label,'One');
});
test('bookmarks remove invalid records and retain only sanitized metadata',()=>{
 const rows=normalizedBookmarks([{position:60,label:'One'},{position:60.2,label:'dupe'},{position:-1},{position:Infinity},{position:500,label:'<test>\nfoo'}, {position:301}]);
 assert.deepEqual(rows.map(x=>Math.round(x.position)),[60,301,500]);
 assert.ok(!JSON.stringify(rows).includes('<'));
 assert.ok(!JSON.stringify(rows).includes('http:'));
});
test('Cinema Pro controls exist, are connected, and browser built-in controls are removed',()=>{
 const ids=['cinemaSeek','cinemaElapsed','cinemaDuration','cinemaPlay','cinemaBack10','cinemaBack30','cinemaNext10','cinemaNext30','cinemaQueue','cinemaQueueList','cinemaQueueToggle','cinemaSettingsToggle','cinemaAdvanced','cinemaBookmark','cinemaVolume','cinemaSpeed','cinemaAutoNext','cinemaCaptions','cinemaQuality','cinemaSources','cinemaFullscreen','cinemaCenterPlay'];
 for(const id of ids){assert.match(html,new RegExp(`id="${id}"`),`Missing ${id}`);if(!['cinemaAdvanced'].includes(id))assert.ok(app.includes(`'#${id}'`),`No JS reference to ${id}`);}
 assert.doesNotMatch(html,/<video id="video" controls/);
 assert.match(app,/handleCinemaKey\(ev\)/);
});
