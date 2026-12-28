// The app and the launcher on an Android television. This program is the phone: it joins with the number on the screen, moves a subscription
// over, and is the remote in the app, in the launcher, and from the one to the other.
// Needs `adb` with one device, both apps installed, and ffmpeg. node mobile/test/tv.mjs OUTPUT_FOLDER
import {execFileSync,spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createWriteStream,existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import http from 'node:http';
import {networkInterfaces,tmpdir} from 'node:os';
import path from 'node:path';
import {adb,pageOf,sleep,until,clear} from './phone.mjs';
import {provider} from './provider.mjs';
import {gemini} from './gemini.mjs';
import {call} from '../../desktop/tv-link.mjs';
const out=process.argv[2]||'tv',APP='com.ahmedelbehiry.infinitystudio',HOME='com.ahmedelbehiry.infinitylauncher',ID='0123456789ab';mkdirSync(out,{recursive:true});
const ip=Object.values(networkInterfaces()).flat().find(a=>a.family==='IPv4'&&!a.internal&&/^(10\.|192\.168\.)/.test(a.address)).address;
const seller=await provider({folder:mkdtempSync(path.join(tmpdir(),'films-')),host:ip,many:3000}),report={};
let shots=0,page,line,talk,state=null;const heard=[];
const sh=(...a)=>adb('shell',...a).toString(),shot=name=>{clear();const f=path.join(out,`${String(++shots).padStart(2,'0')}-${name}.png`);writeFileSync(f,adb('exec-out','screencap','-p'));return f;};
/** How many of the strong colours of the made film are on the screen. */
const colours=f=>{const b=execFileSync('ffmpeg',['-loglevel','error','-i',f,'-vf','scale=16:9:flags=area','-f','rawvideo','-pix_fmt','rgb24','-']);let n=0;for(let i=0;i<b.length;i+=3)if(Math.max(b[i],b[i+1],b[i+2])-Math.min(b[i],b[i+1],b[i+2])>110)n++;return n;};
const front=()=>(sh('dumpsys','window').match(/mCurrentFocus=.*?([\w.]+)\/[\w.]+/)||[])[1]||'';
const attach=async()=>{const pid=(await until('the app',()=>sh('pidof',APP).trim())).split(' ')[0];adb('forward','tcp:9334','localabstract:webview_devtools_remote_'+pid);page=await pageOf(9334);await until('the page',()=>page.run(()=>document.body.dataset.s));};
// What the views of Android show, and where their light stands. The page of the program is out of sight.
const stage=()=>page.run(()=>import('./shell.js').then(m=>m.shell.stageState())),light=(part,item)=>page.run((p,i)=>import('./stage.js').then(m=>m.focus(p,i??undefined)),part,item??null);
const lit=async()=>{const s=await stage(),[x,y,w,h]=s.at||[0,0,0,0];return {at:s.page,part:s.part,item:s.item,name:String(s.says||'').slice(0,40),seen:!!s.item&&w>0&&h>0&&x+w>0&&x<1920&&y+h>0&&y<1080};};
/** How long the pictures of the screen took while the light went `keys`, as Android itself counted them. */
const smooth=async(app,keys)=>{sh('dumpsys','gfxinfo',app,'reset');for(const k of keys){sh('input','keyevent',String(k));await sleep(120);}await sleep(500);const t=sh('dumpsys','gfxinfo',app),n=re=>+(t.match(re)||[])[1];return {frames:n(/Total frames rendered: (\d+)/),janky:n(/Janky frames: \d+ \(([\d.]+)%/),half:n(/50th percentile: (\d+)/),most:n(/90th percentile: (\d+)/),worst:n(/99th percentile: (\d+)/)};};
/** A key of the remote that is kept down, as a finger does it: the television itself makes the repeats of it. */
let pad='';const KEYS={up:103,down:108,left:105,right:106};
const hold=async(app,k,ms)=>{if(!pad){let at='';for(const l of sh('getevent','-p').split('\n')){const m=/^add device \d+: (\S+)/.exec(l);if(m)at=m[1];else if(!pad&&/\b0069\b/.test(l)&&/\b006c\b/.test(l))pad=at;}if(!pad)return {none:true};}
 const n=KEYS[k];sh('dumpsys','gfxinfo',app,'reset');try{adb('shell',`su 0 sh -c 'sendevent ${pad} 1 ${n} 1; sendevent ${pad} 0 0 0; sleep ${ms/1000}; sendevent ${pad} 1 ${n} 0; sendevent ${pad} 0 0 0'`);}catch(e){return {none:true,why:String(e.message).slice(-200)};}await sleep(900);const t=sh('dumpsys','gfxinfo',app),g=re=>+(t.match(re)||[])[1];return {frames:g(/Total frames rendered: (\d+)/),half:g(/50th percentile: (\d+)/),most:g(/90th percentile: (\d+)/)};};
const press=async(k,ms=700)=>{sh('input','keyevent',String(k));await sleep(ms);},tongueWay=21,UP=19,DOWN=20,LEFT=21,RIGHT=22,OK=23,BACK=4;
const join=async how=>{const l=await call({host:'127.0.0.1',id:ID,name:'موبايل التجربة',...how});l.over=false;void(async()=>{try{while(true){const x=await l.read();if(x.op==='state')state=x;else if(x.op!=='ping')heard.push(x);}}catch{l.over=true;}})();l.beat=setInterval(()=>{try{l.send({op:'ping'});}catch{}},4000);return l;};
const say=x=>line.send(x),answer=(op,ms=20000)=>until('the answer '+op,()=>{const k=heard.findIndex(x=>x.op===op);return k>=0&&heard.splice(k,1)[0];},ms),told=(what,f,ms=30000)=>until(what,()=>state&&f(state)&&state,ms);
try{
 adb('logcat','-c');talk=spawn('adb',['logcat','-v','time'],{stdio:['ignore','pipe','ignore']});talk.stdout.pipe(createWriteStream(path.join(out,'log.txt')));
 // The shop of the emulator renews the services of Google right after the first start, and Android shuts every app that leans on them just then.
 try{sh('pm','disable-user','--user','0','com.android.vending');}catch{}await sleep(9000);
 adb('forward','tcp:47111','tcp:47111');report.android=sh('getprop','ro.build.version.release').trim();report.web=(sh('dumpsys','webviewupdate').match(/Current WebView package.*\(([^)]*)\)/)||[])[1];
 report.listed=sh('cmd','package','query-activities','-a','android.intent.action.MAIN','-c','android.intent.category.LEANBACK_LAUNCHER').includes(APP);
 sh('pm','grant',APP,'android.permission.POST_NOTIFICATIONS');// An app that was shut because the services of Google were renewed below it is opened once more, as a person would.
 let born=Date.now(),pid='';for(let n=0;n<4;n++){born=Date.now();adb('shell','am','start','-W','-n',APP+'/.MainActivity');if(!n)shot('opening');pid=await until('the app',()=>sh('pidof',APP).trim());let same=true;for(let k=0;same&&k<8;k++){await sleep(2500);same=await Promise.resolve().then(()=>sh('pidof',APP).trim()===pid).catch(()=>false);}if(same)break;report.shut=(report.shut||0)+1;}await attach();
 await until('the first page',()=>stage().then(s=>s.up&&!!s.item));report.start=Date.now()-born;await sleep(3500);shot('first');
 report.size=await page.run(()=>[innerWidth,innerHeight,document.documentElement.scrollWidth]);await press(DOWN);report.first=await lit();
 // The number on the screen, a wrong one first.
 await light('said','pair');await sleep(500);await press(OK,1500);
 const number=()=>until('the number',()=>page.run(()=>{const t=document.querySelector('.pair-code')?.textContent;return /^\d{4}$/.test(t)&&t;})),one=await number();await sleep(1200);shot('number');
 report.wrong=await join({code:String((+one+1)%10000).padStart(4,'0')}).then(()=>'let in',e=>e.message);await sleep(700);const two=await number();line=await join({code:two});const key=line.kept;say({op:'hello'});await told('its state',s=>s.page);
 {const t=Date.now();await until('the light after the number',async()=>(await lit()).seen,15000);report.lightBack=Date.now()-t;}await sleep(1500);shot('joined');say({op:'give',accounts:[{id:'aaaaaaaaaaaa',kind:'xtream',name:'تجربة',url:seller.url,user:'test',pass:'test'}]});report.gave=Object.keys((await answer('gave')).ids||{}).length;
 await until('the library',()=>stage().then(s=>s.page==='home'&&s.part!=='said'),90000);await sleep(6000);shot('home');report.home=await lit();
 // The remote of the television itself, and then the one on the phone.
 const places=[];for(const k of [DOWN,LEFT,LEFT,DOWN,UP,RIGHT]){await press(k);const l=await lit();places.push(l.name);if(!l.seen)throw Error('the light is lost after '+k);}report.places=places;shot('moved');report.smooth={home:await smooth(APP,[DOWN,LEFT,LEFT,LEFT,LEFT,LEFT,LEFT,LEFT,LEFT,DOWN,LEFT,LEFT,LEFT,UP,RIGHT,RIGHT])};
 // The same keys on a ground without light, on the same machine: what the light costs.
 {const ways=[DOWN,LEFT,LEFT,LEFT,LEFT,LEFT,LEFT,LEFT,LEFT,DOWN,LEFT,LEFT,LEFT,UP,RIGHT,RIGHT],lamp=on=>page.run(on=>Promise.all([import('./stage.js'),import('./tones.js')]).then(([m,t])=>{const of=day=>t.skin(document.documentElement.dataset.tone,day);m.dye(on?of:day=>{const s=of(day);return {...s,glow:s.bg,glow2:s.bg,top:s.card};});m.wear(false);}),on);
  for(const [n,on] of [['plain',false],['light',true],['plain2',false],['light2',true]]){await lamp(on);say({op:'do',cmd:'go',page:'home'});await sleep(2500);report.smooth[n]=await smooth(APP,ways);}}
 for(const k of ['down','left']){say({op:'key',k});await sleep(700);const l=await lit();if(!l.seen)throw Error('the light is lost');}
 // A television has eight colours, each by night and by day. One that a phone asks for by another name is worn as the nearer of them.
 for(const [look,worn] of [['gallery','day'],['stark','gold'],['day','day'],['gold','gold']]){say({op:'set',k:'look',v:look});await told('the look '+look,s=>s.look===worn);await sleep(2500);shot('look-'+look);}
 say({op:'do',cmd:'go',page:'movies'});await told('the films',s=>s.page==='movies');await until('the posters',()=>stage().then(s=>s.page==='movies'&&s.part==='wall'));await sleep(4000);shot('movies');
 {const from=(await lit()).item,h=await hold(APP,'down',2600),a=await lit();h.from=from;h.to=a.item;await hold(APP,'up',3600);const b=await lit();h.back=b.item;report.held=h;if(!h.none&&(!a.seen||!b.seen||a.item===from))throw Error('a held arrow does not move the light: '+JSON.stringify(h));}
 report.smooth.wall=await smooth(APP,[DOWN,DOWN,DOWN,DOWN,DOWN,DOWN,DOWN,DOWN,LEFT,LEFT,UP,UP,UP,UP,UP,UP,UP]);await sleep(1500);shot('movies-moved');await press(OK,2500);await told('the page of the film',s=>s.page==='title');await sleep(2500);shot('title');report.title=await lit();
 await press(OK,2500);const film=await told('the film',s=>s.playing?.on&&s.playing.at>2,60000);report.film=film.playing.d;await sleep(5000);report.seen=colours(shot('film'));
 await press(OK,1200);await told('the pause',s=>s.playing&&!s.playing.on);await sleep(900);shot('keys');say({op:'do',cmd:'seek',t:40});report.seek=(await told('the jump',s=>s.playing?.at>=40&&!s.playing.wait)).playing.at;for(const on of [true,false,true]){say({op:'do',cmd:'toggle'});await told(on?'the film again':'the pause',s=>s.playing&&s.playing.on===on);}
 say({op:'do',cmd:'tracks'});const tracks=await answer('tracks');report.tracks=[tracks.audio?.length,tracks.text?.length];
 // The film goes to the phone, and stays among the begun ones here.
 say({op:'do',cmd:'take'});report.taken=(await answer('taken')).at>=40;await sleep(1500);
 say({op:'do',cmd:'go',page:'live'});await told('the channels',s=>s.page==='live');await sleep(2500);await press(OK,1500);await told('a channel',s=>s.playing?.live&&s.playing.on&&!s.playing.wait,45000);await sleep(4000);shot('live');
 // Every other page, by day and by night: they are looked at by a person after the trial.
 for(const look of ['day','gold']){say({op:'set',k:'tone',v:look==='day'?'mint':'sky'});say({op:'set',k:'look',v:look});await sleep(1500);for(const p of ['home','series','live','sports','find','lists','me','empty']){say({op:'do',cmd:'go',page:p});await sleep(3200);const s=await stage();(report.pages??={})[look+' '+p]=s.page+' '+s.part+'/'+s.item;if(!s.item)report.dark=(report.dark||[]).concat(look+' '+p);shot(`page-${look}-${p}`);}
  await light('top','mind');await sleep(600);await press(OK,3000);report.pages[look+' mind']=(await stage()).page;shot(`page-${look}-mind`);await press(BACK,1500);
  // The control centre: what the television says of itself, and a page behind a card.
  say({op:'do',cmd:'go',page:'me'});await sleep(2500);if(look==='gold'){await light('cards','net');await sleep(500);await press(OK,9000);shot('centre-speed');}await light('cards','look');await sleep(500);await press(OK,1500);report.pages[look+' behind']=(await stage()).page;shot(`centre-${look}`);await press(BACK,1500);const s=await stage();if(s.page!=='me')throw Error('the page behind a card does not lead back: '+s.page);}
 say({op:'settings'});const set=await answer('settings');report.launcher=set.launcher;report.apps=set.apps.length;
 // The launcher becomes the first screen. The phone moves its light too, and comes back into the app from there.
 say({op:'do',cmd:'close'});say({op:'do',cmd:'go',page:'home'});await sleep(2500);adb('shell','am','start','-n',HOME+'/.Home');await until('the launcher',()=>front()===HOME);await sleep(5500);shot('launcher-offer');await press(OK,2600);shot('launcher-ask');await press(BACK,900);shot('launcher');
 // Down through the rows and back, an app that is held, the controls of the television, and its time to sleep.
 for(let n=1;n<5;n++){await press(DOWN,900);shot('launcher-row'+n);}report.heldHome=await hold(HOME,'left',2600);await hold(HOME,'right',2600);report.smooth.launcher=await smooth(HOME,[LEFT,LEFT,LEFT,RIGHT,RIGHT,UP,LEFT,LEFT,LEFT,LEFT,DOWN,LEFT,LEFT,UP,RIGHT,RIGHT]);await press(BACK,900);await press(DOWN,500);await press(DOWN,700);const rest=set.apps.length;if(rest){await press(tongueWay,700);sh('input','keyevent','--longpress','23');await sleep(1200);shot('launcher-app');await press(BACK,900);}await press(BACK,700);
 // A mouse in the air, as the remotes of many boxes are: it pulls the page down and up again.
 sh('input','swipe','960','800','960','300','200');await sleep(900);shot('launcher-pulled');sh('input','swipe','960','300','960','800','200');await sleep(900);await press(BACK,700);
 say({op:'do',cmd:'panel'});await sleep(2200);shot('launcher-panel');sh('uiautomator','dump','/sdcard/w.xml');report.panel=/لوحة التحكم/.test(sh('cat','/sdcard/w.xml'));for(let n=0;n<9;n++)await press(DOWN,250);shot('launcher-panel-end');await press(BACK,900);
 // The person makes it the first screen in its settings, and allows the hand on the page that opens. From then on the home key leads to it.
 await press(82,1500);shot('launcher-settings');await press(OK,900);shot('launcher-says');await until('the page of the television',()=>front()!==HOME&&front()!=='',15000);await sleep(2500);report.page=front();shot('allow');
 sh('settings','put','secure','enabled_accessibility_services',APP+'/.Hand');sh('settings','put','secure','accessibility_enabled','1');
 try{await until('the hand',()=>/Bound services:\{[^\n]*Infinity Studio/.test(sh('dumpsys','accessibility')),40000);report.bound=true;}catch{}finally{report.service=sh('dumpsys','accessibility').split('\n').filter(l=>/infinity|Bound|Enabled services|Crashed/i.test(l)).map(l=>l.trim().slice(0,300)).slice(0,12);}
 // The home key is pressed as a person would, and once more if this slow television was still busy.
 for(let n=1;n<4&&!report.hand;n++){sh('input','keyevent','3');const t=Date.now();if(await until('the launcher after the home key',()=>front()===HOME,12000).catch(()=>false)){report.hand=true;report.homes=n;report.homeKey=Date.now()-t;}}
 if(!report.hand)throw Error('the home key does not open the launcher');await sleep(2500);
 report.away=!!await told('that the app is away',()=>true).then(()=>until('the word away',()=>heard.some(x=>x.op==='away')||state?.away,9000)).catch(()=>false);
 heard.splice(0,heard.length,...heard.filter(x=>x.op!=='sleep'));say({op:'do',cmd:'sleep',m:30});report.sleep=(await answer('sleep')).left;await sleep(900);say({op:'do',cmd:'sleep',m:0});report.sleepOff=(await answer('sleep')).left;
 say({op:'key',k:'down'});await sleep(900);say({op:'key',k:'left'});await sleep(1500);shot('launcher-apps');await press(BACK,900);await press(UP,900);await press(RIGHT,900);shot('launcher-tools');await press(BACK,900);
 if(line.over)throw Error('the line was lost behind the launcher');say({op:'key',k:'ok'});await until('the app again',()=>front()===APP,20000);const again=await told('the begun film',s=>s.playing?.on&&!s.playing.wait&&s.playing.at>41,60000);report.again=again.playing.at;await sleep(3500);shot('again');
 // The assistant works the launcher while it is seen, and the sheet of the launcher itself answers there.
 const front_=x=>page.run(x=>import('./frontdoor.js').then(m=>m.frontDoor(x)),x);sh('input','keyevent','3');await until('the launcher',()=>front()===HOME);await sleep(2000);
 report.games=await page.run(()=>import('./sports.js').then(m=>m.gamesOf().length));report.door=await front_({action:'state'});await front_({action:'set',name:'tone',value:'turquoise'});await sleep(1500);await front_({action:'set',name:'look',value:'light'});await sleep(3500);shot('launcher-light');await press(DOWN,700);await press(DOWN,900);shot('launcher-light-belt');await press(DOWN,1200);shot('launcher-light-games');
 await front_({action:'open_settings'});await sleep(2500);shot('launcher-control');for(let n=0;n<4;n++)await press(DOWN,400);await sleep(1800);shot('launcher-control-net');await press(BACK,900);await press(BACK,900);
 await front_({action:'open_apps'});await sleep(2200);shot('launcher-all');await press(BACK,900);await press(BACK,700);await press(UP,700);for(let n=0;n<4;n++)await press(tongueWay,350);await sleep(500);await press(OK,1800);shot('launcher-mind');await press(tongueWay,700);await press(OK,3200);shot('launcher-mind-done');await press(BACK,900);
 for(const [n,v] of [.2,.8,.5,.9].entries()){say({op:'do',cmd:'ear',v});if(!n)say({op:'do',cmd:'ear',s:'on'});await sleep(120);}say({op:'do',cmd:'ear',v:.95});say({op:'do',cmd:'ear',text:'اجعل المظهر'});await sleep(350);shot('launcher-mind-hears');say({op:'do',cmd:'ask',text:'اجعل المظهر ليليا'});await sleep(2400);shot('launcher-mind-says');await sleep(2500);report.spoken=(await front_({action:'state'})).look;await press(BACK,900);
 report.look=(await front_({action:'state'})).look;
 // The assistant of the launcher thinks by itself, over a line of its own, and does what it was asked for before it speaks. The reminder rings over the app.
 const deeds=[['reminder',{do:'add',minutes:.35,text:'موعد التجربة'}],['launcher',{setting:'sounds',value:'off'}]],mind=await gemini({step:()=>({}),talk(l,m,saw){if(m.realtimeInput?.text){saw.asked=m.realtimeInput.text;l.call(...deeds[0]);}else if(m.toolResponse){(saw.did??=[]).push(m.toolResponse.functionResponses[0]);if(saw.did.length<deeds.length)l.call(...deeds[saw.did.length]);else l.say('أضفت التذكير، وأوقفت أصوات التنقل. الشاشة الآن أهدأ، ويمكنك إعادة الأصوات متى شئت من الإعدادات أو بطلبها مني.');}}});
 sh('settings','put','global','infinity_trial_host',mind.url.replace('127.0.0.1','10.0.2.2'));sh('settings','put','global','infinity_trial_key','key-of-the-trial-0123456789');
 adb('shell','appops','set',HOME,'SYSTEM_ALERT_WINDOW','allow');adb('shell','am','force-stop',HOME);sh('input','keyevent','3');await until('the launcher again',()=>front()===HOME);await sleep(3500);
 say({op:'do',cmd:'ask',text:'ذكرني بموعد التجربة بعد قليل وأوقف أصوات التنقل'});await until('its deeds',()=>mind.saw.did?.length===deeds.length,20000);await sleep(3000);shot('launcher-own-mind');
 report.own={now:/^\[now\] \{/.test(mind.saw.asked||''),tools:mind.saw.setup?.tools?.[0]?.functionDeclarations?.length,voice:mind.saw.setup?.generationConfig?.speechConfig?.voiceConfig?.prebuiltVoiceConfig?.voiceName,did:mind.saw.did.map(d=>d.response.ok)};
 report.rang=await until('the reminder',()=>/infinitylauncher\/[\w.]*Notice/.test(sh('dumpsys','window')),40000);await sleep(1200);shot('launcher-reminder');await press(OK,1200);
 await front_({action:'open_settings'});await sleep(2200);for(let n=0;n<2;n++)await press(DOWN,500);await sleep(600);shot('launcher-control-mind');await press(BACK,900);await press(BACK,900);
 sh('settings','delete','global','infinity_trial_host');sh('settings','delete','global','infinity_trial_key');mind.close();
 await front_({action:'set',name:'tone',value:'violet'});await sleep(1500);await front_({action:'set',name:'look',value:'night'});await sleep(1500);adb('shell','am','start','-n',APP+'/.MainActivity');await until('the app',()=>front()===APP);await sleep(1200);
 for(const look of ['gold']){say({op:'set',k:'look',v:look});await sleep(1200);sh('input','keyevent','3');await until('the launcher',()=>front()===HOME);await sleep(3500);shot('launcher-'+look);adb('shell','am','start','-n',APP+'/.MainActivity');await until('the app',()=>front()===APP);await sleep(1200);}
 // The long key opens the line without a number, and a stranger stays outside.
 clearInterval(line.beat);line.close();await sleep(1200);line=await join({key});await told('its state again',s=>s.page);report.key=true;const strange=Buffer.from(key);strange[0]^=1;report.stranger=await call({host:'127.0.0.1',id:ID,name:'x',key:strange}).then(()=>'let in',()=>'outside');
 report.problems=page.problems;report.crash=/FATAL EXCEPTION/.test(adb('logcat','-d','-b','crash').toString());
 /* A phone brings a newer file: here the same one again. Android asks on the screen, and the person agrees. */
 if(existsSync('test-tv.apk')){const file=readFileSync('test-tv.apk'),shop=http.createServer((q,s)=>{s.writeHead(200,{'Content-Length':file.length});s.end(file);});await new Promise(ok=>shop.listen(8099,'127.0.0.1',ok));adb('reverse','tcp:8099','tcp:8099');sh('appops','set',APP,'REQUEST_INSTALL_PACKAGES','allow');const when=()=>sh('dumpsys','package',APP).match(/lastUpdateTime=(.*)/)?.[1],old=when();
  sh('am','start','-n',APP+'/.MainActivity');await until('the app before its update',()=>front()===APP);await sleep(2500);say({op:'renew',port:8099,path:'/tv.apk',size:file.length,mark:'0'.repeat(64),version:'x'});report.spoiled=(await until('the word on a spoiled file',()=>heard.find(x=>x.op==='renewed'&&!['run'].includes(x.state)),60000)).state;heard.length=0;await sleep(1500);
  say({op:'renew',port:8099,path:'/tv.apk',size:file.length,mark:createHash('sha256').update(file).digest('hex'),version:'x'});await until('the question of Android',()=>/packageinstaller/.test(front()),90000);await sleep(3000);shot('renew');
  /* The light stands on Cancel, with Update to its left. */await press(LEFT,900);shot('renew-yes');await press(OK,900);report.renewed=await until('the new file',()=>when()!==old,60000);shop.close();}
 report.vol=state.vol;if(report.spoken!=='night')report.problems.push('what was said to the phone did not reach the launcher');if(report.look!=='night')report.problems.push('the assistant of the launcher did not change its look');const wrong=['listed','launcher','hand','taken','key'].filter(k=>!report[k]);if(report.sleep!==30||report.sleepOff!==0)wrong.push('sleep');if(!report.panel)wrong.push('panel');if(!report.own?.now||!report.own.tools||report.own.voice!=='Leda'||!report.own.did.every(Boolean)||!report.rang)wrong.push('own');if(report.size[0]!==960||report.size[2]>960)wrong.push('size');if(existsSync('test-tv.apk')&&(!report.renewed||report.spoiled!=='line'))wrong.push('renew');if(report.wrong!=='code')wrong.push('wrong');if(report.stranger!=='outside')wrong.push('stranger');if(report.seen<30)wrong.push('seen');if(report.gave!==1)wrong.push('gave');if(!report.home.seen||!report.first.seen||report.dark)wrong.push('light');if(report.problems.length||report.crash)wrong.push('problems');if(wrong.length)throw Error('not right: '+wrong);
 report.result='PASSED';
}catch(e){report.result='FAILED: '+e.message;process.exitCode=1;try{report.state=state;report.front=front();shot('failed');report.problems=page?.problems;report.page=await page.run(()=>document.body.dataset.s+' '+document.body.className+' '+document.querySelector('#note').textContent);}catch{}}
talk?.kill();writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));console.log(report);page?.close();line?.close();seller.close();setTimeout(()=>process.exit(),500);
