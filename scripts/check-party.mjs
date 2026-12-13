import {checkGuest} from './party-guest-check.mjs';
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
 await checkGuest(host,guest);
}finally{await browser?.close();await app.close()}
