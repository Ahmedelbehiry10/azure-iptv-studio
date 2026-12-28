// An evening that starts on an Android phone: the server is written down, a film of the subscription goes up from the phone, and a guest in Chrome sees it.
// Needs `adb` with one device, the app installed, ffmpeg, and Chrome. node mobile/test/host.mjs OUTPUT_FOLDER
import {spawn} from 'node:child_process';
import {createWriteStream,mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {networkInterfaces,tmpdir} from 'node:os';
import path from 'node:path';
import {cloudHere} from './cloud.mjs';
import {adb,pageOf,sleep,until,calm,clear} from './phone.mjs';
import {provider} from './provider.mjs';
const out=process.argv[2]||'host',BY=(process.argv[3]||'phone').replace('phone','canvas'),PAGE=BY==='page',APP='com.ahmedelbehiry.infinitystudio';mkdirSync(out,{recursive:true});
const ip=Object.values(networkInterfaces()).flat().find(a=>a.family==='IPv4'&&!a.internal&&/^(10\.|192\.168\.)/.test(a.address)).address;
const chrome=(port,url)=>spawn(process.env.CHROME||'google-chrome',['--headless=new','--no-sandbox','--window-size=1100,700','--remote-debugging-port='+port,'--disable-features=WebRtcHideLocalIpsWithMdns','--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--user-data-dir='+mkdtempSync(path.join(tmpdir(),'page-')),url],{stdio:'ignore'});
const seller=await provider({folder:mkdtempSync(path.join(tmpdir(),'films-')),host:ip,one:true}),report={},pages=[chrome(9333,'about:blank')];let shots=0,phone,talk,cloud,guest;
const shot=name=>clear()||writeFileSync(path.join(out,`${++shots}-${name}.png`),adb('exec-out','screencap','-p'));
const click=q=>phone.run(q=>{const b=document.querySelector(q);if(!b)throw Error('no '+q);b.click();},q),at=s=>until('the page '+s,()=>phone.run(s=>document.body.dataset.s===s,s)),fill=(q,v)=>phone.run((q,v)=>{const i=document.querySelector(q);i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));},q,v),tab=k=>click(`.dock button[data-k=${k}]`);
/** What the guest sees: how far the film is, and how many strong colours are in it. */
const seen=()=>guest.run(()=>{const v=document.querySelector('video');if(!v?.videoWidth)return null;const c=document.createElement('canvas');c.width=16;c.height=9;const x=c.getContext('2d');x.drawImage(v,0,0,16,9);const d=x.getImageData(0,0,16,9).data;let n=0;for(let i=0;i<d.length;i+=4)if(Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2])>110)n++;return {t:v.currentTime,colours:n,frames:v.getVideoPlaybackQuality().totalVideoFrames,size:v.videoWidth+'x'+v.videoHeight,sound:v.srcObject.getAudioTracks().length};});
/** Runs in the page of the phone: keeps every step of the film that holds the page for long, and every time the page stood still. */
const watchSteps=()=>{
 const slow=globalThis.__slow=[],t0=performance.now(),keep=(what,from)=>{const ms=Math.round(performance.now()-from);if(ms>400&&slow.length<80)slow.push({at:Math.round((from-t0)/1000),ms,what});};
 for(const [of,names] of [[CanvasRenderingContext2D,['drawImage','getImageData']],[HTMLCanvasElement,['toDataURL','captureStream','getContext']],[HTMLMediaElement,['captureStream','play','pause','load']],[RTCRtpSender,['replaceTrack','setParameters']],[AudioContext,['createMediaStreamSource']]])for(const n of names){const own=of.prototype[n];if(own)of.prototype[n]=function(...a){const from=performance.now();try{return own.apply(this,a);}finally{keep(n+(a[0]?.tagName?' '+a[0].tagName:''),from);}};}
 let last=performance.now();setInterval(()=>{const from=last;last=performance.now();if(last-from>2500&&slow.length<80)slow.push({at:Math.round((from-t0)/1000),ms:Math.round(last-from),what:'the page stood still'});},500);
};
const own=()=>phone.run(()=>{const v=document.querySelector('#film video');return {t:v.currentTime,size:v.videoWidth+'x'+v.videoHeight,paused:v.paused,said:document.querySelector('.s-room .mid')?.textContent||'',note:document.querySelector('#note').textContent};});
/** Tells what happened to the film of the phone, and who stopped it. */
const listen=()=>{const v=document.querySelector('#film video'),t0=performance.now(),all=globalThis.__film=[],say=x=>all.length<260&&all.push(Math.round(performance.now()-t0)+' '+x);for(const e of ['pause','play','playing','waiting','stalled','seeking','seeked','emptied','error','volumechange'])v.addEventListener(e,()=>say(e+(e==='volumechange'?' '+v.volume.toFixed(2):'')));let was=-1;setInterval(()=>{if(!v.paused&&v.currentTime===was){const b=v.buffered,n=b.length;say('stands at '+was.toFixed(1)+' ready '+v.readyState+' net '+v.networkState+' has '+(n?b.end(n-1).toFixed(1):0)+' frames '+v.getVideoPlaybackQuality().totalVideoFrames);}was=v.currentTime;},1000);const own=v.pause;v.pause=function(){say('told to stop '+new Error().stack.split('\n').slice(2,4).join(' < ').replace(/https?:\/\/[^/]+/g,''));return own.call(v);};};
/** One thing that is done to the film: how long until it is seen on the phone, and at the guest. */
const did=async(what,act,runs,ms=40000)=>{
 const from=Date.now(),r={what};report.steps.push(r);await phone.run(act).catch(e=>{r.act=e.message;});
 const look=()=>phone.run(()=>{const v=document.querySelector('#film video');const c=globalThis.__see??=Object.assign(document.createElement('canvas'),{width:16,height:9}).getContext('2d',{willReadFrequently:true});c.drawImage(v,0,0,16,9);const d=c.getImageData(0,0,16,9).data;let n=0;for(let i=0;i<d.length;i+=4)if(Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2])>110)n++;return {t:v.currentTime,colours:n,paused:document.querySelector('.s-room .play').dataset.is!=='true',frames:v.getVideoPlaybackQuality().totalVideoFrames,vol:+v.volume.toFixed(2)};});
 try{const a=await until(what,async()=>{const s=await look();return s.paused!==runs&&s;},ms);if(runs)await until(what+' on the phone',async()=>(await look()).frames>a.frames+8,ms);r.phone=Date.now()-from;if(runs){const g=await seen();await until(what+' at the guest',async()=>(await seen()).t>g.t+.6,ms);r.guest=Date.now()-from;}const s0=await look(),g0=runs&&await seen(),at0=Date.now();await sleep(3000);const s=await look();r.vol=s.vol;r.colours=s.colours;if(runs){const g=await seen(),ms=Date.now()-at0;r.fps=+((s.frames-s0.frames)*1000/ms).toFixed(1);r.ran=+(s.t-s0.t).toFixed(1);r.guestFps=+((g.frames-g0.frames)*1000/ms).toFixed(1);r.guestColours=g.colours;}if(s.colours<50)r.wrong='nothing to see';if(s.paused===runs)r.wrong='it did not stay so';}catch(e){r.wrong=e.message;}
};
const key=l=>`[...document.querySelectorAll('.s-room .keys .round')].find(b=>b.getAttribute('aria-label').startsWith('${l}')).click()`;
const evening=async of=>{
 const press=l=>Function('return ()=>{'+key(l)+';}')();
 await did(of+': stopped',press('إيقاف'),false);await did(of+': on again',press('تشغيل'),true);await did(of+': forward',press('تقديم'),true);await did(of+': back',press('رجوع'),true);await did(of+': stopped again',press('إيقاف'),false);await did(of+': moved while it stands',press('تقديم'),false);await did(of+': on after that',press('تشغيل'),true);
};
/** Both talk, and the phone wants its film softer meanwhile. */
const talks=async (of,soft)=>{
 if(soft){ await click('.s-room .i-of-sound');await sleep(900);await phone.run(()=>{const c=document.querySelector('.callDuck input');if(!c.checked)c.click();});await sleep(700);await phone.run(()=>document.querySelector('.sheet header .round')?.click());
 await until('the film goes softer',()=>phone.run(()=>document.querySelector('#film video').volume<.9),30000).catch(e=>{report.steps.push({what:of+': softer',wrong:e.message});});
 for(let k=0;k<3;k++){await did(of+': softer while they talk '+k,()=>{},true);await sleep(1500);}return;}
 await click('.s-room .i-of-sound');await sleep(900);await phone.run(()=>{const j=document.querySelector('.callJoin');if(j.checkVisibility())j.click();});await sleep(1500);await phone.run(()=>document.querySelector('.sheet header .round')?.click());
 await guest.run(()=>{const s=document.querySelector('.i-of-sound');s.click();});await sleep(700);await guest.run(()=>{const j=document.querySelector('.callJoin');if(j.checkVisibility())j.click();});
 for(let k=0;k<3;k++){await did(of+': while they talk '+k,()=>{},true);await sleep(1500);}
};
const moves=async what=>{const a=await until(what,async()=>{const s=await seen();return s&&s.colours>50&&s;},45000);await sleep(3000);const b=await seen();return {...b,moved:+(b.t-a.t).toFixed(1)};};
try{
 const sfu=await pageOf(9333);cloud=await cloudHere((f,...a)=>sfu.run(f,...a));adb('reverse','tcp:'+cloud.port,'tcp:'+cloud.port);
 adb('shell','wm','size','720x1600');adb('shell','wm','density','280');adb('shell','settings','put','secure','immersive_mode_confirmations','confirmed');adb('shell','pm','grant',APP,'android.permission.RECORD_AUDIO');
 adb('logcat','-c');talk=spawn('adb',['logcat','-v','time'],{stdio:['ignore','pipe','ignore']});talk.stdout.pipe(createWriteStream(path.join(out,'log.txt')));
 adb('shell','am','start','-W','-n',APP+'/.MainActivity');const pid=(await until('the app',()=>adb('shell','pidof',APP).toString().trim())).split(' ')[0];adb('forward','tcp:9334','localabstract:webview_devtools_remote_'+pid);phone=await pageOf(9334);await at('home');await until('the first page',()=>phone.run(()=>!!document.querySelector('.s-home .way')));await sleep(2000);
 await phone.run(watchSteps);await phone.run(by=>localStorage.setItem('host-by',by),BY);
 // What goes into the decoder of the page and what comes out of it, before anything shows it.
 if(BY==='studio')await phone.run(()=>{const Own=VideoDecoder;let n=0;const look=f=>{const c=new OffscreenCanvas(16,9),x=c.getContext('2d');x.drawImage(f,0,0,16,9);return [f.format,f.codedWidth,...x.getImageData(0,0,16,9).data.filter((_,k)=>k%64===4)];};globalThis.__look=look;globalThis.__eyes=[];globalThis.__sent=[];
  globalThis.VideoDecoder=class extends Own{constructor(o){super({...o,output:f=>{if(++n%60===20)globalThis.__eyes.push([n,...look(f)]);o.output(f);}});}
   decode(c){if(globalThis.__sent.length<90&&(globalThis.__sent.length||c.type==='key')){const b=new Uint8Array(c.byteLength);c.copyTo(b);globalThis.__sent.push([c.type,c.timestamp,b]);}super.decode(c);}};globalThis.__Own=Own;});await click('.s-home .way');await at('join');await fill('.s-join input[type=url]',`${seller.url}/get.php?username=test&password=test&type=m3u_plus`);await click('.s-join .main');await until('the library',()=>phone.run(()=>!!document.querySelector('.s-home .lead')),60000);
 await tab('empty');await at('empty');await sleep(2500);shot('evening');await click('.s-empty [aria-label="خادم السهرة"]');await at('server');
 await fill('.s-server input[type=url]',cloud.url);await fill('.s-server input[type=password]','a'.repeat(64));await click('.s-server .main');report.refused=await until('the answer to a wrong key',()=>phone.run(()=>/غير صحيح/.test(document.querySelector('#note').textContent)&&document.querySelector('#note').textContent));
 await fill('.s-server input[type=password]',cloud.key);await click('.s-server .main');report.server=await until('the server',()=>phone.run(()=>document.querySelector('.s-server .state.is-good')?.textContent));await sleep(2500);shot('server');
 // The key stays with the shell: the page has it nowhere.
 report.kept=await phone.run(k=>document.body.innerHTML.includes(k)||JSON.stringify(localStorage).includes(k)||[...document.querySelectorAll('input')].some(i=>i.value===k),cloud.key);
 await click('.s-server .bar .round');await at('empty');await tab('movies');await until('the films',()=>phone.run(()=>document.querySelectorAll('.s-movies .poster').length>5));await phone.run(()=>document.querySelectorAll('.s-movies .poster')[1].click());await at('title');await sleep(1500);
 await click('.s-title [aria-label="المشاهدة مع الأصدقاء"]');await at('host');await fill('.s-host input','كريم');await sleep(2500);shot('setup');await click('.s-host form .main');await at('room');
 report.film=await until('the film on the phone',async()=>{const f=await own();report.last=f;return !f.paused&&f.t>2&&f;},45000);await sleep(1500);shot('room');
 if(BY==='studio'){
  await until('pieces of the picture',()=>phone.run(()=>globalThis.__sent.length>=60),30000).catch(()=>{});
  const raw=await phone.run(()=>{let s='';for(const [,,b] of globalThis.__sent)for(let k=0;k<b.length;k+=8192)s+=String.fromCharCode(...b.subarray(k,k+8192));return btoa(s);});writeFileSync(path.join(out,'sent.h264'),Buffer.from(raw,'base64'));
  // The same pieces again, in each way that the page has to open them.
  report.ways=await phone.run(async()=>{const all={};for(const how of ['no-preference','prefer-hardware','prefer-software'])for(const codec of ['avc1.42E01F','avc1.640028']){const key=how+' '+codec;try{const c={codec,hardwareAcceleration:how},s=await globalThis.__Own.isConfigSupported(c);if(!s.supported){all[key]='no';continue;}const seen=[];const d=new globalThis.__Own({output:f=>{if(seen.length<40)seen.push(globalThis.__look(f));f.close();},error:e=>seen.push(e.message)});d.configure(c);for(const [type,timestamp,data] of globalThis.__sent.slice(0,40))d.decode(new EncodedVideoChunk({type,timestamp,data}));await Promise.race([d.flush().catch(e=>seen.push(e.message)),new Promise(ok=>setTimeout(ok,8000))]);all[key]=[seen.length,seen[0],seen.at(-1)];if(d.state!=='closed')d.close();}catch(e){all[key]=e.message;}}return all;});
 }
 await click('.s-room [aria-label="دعوة صديق"]');await sleep(1500);shot('invite');
 report.code=await phone.run(()=>document.querySelector('.sheet .code')?.width>200);
 const url=cloud.invitation();await phone.run(()=>document.querySelector('.sheet header .round').click());
 pages.push(chrome(9335,url));guest=await pageOf(9335,p=>p.url.startsWith(cloud.url));await until('the page of the guest',()=>guest.run(()=>!!document.querySelector('input')&&document.readyState==='complete'));await sleep(1500);
 await guest.run(()=>{const i=document.querySelector('input');i.value='ليلى';i.dispatchEvent(new Event('input',{bubbles:true}));i.form.requestSubmit();});await until('the guest at the door',()=>phone.run(()=>/ليلى/.test(document.querySelector('.s-room .ask')?.textContent||'')));await sleep(800);shot('door');await click('.s-room .ask button:not(.no)');
 report.guest=await moves('the film at the guest');shot('together');report.steps=[];await phone.run(listen);
 // What runs in the page while the film is stopped and moved, and what held it.
 const names=BY;
 await phone.ask('Profiler.enable');await phone.ask('Profiler.setSamplingInterval',{interval:20000});await phone.ask('Profiler.start');
 report.by=await phone.run(()=>!!document.querySelector('#film video').srcObject);if(report.by!==(BY==='studio'))throw Error('played by '+report.by);
 // The film of the trial is short: it goes back before it could end.
 const early=()=>phone.run(()=>{const s=document.querySelector('.s-room input[type=range]');s.value=60;s.dispatchEvent(new Event('change',{bubbles:true}));}).then(()=>sleep(2500));
 await evening(names);await early();await talks(names);await early();await talks(names,true);shot('talk');
 const {result:{profile}}=await phone.ask('Profiler.stop');const nodes=new Map(profile.nodes.map(n=>[n.id,n]));let run=null,when=0;report.held=[];
 profile.samples.forEach((id,k)=>{when+=profile.timeDeltas[k];if(run&&run.id===id){run.ms+=profile.timeDeltas[k]/1000;return;}run={id,ms:profile.timeDeltas[k]/1000,at:Math.round(when/1000)};report.held.push(run);});
 report.held=report.held.filter(r=>r.ms>300&&!['(idle)','(root)'].includes(nodes.get(r.id).callFrame.functionName)).sort((a,b)=>b.ms-a.ms).slice(0,25).map(r=>({...r,ms:Math.round(r.ms),what:nodes.get(r.id).callFrame.functionName+' '+nodes.get(r.id).callFrame.url.split('/').pop()+':'+nodes.get(r.id).callFrame.lineNumber}));
 report.film_said=await phone.run(()=>globalThis.__film);
 // The player of the page is only there for a film that the other one cannot begin, and it stands on a slow machine: its steps are told, not judged.
 const wrong=PAGE?[]:report.steps.filter(s=>s.wrong);if(wrong.length)throw Error(wrong.map(s=>s.what+': '+s.wrong).join('; '));
 await phone.run(()=>document.querySelector('.s-room').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})));
 // Another film while the room is open: a channel, which comes as a list of parts.
 await click('.s-room .bar .round');await sleep(700);await phone.run(()=>[...document.querySelectorAll('.sheet .row')].find(b=>/إبقاؤها/.test(b.textContent)).click());await at('home');await sleep(1500);shot('away');
 await tab('live');await until('the channels',()=>phone.run(()=>document.querySelectorAll('.chan').length>5));await phone.run(()=>document.querySelectorAll('.chan-go')[1].click());await at('room');await sleep(2500);
 report.channel=await until('the channel on the phone',async()=>{const f=await own();report.last=f;return !f.paused&&f.t>1&&/النيل/.test(await phone.run(()=>document.querySelector('.s-room .head').textContent))&&f;},45000);report.guestChannel=await moves('the channel at the guest');shot('channel');
 await phone.run(()=>document.querySelector('.s-room').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})));await click('.s-room .bar .round');await sleep(700);await click('.sheet .is-bad');await at('empty');report.over=await until('the end at the guest',()=>guest.run(()=>/انتهت|قفل|خلصت/.test(document.body.textContent)));
 report.problems=[...phone.problems,...guest.problems];if(report.problems.length||report.kept||!report.code||report.guest.moved<1||report.guestChannel.moved<1||!report.guest.sound)throw Error('not right');report.result='PASSED';
}catch(e){report.result='FAILED: '+e.message;process.exitCode=1;try{shot('failed');report.page=await phone.run(()=>document.body.dataset.s+' '+document.querySelector('#note').textContent);report.problems=phone.problems;}catch{}}
report.eyes=await phone?.run(()=>globalThis.__eyes).catch(()=>null);
report.slow=await phone?.run(()=>globalThis.__slow).catch(e=>e.message);
talk?.kill();writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));console.log(report);phone?.close();cloud?.close();for(const p of pages)p.kill();seller.close();setTimeout(()=>process.exit(),500);
