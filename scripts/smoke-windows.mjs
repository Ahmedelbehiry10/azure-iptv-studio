import { _electron as electron } from 'playwright-core';
import {testProvider} from './qa-provider.mjs';
import {verifyCatalogAndPlayer} from './ui-regressions.mjs';
import assert from 'node:assert/strict';
import os from 'node:os';
import {mkdtemp,mkdir,rm,copyFile} from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createOfflineLibrary} from '../desktop/offline-library.mjs';

const temp=await mkdtemp(path.join(os.tmpdir(),'azure-window-'));
let desktop,provider,page;
try{
 const data=path.join(temp,'data');await mkdir(data);
 const video=path.join(temp,'smoke.mp4');
 const english=path.join(temp,'english.wav');
 execFileSync(path.resolve('tools','ffmpeg.exe'),['-v','error','-i',path.resolve('build-fixtures','speech.wav'),'-ar','44100','-ac','2',english]);
 execFileSync(path.resolve('tools','ffmpeg.exe'),['-v','error','-f','lavfi','-i','color=c=navy:s=120x90:r=10','-t','12','-c:v','libx264','-threads','1',video]);
 const library=createOfflineLibrary(data);const other=path.join(temp,'second.mp4');await copyFile(video,other);await library.addFiles([video,other]);
 desktop=await electron.launch({executablePath:path.resolve(process.argv[2]),args:['--disable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+english,'--user-data-dir='+path.join(temp,'profile')],env:{...process.env,NOVA_DATA_DIR:data,NOVA_NO_OPEN:'1'},timeout:45000});
 page=await desktop.firstWindow();await page.waitForLoadState();
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 await page.locator('#sidebar [data-view=unified]').click();
 await page.locator('[data-mode=offline]').click();await page.locator('[data-action=offline-play]').first().click();
 await page.waitForFunction(()=>document.querySelector('#video').currentTime>0.1);
 const state=()=>page.evaluate(()=>({title:document.querySelector('#watchTitle').textContent,src:document.querySelector('#video').currentSrc,open:!document.querySelector('#playerModal').classList.contains('hidden'),time:document.querySelector('#video').currentTime}));
 const first=await state();
 await page.locator('.art-control-azure-pip button').evaluate(el=>el.click());
 await page.waitForSelector('body.mini-playback');assert.ok(await page.locator('#restoreMini').isVisible());
 await page.waitForFunction(()=>!document.querySelector('.app-shell').inert);await page.locator('#restoreMini').click();await page.waitForFunction(()=>!document.body.classList.contains('mini-playback'));
 const after=await state();assert.equal(after.src,first.src);assert.equal(after.title,first.title);assert.ok(after.open&&after.time>=first.time);
 await page.locator('#watchBack').evaluate(el=>el.click());assert.equal(await page.locator('#playerModal').isVisible(),false);
 provider=await testProvider(temp,path.resolve('tools','ffmpeg.exe'));await verifyCatalogAndPlayer(page,provider);
 async function checkSpeech(language,pattern){
   const choice=page.locator('#voiceLanguage');await choice.selectOption(language);await page.reload();
   assert.equal(await choice.inputValue(),language);assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
   await page.bringToFront();
   await page.evaluate(()=>{
     const history=window.__voiceQA=[];
     const note=(s)=>{if(history.at(-1)!==s&&history.length<40)history.push(s);};
     const status=document.querySelector('#voiceStatus'),button=document.querySelector('#voiceSearch');
     new MutationObserver(()=>note(status.textContent+' / '+button.title)).observe(status,{childList:true,subtree:true});
     const devices=navigator.mediaDevices,open=devices.getUserMedia.bind(devices);
     devices.getUserMedia=async constraints=>{try{const stream=await open(constraints);note('microphone '+stream.getAudioTracks().map(t=>t.readyState).join(','));return stream;}catch(error){note('getUserMedia '+error.name+': '+error.message);throw error;}};
     if(!window.AudioWorklet)return;
     const original=AudioWorklet.prototype.addModule;
     AudioWorklet.prototype.addModule=async function(...args){try{const result=await original.apply(this,args);note('worklet ready');return result;}catch(error){note('audio worklet '+error.name+': '+error.message);throw error;}};
   });
   await page.locator('#voiceSearch').click();
   await page.waitForFunction(()=>window.__voiceQA.includes('microphone live')&&document.querySelector('#voiceSearch').dataset.voiceState==='listen',null,{timeout:20000});
   assert.ok(await choice.isDisabled());await page.waitForTimeout(12200);await page.locator('#voiceSearch').click();
   await page.waitForFunction(regex=>{
     const finished=!document.querySelector('#voiceLanguage').disabled;
     return finished&&new RegExp(regex,'iu').test(document.querySelector('#searchInput').value);
   },pattern,{timeout:150000});
   assert.ok(await choice.isEnabled());console.log('Verified microphone input, language '+language+' and Arabic interface.');
 }
 await checkSpeech('en','country|fellow americans');
 await desktop.close();desktop=null;
 const arabic=path.join(temp,'arabic.wav');execFileSync(path.resolve('tools','ffmpeg.exe'),['-v','error','-i',path.resolve('tests/fixtures/fleurs-ar-eg-1993.flac'),'-ar','44100','-ac','2',arabic]);
 desktop=await electron.launch({executablePath:path.resolve(process.argv[2]),args:['--disable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+arabic,'--user-data-dir='+path.join(temp,'profile')],env:{...process.env,NOVA_DATA_DIR:data,NOVA_NO_OPEN:'1'},timeout:45000});
 page=await desktop.firstWindow();await page.waitForLoadState();page.on('pageerror',err=>errors.push(err.message));
 await checkSpeech('ar','المحيط|الأطلسي|الاطلسي|عاصفة|الأعاصير');
 assert.deepEqual(errors,[]);console.log('Verified the packaged Windows app, offline playback and mini-player round trip.');
}catch(error){
 if(page){const state=await page.evaluate(()=>({voice:window.__voiceQA,voiceTitle:document.querySelector('#voiceSearch')?.title,documentActive:document.visibilityState,desktopBridge:!!window.novaDesktop?.voiceArm,view:document.querySelector('.catalog-shell')?.dataset.type,viewport:[innerWidth,innerHeight],ratings:[...document.querySelectorAll('.score59')].slice(0,3).map(el=>[el.textContent,el.innerText,getComputedStyle(el).display,el.getBoundingClientRect().toJSON()]),notice:document.querySelector('#watchNotice')?.textContent,player:document.querySelector('#playerState')?.textContent})).catch(()=>null);console.log('Windows UI checkpoint',JSON.stringify(state));}throw error;
}finally{await desktop?.close();await provider?.close();await rm(temp,{recursive:true,force:true,maxRetries:4,retryDelay:250});}
