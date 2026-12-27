import test from 'node:test';
import assert from 'node:assert/strict';
import {pcmFrames,captureMicrophone} from '../public/shared/microphone-capture.js';

test('microphones at 8, 16, 44.1 and 48 kHz produce exactly 100 ms of 16 kHz mono PCM',()=>{
  for (const rate of [8000,16000,44100,48000]) {
    const frames=[],feed=pcmFrames(rate,f=>frames.push(f));
    const samples=new Float32Array(rate/10).fill(.5);
    feed(samples.subarray(0,113));feed(samples.subarray(113));
    assert.equal(frames.length,1);assert.equal(frames[0].pcm.length,1600);
    assert.ok(Math.abs(frames[0].level-.5)<1e-4);assert.ok(frames[0].pcm.every(n=>Math.abs(n-16384)<=1));
  }
});

test('speech uses audio frames directly and releases its own track without needing a speaker',async t=>{
  const previous=globalThis.MediaStreamTrackProcessor;
  t.after(()=>{if(previous)globalThis.MediaStreamTrackProcessor=previous;else delete globalThis.MediaStreamTrackProcessor;});
  let stopped=false,released=false;
  const clone={stop(){stopped=true;}},stream={getAudioTracks:()=>[{clone:()=>clone}]};
  globalThis.MediaStreamTrackProcessor=class {
    constructor({track}){
      assert.equal(track,clone);
      this.readable=new ReadableStream({start(c){c.enqueue({sampleRate:16000,numberOfFrames:1600,copyTo(out){out.fill(.25);},close(){released=true;}});}});
    }
  };
  const abort=new AbortController(),frames=[];
  await captureMicrophone(stream,null,abort.signal,data=>frames.push(data),()=>assert.fail('unexpected audio failure'));
  assert.equal(frames[0].level,.25);assert.equal(released,true);abort.abort();assert.equal(stopped,true);
});

test('a stalled Windows audio worklet falls back and releases microphone processing at stop',async()=>{
  const abort=new AbortController(),frames=[];let node;
  const branch=()=>({connect(){},disconnect(){this.closed=true;}});
  const context={sampleRate:48000,destination:{},resume:async()=>{},createMediaStreamSource:branch,createGain:()=>({...branch(),gain:{}}),audioWorklet:{addModule:()=>new Promise(()=>{})},createScriptProcessor(){node=branch();return node;}};
  await captureMicrophone({getAudioTracks:()=>[]},context,abort.signal,f=>frames.push(f),()=>assert.fail('unexpected error'));
  node.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(4800).fill(.4)}});
  assert.equal(frames.length,1);abort.abort();assert.equal(node.onaudioprocess,null);assert.equal(node.closed,true);
});
test('a hiss above the reach of the recognizer does not come back as a false sound, and speech stays whole',()=>{
  for(const rate of [48000,44100]){const heard=f=>{const out=[],feed=pcmFrames(rate,x=>out.push(x.level));feed(Float32Array.from({length:rate},(_,i)=>.5*Math.sin(2*Math.PI*f*i/rate)));return out.slice(1).reduce((a,b)=>a+b)/(out.length-1);};
    for(const f of [300,1000,3000,5000])assert.ok(heard(f)>.33,`${rate} ${f}`);for(const f of [9000,10000,12000])assert.ok(heard(f)<.003,`${rate} ${f}`);}
});
