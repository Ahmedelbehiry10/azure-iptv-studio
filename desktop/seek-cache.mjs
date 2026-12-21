import {mkdir,mkdtemp,open,rm,statfs,readdir,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {rangeOf} from './media-range.mjs';

// A server that ignores Range can only send the file from byte zero. Keep a single
// growing local copy so dragging the timeline does not repeatedly restart it.
// Cache folders left behind by a crash or a forced close are only removed by
// close(). Remove leftovers whose newest file is older than staleMs; a folder an
// active instance is still writing keeps fresh timestamps and is left alone.
export async function sweepStaleSeekCaches(directory=tmpdir(),staleMs=6*3600000){
 let names=[];try{names=(await readdir(directory,{withFileTypes:true})).filter(d=>d.isDirectory()&&/^azure-seek-/.test(d.name)).map(d=>d.name);}catch{return 0;}
 let removed=0;
 for(const name of names){
  const dir=join(directory,name);
  try{
   let newest=(await stat(dir)).mtimeMs;
   for(const file of await readdir(dir))newest=Math.max(newest,(await stat(join(dir,file)).catch(()=>({mtimeMs:0}))).mtimeMs);
   if(Date.now()-newest>staleMs){await rm(dir,{recursive:true,force:true});removed++;}
  }catch{}
 }
 return removed;
}
export function seekCache({directory=tmpdir(),maxBytes=6*1024**3,ttl=300000}={}){
 const entries=new Map();let root,closed=false;
 function touch(e){clearTimeout(e.timer);e.timer=setTimeout(()=>{if(e.readers)touch(e);else discard(e);},ttl);e.timer.unref();}
 function notify(e){for(const wake of e.waiters)wake();e.waiters.clear();}
 function discard(e){if(entries.get(e.key)===e)entries.delete(e.key);clearTimeout(e.timer);e.stopped=true;e.abort.abort();notify(e);return e.pump?.finally(()=>rm(e.path,{force:true})).catch(()=>{});}
 async function spool(e,response){let fd,reader;
   try{fd=await open(e.path,'wx',0o600);reader=response.body.getReader();
     while(!e.stopped&&(e.size===null||e.bytes<e.size)){const {value,done}=await reader.read();if(done)break;if(e.bytes+value.length>e.reserved)throw Error('Video cache limit');let off=0;while(off<value.length){const {bytesWritten}=await fd.write(value,off,value.length-off,e.bytes);if(!bytesWritten)throw Error('disk full');e.bytes+=bytesWritten;off+=bytesWritten;}notify(e);}
     if(e.size===null)e.size=e.bytes;else if(e.bytes!==e.size)throw Error('Incomplete upstream media');
   }catch(error){e.error=error;}finally{await reader?.cancel().catch(()=>{});await fd?.close();notify(e);if(e.error&&!e.stopped&&!e.readers)discard(e);}
 }
 async function attach(key,response,abort){const length=response.headers.get('content-length'),size=length===null?null:Number(length);
   if(closed||response.status!==200||!response.body||size!==null&&(!Number.isSafeInteger(size)||size<1||size>maxBytes)||!['','identity'].includes(response.headers.get('content-encoding')||''))return false;
   if(!root){root=mkdir(directory,{recursive:true}).then(()=>sweepStaleSeekCaches(directory)).then(()=>mkdtemp(join(directory,'azure-seek-')));root.catch(()=>{root=null;});}
   let dir,reserved;try{dir=await root;const free=await statfs(dir),usable=Number(free.bavail)*Number(free.bsize)-128*1024**2;reserved=size??Math.min(maxBytes,Math.max(0,usable));if(reserved<=0||reserved>usable)return false;}catch{return false;}
   if(closed)return false;
   if(entries.has(key)){await response.body.cancel().catch(()=>{});return true;}
   let used=[...entries.values()].reduce((n,e)=>n+e.reserved,0);
   for(const old of [...entries.values()]){if(used+reserved<=maxBytes&&entries.size<3)break;if(!old.readers){used-=old.reserved;discard(old);}}
   if(used+reserved>maxBytes||entries.size>=3)return false;
   const e={key,abort,size,reserved,path:join(dir,randomUUID()),bytes:0,readers:0,waiters:new Set(),mime:response.headers.get('content-type')||'application/octet-stream'};
   entries.set(key,e);touch(e);e.pump=spool(e,response);return true;
 }
 async function serve(key,req,res,out={}){
   const e=entries.get(key);if(!e||e.stopped||e.error)return false;
   e.readers++;touch(e);const onClose=()=>notify(e);res.on('close',onClose);
   try{
     const hdr=req.headers.range,request=/^bytes=(\d*)-(\d*)$/.exec(hdr||'');
     if(!request||!request[1]&&!request[2]){res.writeHead(416).end();return true;}
     let b;
     if(e.size===null){
       // A chunked origin has no known length until EOF. Forward requests can
       // start as soon as one block is ready; suffix requests need the end.
       const first=request[1]?Number(request[1]):null;
       const end=first===null?Infinity:Math.min(request[2]?Number(request[2]):Infinity,first+256*1024-1);
       if(first!==null&&(!Number.isSafeInteger(first)||!Number.isSafeInteger(end)||end<first||first>=e.reserved)){res.writeHead(416).end();return true;}
       while(e.size===null&&!e.stopped&&!e.error&&!res.destroyed&&e.bytes<=end)await new Promise(ok=>e.waiters.add(ok));
       if(e.error||e.stopped)throw Error('Interrupted video');if(res.destroyed)return true;
       if(e.size===null)b={first,end};
     }
     b??=rangeOf(hdr,e.size);if(!b){res.writeHead(416,{'Content-Range':'bytes */'+e.size}).end();return true;}
     const total=e.size??'*';
     res.writeHead(206,{...out,'Content-Type':e.mime,'Accept-Ranges':'bytes','Content-Range':'bytes '+b.first+'-'+b.end+'/'+total,'Content-Length':b.end-b.first+1,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
     if(req.method==='HEAD'){res.end();return true;}
     async function* chunks(){let start=b.first;while(start<=b.end&&!res.destroyed){while(!e.error&&!e.stopped&&!res.destroyed&&e.bytes<=start)await new Promise(ok=>e.waiters.add(ok));if(e.error||e.stopped)throw Error('Interrupted video');if(res.destroyed)return;
       const end=Math.min(e.bytes-1,b.end);for await(const chunk of createReadStream(e.path,{start,end}))yield chunk;start=end+1;}}
     await pipeline(chunks(),res);
   }finally{res.removeListener('close',onClose);e.readers--;if(!e.stopped){if(e.error&&!e.readers)discard(e);else touch(e);}}return true;
 }
 return {attach,serve,async close(){closed=true;await Promise.allSettled([...entries.values()].map(discard));if(root)await rm(await root,{recursive:true,force:true});}};
}
