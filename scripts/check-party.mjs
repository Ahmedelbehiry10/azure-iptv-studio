import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startServer} from '../server.mjs';
const app=await startServer();
let browser;
try{
 browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--allow-loopback-in-peer-connection']});
 const host=await browser.newPage(),guest=await browser.newPage();
 for(const p of [host,guest]){
  p.setDefaultTimeout(15000);
  p.on('pageerror',e=>console.warn(e.message));
 }
 await host.goto(app.url);
 await host.evaluate(async()=>{
  document.querySelector('#playerModal').classList.remove('hidden');
  const canvas=document.createElement('canvas');
  canvas.width=320;canvas.height=180;
  const ctx=canvas.getContext('2d');
  setInterval(()=>{ctx.fillStyle='red';ctx.fillRect(0,0,320,180);ctx.fillStyle='white';ctx.fillText(String(Date.now()),15,30)},60);
  const audio=new AudioContext(),tone=audio.createOscillator(),out=audio.createMediaStreamDestination();
  tone.connect(out);tone.start();await audio.resume();
  const v=document.querySelector('#video');
  v.srcObject=new MediaStream([...canvas.captureStream(15).getTracks(),...out.stream.getTracks()]);
  await v.play();
  document.querySelector('#sourceChoices').showPopover();
 });
 await host.click('#partyEntry');
 await host.check('#partyConsent input');
 await host.check('#partyWait');
 await host.click('#partyStart');
 await host.waitForFunction(()=>!!document.querySelector('#partyPanel input[readonly]').value);
 await guest.goto(await host.inputValue('#partyPanel input[readonly]'));
 await guest.fill('input','Test guest');
 await guest.click('form button');
 await host.waitForSelector('#partyMembers button');
 assert.equal(await guest.evaluate(()=>!!document.querySelector('video').srcObject),false);
 await host.click('#partyMembers button:first-of-type');
 await guest.waitForSelector('.azureLounge header button');
 await guest.fill('.azureLounge input','Hello room');
 await guest.click('.azureLounge form button');
 await host.waitForFunction(()=>document.querySelector('.azureLounge [role=log]').textContent.includes('Hello room'));
 assert.equal(await host.isDisabled('.azureLounge header button'),true);
 await guest.click('.azureLounge header button');
 await host.click('.azureLounge header button');
 await guest.waitForFunction(()=>document.querySelector('.azureLounge strong').textContent.includes('يبدأ'));
 assert.equal(await guest.evaluate(()=>!!document.querySelector('video').srcObject),false);
 await guest.waitForFunction(()=>document.querySelector('video').currentTime>0.5);
 const result=await guest.evaluate(()=>{
  const v=document.querySelector('video');
  return {width:v.videoWidth,tracks:v.srcObject.getTracks().map(t=>t.kind).sort()};
 });
 console.log(result);
 assert.deepEqual(result,{width:320,tracks:['audio','video']});
 await host.click('#partyStop');
 await guest.waitForFunction(()=>!document.querySelector('video').srcObject);
 console.log('Guest received media, then disconnected');
}finally{await browser?.close();await app.close()}
