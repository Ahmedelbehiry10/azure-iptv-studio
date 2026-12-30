import {checkGuest} from './party-guest-check.mjs';
import {chromium} from 'playwright-core';
import {exercisePlayback} from './windows-stability.mjs';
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
let desktop,provider,page,guestBrowser;
try{
 const data=path.join(temp,'data');await mkdir(data);
 const video=path.join(temp,'smoke.mp4');
 const english=path.join(temp,'english.wav');
 execFileSync(path.resolve('tools','ffmpeg.exe'),['-v','error','-i',path.resolve('build-fixtures','speech.wav'),'-ar','44100','-ac','2',english]);
 execFileSync(path.resolve('tools','ffmpeg.exe'),['-v','error','-f','lavfi','-i','color=c=navy:s=320x180:r=15','-f','lavfi','-i','sine=frequency=500:sample_rate=44100','-t','90','-c:a','aac','-c:v','libx264','-threads','1',video]);
 const library=createOfflineLibrary(data);const other=path.join(temp,'second.mp4');await copyFile(video,other);await library.addFiles([video,other]);
 desktop=await electron.launch({executablePath:path.resolve(process.argv[2]),args:['--disable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+english,'--user-data-dir='+path.join(temp,'profile')],env:{...process.env,NOVA_DATA_DIR:data,NOVA_NO_OPEN:'1'},timeout:45000});
 page=await desktop.firstWindow();await page.waitForLoadState();
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 await page.locator('#sidebar [data-view=unified]').click();
 await page.locator('[data-mode=offline]').click();await page.locator('[data-action=offline-play]').first().click();
 await page.waitForFunction(()=>document.querySelector('#video').currentTime>0.1);
 const state=()=>page.evaluate(()=>({title:document.querySelector('#watchTitle').textContent,src:document.querySelector('#video').currentSrc,open:!document.querySelector('#playerModal').classList.contains('hidden'),time:document.querySelector('#video').currentTime}));
 const first=await state();
 if(process.env.AZURE_PARTY_CHECK==='1'){
  guestBrowser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--allow-loopback-in-peer-connection']});
  const guest=await guestBrowser.newPage();
  guest.on('pageerror',err=>errors.push(err.message));
  await page.locator('.art-control-azure-party button').first().evaluate(el=>el.click());
  await checkGuest(page,guest,desktop);
  await page.locator('#partyPanel form[method=dialog] button').click();
  await guestBrowser.close();guestBrowser=null;
 }
 await page.locator('.art-control-azure-pip button').evaluate(el=>el.click());
 await page.waitForSelector('body.mini-playback');assert.ok(await page.locator('#restoreMini').isVisible());
 await page.waitForFunction(()=>!document.querySelector('.app-shell').inert);await page.locator('#restoreMini').click();await page.waitForFunction(()=>!document.body.classList.contains('mini-playback'));
 const after=await state();assert.equal(after.src,first.src);assert.equal(after.title,first.title);assert.ok(after.open&&after.time>=first.time);
 await page.locator('#watchBack').evaluate(el=>el.click());assert.equal(await page.locator('#playerModal').isVisible(),false);
 provider=await testProvider(temp,path.resolve('tools','ffmpeg.exe'));await verifyCatalogAndPlayer(page,provider);
 assert.equal(await page.locator('#voiceSearch,#voiceLanguage').count(),0);
 await page.locator('#interfaceLanguage').selectOption('en');
 await page.waitForFunction(()=>document.documentElement.lang==='en' && document.documentElement.dir==='ltr');
 await page.reload();
 assert.equal(await page.locator('#interfaceLanguage').inputValue(),'en');
 await page.locator('#interfaceLanguage').selectOption('ar');
 await page.waitForFunction(()=>document.documentElement.dir==='rtl');
 await exercisePlayback(page,desktop);
 assert.deepEqual(errors,[]);console.log('Verified the packaged Windows app, offline playback and mini-player round trip.');
}catch(error){
 // The reason stands on the page of the run, so that it is seen without opening the log.
 if(process.env.GITHUB_ACTIONS)console.log('::error title=Windows app check::'+String(error?.stack||error).replace(/\x1b\[[0-9;]*m/g,'').slice(0,3000).replace(/%/g,'%25').replace(/\r/g,'').replace(/\n/g,'%0A'));
 if(page){const state=await page.evaluate(()=>({voice:window.__voiceQA,voiceTitle:document.querySelector('#voiceSearch')?.title,video:document.querySelector('#video')&&{ready:document.querySelector('#video').readyState,time:document.querySelector('#video').currentTime,paused:document.querySelector('#video').paused,converted:document.querySelector('#video').currentSrc.endsWith('/stream.mp4'),rate:document.querySelector('#channelVariant')?.value,title:document.querySelector('#watchTitle')?.textContent},documentActive:document.visibilityState,desktopBridge:!!window.novaDesktop?.voiceArm,view:document.querySelector('.catalog-shell')?.dataset.type,viewport:[innerWidth,innerHeight],ratings:[...document.querySelectorAll('.score59')].slice(0,3).map(el=>[el.textContent,el.innerText,getComputedStyle(el).display,el.getBoundingClientRect().toJSON()]),notice:document.querySelector('#watchNotice')?.textContent,player:document.querySelector('#playerState')?.textContent})).catch(()=>null);console.log('Windows UI checkpoint',JSON.stringify(state));}throw error;
}finally{await guestBrowser?.close();await desktop?.close();await provider?.close();await rm(temp,{recursive:true,force:true,maxRetries:4,retryDelay:250});}
