import {test} from 'node:test';
import assert from 'node:assert/strict';
const track=kind=>({kind,readyState:'live',stop(){}}),made=[];let frames=()=>0;
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},drawImage(){}}),captureStream:()=>({getVideoTracks:()=>[track('video')]})})};
globalThis.AudioContext=class{resume(){return Promise.resolve();}createMediaStreamDestination(){return {stream:{getAudioTracks:()=>[track('audio')]}};}createMediaStreamSource(){return {connect(){},disconnect(){}};}close(){}};
globalThis.MediaStream=class{};globalThis.WebSocket=class{addEventListener(){}send(){}close(){}};
globalThis.RTCRtpSender={getCapabilities:()=>({codecs:['video/VP9','video/H264','video/VP8'].map(mimeType=>({mimeType}))})};
globalThis.RTCPeerConnection=class{
 constructor(){this.all=[];this.connectionState='new';this.iceGatheringState='complete';made.push(this);}
 addTransceiver(t){const x={mid:String(this.all.length),receiver:{track:null},sender:{track:t,getParameters:()=>({encodings:[{}]}),setParameters:async()=>{},replaceTrack:async n=>{x.sender.track=n;},getStats:async()=>new Map([['a',{type:'outbound-rtp',framesEncoded:frames()}]])},setCodecPreferences(l){x.first=l[0].mimeType;}};this.all.push(x);return x;}
 getTransceivers(){return this.all;}async createOffer(){return {type:'offer',sdp:'o'};}async setLocalDescription(d){this.localDescription=d;}async setRemoteDescription(){}close(){this.closed=true;}
};
const {preferCard}=await import('../public/party/rtc.js'),{onlineParty}=await import('../public/party/online.js');
test('without a part of the device that makes H.264, VP8 goes first',()=>{
 for(const [card,want] of [[true,'video/H264'],[false,'video/VP8']]){const pc=new RTCPeerConnection();pc.addTransceiver(track('video'));preferCard(pc,card);assert.equal(pc.all[0].first,want);}
});
/** An evening whose line to the server is answered at once, and whose clock is turned by hand. */
async function evening({playing=()=>true,...x}={}){
 made.length=0;const now=Date.now,film=track('video');let at=1000;Date.now=()=>at;
 const net=onlineParty({open:async()=>({base:'https://room.test',owner:'o',invite:'i'}),film:()=>({getTracks:()=>[film]}),steady:()=>true,video:{addEventListener(){},removeEventListener(){}},playing,failed(){},notice(){},line:()=>({ask:async()=>({gen:1,sdp:'a'}),close(){}}),...x});
 await net.api('create');const settle=async()=>{for(let k=0;k<30;k++)await new Promise(r=>setImmediate(r));},second=async()=>{at+=1000;net.cast(true);await settle();const pc=made.at(-1);if(pc&&pc.connectionState==='new'){pc.connectionState='connected';pc.onconnectionstatechange?.();await settle();}};
 return {second,end(){net.close();Date.now=now;}};
}
test('a film that runs and gives no pictures is sent once more in the other way, and only once',async()=>{
 frames=()=>0;const e=await evening();try{for(let k=0;k<30;k++)await e.second();assert.deepEqual(made.map(p=>p.all[0].first),['video/H264','video/VP8']);assert.equal(made[0].closed,true);}finally{e.end();}
});
test('a film that goes well, or stands, keeps the way it has',async()=>{
 let n=0;frames=()=>n+=24;let e=await evening();try{for(let k=0;k<30;k++)await e.second();assert.equal(made.length,1);}finally{e.end();}
 frames=()=>0;e=await evening({playing:()=>false});try{for(let k=0;k<30;k++)await e.second();assert.equal(made.length,1);}finally{e.end();}
});
