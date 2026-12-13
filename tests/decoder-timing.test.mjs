import test from 'node:test';
import assert from 'node:assert/strict';
import {decoderTiming} from '../desktop/decoder-timing.mjs';
const base='https://example.invalid/live/';
test('decoder measures distinct media, ignores retries, never exposes source data',()=>{
 let t=0;const tracker=decoderTiming(()=>t);
 tracker.playlist('#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="key"\n#EXTINF:5.0,\na.ts\n#EXTINF:5,\nb.ts\n#EXTINF:5,\nc.ts',base);
 assert.equal(tracker.begin(base+'key'),undefined);
 const a=tracker.begin(base+'a.ts');t+=8700;a();a();
 assert.equal(tracker.sample().slow,1);
 const b=tracker.begin(base+'b.ts');t+=7350;b();
 assert.deepEqual(tracker.sample(),{slow:2,ratio:1.47});
 const c=tracker.begin(base+'c.ts');t+=1200;c();assert.equal(tracker.sample().slow,0);
 t+=31000;assert.deepEqual(tracker.sample(),{ratio:0,slow:0});
});
test('decoder ignores byte ranges and unfinished requests, isolates sessions',()=>{
 const a=decoderTiming(),b=decoderTiming();
 a.playlist('#EXTINF:1,\n#EXT-X-BYTERANGE:12@0\nshared.ts\n#EXTINF:2,\nx.ts',base);
 assert.equal(a.begin(base+'shared.ts'),undefined);
 assert.equal(typeof a.begin(base+'x.ts'),'function');
 assert.equal(b.begin(base+'x.ts'),undefined);
 assert.equal(a.sample().slow,0);
});
