// A subscription on an Android phone: it is added, its films, shows and channels are played, and it is there after a new start.
// Needs `adb` with one device, the app installed, and ffmpeg. node mobile/test/library.mjs OUTPUT_FOLDER phone|tablet
import {execFileSync,spawn} from 'node:child_process';
import {createWriteStream,mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {networkInterfaces,tmpdir} from 'node:os';
import path from 'node:path';
import {adb,pageOf,sleep,until,calm,clear} from './phone.mjs';
import {provider} from './provider.mjs';
const out=process.argv[2]||'library',wide=process.argv[3]==='tablet',APP='com.ahmedelbehiry.infinitystudio';mkdirSync(out,{recursive:true});
const ip=Object.values(networkInterfaces()).flat().find(a=>a.family==='IPv4'&&!a.internal&&/^(10\.|192\.168\.)/.test(a.address)).address;
const seller=await provider({folder:mkdtempSync(path.join(tmpdir(),'films-')),host:ip,many:20000}),report={};
let shots=0,phone,talk;
const shot=name=>{clear();const f=path.join(out,`${++shots}-${name}.png`);writeFileSync(f,adb('exec-out','screencap','-p'));return f;};
/** How many of the strong colours of the made film are on the screen. The page itself has none of them. */
const colours=(f,crop='iw:ih:0:0')=>{const b=execFileSync('ffmpeg',['-loglevel','error','-i',f,'-vf',`crop=${crop},scale=16:9:flags=area`,'-f','rawvideo','-pix_fmt','rgb24','-']);let n=0;for(let i=0;i<b.length;i+=3)if(Math.max(b[i],b[i+1],b[i+2])-Math.min(b[i],b[i+1],b[i+2])>110)n++;return n;};
const click=q=>phone.run(q=>{const b=document.querySelector(q);if(!b)throw Error('no '+q);b.click();},q),at=s=>until('the page '+s,()=>phone.run(s=>document.body.dataset.s===s,s)),tab=k=>click(`.dock button[data-k=${k}]`);
const open=async()=>{adb('shell','am','start','-W','-n',APP+'/.MainActivity');const pid=(await until('the app',()=>adb('shell','pidof',APP).toString().trim())).split(' ')[0];adb('forward','tcp:9334','localabstract:webview_devtools_remote_'+pid);phone=await pageOf(9334);await at('home');};
/** The film says itself where it stands. */
const film=()=>phone.run(()=>{const w=document.querySelector('.s-watch'),[m,s]=w.querySelector('.at').textContent.split(':').map(Number);return {t:m*60+s,stuck:w.classList.contains('is-stuck'),error:w.classList.contains('has-error')&&w.querySelector('.trouble p').textContent,name:w.querySelector('.head h2').textContent,ep:w.querySelector('.head small').textContent};});
const runs=(what,from=0)=>until(what,async()=>{const f=await film();if(f.error)report.error=f.error;return !f.stuck&&!f.error&&f.t>from&&f;},45000);
try{
 const [size,density]=wide?['1600x1000','200']:['720x1600','280'];adb('shell','wm','size',size);adb('shell','wm','density',density);
 adb('shell','settings','put','secure','immersive_mode_confirmations','confirmed');
 adb('logcat','-c');talk=spawn('adb',['logcat','-v','time'],{stdio:['ignore','pipe','ignore']});talk.stdout.pipe(createWriteStream(path.join(out,'log.txt')));
 const born=Date.now();await open();await until('the first page',()=>phone.run(()=>!!document.querySelector('.s-home .way')));report.start=Date.now()-born;await sleep(3000);shot('first');await click('.s-home .way');await at('join');
 const join=async pass=>{await phone.run(v=>{const i=document.querySelector('.s-join input[type=url]');i.value=v;document.querySelector('.s-join .main').click();},`${seller.url}/get.php?username=test&password=${pass}&type=m3u_plus`);};
 await join('bad');report.refused=await until('the answer to a wrong word',()=>phone.run(()=>document.querySelector('#note').textContent.trim()));const t=Date.now();await join('test');
 await until('the library',()=>phone.run(()=>!!document.querySelector('.s-home .lead')),90000);report.read=Date.now()-t;await sleep(5000);shot('home');
 await tab('movies');await until('the films',()=>phone.run(()=>document.querySelectorAll('.s-movies .poster').length>=24));await sleep(wide?9000:3000);shot('movies');
 await phone.run(()=>document.querySelectorAll('.s-movies .poster')[1].click());await at('title');await until('the story',()=>phone.run(()=>document.querySelector('.s-title .plot')?.textContent.length>40));await sleep(wide?7000:2500);shot('title');
 const held=()=>{const p=adb('shell','dumpsys','power').toString(),w=adb('shell','dumpsys','window','windows').toString();return {lit:/SCREEN_BRIGHT_WAKE_LOCK\s+'WindowManager/.test(p),power:p.split('\n').filter(l=>/_WAKE_LOCK\s+'/.test(l)).map(l=>l.trim()),by:w.split(/\n(?=\s+Window #)/).filter(b=>/KEEP_SCREEN_ON/.test(b)).map(b=>b.trim().split('\n')[0]),holder:w.split('\n').filter(l=>/HoldScreen/.test(l)).map(l=>l.trim())};};report.screen=[held()];
 await click('.s-title .main');report.film=await runs('the film',2);const f=shot('film');report.seen=colours(f);
 // The screen stays lit while the film runs, and may sleep when it is paused.
 {const lit=()=>{const h=held();report.screen[1]=h;return h.lit;},hold=cmd=>phone.run(async cmd=>{const {shell}=await import('./shell.js');shell.film(cmd);},cmd);
  // Android keeps the screen lit for as long as a debugger is on the page, so what is measured is a page left alone.
  const alone=async(cmd,want,what)=>{await hold(cmd);const from=phone;from.close();try{await until(what,()=>lit()===want,12000);await sleep(2500);if(lit()!==want)throw Error('not for long: '+what);}finally{phone=await pageOf(9334);phone.problems.push(...from.problems);}};
  await alone('pause',false,'the screen that may sleep');await alone('play',true,'the screen that stays lit');report.lit=true;}
 await phone.run(()=>document.querySelector('.s-watch [aria-label="الصوت والترجمة"]').click());report.tracks=await until('the languages',()=>phone.run(()=>{const g=[...document.querySelectorAll('.pick-list')].map(g=>g.querySelectorAll('.row').length);return g.length>1&&g;}));
 await phone.run(()=>[...document.querySelectorAll('.pick-list')].at(-1).querySelectorAll('.row')[1].click());await sleep(1200);shot('languages');
 // The second language of the film has Dolby sound, which this phone cannot decode by itself.
 report.dolby=await phone.run(()=>{const b=document.querySelectorAll('.pick-list')[0].querySelectorAll('.row')[1];b.click();return !b.disabled;});const heard=(await film()).t;report.dolbyRuns=!!await until('the Dolby sound',async()=>{const f=await film();report.dolbySaw=f;return !f.error&&f.t>heard+2;},20000).catch(()=>false);await phone.run(()=>document.querySelector('.sheet header .round')?.click());
 await phone.run(()=>{const r=document.querySelector('.s-watch .track input');r.value=40;r.dispatchEvent(new Event('input'));r.dispatchEvent(new Event('change'));});report.jump=await runs('the jump',40);await sleep(4500);shot('words');
 // Home: the film goes on in a small window, and comes back.
 await calm(phone);adb('shell','input','keyevent','3');await until('the small window',()=>phone.run(()=>document.body.classList.contains('is-float')));await until('the window of Android',()=>/mWindowingMode=pinned|windowingMode=pinned|mode=pinned/.test(adb('shell','dumpsys','activity','activities').toString()),8000);
 const t1=(await film()).t;await sleep(4000);report.small=(await film()).t-t1;shot('small');adb('shell','am','start','-n',APP+'/.MainActivity');await until('the whole app',()=>phone.run(()=>!document.body.classList.contains('is-float')));const back=Date.now();report.whole=await until('the whole film',()=>{const n=colours(shot('whole'));if(n<30)shots--;return n>=30&&n;},25000);report.back=Date.now()-back;
 await calm(phone);adb('shell','input','keyevent','4');await at('title');await sleep(2500);report.again=await phone.run(()=>document.querySelector('.s-title .main').textContent);
 await calm(phone);adb('shell','input','keyevent','4');await at('movies');await tab('series');await until('the shows',()=>phone.run(()=>document.querySelectorAll('.s-series .poster').length>5));await phone.run(()=>document.querySelector('.s-series .poster').click());await until('the episodes',()=>phone.run(()=>document.querySelectorAll('.ep').length>5));await sleep(wide?7000:2000);shot('show');
 await phone.run(()=>document.querySelectorAll('.ep')[2].click());await runs('the episode',1);await phone.run(()=>{const r=document.querySelector('.s-watch .track input');r.value=86;r.dispatchEvent(new Event('change'));});report.next=(await until('the next episode',async()=>{const f=await film();return /الحلقة 4/.test(f.ep)&&f.t>0&&f.t<60&&f;},40000)).ep;
 await calm(phone);adb('shell','input','keyevent','4');await at('title');await sleep(2500);await calm(phone);adb('shell','input','keyevent','4');await at('series');
 await tab('live');await until('the channels',()=>phone.run(()=>document.querySelectorAll('.chan').length>=12));report.live=[];
 // The first channel gives only the stream, the second only the list.
 for(const k of [0,1]){await phone.run(k=>document.querySelectorAll('.chan-go')[k].click(),k);await sleep(2000);await until('channel '+k,()=>phone.run(()=>{const s=document.querySelector('.s-live');return s.classList.contains('has-tv')&&!s.classList.contains('is-stuck')&&!s.classList.contains('has-error');}),40000);await sleep(2500);
  const hole=await phone.run(()=>{const r=document.querySelector('.tv-hole').getBoundingClientRect(),d=devicePixelRatio;return [Math.floor(r.width*d)-4,Math.floor(r.height*d)-4,Math.ceil(r.x*d)+2,Math.ceil(r.y*d)+2].join(':');});report.live.push(colours(shot('channel'),hole));}
 await click('.tv-hole');await at('watch');if(!wide)await until('the phone on its side',()=>phone.run(()=>innerWidth>innerHeight),15000);await sleep(2500);await click('.s-watch .fit');await sleep(1500);report.filled=colours(shot('channel-whole'));
 // The keys at the side of the phone move the glass of the player itself, and the sound of the phone with it. A long touch takes the sound away and gives it back.
 {const loud=()=>phone.run(()=>{const g=document.querySelector('.s-watch .tall');return g.classList.contains('is-on')&&g.querySelector('b').textContent;});adb('shell','input','keyevent','25');const low=await until('the glass of the sound',loud,25000);for(let k=0;k<3;k++)adb('shell','input','keyevent','24');let high=await loud();for(let k=0;k<40&&!(parseInt(high)>parseInt(low));k++){await sleep(200);high=await loud()||high;}shot('loud');report.loud=[low,high];if(!(parseInt(high)>parseInt(low)))throw Error('the sound did not go up: '+report.loud);}
 const one=await phone.run(()=>document.querySelector('.s-watch .head h2').textContent);await click('.s-watch [aria-label="القناة التالية"]');await until('the next channel',()=>phone.run(n=>document.querySelector('.s-watch .head h2').textContent!==n,one));await sleep(1500);
 await click('.s-watch [aria-label="العرض على التلفاز"]');await until('the ways to a television',()=>phone.run(()=>document.querySelectorAll('.sheet .tv-row').length>1&&!document.querySelector('.is-looking')));await sleep(900);shot('televisions');await click('.sheet header .round');await sleep(900);await calm(phone);adb('shell','input','keyevent','4');await at('live');await sleep(2500);await click('.tv-line .round');
 // The assistant: closed until it is called, asks for its key, and keeps it locked. A key that is not real is refused by Google itself.
 adb('shell','pm','grant',APP,'android.permission.RECORD_AUDIO');await click('.summon');await until('the assistant',()=>phone.run(()=>document.querySelector('.mind.is-on .setup:not([hidden])')&&true));await sleep(1500);shot('assistant');
 report.mind=await phone.run(async()=>{const {shell}=await import('./shell.js');return await shell.mind('key-of-the-trial-0123456789abcdef')==='key-of-the-trial-0123456789abcdef'&&!document.querySelector('.orb').classList.contains('is-plain');});await click('.setup .row:last-child');await sleep(900);
 await phone.run(async()=>{const {shell}=await import('./shell.js');shell.remind?.([{id:'1',at:Date.now()+5000,title:'الأهلي - الزمالك',text:'تبدأ الآن'}]);});await sleep(9000);report.remind=/matches/.test(adb('shell','dumpsys','notification','--noredact').toString().split('NotificationRecord').filter(x=>x.includes(APP)).join());
 // A new start of the app: the subscription and its library are kept on the phone.
 report.problems=phone.problems;phone.close();adb('shell','am','force-stop',APP);await open();await until('the library again',()=>phone.run(()=>!!document.querySelector('.s-home .lead')&&!!document.querySelector('.begun')),20000);await sleep(3500);shot('again');report.problems.push(...phone.problems);
 await click('.summon');report.refusal=await until('the word of Google',()=>phone.run(()=>{const t=document.querySelector('.mind .state-word').textContent;return /جوجل|إنترنت|الميكروفون|مفتاح/.test(t)&&t;}),30000);await sleep(700);shot('refused');await click('.mind [aria-label="إغلاق المساعد"]');await sleep(900);
 // The subscription is taken away, with all that was kept of it.
 await click('.s-home [aria-label="حسابي"]');await at('me');await click('.subs .pass');await sleep(900);await click('.sheet .is-bad');await sleep(900);await click('.sheet .is-bad');await at('home');report.away=await until('the empty first page',()=>phone.run(()=>!!document.querySelector('.s-home .way')));
 if(report.problems.length||!/رفض/.test(report.refused)||report.seen<30||report.whole<30||report.live.some(n=>n<60)||report.filled<60||report.small<2||!/متابعة/.test(report.again)||!report.mind||!report.dolby||!report.dolbyRuns||!/المفتاح/.test(report.refusal))throw Error('not right');
 report.result='PASSED';
}catch(e){report.result='FAILED: '+e.message;process.exitCode=1;try{shot('failed');report.page=await phone.run(()=>document.body.dataset.s+' '+document.body.className+' '+document.querySelector('#note').textContent);}catch{}}
talk?.kill();writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));console.log(report);phone?.close();seller.close();setTimeout(()=>process.exit(),500);
