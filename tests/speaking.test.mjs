import test from 'node:test';import assert from 'node:assert/strict';
import {speechScript,bargeIn,spots} from '../public/shared/speech-script.js';

test('the words follow the sound that has been heard, not the network',()=>{
  const s=speechScript(10);s.words('x'.repeat(40));assert.equal(s.at(1),10);assert.equal(s.at(2),20);s.sound(8);s.end();
  // Its real speed is known now: 40 letters in 8 seconds. What was shown is never taken back.
  assert.equal(s.at(2),20);assert.equal(s.at(6),30);assert.equal(s.at(8),40);
  s.piece('y'.repeat(10),2);assert.equal(s.at(9),45);assert.equal(s.at(10),50);assert.equal(s.secs,10);
});
test('a voice over the answer holds it, then stops it; a short noise does not',()=>{
  const b=bargeIn(),say=(...l)=>l.map(x=>b.push(x)).filter(Boolean);
  assert.deepEqual(say(...Array(30).fill(.003),.02,.003,.003),[]);
  assert.deepEqual(say(.1,.1,.1,.1,...Array(8).fill(.003)),['maybe','over']);b.reset();
  assert.deepEqual(say(.1,.2,.1,.1,.01,.15,.2,.01,.1,.1),['maybe','sure']);b.reset();
  // A steady rest of the film's sound is no voice.
  assert.deepEqual(say(...Array(200).fill(.011)),[]);
});
test('a title is found where it is spoken, also when it is written as it sounds',()=>{
  const names=['Battleship','Inception','Interstellar',"Schindler's List",'Terminator 2: Judgment Day','The Matrix','مدرس الحي'],t=names.map((name,i)=>({ref:i+1,name})),at=x=>spots(x,t).map(h=>[h.ref,x.slice(h.at,h.end)]);
  assert.deepEqual(at('عندك انسبشن تحفة، وبعده إنترستيلر، ولو عاوز أكشن باتل شيب'),[[2,'انسبشن'],[3,'إنترستيلر'],[1,'باتل شيب']]);
  assert.deepEqual(at('الماتريكس أو Terminator 2 أو شندلرز ليست ومدرس الحي'),[[6,'الماتريكس'],[5,'Terminator 2'],[4,'شندلرز ليست'],[7,'ومدرس الحي']]);
  assert.deepEqual(at("لقيت Inception وSchindler's List"),[[2,'Inception'],[4,"Schindler's List"]]);
  assert.deepEqual(at('ايه رأيك تتفرج على حاجة خفيفة النهارده بدل الاكشن'),[]);
});

/** The page's side of a spoken conversation, with a clock and a loudspeaker that the test moves. */
async function stage(t){
  const saved={},set=(k,v)=>{saved[k]=Object.getOwnPropertyDescriptor(globalThis,k);Object.defineProperty(globalThis,k,{value:v,configurable:true,writable:true});};
  t.after(()=>{for(const [k,d] of Object.entries(saved))d?Object.defineProperty(globalThis,k,d):delete globalThis[k];});
  const ctxs=[];let emit,frame,asked=[],sent=[],log=[];
  class Ctx{constructor(){this.currentTime=0;this.nodes=[];this.destination={};this.on=true;ctxs.push(this);}resume(){this.on=true;return Promise.resolve();}suspend(){this.on=false;return Promise.resolve();}close(){return Promise.resolve();}
    createGain(){const g={connect(){},gain:{value:1,cancelScheduledValues(){},setTargetAtTime(v){g.gain.value=v;}}};this.volume=g.gain;return g;}
    createBuffer(_c,n,rate){return {duration:n/rate,getChannelData:()=>new Float32Array(n)};}
    createBufferSource(){const c=this,n={connect(){},start(at){n.end=at+n.buffer.duration;c.nodes.push(n);},stop(){c.nodes=c.nodes.filter(x=>x!==n);}};return n;}
    move(secs){if(!this.on)return;this.currentTime+=secs;for(const n of this.nodes.filter(n=>n.end<=this.currentTime)){this.nodes=this.nodes.filter(x=>x!==n);n.onended?.();}}}
  const track={stop(){},clone:()=>track};
  set('AudioContext',Ctx);set('navigator',{mediaDevices:{getUserMedia:async o=>{asked.push(o.audio.echoCancellation);return {getTracks:()=>[track],getAudioTracks:()=>[track]};}}});
  const queue=[];let wake;frame=level=>{const v=new Float32Array(1600).fill(level);queue.push({sampleRate:16000,numberOfFrames:1600,copyTo:a=>a.set(v),close(){}});wake?.();};
  set('MediaStreamTrackProcessor',class{constructor(){this.readable={getReader:()=>({async read(){while(!queue.length)await new Promise(ok=>{wake=ok;});return {value:queue.shift()};},cancel:async()=>{},releaseLock(){}})};}});
  const {talker}=await import('../public/shared/talk.js');
  const api={talk:async(what,x)=>{if(what==='arm')return {mode:'gemini'};if(what==='start'){setTimeout(()=>emit({type:'ready'}));return {ok:true};}if(what==='result')sent.push(x);},onTalk:fn=>{emit=fn;return ()=>{};},talkAudio(){}};
  const on=Object.fromEntries(['level','duck','failed','state','heardAll'].map(k=>[k,()=>{}]));
  const talk=talker({api,language:()=>'ar',history:()=>[],now:()=>null,answer:async()=>{},run:async(step,_s,show)=>{if(step.tool==='find'){show(()=>log.push('cards'));return {ok:true,titles:[]};}log.push(step.tool);return {ok:true};},
    on:{...on,aloud:()=>true,heard:(w,late)=>log.push((late?'late ':'heard ')+w),spoken:(w,at)=>log.push('said '+w.slice(0,at)),cut:w=>log.push('cut '+w),turn:()=>log.push('turn')}});
  frame(0);await talk.start();t.after(()=>talk.end());
  const wait=ms=>new Promise(r=>setTimeout(r,ms)),out=ctxs[1];
  return {talk,log,sent,asked,frame,wait,emit:e=>emit(e),out,hear:async secs=>{out.move(secs);await wait(90);},sound:secs=>emit({type:'audio',rate:1000,pcm:new Uint8Array(secs*2000)})};
}
const has=(log,x)=>log.includes(x);
test('a page opens only when what was said before it has been heard, once, and the model is told not to say it again',async t=>{
  const s=await stage(t);assert.deepEqual(s.asked,['all']);
  s.emit({type:'said',text:'ده فيلم حلو'});s.sound(4);s.emit({type:'tool',id:'1',name:'find',step:{tool:'find'}});s.emit({type:'tool',id:'2',name:'details',step:{tool:'details'}});s.emit({type:'tool',id:'2',name:'details',step:{tool:'details'}});
  await s.wait(90);assert.deepEqual(s.sent.map(x=>x.name),['find']);assert.ok(!has(s.log,'cards')&&!has(s.log,'details'));
  await s.hear(2);assert.ok(!has(s.log,'details'));await s.hear(2.3);
  assert.ok(s.log.indexOf('cards')>=0&&s.log.indexOf('cards')<s.log.indexOf('details'));assert.equal(s.log.filter(x=>x==='details').length,1);assert.deepEqual(s.sent.map(x=>x.name),['find','details']);assert.match(s.sent[1].response.already_said,/Do not say it again/);
});
test('a voice stops the answer even when the service has already sent all of it',async t=>{
  const s=await stage(t);s.emit({type:'said',text:'كلام طويل '.repeat(12)});s.sound(9);s.emit({type:'tool',id:'1',name:'play',step:{tool:'play'}});s.emit({type:'turn'});await s.hear(3);
  for(let i=0;i<5;i++)s.frame(.2);await s.wait(30);assert.ok(s.out.on&&s.out.volume.value<.5,'lower at first');for(let i=0;i<5;i++)s.frame(.2);await s.wait(30);assert.equal(s.out.on,false,'then it waits');assert.equal(s.out.nodes.length,1,'nothing is lost yet');
  s.emit({type:'heard',text:'لا'});await s.wait(30);assert.equal(s.out.on,true);
  const cut=s.log.find(x=>x.startsWith('cut '));assert.ok(cut.length>15&&cut.length<90);assert.equal(s.out.nodes.length,0);await s.wait(450);assert.ok(!has(s.log,'play'));assert.equal(s.sent[0].response.ok,false);
  s.emit({type:'heard',text:'لا، هات كوميدي'});s.emit({type:'said',text:'حاضر'});s.sound(1);await s.hear(1.3);assert.ok(has(s.log,'said حاضر'));
});
test('a noise that was no word takes nothing away, and sound that comes in jerks is not chopped',async t=>{
  const s=await stage(t);s.emit({type:'said',text:'كلام طويل '.repeat(12)});s.sound(9);await s.hear(2);
  for(let i=0;i<12;i++)s.frame(.2);await s.wait(30);assert.equal(s.out.on,false);await s.wait(2900);assert.equal(s.out.on,true);assert.equal(s.out.volume.value,1);assert.equal(s.out.nodes.length,1);assert.ok(!s.log.some(x=>x.startsWith('cut')));
  await s.hear(8);const at=s.out.currentTime;s.sound(1);const first=s.out.nodes[0].end-1-at;assert.ok(first>.2,'more is kept in hand after it ran dry');s.sound(1);assert.equal(s.out.nodes[1].end-s.out.nodes[0].end,1);
});
test('the rest of an answer that was cut is never heard, and a question written late cuts nothing',async t=>{
  const s=await stage(t);s.emit({type:'said',text:'أول الكلام وبعده كلام'});s.sound(5);await s.hear(.5);s.emit({type:'heard',text:'سؤالي'});assert.ok(has(s.log,'late سؤالي'));assert.equal(s.out.nodes.length,1);
  await s.hear(2.5);s.emit({type:'heard',text:'استنى'});assert.ok(has(s.log,'heard استنى'));assert.equal(s.out.nodes.length,0);
  s.sound(3);s.emit({type:'said',text:'باقي قديم'});assert.equal(s.out.nodes.length,0);s.emit({type:'interrupted'});s.emit({type:'turn'});s.sound(1);assert.equal(s.out.nodes.length,1);
  assert.ok(!s.log.some(x=>x.includes('قديم')));
});
test('on a phone the first word of a quick answer is heard, and its own echo is not',async()=>{
  const {openEar}=await import('../public/shared/talk.js');
  const run=(levels,talking)=>{let now=1000,n=0;const sent=[],ear=openEar({send:p=>sent.push(p[0]||0),busy:()=>n<=talking,cut:()=>sent.push('cut'),clock:()=>now});for(const l of levels){n++;now+=100;ear(new Uint8Array(4).fill(n),l);}return sent;};
  // Ten frames of its own voice, then an answer at once: every frame of the answer goes out.
  const quick=run([...Array(10).fill(.05),.07,.07,.07,.07,.07],10);assert.ok([11,12,13,14,15].every(n=>quick.includes(n)),quick.join());assert.ok(!quick.includes(5));
  // The room rings on for a moment and nobody speaks: nothing of it goes out.
  const ring=run([...Array(10).fill(.05),.03,.01,.004,.003,.003],10);assert.ok(![9,10,11,12].some(n=>ring.includes(n)),ring.join());
  assert.ok(run([...Array(10).fill(.05),.3,.3,.3,.3],20).includes('cut'));
});
