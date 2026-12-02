import {mkdir,mkdtemp,open,rm,statfs} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {rangeOf} from './media-range.mjs';

// A server that ignores Range can only send the file from byte zero. Keep a single
// growing local copy so dragging the timeline does not repeatedly restart it.
export function seekCache({directory=tmpdir(),maxBytes=6*1024**3,ttl=300000}={}){
 const entries=new Map();let root,closed=false;
 function touch(e){clearTimeout(e.timer);e.timer=setTimeout(()=>{if(e.readers)touch(e);else discard(e);},ttl);e.timer.unref();}
 function notify(e){for(const wake of e.waiters)wake();e.waiters.clear();}
 function discard(e){if(entries.get(e.key)===e)entries.delete(e.key);clearTimeout(e.timer);e.stopped=true;e.abort.abort();notify(e);return e.pump?.finally(()=>rm(e.path,{force:true})).catch(()=>{});}
 async function spool(e,response){let fd,reader;
   try{fd=await open(e.path,'wx',0o600);reader=response.body.getReader();
     while(!e.stopped&&e.bytes<e.size){const {value,done}=await reader.read();if(done)break;let off=0;while(off<value.length){const {bytesWritten}=await fd.write(value,off,value.length-off,e.bytes);if(!bytesWritten)throw Error('disk full');e.bytes+=bytesWritten;off+=bytesWritten;}notify(e);}
     if(e.bytes!==e.size)throw Error('Incomplete upstream media');
   }catch(error){e.error=error;}finally{await reader?.cancel().catch(()=>{});await fd?.close();notify(e);if(e.error&&!e.stopped&&!e.readers)discard(e);}
 }
 async function attach(key,response,abort){const length=response.headers.get('content-length'),size=Number(length);
   if(closed||response.status!==200||!response.body||!length||!Number.isSafeInteger(size)||size<1||size>maxBytes||!['','identity'].includes(response.headers.get('content-encoding')||''))return false;
   if(!root){root=mkdir(directory,{recursive:true}).then(()=>mkdtemp(join(directory,'azure-seek-')));root.catch(()=>{root=null;});}
   let dir;try{dir=await root;const free=await statfs(dir);if(Number(free.bavail)*Number(free.bsize)<size+128*1024**2)return false;}catch{return false;}
   if(closed)return false;
   if(entries.has(key)){await response.body.cancel().catch(()=>{});return true;}
   let used=[...entries.values()].reduce((n,e)=>n+e.size,0);
   for(const old of [...entries.values()]){if(used+size<=maxBytes&&entries.size<3)break;if(!old.readers){used-=old.size;discard(old);}}
   if(used+size>maxBytes||entries.size>=3)return false;
   const e={key,abort,size,path:join(dir,randomUUID()),bytes:0,readers:0,waiters:new Set(),mime:response.headers.get('content-type')||'application/octet-stream'};
   entries.set(key,e);touch(e);e.pump=spool(e,response);return true;
 }
 async function serve(key,req,res,out={}){
   const e=entries.get(key);if(!e||e.stopped||e.error)return false;const b=rangeOf(req.headers.range,e.size);
   if(!b){res.writeHead(416,{'Content-Range':'bytes */'+e.size}).end();return true;}
   e.readers++;touch(e);const onClose=()=>notify(e);res.on('close',onClose);
   try{res.writeHead(206,{...out,'Content-Type':e.mime,'Accept-Ranges':'bytes','Content-Range':'bytes '+b.first+'-'+b.end+'/'+e.size,'Content-Length':b.end-b.first+1,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
     if(req.method==='HEAD'){res.end();return true;}
     async function* chunks(){let start=b.first;while(start<=b.end&&!res.destroyed){while(!e.error&&!e.stopped&&!res.destroyed&&e.bytes<=start)await new Promise(ok=>e.waiters.add(ok));if(e.error||e.stopped)throw Error('Interrupted video');if(res.destroyed)return;
       const end=Math.min(e.bytes-1,b.end);for await(const chunk of createReadStream(e.path,{start,end}))yield chunk;start=end+1;}}
     await pipeline(chunks(),res);
   }finally{res.removeListener('close',onClose);e.readers--;if(!e.stopped){if(e.error&&!e.readers)discard(e);else touch(e);}}return true;
 }
 return {attach,serve,async close(){closed=true;await Promise.allSettled([...entries.values()].map(discard));if(root)await rm(await root,{recursive:true,force:true});}};
}
