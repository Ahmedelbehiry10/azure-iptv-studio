import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivePlayer} from '../desktop/live-stream.mjs';
import http from 'node:http';

test('abandoning an opening stream closes the upstream socket without probing another format',{timeout:5000},async t=>{
 let attempts=0,started,closed;
 const ready=new Promise(resolve=>started=resolve),gone=new Promise(resolve=>closed=resolve);
 const server=http.createServer((req,res)=>{
  attempts++;res.once('close',closed);
  res.writeHead(200,{'Content-Type':'video/mp2t'});res.write(Buffer.from([0x47]));started();
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>{server.closeAllConnections();server.close()});
 const url='http://127.0.0.1:'+server.address().port;
 const player=createLivePlayer({resolveSource:async()=>url,fetchSource:async(p,url,{signal})=>({url,response:await fetch(url,{signal})})});
 const controller=new AbortController();
 const opened=player.open({kind:'xtream',url},'16','ts',false,controller.signal);
 await ready;controller.abort();
 await assert.rejects(opened,{name:'AbortError'});await gone;assert.equal(attempts,1);
});
test('already cancelled request never touches provider',async()=>{
 let calls=0;
 const player=createLivePlayer({resolveSource:async()=>calls++});
 await assert.rejects(player.open({kind:'xtream'},'16','ts',false,AbortSignal.abort()),{name:'AbortError'});
 assert.equal(calls,0);
});
