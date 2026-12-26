// The mobile app in a browser, while it is being made: node mobile/dev.mjs [port]
// It serves the same files as the Android build, and carries messages to a room on this computer in place of the Android shell.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const TYPES={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',webp:'image/webp',woff2:'font/woff2'};
export async function serveMobile(port=0){
 const server=http.createServer(async(req,res)=>{
  const {pathname}=new URL(req.url,'http://x');
  try{
   if(req.method==='POST'&&pathname==='/__signal'){
    let raw='';for await(const c of req)raw+=c;const {base,seat,body}=JSON.parse(raw);if(!/^http:\/\/(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)[\d.]+:\d+$/.test(base))throw Error('address');
    const r=await fetch(base+'/signal',{method:'POST',headers:{Origin:base,'Content-Type':'application/json','X-Seat':seat},body});res.writeHead(r.status);return res.end(await r.text());
   }
   const name=pathname==='/'?'index.html':pathname.slice(1);if(!/^(?:party\/(?:scenes\/)?)?[a-z-]+\.[a-z0-9]+$/.test(name))throw Error('name');
   const file=await readFile(new URL(name.startsWith('party/')?'../public/'+name:'./www/'+name,import.meta.url));res.writeHead(200,{'Content-Type':TYPES[name.split('.').pop()]||'application/octet-stream','Cache-Control':'no-store'});res.end(file);
  }catch{res.writeHead(404).end();}
 });
 await new Promise(ok=>server.listen(port,'127.0.0.1',ok));return {url:`http://localhost:${server.address().port}/`,close:()=>server.close()};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)console.log((await serveMobile(Number(process.argv[2])||8099)).url);
