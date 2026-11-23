'use strict';
// Optional MPV-native video window with control commands handled by NOVA via local IPC.
// The rendered image remains in MPV's window; never expose the stream URL to UI events.
const net=require('node:net');
const os=require('node:os');
const path=require('node:path');
const {randomBytes}=require('node:crypto');
const {spawn}=require('node:child_process');
const {EventEmitter}=require('node:events');
const {validatePlaybackUrl,mpvArgs}=require('./mpv.cjs');
const props=['pause','time-pos','duration','volume','speed','track-list','aid','sid','video-params','demuxer-cache-duration','frame-drop-count','paused-for-cache'];
const n=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
function safeState(raw={}){
 const tracks=Array.isArray(raw['track-list'])?raw['track-list'].slice(0,64).filter(t=>t&&['audio','sub'].includes(t.type)&&Number.isSafeInteger(t.id)).map(t=>({id:t.id,type:t.type,selected:!!t.selected,lang:String(t.lang||'').slice(0,30).replace(/[<>]/g,''),title:String(t.title||'').slice(0,80).replace(/[<>]/g,'')})):[];
 const video=raw['video-params']||{};
 return {paused:!!raw.pause,position:n(raw['time-pos'])??0,duration:n(raw.duration),volume:n(raw.volume)??100,speed:n(raw.speed)??1,aid:Number.isSafeInteger(raw.aid)?raw.aid:null,sid:Number.isSafeInteger(raw.sid)?raw.sid:null,width:Number.isSafeInteger(video.w)?video.w:null,height:Number.isSafeInteger(video.h)?video.h:null,buffer:n(raw['demuxer-cache-duration']),dropped:n(raw['frame-drop-count']),buffering:raw['paused-for-cache']===true,tracks};
}
function pipeName(){const id=randomBytes(16).toString('hex');return process.platform==='win32'?`\\\\.\\pipe\\nova-mpv-${id}`:path.join(os.tmpdir(),`nova-mpv-${id}.sock`);}
class MpvController extends EventEmitter {
 constructor({exe,url,origin,wid=null,spawnProcess=spawn,connect=net.createConnection,pipe=pipeName()}){
  super();this.exe=exe;this.url=validatePlaybackUrl(url,origin);this.wid=wid;this.spawnProcess=spawnProcess;this.connect=connect;this.pipe=pipe;
  this.child=null;this.socket=null;this.closed=false;this.ready=false;this.raw={};this.pending=new Map();this.id=0;this.buffer='';
 }
 state(){return {active:this.ready&&!this.closed,...safeState(this.raw)};}
 emitUpdate(){this.emit('update',this.state());}
 async start(){
  // Subscribe before loading: a short clip may finish before the IPC pipe connects.
  const args=mpvArgs(this.url,this.wid).slice(0,-2);
  args.push('--idle=yes',`--input-ipc-server=${this.pipe}`);
  if(this.wid!==null)args.push('--osc=no');
  const child=this.spawnProcess(this.exe,args,{windowsHide:false,shell:false,stdio:'ignore'});this.child=child;
  await new Promise((resolve,reject)=>{const ok=()=>{child.off('error',fail);resolve();};const fail=e=>{child.off('spawn',ok);reject(e);};child.once('spawn',ok);child.once('error',fail);});
  child.once('exit',()=>this.stop('closed'));
  try{
   await this.connectReady();this.ready=true;
   this.socket.on('data',b=>this.handleData(b));this.socket.on('close',()=>this.stop('closed'));this.socket.on('error',()=>this.stop('disconnected'));
   await Promise.all(props.map((k,i)=>this.request(['observe_property',i+1,k]).catch(()=>{})));
   await Promise.all(props.map(k=>this.request(['get_property',k]).then(v=>{this.raw[k]=v;}).catch(()=>{})));
   await this.request(['loadfile',this.url,'replace']);
   this.emitUpdate();return this.state();
  }catch(e){if(this.ended)return this.state();await this.stop('failed');throw new Error('تعذر الاتصال بمحرك MPV: '+e.message);}
 }
 async connectReady(){
  for(let i=0;i<50;i++){
   if(this.closed)throw new Error('أغلق MPV قبل الاتصال');
   try{this.socket=await new Promise((resolve,reject)=>{const socket=this.connect(this.pipe);const timer=setTimeout(()=>{socket.destroy();reject(Object.assign(new Error('Timeout'),{code:'ETIMEDOUT'}));},550);socket.once('connect',()=>{clearTimeout(timer);resolve(socket);});socket.once('error',e=>{clearTimeout(timer);socket.destroy();reject(e);});});return;}
   catch(e){if(!['ENOENT','ECONNREFUSED','EPIPE','ETIMEDOUT'].includes(e.code))throw e;await new Promise(r=>setTimeout(r,100));}
  }
  throw new Error('قناة تحكم MPV لم تستجب خلال 5 ثوانٍ');
 }
 handleData(bytes){
  this.buffer+=bytes.toString('utf8');if(this.buffer.length>512000){this.stop('oversized');return;}
  let end;while((end=this.buffer.indexOf('\n'))!==-1){const line=this.buffer.slice(0,end);this.buffer=this.buffer.slice(end+1);if(!line)continue;
   let event;try{event=JSON.parse(line);}catch{continue;}
   if(Number.isInteger(event.request_id)&&this.pending.has(event.request_id)){
    const p=this.pending.get(event.request_id);this.pending.delete(event.request_id);clearTimeout(p.timer);
    event.error==='success'?p.resolve(event.data):p.reject(new Error('MPV: '+String(event.error||'unknown').slice(0,80)));
   }
   if(event.event==='property-change'&&props.includes(event.name)){this.raw[event.name]=event.data;this.emitUpdate();}
   if(event.event==='end-file' && !this.closed) {
     if(event.reason==='eof' && !this.ended){this.ended=true;this.emit('ended',this.state());}
     if(event.reason==='error'){this.failed=true;this.emit('issue','native-decoder');}
   }
  }
 }
 request(command){
  if(!this.socket||this.closed)return Promise.reject(new Error('MPV غير متصل'));
  return new Promise((resolve,reject)=>{const id=++this.id;const timer=setTimeout(()=>{this.pending.delete(id);reject(new Error('تأخر رد MPV'));},3500);this.pending.set(id,{resolve,reject,timer});try{this.socket.write(JSON.stringify({command,request_id:id})+'\n');}catch(e){clearTimeout(timer);this.pending.delete(id);reject(e);}});
 }
 async addSubtitle(file) {
   // Only the main process passes a local file returned by its own open dialog.
   await this.request(['sub-add',file,'select',path.basename(file)]);
 }
 async control(action,value){
  if(action==='fit'){
    if(!['contain','cover','fill'].includes(value))throw new Error('أبعاد الصورة غير صالحة');
    await this.request(['set_property','keepaspect',value!=='fill']);
    await this.request(['set_property','panscan',value==='cover'?1:0]);
    return this.state();
  }
  const num=(low,high)=>{if(typeof value!=='number'||!Number.isFinite(value))throw new Error('قيمة غير صالحة');return Math.min(high,Math.max(low,value));};
  const track=()=>{if(value===null)return null;if(!Number.isSafeInteger(value)||value<=0)throw new Error('معرّف مسار غير صالح');return value;};
  const commands={subtitleScale:()=>['set_property','sub-scale',num(.75,2)],toggle:()=>['cycle','pause'],pause:()=>['set_property','pause',true],resume:()=>['set_property','pause',false],seek:()=>['seek',num(-300,300),'relative','exact'],seekAbsolute:()=>['seek',num(0,86400),'absolute','exact'],volume:()=>['set_property','volume',num(0,100)],speed:()=>['set_property','speed',num(.5,2)],audio:()=>['set_property','aid',track()??'auto'],subtitle:()=>['set_property','sid',track()??'no']};
  if(!Object.hasOwn(commands,action))throw new Error('أمر غير معتمد');await this.request(commands[action]());return this.state();
 }
 async stop(reason='closed'){
  if(this.closed)return;this.closed=true;this.ready=false;
  for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(new Error('أُغلق MPV'));}this.pending.clear();
  this.socket?.destroy();this.socket=null;if(this.child&&!this.child.killed){try{this.child.kill();}catch{}}
  this.emit('exit',reason);
 }
}
module.exports={MpvController,safeState,pipeName};
