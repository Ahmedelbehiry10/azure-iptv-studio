// An evening that starts on an Android phone: the server is written down, a film of the subscription goes up from the phone, and a guest in Chrome sees it.
// Needs `adb` with one device, the app installed, ffmpeg, and Chrome. node mobile/test/host.mjs OUTPUT_FOLDER
import {spawn} from 'node:child_process';
import {createWriteStream,mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {networkInterfaces,tmpdir} from 'node:os';
import path from 'node:path';
import {cloudHere} from './cloud.mjs';
import {adb,pageOf,sleep,until,calm,clear} from './phone.mjs';
import {provider} from './provider.mjs';
const out=process.argv[2]||'host',APP='com.ahmedelbehiry.infinitystudio';mkdirSync(out,{recursive:true});
const ip=Object.values(networkInterfaces()).flat().find(a=>a.family==='IPv4'&&!a.internal&&/^(10\.|192\.168\.)/.test(a.address)).address;
const chrome=(port,url)=>spawn(process.env.CHROME||'google-chrome',['--headless=new','--no-sandbox','--window-size=1100,700','--remote-debugging-port='+port,'--disable-features=WebRtcHideLocalIpsWithMdns','--autoplay-policy=no-user-gesture-required','--user-data-dir='+mkdtempSync(path.join(tmpdir(),'page-')),url],{stdio:'ignore'});
const seller=await provider({folder:mkdtempSync(path.join(tmpdir(),'films-')),host:ip}),report={},pages=[chrome(9333,'about:blank')];let shots=0,phone,talk,cloud,guest;
const shot=name=>clear()||writeFileSync(path.join(out,`${++shots}-${name}.png`),adb('exec-out','screencap','-p'));
const click=q=>phone.run(q=>{const b=document.querySelector(q);if(!b)throw Error('no '+q);b.click();},q),at=s=>until('the page '+s,()=>phone.run(s=>document.body.dataset.s===s,s)),fill=(q,v)=>phone.run((q,v)=>{const i=document.querySelector(q);i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));},q,v),tab=k=>click(`.dock button[data-k=${k}]`);
/** What the guest sees: how far the film is, and how many strong colours are in it. */
const seen=()=>guest.run(()=>{const v=document.querySelector('video');if(!v?.videoWidth)return null;const c=document.createElement('canvas');c.width=16;c.height=9;const x=c.getContext('2d');x.drawImage(v,0,0,16,9);const d=x.getImageData(0,0,16,9).data;let n=0;for(let i=0;i<d.length;i+=4)if(Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2])>110)n++;return {t:v.currentTime,colours:n,size:v.videoWidth+'x'+v.videoHeight,sound:v.srcObject.getAudioTracks().length};});
/** Runs in the page of the phone: keeps every step of the film that holds the page for long, and every time the page stood still. */
const watchSteps=()=>{
 const slow=globalThis.__slow=[],t0=performance.now(),keep=(what,from)=>{const ms=Math.round(performance.now()-from);if(ms>400&&slow.length<80)slow.push({at:Math.round((from-t0)/1000),ms,what});};
 for(const [of,names] of [[CanvasRenderingContext2D,['drawImage','getImageData']],[HTMLCanvasElement,['toDataURL','captureStream','getContext']],[HTMLMediaElement,['captureStream','play','pause','load']],[RTCRtpSender,['replaceTrack','setParameters']],[AudioContext,['createMediaStreamSource']]])for(const n of names){const own=of.prototype[n];if(own)of.prototype[n]=function(...a){const from=performance.now();try{return own.apply(this,a);}finally{keep(n+(a[0]?.tagName?' '+a[0].tagName:''),from);}};}
 let last=performance.now();setInterval(()=>{const from=last;last=performance.now();if(last-from>2500&&slow.length<80)slow.push({at:Math.round((from-t0)/1000),ms:Math.round(last-from),what:'the page stood still'});},500);
};
const own=()=>phone.run(()=>{const v=document.querySelector('#film video');return {t:v.currentTime,size:v.videoWidth+'x'+v.videoHeight,paused:v.paused,said:document.querySelector('.s-room .mid')?.textContent||'',note:document.querySelector('#note').textContent};});
const moves=async what=>{const a=await until(what,async()=>{const s=await seen();return s&&s.colours>50&&s;},45000);await sleep(3000);const b=await seen();return {...b,moved:+(b.t-a.t).toFixed(1)};};
try{
 const sfu=await pageOf(9333);cloud=await cloudHere((f,...a)=>sfu.run(f,...a));adb('reverse','tcp:'+cloud.port,'tcp:'+cloud.port);
 adb('shell','wm','size','720x1600');adb('shell','wm','density','280');adb('shell','settings','put','secure','immersive_mode_confirmations','confirmed');adb('shell','pm','grant',APP,'android.permission.RECORD_AUDIO');
 adb('logcat','-c');talk=spawn('adb',['logcat','-v','time'],{stdio:['ignore','pipe','ignore']});talk.stdout.pipe(createWriteStream(path.join(out,'log.txt')));
 adb('shell','am','start','-W','-n',APP+'/.MainActivity');const pid=(await until('the app',()=>adb('shell','pidof',APP).toString().trim())).split(' ')[0];adb('forward','tcp:9334','localabstract:webview_devtools_remote_'+pid);phone=await pageOf(9334);await at('home');await until('the first page',()=>phone.run(()=>!!document.querySelector('.s-home .way')));await sleep(2000);
 await phone.run(watchSteps);await click('.s-home .way');await at('join');await fill('.s-join input[type=url]',`${seller.url}/get.php?username=test&password=test&type=m3u_plus`);await click('.s-join .main');await until('the library',()=>phone.run(()=>!!document.querySelector('.s-home .lead')),60000);
 await tab('empty');await at('empty');await sleep(2500);shot('evening');await click('.s-empty [aria-label="خادم السهرة"]');await at('server');
 await fill('.s-server input[type=url]',cloud.url);await fill('.s-server input[type=password]','a'.repeat(64));await click('.s-server .main');report.refused=await until('the answer to a wrong key',()=>phone.run(()=>/غير صحيح/.test(document.querySelector('#note').textContent)&&document.querySelector('#note').textContent));
 await fill('.s-server input[type=password]',cloud.key);await click('.s-server .main');report.server=await until('the server',()=>phone.run(()=>document.querySelector('.s-server .state.is-good')?.textContent));await sleep(2500);shot('server');
 // The key stays with the shell: the page has it nowhere.
 report.kept=await phone.run(k=>document.body.innerHTML.includes(k)||JSON.stringify(localStorage).includes(k)||[...document.querySelectorAll('input')].some(i=>i.value===k),cloud.key);
 await click('.s-server .bar .round');await at('empty');await tab('movies');await until('the films',()=>phone.run(()=>document.querySelectorAll('.s-movies .poster').length>5));await phone.run(()=>document.querySelectorAll('.s-movies .poster')[1].click());await at('title');await sleep(1500);
 await click('.s-title [aria-label="المشاهدة مع الأصدقاء"]');await at('host');await fill('.s-host input','كريم');await sleep(2500);shot('setup');await click('.s-host form .main');await at('room');
 report.film=await until('the film on the phone',async()=>{const f=await own();report.last=f;return !f.paused&&f.t>2&&f;},45000);await sleep(1500);shot('room');
 await click('.s-room [aria-label="دعوة صديق"]');await sleep(1500);shot('invite');
 report.code=await phone.run(()=>document.querySelector('.sheet .code')?.width>200);
 const url=cloud.invitation();await phone.run(()=>document.querySelector('.sheet header .round').click());
 pages.push(chrome(9335,url));guest=await pageOf(9335,p=>p.url.startsWith(cloud.url));await until('the page of the guest',()=>guest.run(()=>!!document.querySelector('input')&&document.readyState==='complete'));await sleep(1500);
 await guest.run(()=>{const i=document.querySelector('input');i.value='ليلى';i.dispatchEvent(new Event('input',{bubbles:true}));i.form.requestSubmit();});await until('the guest at the door',()=>phone.run(()=>/ليلى/.test(document.querySelector('.s-room .ask')?.textContent||'')));await sleep(800);shot('door');await click('.s-room .ask button:not(.no)');
 report.guest=await moves('the film at the guest');shot('together');
 await phone.run(()=>document.querySelector('.s-room').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})));
 // Another film while the room is open: a channel, which comes as a list of parts.
 await click('.s-room .bar .round');await sleep(700);await phone.run(()=>[...document.querySelectorAll('.sheet .row')].find(b=>/إبقاؤها/.test(b.textContent)).click());await at('home');await sleep(1500);shot('away');
 await tab('live');await until('the channels',()=>phone.run(()=>document.querySelectorAll('.chan').length>5));await phone.run(()=>document.querySelectorAll('.chan-go')[1].click());await at('room');await sleep(2500);
 report.channel=await until('the channel on the phone',async()=>{const f=await own();report.last=f;return !f.paused&&f.t>1&&/النيل/.test(await phone.run(()=>document.querySelector('.s-room .head').textContent))&&f;},45000);report.guestChannel=await moves('the channel at the guest');shot('channel');
 await phone.run(()=>document.querySelector('.s-room').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})));await click('.s-room .bar .round');await sleep(700);await click('.sheet .is-bad');await at('empty');report.over=await until('the end at the guest',()=>guest.run(()=>/انتهت|قفل|خلصت/.test(document.body.textContent)));
 report.problems=[...phone.problems,...guest.problems];if(report.problems.length||report.kept||!report.code||report.guest.moved<1||report.guestChannel.moved<1||!report.guest.sound)throw Error('not right');report.result='PASSED';
}catch(e){report.result='FAILED: '+e.message;process.exitCode=1;try{shot('failed');report.page=await phone.run(()=>document.body.dataset.s+' '+document.querySelector('#note').textContent);report.problems=phone.problems;}catch{}}
report.slow=await phone?.run(()=>globalThis.__slow).catch(e=>e.message);
talk?.kill();writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));console.log(report);phone?.close();cloud?.close();for(const p of pages)p.kill();seller.close();setTimeout(()=>process.exit(),500);
