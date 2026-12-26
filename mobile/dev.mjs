// The mobile app in a browser, while it is being made: node mobile/dev.mjs [port]
// It serves the same files as the Android build, and stands in for the Android shell: a word with a room on this computer, and a subscription.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {pathToFileURL} from 'node:url';
const TYPES={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',webp:'image/webp',woff2:'font/woff2'};
export async function serveMobile(port=0){
 const accounts=[],shown=({id,kind,name,until,lines})=>({id,kind,name,until,lines}),api=(a,action='')=>a.url+'/player_api.php?'+new URLSearchParams({username:a.user,password:a.pass,...(action&&{action})});
 const shell={
  async signal({base,seat,body}){if(!/^http:\/\/(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)[\d.]+:\d+$/.test(base))throw Error('address');const r=await fetch(base+'/signal',{method:'POST',headers:{Origin:base,'Content-Type':'application/json','X-Seat':seat},body});return {status:r.status,text:await r.text()};},
  accounts:()=>({list:accounts.map(shown)}),
  async join(m){const a={id:(accounts.length+1).toString(16).padStart(12,'0'),name:m.name||'اشتراكي',kind:m.kind,url:m.url,user:m.user,pass:m.pass,until:0,lines:0};if(m.kind==='xtream'){const r=await fetch(api(a)).catch(()=>null);if(!r)return {error:'line'};const u=(await r.json().catch(()=>({}))).user_info;if(!u)return {error:'server'};if(!u.auth)return {error:'refused'};a.until=Number(u.exp_date)||0;a.lines=Number(u.max_connections)||0;}else if(!(await (await fetch(m.url)).text()).includes('#EXT'))return {error:'list'};accounts.push(a);return {account:shown(a)};},
  part({account}){const k=accounts.findIndex(a=>a.id===account);if(k>=0)accounts.splice(k,1);return {};},
  play(m){const a=accounts.find(a=>a.id===m.account);return {address:m.u||`${a.url}/${m.type}/${a.user}/${a.pass}/${m.i}.${m.type==='live'?'mp4':m.e}`};}
 };
 const server=http.createServer(async(req,res)=>{
  const {pathname,searchParams:q}=new URL(req.url,'http://x');
  try{
   if(req.method==='POST'&&['/__signal','/__shell'].includes(pathname)){let raw='';for await(const c of req)raw+=c;const m=JSON.parse(raw),op=pathname==='/__signal'?'signal':m.op,r=await shell[op](m);if(op==='signal'&&pathname==='/__signal'){res.writeHead(r.status);return res.end(r.text);}res.writeHead(200,{'Content-Type':TYPES.js});return res.end(JSON.stringify(r));}
   const list=/^\/api\/([0-9a-f]{12})\/([a-z_]+)$/.exec(pathname);
   if(list){const a=accounts.find(a=>a.id===list[1]),r=await fetch(list[2]==='list'?a.url:api(a,list[2])+(q.size?'&'+q:''));res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});res.write(JSON.stringify({status:r.status,why:r.ok?'':'server'})+'\n');return r.ok?Readable.fromWeb(r.body).pipe(res):res.end();}
   if(pathname.startsWith('/pic/')||pathname==='/__film'){const r=await fetch(q.get('u'),{headers:req.headers.range?{Range:req.headers.range}:{}}),h={};for(const k of ['content-type','content-length','content-range','accept-ranges'])if(r.headers.get(k))h[k]=r.headers.get(k);res.writeHead(r.status,h);const s=Readable.fromWeb(r.body);s.on('error',()=>res.destroy());res.on('close',()=>s.destroy());return s.pipe(res);}
   if(pathname==='/dev-shell.js'){res.writeHead(200,{'Content-Type':TYPES.js});return res.end(await readFile(new URL('./dev-shell.js',import.meta.url)));}
   const name=pathname==='/'?'index.html':pathname.slice(1);if(!/^(?:party\/(?:scenes\/)?|shared\/)?[a-z-]+\.[a-z0-9]+$/.test(name))throw Error('name');
   let file=await readFile(new URL(/^(party|shared)\//.test(name)?'../public/'+name:'./www/'+name,import.meta.url));if(name==='index.html')file=String(file).replace('<script type="module"','<script src="dev-shell.js"></script><script type="module"');
   res.writeHead(200,{'Content-Type':TYPES[name.split('.').pop()]||'application/octet-stream','Cache-Control':'no-store'});res.end(file);
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
 });
 await new Promise(ok=>server.listen(port,'127.0.0.1',ok));return {url:`http://localhost:${server.address().port}/`,close:()=>server.close()};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)console.log((await serveMobile(Number(process.argv[2])||8099)).url);
