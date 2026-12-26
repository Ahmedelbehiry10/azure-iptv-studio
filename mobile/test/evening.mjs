// An evening on an Android phone: the installed app joins a room of this computer, sees the film, talks and leaves.
// Needs `adb` with one device, the app installed, and Chrome. node mobile/test/evening.mjs OUTPUT_FOLDER
import {execFileSync,spawn} from 'node:child_process';
import {createWriteStream,mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {networkInterfaces,tmpdir} from 'node:os';
import path from 'node:path';
import {createParty} from '../../desktop/party.mjs';
import {serveMobile} from '../dev.mjs';
const out=process.argv[2]||'evening',APP='com.ahmedelbehiry.infinitystudio';mkdirSync(out,{recursive:true});
const adb=(...a)=>execFileSync('adb',a,{maxBuffer:5e7,timeout:60000}),sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
const until=async(what,look,ms=30000)=>{for(const end=Date.now()+ms;Date.now()<end;await sleep(400)){const v=await Promise.resolve().then(look).catch(()=>null);if(v)return v;}throw Error('too late: '+what);};
/** The page behind a debugging port, with the one thing that is needed of it. */
async function pageOf(port,which=()=>true){
 const {webSocketDebuggerUrl}=await until('page on '+port,async()=>(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(p=>p.type==='page'&&which(p)));
 const ws=new WebSocket(webSocketDebuggerUrl),waits=new Map(),problems=[];let n=0;await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=()=>no(Error('debugger'));});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){waits.get(m.id)?.(m);waits.delete(m.id);}else if(m.method==='Runtime.exceptionThrown')problems.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
 const ask=(method,params={})=>new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('no answer from the page')),20000);waits.set(++n,m=>{clearTimeout(t);ok(m);});ws.send(JSON.stringify({id:n,method,params}));});await ask('Runtime.enable');
 return {problems,close:()=>ws.close(),async run(f,...args){const {result,error}=await ask('Runtime.evaluate',{expression:`(${f})(...${JSON.stringify(args)})`,awaitPromise:true,returnByValue:true,userGesture:true});if(error||result.exceptionDetails)throw Error(error?.message||result.exceptionDetails.exception?.description||'page');return result.result.value;}};
}
const ip=Object.values(networkInterfaces()).flat().find(a=>a.family==='IPv4'&&!a.internal&&/^(10\.|192\.168\.)/.test(a.address)).address;
const web=await serveMobile(),room=await createParty(ip),own=(action,x={})=>room.handle({token:room.owner,action,...x}),say=data=>own('social',{data});
const chrome=spawn(process.env.CHROME||'google-chrome',['--headless=new','--no-sandbox','--remote-debugging-port=9333','--disable-features=WebRtcHideLocalIpsWithMdns','--autoplay-policy=no-user-gesture-required','--user-data-dir='+mkdtempSync(path.join(tmpdir(),'host-')),web.url+'mark.svg'],{stdio:'ignore'});
let shots=0,phone,talk,running=true;/** What the computer under the emulator says, for an emulator that goes away by itself. */
const under=()=>['free -m','ps aux --sort=-rss | cut -c1-150 | head -12','sudo dmesg | tail -40','ls -la /tmp/android-runner'].map(c=>{try{return '$ '+c+'\n'+execFileSync('sh',['-c',c],{timeout:9000});}catch(e){return c+' '+e.message;}}).join('\n');
const lived=()=>{try{return execFileSync('sh',['-c','ps -C qemu-system-x86_64-headless,qemu-system-x86_64 -o rss=,etimes= ; free -m | sed -n 2p'],{timeout:5000}).toString().trim().replace(/\s+/g,' ');}catch{return 'gone';}};const steps=[],watch=setInterval(()=>steps.push(new Date().toISOString().slice(11,19)+' '+lived()),3000);const shot=name=>writeFileSync(path.join(out,`${++shots}-${name}.png`),adb('exec-out','screencap','-p'));
const report={};
try{
 const host=await pageOf(9333,p=>p.url.includes('mark.svg'));
 await until('the page of the host',()=>host.run(()=>document.readyState==='complete'&&location.pathname==='/mark.svg'));
 const art=await host.run(()=>{
  const make=()=>document.createElementNS('http://www.w3.org/1999/xhtml','canvas'),c=make();c.width=640;c.height=360;const x=c.getContext('2d');let t=0;
  const draw=()=>{t++;const g=x.createLinearGradient(0,0,640,360);g.addColorStop(0,'#2b1408');g.addColorStop(.5,'#c2622a');g.addColorStop(1,'#f3d38f');x.fillStyle=g;x.fillRect(0,0,640,360);x.fillStyle='#fff6dc';x.beginPath();x.arc(320+Math.sin(t/30)*180,150,46,0,7);x.fill();x.fillStyle='#120a06';x.beginPath();x.moveTo(0,360);for(let i=0;i<=640;i+=40)x.lineTo(i,270+Math.sin(i/70+t/40)*26);x.lineTo(640,360);x.fill();};draw();setInterval(draw,50);
  const st=c.captureStream(20),a=new AudioContext(),o=a.createOscillator(),q=a.createMediaStreamDestination();o.connect(q);o.start();st.addTrack(q.stream.getAudioTracks()[0]);window.pcs=new Map();
  window.seat=async id=>{const pc=new RTCPeerConnection();pcs.set(id,pc);for(const t of st.getTracks())pc.addTrack(t,st);await pc.setLocalDescription(await pc.createOffer());await new Promise(ok=>setTimeout(ok,1200));return pc.localDescription.sdp;};
  window.answer=async(id,sdp)=>{const pc=pcs.get(id);if(pc&&!pc.remoteDescription)await pc.setRemoteDescription({type:'answer',sdp});};
  return c.toDataURL('image/jpeg',.7).split(',')[1];
 });
 for(const d of [{op:'look',look:'cinema'},{op:'me',name:'جهاد'},{op:'place',name:'سهرة السبت'},{op:'title',title:'Interstellar'},{op:'film',on:true},{op:'clock',t:4662,length:10143,playing:true},{op:'art',file:art}])say(d);
 const seen=new Set();(async()=>{while(running){for(const m of own('poll').members){if(!m.admitted)say({op:'admit',id:m.id});const k=m.id+m.epoch;if(!seen.has(k)){seen.add(k);own('offer',{id:m.id,sdp:await host.run(id=>seat(id),m.id)});}else if(m.answer)await host.run((id,sdp)=>answer(id,sdp),m.id,m.answer);}await sleep(400);}})().catch(e=>{report.host=e.message;});

 // The emulator draws without a graphics card, so its screen gets fewer dots. The size of things stays that of the device.
 const [size,density]=process.argv[3]==='tablet'?['1600x1000','200']:['720x1600','280'];adb('shell','wm','size',size);adb('shell','wm','density',density);
 // Android explains the full screen once to every person, in a window of its own that takes the first press of back.
 adb('shell','settings','put','secure','immersive_mode_confirmations','confirmed');
 for(const p of ['RECORD_AUDIO','CAMERA'])adb('shell','pm','grant',APP,'android.permission.'+p);
 // The other apps of a slow emulator may stop answering. Their windows are not part of this evening.
 adb('shell','settings','put','global','hide_error_dialogs','1');
 adb('logcat','-c');talk=spawn('adb',['logcat','-v','time'],{stdio:['ignore','pipe','ignore']});talk.stdout.pipe(createWriteStream(path.join(out,'log.txt')));adb('shell','am','start','-W','-n',APP+'/.MainActivity');
 const pid=(await until('the app',()=>adb('shell','pidof',APP).toString().trim())).split(' ')[0];adb('forward','tcp:9334','localabstract:webview_devtools_remote_'+pid);
 phone=await pageOf(9334);report.webview=await phone.run(()=>navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0]);
 await until('the first screen',()=>phone.run(()=>document.body.dataset.s==='empty'));await sleep(5000);shot('home');
 // The invitation comes from another app: from a chat on the phone, and from the page of the invitation on the tablet.
 if(process.argv[3]==='tablet')adb('shell','am','start','-a','android.intent.action.VIEW','-c','android.intent.category.BROWSABLE','-d',`'infinity-studio://open?link=${encodeURIComponent(room.url)}'`);
 else adb('shell','am','start','-a','android.intent.action.SEND','-t','text/plain','--es','android.intent.extra.TEXT',`'${room.url}'`,'-n',APP+'/.MainActivity');
 await until('the invitation',()=>phone.run(()=>document.body.dataset.s==='invite'&&document.querySelector('.s-invite h1')?.textContent));await sleep(2500);shot('invite');
 await phone.run(()=>document.querySelector('.s-invite .main').click());await sleep(4000);
 await phone.run(()=>{const i=document.querySelector('.s-seat input');i.value='منى';i.dispatchEvent(new Event('input',{bubbles:true}));});shot('ticket');await phone.run(()=>document.querySelector('.s-seat .main').click());
 report.film=await until('the film',()=>phone.run(()=>{const v=document.querySelector('#film video');return v.videoWidth&&v.currentTime>1&&{size:v.videoWidth+'x'+v.videoHeight,muted:v.muted,paused:v.paused};}),60000);
 await phone.run(()=>{const i=document.querySelector('.box input');i.value='الصورة واصلة على الموبايل';i.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.write .mic').click();});
 await until('the message',()=>JSON.stringify(own('poll').social).includes('الصورة واصلة على الموبايل'));say({op:'chat',text:'منوّرة يا @منى'});await sleep(2500);shot('room');
 await phone.run(()=>document.querySelector('.s-room [aria-label="املى الشاشة"]').click());await sleep(2500);shot('fill');
 // The key of the phone goes one step back at a time.
 adb('shell','input','keyevent','4');await until('back to the room',()=>phone.run(()=>document.body.dataset.s==='room'));
 await phone.run(()=>document.querySelector('.slot .callMic').click());report.call=await until('the call',()=>phone.run(()=>/مفتوح/.test(document.querySelector('.slot .callMic').textContent)&&'open'),20000).catch(e=>e.message);await sleep(800);shot('call');
 await phone.run(()=>document.querySelector('.s-room [aria-label^="لف"]')?.click());await sleep(3500);report.lying=await phone.run(()=>innerWidth>innerHeight);report.size=await phone.run(()=>innerWidth+'x'+innerHeight);shot('lying');
 // Home: the film goes on in a small window over the other apps, and comes back whole.
 const small=on=>phone.run(on=>document.body.classList.contains('is-float')===on&&[document.querySelector('#film video').currentTime,innerWidth+'x'+innerHeight,document.querySelector('#film video').paused],on),pinned=()=>/mWindowingMode=pinned|windowingMode=pinned|mode=pinned/.test(adb('shell','dumpsys','activity','activities').toString());
 await phone.run(()=>document.querySelector('.sheet header .round')?.click());adb('shell','input','keyevent','3');const [t1,box]=await until('the small window',()=>small(true));await until('the window of Android',pinned,8000);say({op:'chat',text:'المشهد ده تحفة'});await until('the word in the small window',()=>phone.run(()=>document.querySelector('.small.is-on p')?.textContent.includes('تحفة')),20000);await sleep(600);shot('small');
 const [t2,,still]=await small(true);report.small={size:box,moved:+(t2-t1).toFixed(1),paused:still,said:await phone.run(()=>document.querySelector('.small p').textContent)};
 adb('shell','am','start','-n',APP+'/.MainActivity');await until('the whole app',()=>small(false));await sleep(9000);await phone.run(()=>document.querySelector('.s-room').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})));await sleep(1500);shot('whole');report.after=await phone.run(()=>innerWidth+'x'+innerHeight+' '+document.body.dataset.s);
 report.problems=phone.problems;
 if(report.film.paused||report.problems.length||!report.lying||report.small.paused||report.small.moved<=0||!/تحفة/.test(report.small.said))throw Error('not right');
 report.result='PASSED';
}catch(e){report.result='FAILED: '+e.message;process.exitCode=1;try{writeFileSync(path.join(out,'host.txt'),steps.join('\n')+'\n'+under());}catch{}try{shot('failed');}catch{}}
running=false;clearInterval(watch);talk?.kill();writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));console.log(report);phone?.close();try{own('stop');}catch{}chrome.kill();web.close();setTimeout(()=>process.exit(),500);
