import http from 'node:http';
import {randomInt,randomBytes} from 'node:crypto';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {access,mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const exec=promisify(execFile);
const address=s=>s.split('.').reduce((a,b)=>(a<<8)|Number(b),0);
export async function classicAirPlay(device,media,send=fetch){
 const call=async(path,body)=>{const res=await send('http://'+device.ip+':'+device.port+path,{method:'POST',body,redirect:'error',signal:AbortSignal.timeout(6500),headers:{'Content-Type':'text/parameters','User-Agent':'MediaControl/1.0'}});await res.body?.cancel();if(!res.ok)throw Error([401,403,470].includes(res.status)?'التلفزيون يطلب اقتران AirPlay برمز PIN':'رفض تلفزيون AirPlay التشغيل · '+res.status);};
 const start=media.duration>0?Math.max(0,Math.min(1,media.position/media.duration)):0;
 await call('/play','Content-Location: '+media.url+'\r\nStart-Position: '+start+'\r\n\r\n');const paused={now:false};
 return {stop:()=>call('/stop',''),can:media.live||media.converted?['play','pause']:['play','pause','seek'],
  async control(action,value){if(action==='play'||action==='pause'){await call('/rate?value='+(action==='play'?1:0),'');paused.now=action==='pause';}else if(action==='seek')await call('/scrub?position='+value,'');else throw Error('التلفزيون ده مش بيدعم الأمر ده');},
  async state(){const r=await send('http://'+device.ip+':'+device.port+'/scrub',{redirect:'error',signal:AbortSignal.timeout(4000)}),t=await r.text(),n=k=>Number(new RegExp(k+':\\s*([\\d.]+)').exec(t)?.[1]);if(!r.ok)throw Error('انقطع الاتصال بالتلفزيون');
    return {phase:paused.now?'paused':n('duration')>0?'playing':'loading',position:n('position')||0,duration:n('duration')||undefined};}};
}
export function appleSupport(dir){
 const home=join(dir,'airplay-venv'),win=process.platform==='win32',bin=join(home,win?'Scripts':'bin'),python=join(bin,win?'python.exe':'python'),remote=join(bin,win?'atvremote.exe':'atvremote'),storage=join(dir,'apple-pairings.json');let install,pending;
 const installed=()=>access(remote).then(()=>true,()=>false);
 async function setup(){if(await installed())return;if(install)return install;install=(async()=>{try{await mkdir(dir,{recursive:true});await exec(win?'py.exe':'python3',win?['-3','-m','venv',home]:['-m','venv',home],{windowsHide:true,timeout:90000});const lock=join(dir,'airplay-requirements.txt');await writeFile(lock,await readFile(fileURLToPath(new URL('./airplay-requirements.txt',import.meta.url))),{mode:0o600});/* Every package, dependencies included, is pinned to a sha256 so a changed or replaced upload on PyPI cannot be installed. */await exec(python,['-I','-m','pip','--isolated','install','--disable-pip-version-check','--no-input','--require-hashes','--only-binary=:all:','--no-deps','--index-url','https://pypi.org/simple','-r',lock],{windowsHide:true,timeout:300000});}catch{throw Error('تعذر إعداد AirPlay. ثبّت Python 3.10 أو أحدث وأعد المحاولة.');}})().finally(()=>{install=null;});return install;}
 const args=d=>['--storage-filename',storage,'--scan-hosts',d.ip,...(d.deviceId?['--id',d.deviceId]:['-n',d.name])];
 function launch(argv){const child=spawn(remote,argv,{windowsHide:true,stdio:['pipe','ignore','ignore']});child.stdin.on('error',()=>{});const done=new Promise((ok,bad)=>{child.once('error',()=>bad(Error('تعذر فتح مكوّن AirPlay')));child.once('exit',code=>code===0?ok():bad(Error('تعذر الاتصال عبر AirPlay أو رفض التلفزيون الرمز')));});done.catch(()=>{});return {child,done};}
 function cancel(){if(!pending)return;clearTimeout(pending.timer);pending.child.kill();pending=null;}
 async function pair(d){if(!(await installed()))throw Error('ثبّت مكوّن AirPlay من نافذة العرض أولًا');cancel();const p=launch([...args(d),'--protocol','airplay','pair']);p.device=d;p.timer=setTimeout(cancel,90000);p.timer.unref();pending=p;}
 async function confirm(d,pin){if(d.ip!==pending?.device.ip||!/^\d{4}$/.test(pin))throw Error('أدخل رمز التلفزيون من أربع خانات');const p=pending;try{p.child.stdin.end(pin+'\n');await p.done;}finally{if(pending===p)cancel();}}
 async function play(d,m,received){if(!(await installed()))return classicAirPlay(d,m);const p=launch([...args(d),'play_url='+m.url]);let timer;
   try{await Promise.race([received,p.done.then(()=>received),new Promise((_,bad)=>{timer=setTimeout(()=>bad(Error('لم يؤكد التلفزيون استلام الفيديو. تحقق من الاقتران.')),23000);})]);}
   catch(e){p.child.kill();throw e;}finally{clearTimeout(timer);}
   return {stop:async()=>{p.child.kill();await exec(remote,[...args(d),'stop'],{windowsHide:true,timeout:7000}).catch(()=>{});}};
 }
 return {installed,setup,pair,confirm,cancel,play};
}
/** Subtitles for a film that starts `by` seconds in. */
export function shiftCues(text,by){
 if(!(by>0))return text;const read=t=>t.split(':').reduce((a,b)=>a*60+Number(b),0),write=s=>new Date(Math.max(0,s)*1000).toISOString().slice(11,23);
 return String(text).split(/\r?\n\r?\n/).flatMap(block=>{const m=/((?:\d+:)?\d+:\d+\.\d+)\s*-->\s*((?:\d+:)?\d+:\d+\.\d+)/.exec(block);if(!m)return [block];const from=read(m[1])-by,to=read(m[2])-by;return to<=0?[]:[block.replace(m[0],write(from)+' --> '+write(to))];}).join('\n\n');
}
export async function browserReceiver(device,source,{relay,onIdle=()=>{},position=0,duration=0,subtitle='',again=null}){
 const code=String(randomInt(10000000,100000000)),token=randomBytes(18).toString('hex'),tries=new Map();let broken=false,pipeText='',peer='',base='',pipe,playing=false,closed=false,offset=source.offset||0,seen=null,seenAt=0,tried=Boolean(source.converted),orders=[],swap=null;
 const words=async()=>subtitle&&pipe?.text?pipe.text(shiftCues(subtitle,offset)):'';
 const order=o=>{orders.push(o);if(orders.length>20)orders.shift();};
 /** The same film made again in a form that this television plays, from that second on. */
 async function convert(at){if(!again||swap)return swap;swap=(async()=>{const next=await again(at),fresh=await relay({ip:peer,local:device.local},next,{onIdle}).catch(e=>{next.close?.();throw e;});if(closed){fresh.close();return;}pipe?.close();if(source!==next)source.close?.();source=next;pipe=fresh;offset=next.offset||0;duration=duration||next.duration||0;tried=true;seen=null;pipeText=await words();order({load:pipe.url,at:0,text:pipeText});})().finally(()=>{swap=null;});return swap;}
 const timer=setTimeout(()=>{if(!peer)onIdle();},180000);timer.unref();
 const top='<!doctype html><html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Azure IPTV Studio</title><body style="background:#101927;color:white;font:24px sans-serif;margin:4%">';
 async function serve(req,res){const ip=req.socket.remoteAddress,u=req.url;res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');
   if(req.headers.host!==new URL(base).host||(address(ip)&address(device.mask))!==(address(device.local)&address(device.mask))||(req.headers.origin&&req.headers.origin!==base)){res.writeHead(403).end();return;}
   if(u==='/'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(top+'<h1>Azure IPTV Studio</h1><form method=post action=/pair><label>TV code · رمز التلفزيون <input name=code maxlength=8 inputmode=numeric autofocus></label><button>Connect · اتصال</button></form></body></html>');return;}
   if(u==='/pair'&&req.method==='POST'){
     if(peer&&peer!==ip){res.writeHead(409).end();return;}
     if((tries.get(ip)||0)>=8||(!tries.has(ip)&&tries.size>=100)){res.writeHead(429).end();return;}tries.set(ip,(tries.get(ip)||0)+1);
     let body='';for await(const chunk of req){body+=chunk;if(body.length>60){res.writeHead(413).end();return;}}if(new URLSearchParams(body).get('code')!==code){res.writeHead(403).end('Incorrect TV code');return;}
     if(!peer){peer=ip;try{pipe=await relay({ip,local:device.local},source,{onIdle});if(closed){pipe.close();return;}pipeText=await words();}catch(e){peer='';throw e;}}
     res.writeHead(303,{Location:'/'+token+'/watch'}).end();return;
   }
   if(!peer||peer!==ip||!pipe||!u.startsWith('/'+token+'/')){res.writeHead(404).end();return;}
   if(u.endsWith('/ready')&&req.method==='POST'){playing=true;res.writeHead(204).end();return;}
   if(u.endsWith('/state')&&req.method==='POST'){
     let body='';for await(const chunk of req){body+=chunk;if(body.length>600){res.writeHead(413).end();return;}}const q=new URLSearchParams(body),n=k=>{const v=Number(q.get(k));return Number.isFinite(v)&&v>=0?v:undefined;};
     if(q.get('error')==='1'){if(!tried&&again){tried=true;convert(offset+(n('p')||position)).catch(()=>{broken=true;});}else if(!swap&&!orders.some(o=>o.load))broken=true;}
     else{seen={phase:q.get('ended')==='1'?'ended':q.get('paused')==='1'?'paused':q.get('busy')==='1'?'loading':'playing',position:offset+(n('p')||0),duration:source.converted?duration||undefined:n('d')||duration||undefined,volume:n('v'),muted:q.get('m')==='1'};if(seen.phase==='playing')playing=true;}
     seenAt=Date.now();res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(orders.splice(0)));return;
   }
   if(req.method!=='GET'){res.writeHead(405).end();return;}
   if(u.endsWith('/hls.js')){res.writeHead(200,{'Content-Type':'application/javascript'}).end(await readFile(new URL('../public/vendor/hls.min.js',import.meta.url)));return;}
   if(u.endsWith('/page.js')){res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8'}).end(await readFile(new URL('./tv-page.js',import.meta.url)));return;}
   if(!u.endsWith('/watch')){res.writeHead(404).end();return;}
   const pos=Number.isFinite(position)&&position>0?position:0;
   const set={url:pipe.url,at:source.converted?0:pos,list:/mpegurl/i.test(source.mime),text:pipeText};
   const html=top+'<video id="v" controls autoplay playsinline style="background:black;width:100%;height:85vh;object-fit:contain" crossorigin="anonymous"></video><p id="msg"></p><script src="hls.js"></script><script>window.AZURE='+JSON.stringify(set).replace(/</g,'\\u003c')+'</script><script src="page.js"></script></body></html>';
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);
 }
 const server=http.createServer((req,res)=>serve(req,res).catch(()=>{if(!res.headersSent)res.writeHead(502);res.end();}));server.requestTimeout=10000;
 await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,device.local,ok);});base='http://'+device.local+':'+server.address().port;
 return {info:()=>({url:base,code,paired:Boolean(peer),playing}),touch:()=>pipe?.touch?.(),
  /** Another film on the same television, without the code again. */
  async change(next,more){if(!peer)throw Error('افتح العنوان على التلفزيون الأول');const fresh=await relay({ip:peer,local:device.local},next,{onIdle});pipe?.close();if(source.converted)source.close?.();source=next;pipe=fresh;offset=next.offset||0;tried=broken=playing=false;seen=null;seenAt=0;({position=0,duration=0,subtitle='',again=null}=more);pipeText=await words();orders=[];order({load:pipe.url,at:position,list:/mpegurl/i.test(next.mime),text:pipeText});},
  get can(){return ['play','pause','volume','mute',...(source.live?[]:['seek']),...(subtitle?['captions']:[])];},
  async control(action,value){if(!peer)throw Error('افتح العنوان على التلفزيون الأول');if(action==='seek'&&source.converted)return convert(value);order({[action]:action==='play'||action==='pause'?1:action==='seek'?Math.max(0,value-offset):value===true?1:value===false?0:value});if(action==='seek'&&seen)seen={...seen,position:value};},
  async state(){if(broken)throw Object.assign(Error('متصفح التلفزيون مقدرش يشغّل الفيديو'),{over:true});if(!seen)return {phase:'loading',position,duration};if(Date.now()-seenAt>20000)throw Error('انقطع الاتصال بالتلفزيون');return seen;},stop:async()=>{closed=true;clearTimeout(timer);pipe?.close();source.close?.();server.closeAllConnections();server.close();}};
}
