// The mobile app in a browser, while it is being made: node mobile/dev.mjs [port]
// It serves the same files as the Android build, and stands in for the Android shell: a word with a room on this computer, and a subscription.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {pathToFileURL} from 'node:url';
const TYPES={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',webp:'image/webp',woff2:'font/woff2'};
/** The open places, as Library.java has them. */
const NAMES=Object.entries(JSON.parse(await readFile(new URL('./names.json',import.meta.url),'utf8')));
const OPEN=new Set((await readFile(new URL('./android/app/src/main/java/com/ahmedelbehiry/infinitystudio/Library.java',import.meta.url),'utf8')).match(/OPEN = Set\.of\(([^)]*)\)/)[1].match(/[a-z0-9.-]+\.[a-z]+/g));
export async function serveMobile(port=0){
 let cloud=null,deck=null,given=false;const accounts=[],shown=({id,kind,name,until,lines})=>({id,kind,name,until,lines}),api=(a,action='')=>a.url+'/player_api.php?'+new URLSearchParams({username:a.user,password:a.pass,...(action&&{action})});
 // What the page is told of a newer version. A trial writes into it.
 const news={now:'2.1.0',version:'',state:'none',part:0};
 const shell={
  async signal({base,seat,body}){if(!/^http:\/\/(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)[\d.]+:\d+$/.test(base))throw Error('address');const r=await fetch(base+'/signal',{method:'POST',headers:{Origin:base,'Content-Type':'application/json','X-Seat':seat},body});return {status:r.status,text:await r.text()};},
  accounts:m=>({list:m.tv&&!given?[]:accounts.map(shown)}),
  async join(m){given||=!!m.tv;const a={id:(accounts.length+1).toString(16).padStart(12,'0'),name:m.name||'اشتراكي',kind:m.kind,url:m.url,user:m.user,pass:m.pass,until:0,lines:0};if(m.kind==='xtream'){const r=await fetch(api(a)).catch(()=>null);if(!r)return {error:'line'};const u=(await r.json().catch(()=>({}))).user_info;if(!u)return {error:'server'};if(!u.auth)return {error:'refused'};a.until=Number(u.exp_date)||0;a.lines=Number(u.max_connections)||0;}else if(!(await (await fetch(m.url)).text()).includes('#EXT'))return {error:'list'};accounts.push(a);return {account:shown(a)};},
  // The server of the evenings, as Cloud.java speaks with it.
  card:async()=>({card:true}),
  async cloud(m){
   const call=async(c,path)=>{const r=await fetch(c.address+path,{method:'POST',headers:{Authorization:'Bearer '+c.key}}).catch(()=>{throw Error('line');});if(!r.ok)throw Error({403:'refused',409:'busy',507:'full'}[r.status]||'server');return r.json();},told=(c,u)=>({ready:true,address:c.address,used:u.used,limit:u.limit});
   try{
    if(m.cmd==='forget')cloud=null;if(m.cmd==='save'){const address=m.address.replace(/\/$/,''),c={address,key:m.key||(cloud?.address===address?cloud.key:'')};if(!/^https?:\/\/[^/]+$/.test(address))throw Error('address');if(!/^[0-9a-f]{64}$/.test(c.key))throw Error('key');const u=await call(c,'/usage');cloud=c;return {cloud:told(c,u)};}
    if(m.cmd==='open'){if(!cloud)throw Error('none');const {owner,invite}=await call(cloud,'/create');return {cloud:{base:cloud.address,owner,invite}};}
    return {cloud:cloud?told(cloud,await call(cloud,'/usage')):{ready:false}};
   }catch(e){return m.cmd==='state'?{cloud:{ready:true,address:cloud.address,why:e.message}}:{error:e.message};}
  },
  // As Studio.java does it, with ffmpeg: H.264 and the two ears of the sound, in parcels.
  studio(m){const f=deck;if(!f||m.cmd==='track')return {};const at=()=>f.t+(f.on?(Date.now()-f.since)/1000:0);f.t=m.cmd==='seek'?m.t:at();f.since=Date.now();if(m.cmd!=='seek')f.on=m.cmd==='play';f.start?.();return {};},
  async 'share-film'(m){if(m.studio){deck?.stop?.();deck={address:shell.play(m).address,t:m.at||0,since:Date.now(),on:true,token:m.studio};return {url:'/__studio'};}const {address}=shell.play(m),r=await fetch(address,{headers:{Range:'bytes=0-9'}}).catch(()=>null);return r?.ok?{url:'/__film?u='+encodeURIComponent(address),mime:r.headers.get('content-type')}:{error:r?'gone':'line'};},
  part({account}){const k=accounts.findIndex(a=>a.id===account);if(k>=0)accounts.splice(k,1);return {};},
  play(m){const a=accounts.find(a=>a.id===m.account);return {address:m.u||`${a.url}/${m.type}/${a.user}/${a.pass}/${m.i}.${m.type==='live'?'mp4':m.e}`};}
 };
 // A television and a phone that are two pages of this server, as Hub.java and Far.java join them.
 const line={open:false,code:'',name:'تلفاز غرفة المعيشة',phones:[],box:{tv:[],phone:[]}},put=(to,event,o)=>line.box[to].push({event,text:typeof o==='string'?o:JSON.stringify(o)}),hub=()=>({name:line.name,code:line.open?line.code:'',at:'192.168.1.20:47111',hand:false,launcher:true,phones:line.phones});
 const home=on=>({id:'aa11',name:line.name,known:line.phones.length>0,here:true,on});
 Object.assign(shell,{
  hub(m){if('pairing' in m){line.open=m.pairing;line.code=m.pairing?String(1000+Math.floor(Math.random()*9000)):'';}return {hub:hub()};},'hub-say':m=>(put('phone','home-said',m.text),{}),'hub-part':()=>(line.phones=[],put('tv','hub',hub()),put('phone','home',{home:'aa11',on:false,why:'gone'}),{}),'hub-name':m=>(line.name=m.name,{}),
  gift:m=>({gift:{tv:'',own:'1.9.5',at:m.cmd==='close'?'':'192.168.1.5:8080'}}),homes:()=>({list:[home(false)]}),'home-pair'(m){if(!line.open)return {error:'shut'};if(m.code!==line.code){line.code=String(1000+Math.floor(Math.random()*9000));put('tv','hub',hub());return {error:'code'};}line.phones=[{id:'bb22',name:'Pixel 9',on:true}];put('tv','hub',hub());return {home:home(true)};},
  'home-open'(){if(!line.phones.length)return {};line.phones[0].on=true;put('tv','hub',hub());put('phone','home',{home:'aa11',on:true,name:line.name});return {};},'home-keys':()=>({}),'home-close'(){for(const p of line.phones)p.on=false;return {};},'home-part':()=>(line.phones=[],put('tv','hub',hub()),{}),'home-tell':m=>(put('tv','far',m.text),{}),'home-give':m=>(given||=m.what.includes('accounts'),put('tv','far',{op:'given',accounts:m.what.includes('accounts'),mind:m.what.includes('mind')}),{ids:{}}),
  renewal(m){if(m.cmd==='take'&&news.version){news.state='run';let p=0;const t=setInterval(()=>{news.part=Math.min(100,p+=10);if(p>=100){clearInterval(t);news.state=news.end||'ask';}put(m.tv?'tv':'phone','renewal',news);},300);}return {heard:true,renewal:news};},
  apps:()=>({list:[{id:'yt',name:'YouTube'},{id:'nf',name:'Netflix'},{id:'sh',name:'Shahid'}]})
 });
 const server=http.createServer(async(req,res)=>{
  const {pathname,searchParams:q}=new URL(req.url,'http://x');
  try{
   if(req.method==='POST'&&['/__signal','/__shell'].includes(pathname)){let raw='';for await(const c of req)raw+=c;const m=JSON.parse(raw),op=pathname==='/__signal'?'signal':m.op,r=await shell[op](m);if(op==='signal'&&pathname==='/__signal'){res.writeHead(r.status);return res.end(r.text);}res.writeHead(200,{'Content-Type':TYPES.js});return res.end(JSON.stringify(r));}
   const list=/^\/api\/([0-9a-f]{12})\/([a-z_]+)$/.exec(pathname);
   if(list){const a=accounts.find(a=>a.id===list[1]),r=await fetch(list[2]==='list'?a.url:api(a,list[2])+(q.size?'&'+q:''));res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});res.write(JSON.stringify({status:r.status,why:r.ok?'':'server'})+'\n');return r.ok?Readable.fromWeb(r.body).pipe(res):res.end();}
   if(pathname.startsWith('/pic/')||pathname==='/__film'){const r=await fetch(q.get('u'),{headers:req.headers.range?{Range:req.headers.range}:{}}),h={};for(const k of ['content-type','content-length','content-range','accept-ranges'])if(r.headers.get(k))h[k]=r.headers.get(k);res.writeHead(r.status,h);const s=Readable.fromWeb(r.body);s.on('error',()=>res.destroy());res.on('close',()=>s.destroy());return s.pipe(res);}
   if(pathname==='/net'){const to=new URL(q.get('u'));if(to.protocol!=='https:'||!OPEN.has(to.host)||process.env.OFFLINE){res.writeHead(200);return res.end('{"status":0}\n');}const r=await fetch(to,{headers:{'User-Agent':'Infinity-Studio/6.5','Accept-Language':'ar,en;q=0.7'}}).catch(()=>null);res.writeHead(200);res.write(JSON.stringify({status:r?.status||0,wait:Number(r?.headers.get('retry-after'))||0})+'\n');return r?.body?Readable.fromWeb(r.body).pipe(res):res.end();}
   if(pathname==='/__studio'){
    const f=deck,run=[];const {spawn}=await import('node:child_process');res.writeHead(200,{'Content-Type':'application/octet-stream'});
    const send=(kind,key,time,body)=>{const h=Buffer.alloc(22);h[0]=kind;h[1]=key?1:0;h.writeUInt32BE(body.length,2);h.writeDoubleBE(time*1000,6);h.writeDoubleBE((f.t+(f.on?(Date.now()-f.since)/1000:0))*1000,14);res.write(Buffer.concat([h,body]));};
    f.stop=()=>{for(const p of run.splice(0))p.kill();};f.start=()=>{f.stop();if(!f.on)return;const from=f.t,p=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-re','-ss',String(from),'-i',f.address,'-map','0:v','-vf','fps=24','-c:v','libx264','-profile:v','baseline','-preset','ultrafast','-tune','zerolatency','-g','24','-aud','1','-x264-params','sliced-threads=0','-f','h264','-','-map','0:a:0','-ac','2','-ar','48000','-f','s16le','pipe:3'],{stdio:['ignore','pipe','ignore','pipe']});run.push(p);
     let had=Buffer.alloc(0),n=0,ear=Buffer.alloc(0),k=0;p.stdout.on('data',d=>{had=Buffer.concat([had,d]);for(;;){const e=had.indexOf(Buffer.from([0,0,0,1,9]),5);if(e<0)break;const one=had.subarray(0,e);send(1,one.includes(Buffer.from([0,0,0,1,0x67])),from+n++/24,one);had=had.subarray(e);}});
     p.stdio[3].on('data',d=>{ear=Buffer.concat([ear,d]);while(ear.length>=7680){const r=Buffer.alloc(4);r.writeUInt32BE(48000);send(2,true,from+k++*.04,Buffer.concat([r,ear.subarray(0,7680)]));ear=ear.subarray(7680);}});};
    f.start();res.on('close',()=>f.stop());return;}
   if(pathname==='/__line'){res.writeHead(200,{'Content-Type':TYPES.js});return res.end(JSON.stringify(line.box[q.get('to')==='tv'?'tv':'phone'].splice(0)));}
   if(pathname==='/__deck'){res.writeHead(200);return res.end(JSON.stringify(deck?{token:deck.token,t:deck.t+(deck.on?(Date.now()-deck.since)/1000:0),d:90,playing:deck.on,want:deck.on,ended:false,error:''}:{}));}
   if(pathname==='/party/hls.js'){res.writeHead(200,{'Content-Type':TYPES.js});return res.end(await readFile(new URL('../public/vendor/hls.min.js',import.meta.url)));}
   if(/^\/dev-(?:shell|stage)\.js$/.test(pathname)){res.writeHead(200,{'Content-Type':TYPES.js});return res.end(await readFile(new URL('.'+pathname,import.meta.url)));}
   const name=pathname==='/'?'index.html':pathname.slice(1);if(!/^(?:party\/(?:scenes\/)?|shared\/|desktop\/|node\/)?[a-z0-9-]+\.[a-z0-9]+$/.test(name))throw Error('name');
   let file=await readFile(new URL(/^(party|shared)\//.test(name)?'../public/'+name:name.startsWith('desktop/')?'../'+name:'./www/'+name,import.meta.url));if(name==='index.html')file=String(file).replace('<script type="module"','<script src="dev-stage.js"></script><script src="dev-shell.js"></script><script type="module"');
   if(name.startsWith('desktop/')){file=String(file);for(const [a,b] of NAMES)file=file.replaceAll(a,b);}
   // A trial has a Gemini of its own on this computer.
   if(process.env.GEMINI&&/^desktop\/|^index/.test(name))file=String(file).replaceAll('wss://generativelanguage.googleapis.com',process.env.GEMINI.replace('http','ws')).replaceAll('https://generativelanguage.googleapis.com',process.env.GEMINI);
   res.writeHead(200,{'Content-Type':TYPES[name.split('.').pop()]||'application/octet-stream','Cache-Control':'no-store'});res.end(file);
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
 });
 await new Promise(ok=>server.listen(port,'127.0.0.1',ok));return {url:`http://localhost:${server.address().port}/`,close:()=>server.close(),news};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)console.log((await serveMobile(Number(process.argv[2])||8099)).url);
