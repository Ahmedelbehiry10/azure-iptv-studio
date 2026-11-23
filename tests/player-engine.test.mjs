import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {EventEmitter} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import net from 'node:net';
import path from 'node:path';
import {decidePlayerEngine,canFallbackToNative,retryDelay} from '../public/shared/player-engine.js';
const require=createRequire(import.meta.url);
const {MpvController,safeState,pipeName}=require('../desktop/mpv-controller.cjs');
const origin='http://127.0.0.1:4173';
const grant=`${origin}/api/external/${'e'.repeat(48)}`;

test('engine policy keeps browser compatibility and routes difficult formats to native',()=>{
 assert.equal(decidePlayerEngine('auto','m3u8',true),'web');
 assert.equal(decidePlayerEngine('auto','mkv',true),'native');
 assert.equal(decidePlayerEngine('auto','ts',true),'native');
 assert.equal(decidePlayerEngine('native','mp4',true),'native');
 assert.equal(decidePlayerEngine('native','mkv',false),'web');
 assert.equal(decidePlayerEngine('web','mkv',true),'web');
 assert.equal(canFallbackToNative({desktop:true,reason:'media-fatal'}),true);
 assert.equal(canFallbackToNative({desktop:true,reason:'network'}),false);
 assert.equal(retryDelay(1),750);assert.equal(retryDelay(3),3500);assert.equal(retryDelay(4),null);
});

test('native state redacts internal filenames and sensitive stream URLs',()=>{
 const state=safeState({'track-list':[{id:2,type:'audio',title:'العربية',lang:'ar',filename:'http://user:pw@host/x'},{id:3,type:'sub',title:'English',external:true},{id:1,type:'video',title:'SECRET'}], 'time-pos':15,volume:44,'video-params':{w:1920,h:1080,filename:'PRIVATE'}});
 const json=JSON.stringify(state);
 assert.equal(state.position,15);assert.equal(state.width,1920);assert.equal(state.tracks.length,2);
 assert.ok(!json.includes('host')&&!json.includes('SECRET')&&!json.includes('PRIVATE'));
 assert.match(pipeName(),/nova-mpv-[a-f0-9]{32}/);
});

test('MPV JSON IPC controls session with allow-listed commands and bounded numeric values',async()=>{
 const tmp=await mkdtemp(path.join(tmpdir(),'nova-mpv-controller-'));
 const pipe=process.platform==='win32'?pipeName():path.join(tmp,'test.sock');
 let server,commands=[],launched;
 const activeSockets=new Set();
 const raw={pause:false,'time-pos':17,duration:200,volume:90,speed:1,'track-list':[{id:1,type:'audio',lang:'ar',title:'Arabic'}],aid:1,sid:false,'video-params':{w:1280,h:720}};
 const spawnFake=(exe,args,options)=>{
   launched={exe,args,options};
   const child=new EventEmitter();child.killed=false;child.kill=()=>{child.killed=true;queueMicrotask(()=>child.emit('exit',0));return true;};
   server=net.createServer(socket=>{
     activeSockets.add(socket);socket.on('close',()=>activeSockets.delete(socket));socket.on('error',()=>{});
     let buffer='';socket.on('data',chunk=>{buffer+=chunk.toString('utf8');let split;while((split=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,split);buffer=buffer.slice(split+1);if(!line)continue;const command=JSON.parse(line);commands.push(command.command);
       let val=null;const cmd=command.command;
       if(cmd[0]==='get_property')val=raw[cmd[1]]??null;
       if(cmd[0]==='set_property'){raw[cmd[1]]=cmd[2];val=true;}
       if(cmd[0]==='cycle')raw.pause=!raw.pause;
       socket.write(JSON.stringify({request_id:command.request_id,error:'success',data:val})+'\n');
       if(cmd[0]==='set_property'||cmd[0]==='cycle')socket.write(JSON.stringify({event:'property-change',name:cmd[1]==='pause'?'pause':cmd[1],data:raw[cmd[1]||'pause']})+'\n');
     }});
   });
   if(process.platform==='win32') server.listen(pipe,()=>child.emit('spawn'));
   else server.listen(0,'127.0.0.1',()=>child.emit('spawn'));
   return child;
 };
 const controller=new MpvController({exe:'mpv.exe',url:grant,origin,pipe,spawnProcess:spawnFake,connect:process.platform==='win32'?net.createConnection:()=>net.createConnection(server.address().port,'127.0.0.1')});
 try {
  const state=await controller.start();
  assert.equal(state.active,true);assert.equal(state.position,17);
  assert.equal(launched.options.shell,false);assert.ok(launched.args.some(v=>v.includes('--input-ipc-server=')));
  await controller.control('seek',22);assert.deepEqual(commands.at(-1),['seek',22,'relative','exact']);
  await controller.control('seekAbsolute',89.5);assert.deepEqual(commands.at(-1),['seek',89.5,'absolute','exact']);
  await assert.rejects(controller.control('seekAbsolute',Infinity),/صالحة/);
  await controller.control('volume',101);assert.deepEqual(commands.at(-1),['set_property','volume',100]);
  await controller.control('audio',1);assert.deepEqual(commands.at(-1),['set_property','aid',1]);
  await controller.control('subtitle',null);assert.deepEqual(commands.at(-1),['set_property','sid','no']);
  await assert.rejects(controller.control('loadfile',grant),/غير معتمد/);
  await assert.rejects(controller.control('seek',Infinity),/صالحة/);
  await assert.rejects(controller.control('audio',1.5),/مسار/);
 } finally {
  await controller.stop();
  for (const socket of activeSockets) socket.destroy();
  if (server?.listening) await new Promise(resolve=>server.close(resolve));
  await rm(tmp,{recursive:true,force:true});
 }
});
