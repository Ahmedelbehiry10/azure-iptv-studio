import test from 'node:test';
import assert from 'node:assert/strict';
import {decidePlayerEngine,canFallbackToNative,retryDelay} from '../public/shared/player-engine.js';

test('engine policy keeps browser compatibility and routes difficult formats to native',()=>{
 assert.equal(decidePlayerEngine('auto','m3u8',true),'web');
 assert.equal(decidePlayerEngine('auto','mkv',true),'native');
 assert.equal(decidePlayerEngine('auto','ts',true),'native');
 assert.equal(decidePlayerEngine('native','mp4',true),'native');
 assert.equal(decidePlayerEngine('native','mkv',false),'web');
 assert.equal(decidePlayerEngine('web','mkv',true),'web');
 assert.equal(canFallbackToNative({desktop:true,reason:'media-fatal'}),true);
 assert.equal(canFallbackToNative({desktop:true,reason:'network'}),false);
 assert.equal(retryDelay(1),750);assert.equal(retryDelay(3),3500);assert.equal(retryDelay(4),null);
});

