// A newer version of the app, from the word that it is there to the moment that it stands in its place: told of, put off, and then without a question.
// Needs `adb` with one device, and the packages that the build made beside this folder: the older ones installed, the newer ones as files.
// node mobile/test/renew.mjs OUTPUT_FOLDER phone|tv
import {generateKeyPairSync} from 'node:crypto';import {execFileSync} from 'node:child_process';import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';import http from 'node:http';import path from 'node:path';
import {adb,pageOf,sleep,until,clear} from './phone.mjs';
import {about,letter,told} from '../../scripts/release/publish.mjs';
const [,,out='renew',device='phone']=process.argv,APP='com.ahmedelbehiry.infinitystudio',HOME='com.ahmedelbehiry.infinitylauncher',NEWS='خبر التجربة',report={};mkdirSync(out,{recursive:true});
const sh=(...a)=>adb('shell',...a).toString(),put=(k,v)=>sh('settings',v===undefined?'delete':'put','global','infinity_trial_renew_'+k,...(v===undefined?[]:[String(v)])),press=async(k,ms=900)=>{sh('input','keyevent',String(k));await sleep(ms);};
let shots=0;const shot=name=>{clear();writeFileSync(path.join(out,`${String(++shots).padStart(2,'0')}-${name}.png`),adb('exec-out','screencap','-p'));},code=id=>Number((sh('dumpsys','package',id).match(/versionCode=(\d+)/)||[])[1]);
const front=()=>(sh('dumpsys','window').match(/mCurrentFocus=.*?([\w.]+)\/[\w.]+/)||[])[1]||'',words=()=>{sh('uiautomator','dump','/sdcard/w.xml');return sh('cat','/sdcard/w.xml');};
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048}),stranger=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey,files=device==='tv'?{tv:'test-next-tv.apk',home:'test-next-home.apk'}:{phone:'test-next.apk'},apps={};
for(const [k,f] of Object.entries(files)){const b=readFileSync(f),a=about(b);if(a.kind!==k)throw Error(f+' is '+a.kind);apps[k]={...told(b,{ar:NEWS}),file:f};}
let signer=stranger;const asked=[],server=http.createServer((q,r)=>{asked.push(q.url);const f=Object.values(files).find(f=>q.url==='/'+f);if(q.url==='/infinity-update.json')return r.end(letter(apps,signer));if(!f){r.statusCode=404;return r.end();}r.end(readFileSync(f));});await new Promise(ok=>server.listen(8090,'127.0.0.1',ok));
adb('reverse','tcp:8090','tcp:8090');put('home','http://127.0.0.1:8090/');put('key',publicKey.export({type:'spki',format:'der'}).toString('base64'));put('wait');
const open=async()=>{adb('shell','am','start','-W','-n',APP+'/.MainActivity');const pid=(await until('the app',()=>sh('pidof',APP).trim())).split(' ')[0];adb('forward','tcp:9335','localabstract:webview_devtools_remote_'+pid);const p=await pageOf(9335);await until('the page',()=>p.run(()=>document.body.dataset.s));return p;};
const sheet=p=>p.run(()=>document.querySelector('.back.is-on .renewal')?.textContent||''),newer=async(id,k,ms=90000)=>{const from=Date.now();await until('the new version of '+k,()=>code(id)===apps[k].code,ms);return Date.now()-from;};
const leave=id=>sh('appops','set',id,'REQUEST_INSTALL_PACKAGES','allow');
try{
 // The shop of the emulator renews the services of Google right after the first start, and Android shuts every app that leans on them just then.
 try{sh('pm','disable-user','--user','0','com.android.vending');}catch{}await sleep(9000);
 const k=device==='tv'?'tv':'phone';sh('pm','grant',APP,'android.permission.POST_NOTIFICATIONS');report.before=code(APP);if(report.before>=apps[k].code)throw Error('nothing newer to try');
 // A letter of a stranger is not believed.
 let p=await open();await until('the letter was asked for',()=>asked.length);await sleep(9000);report.stranger=await sheet(p);if(report.stranger)throw Error('it believed a stranger');p.close();
 // The maker's letter: the person is told, and puts it off.
 signer=privateKey;sh('am','force-stop',APP);p=await open();report.told=await until('the word of it',()=>sheet(p),45000);shot('told');if(!report.told.includes(NEWS)||!/3/.test(report.told))throw Error('told '+report.told);
 await p.run(()=>[...document.querySelectorAll('.renewal button')].at(-1).click());await sleep(900);report.later=!await sheet(p);if(!report.later||code(APP)!==report.before)throw Error('later is not later');p.close();
 // The days are over. On a television it comes while nobody uses the app, on a phone before the eyes of the person.
 put('wait',1);
 if(device==='tv'){
  leave(APP);leave(HOME);await press(3,3000);const jobs=()=>sh('cmd','jobscheduler','run','-f',APP,'31');report.job=jobs().trim();report.silent=await newer(APP,'tv');report.asked=front();shot('silent');if(/packageinstaller/.test(report.asked))throw Error('Android asked');
  // The launcher: told, put off, and then at once.
  put('wait');sh('cmd','package','set-home-activity',HOME+'/.Home');report.home=code(HOME);adb('shell','am','start','-n',HOME+'/.Home');await until('the launcher',()=>front()===HOME);await sleep(4000);shot('launcher');if(!words().includes(NEWS))await press(4);
  await until('the word in the launcher',()=>words().includes(NEWS),100000);shot('launcher-told');await press(20);await press(23,1500);report.homeLater=!words().includes(NEWS)&&code(HOME)===report.home;if(!report.homeLater)throw Error('later in the launcher');
  put('wait',1);report.homeMust=await newer(HOME,'home',150000);await sleep(7000);report.homeBack=front();shot('launcher-new');
  // Android lets no app open itself from behind. The home key brings it, so it has to stand up when it is called.
  adb('shell','am','start','-n',HOME+'/.Home');await until('the new launcher',()=>front()===HOME);await sleep(3000);shot('launcher-stands');
 }else{
  sh('am','force-stop',APP);p=await open();report.must=await until('it begins by itself',()=>sheet(p),45000);shot('must');
  // Android wants the leave of the person once. After that nothing is asked.
  report.asks=await until('the question of Android',()=>/packageinstaller/.test(front())&&front(),40000);await sleep(1200);shot('asked');p.close();await press(4,1500);if(code(APP)!==report.before)throw Error('it went in without the leave');
  leave(APP);sh('am','force-stop',APP);p=await open();report.took=await newer(APP,'phone',60000);if(/packageinstaller/.test(front()))throw Error('Android asked again');
  await sleep(6000);report.back=front();report.word=/تم التحديث/.test(sh('dumpsys','notification','--noredact'));shot('after');if(report.back!==APP&&!report.word)throw Error('nothing tells the person that it is done');
 }
 report.after=code(APP);report.sent=asked.length;report.ok=true;
}catch(e){report.error=e.stack;try{shot('error');}catch{}writeFileSync(path.join(out,'log.txt'),(()=>{try{return execFileSync('adb',['logcat','-d','-t','3000'],{maxBuffer:5e7});}catch{return '';}})());}
for(const x of ['home','key','wait'])try{put(x);}catch{}server.close();writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));process.exit(report.ok?0:1);
