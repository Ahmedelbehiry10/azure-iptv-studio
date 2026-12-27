import test from 'node:test';import assert from 'node:assert/strict';import {generateKeyPairSync} from 'node:crypto';import {readFileSync} from 'node:fs';import Module from 'node:module';
import {APPS,letter,opened} from '../scripts/release/publish.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
globalThis.localStorage??={getItem:()=>null,setItem(){}};
/** The updater of Windows without Electron around it. */
const updater=(()=>{const before=Module._load;Module._load=function(name,...a){return name==='electron'?{app:{getVersion:()=>'6.6.0',getPath:()=>'.',isPackaged:true},net:{}}:before.call(this,name,...a);};try{return Module.createRequire(import.meta.url)('../desktop/updater.cjs');}finally{Module._load=before;}})();
const DAY=86400000;
test('Windows counts three days from the first word of a newer version',()=>{
 const {remember,ASKED}=updater;assert.equal(ASKED,3*DAY);
 const first=remember(null,'6.6.0','6.7.0',10*DAY);assert.deepEqual(first,{version:'6.7.0',at:10*DAY});
 assert.deepEqual(remember(first,'6.6.0','6.8.0',12*DAY),{version:'6.8.0',at:10*DAY},'a still newer one does not begin the days again');
 assert.equal(remember(first,'6.7.0','',12*DAY),null,'it is in its place');
 assert.equal(remember(first,'6.7.0','6.8.0',12*DAY).at,12*DAY);
 assert.equal(remember({version:'6.7.0',at:20*DAY},'6.6.0','6.7.0',12*DAY).at,12*DAY,'a clock that was set back');
});
test('Windows puts a ready version in place when the app is closed, never when the computer shuts down',()=>{
 const main=read('desktop/main.cjs');assert.match(main,/!restoring && !sessionEnding && updater\?\.view\(\)\.status === 'ready'/);
 assert.match(updater.APPLY_SCRIPT,/if \(\$c\.Open\)/);assert.doesNotMatch(read('public/azure-update.js'),/setAuto/);
});
test('the letter to the apps carries the signature of its key alone',()=>{
 const a=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey,b=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey,apps={tv:{code:2,news:{ar:'جديد'}}};
 assert.deepEqual(opened(letter(apps,a),a),apps);assert.throws(()=>opened(letter(apps,a),b));
 for(const x of Object.values(APPS))assert.match(x.file,/^[A-Za-z][\w.-]{0,60}\.apk$/);
});
test('every part of Android names itself, and looks where the tool publishes',()=>{
 const shop=read('mobile/android/common/java/com/ahmedelbehiry/renew/Shop.java');assert.match(shop,/releases\/download\/tv\/", LETTER = "infinity-update\.json"/);
 for(const [k,p] of [['phone','app/src/main'],['tv','app/src/tv'],['home','launcher/src/main']])assert.match(read(`mobile/android/${p}/AndroidManifest.xml`),new RegExp(`android:name="renew"[^>]*android:value="${k}"`));
});
test('the page of a newer version says what can be done, and holds the person only once the days are over',async()=>{
 const all=read('mobile/www/renewal.js').replaceAll('\r\n','\n'),from=all.indexOf('export function lines'),{lines}=await import('data:text/javascript,'+encodeURIComponent(all.slice(from,all.indexOf('\n}',from)+2))),v={state:'new',left:2.4*DAY,must:false};
 assert.equal(lines(v).days,3);assert.equal(lines(v).pass,true);
 assert.equal(lines({...v,must:true,left:0}).pass,false);assert.equal(lines({...v,must:true,left:0,state:'line'},1).pass,true,'a line that is down shuts nobody out');
 assert.equal(lines({...v,must:true,state:'run'},1).pass,false);assert.equal(lines({...v,state:'run'}).main,'جار التنزيل');
});
