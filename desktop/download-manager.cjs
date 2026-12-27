'use strict';
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { Readable, Transform } = require('node:stream');
const { randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');

const {downloadFragments, stagePath, stopWorker}=require('./studio-download.cjs');
const MODES = new Set(['direct','hls']);
// The tallest picture that is taken when a source offers several; 0 is the best there is. A task keeps the one it was begun with.
const TALL = [0,1080,720,480];
const REF_TYPES = new Set(['movie','series']);
const REDACT = value => String(value || 'تعذر تنزيل الملف').replace(/https?:\/\/[^\s"']+/gi, '[رابط مخفي]').slice(0, 320);
// What the downloads page shows beside a task. The queue file is plain text, so an address that carries a login is dropped.
function cleanMeta(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const text = (v,n) => typeof v === 'string' ? v.replace(/[\x00-\x1f]/g,' ').trim().slice(0,n) : '';
  const count = v => Number.isInteger(Number(v)) && Number(v) > 0 && Number(v) < 100000 ? Number(v) : 0;
  let art = '';
  try { const u = new URL(String(raw.art||'')); if (['http:','https:'].includes(u.protocol) && !u.username && !u.password && u.href.length <= 1000 && !/[?&](?:user(?:name)?|pass(?:word)?|token|key|auth)=/i.test(u.search)) art = u.href; } catch {}
  const meta = {art,title:text(raw.title,200),series:text(raw.series,200),season:count(raw.season),episode:count(raw.episode)};
  return art || meta.title || meta.series ? meta : null;
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

class DownloadManager {
  constructor({ notify = () => {}, maxConcurrent = 2, fetchImpl = fetch, spawnImpl = spawn, storeFile = null, renewUrl = null, resolveFfmpeg = null, resolveYtdlp = null, connectionLimit = null, retryDelayMs = 1500 } = {}) {
    this.tall=0;this.fragments=12;this.resolveYtdlp=resolveYtdlp;this.connectionLimit=connectionLimit;this.learned=new Map();this.learnedForMs=15*60000;
    this.tasks = new Map(); this.notify = notify; this.maxConcurrent = maxConcurrent;
    this.fetchImpl = fetchImpl; this.spawnImpl = spawnImpl; this.active = 0;
    this.storeFile = storeFile; this.renewUrl = renewUrl; this.resolveFfmpeg = resolveFfmpeg;
    this.pendingSave = Promise.resolve(); this.saveTimer = null;
    this.running = new Set(); this.stopping = false;
    this.speedKBps=0; this.maxRetries=2; this.retryDelayMs=retryDelayMs; this.retryTimers=new Map();
  }
  configure({storeFile,renewUrl,resolveFfmpeg,resolveYtdlp=this.resolveYtdlp,connectionLimit=this.connectionLimit}) { this.storeFile = storeFile; this.renewUrl = renewUrl; this.resolveFfmpeg = resolveFfmpeg; this.resolveYtdlp = resolveYtdlp; this.connectionLimit = connectionLimit; }
  // How many connections the subscription allows (0 = unknown), and how many downloads of it run now.
  limitOf(t) {const n=Number(t.source&&this.connectionLimit?.(t.source.profileId));return Number.isInteger(n)&&n>0?n:0;}
  siblings(t) {return [...this.tasks.values()].filter(x=>x.status==='downloading'&&x.source&&x.source.profileId===t.source?.profileId).length;}
  // The limit counts streams, not the short requests for one film's pieces, so it decides how many files run
  // together and only softens how many pieces do. A provider that really refuses is handled by lowerFragments.
  fragmentsFor(t) {
    const limit=this.limitOf(t),seen=this.learned.get(t.source?.profileId);
    const learned=seen&&Date.now()-seen.at<this.learnedForMs?seen.count:Infinity;
    const waiting=[...this.tasks.values()].filter(x=>['downloading','queued'].includes(x.status)&&x.source?.profileId===t.source?.profileId).length;
    const share=limit?Math.floor(Math.max(8,limit)/Math.max(1,Math.min(waiting,this.maxConcurrent,limit))):Infinity;
    return Math.max(1,Math.min(this.fragments,learned,share));
  }
  // Remembered for a while only: the refusal may have come from something else using the subscription then.
  lowerFragments(t,count) {if(t.source)this.learned.set(t.source.profileId,{count,at:Date.now()});}
  busy() {return [...this.tasks.values()].some(t=>['downloading','retrying'].includes(t.status));}
  list() { return [...this.tasks.values()].map(t => this.public(t)); }
  public(t) {
    const {id,name,status,received,total,error,format,filePath,speed,createdAt,retryCount,fragmentPercent,meta}=t;
    return {id,name,status,received,total,error,format,fragmentPercent,filePath: status==='completed'?filePath:null,speed: status==='downloading'?speed:0,createdAt,retryCount:retryCount||0,meta:meta||null};
  }
  snapshot() {
    return JSON.stringify({version:1,fragments:this.fragments,tall:this.tall,concurrency:this.maxConcurrent,speedKBps:this.speedKBps,maxRetries:this.maxRetries,tasks:[...this.tasks.values()].filter(t=>t.source).map(t=>({
      id:t.id,name:t.name,format:t.format,filePath:t.filePath,source:t.source,status:t.status,
      received:t.received,total:t.total,createdAt:t.createdAt,error:t.error,meta:t.meta||undefined,tall:t.tall||undefined
    }))},null,2);
  }
  async initialize() {
    if (!this.storeFile) return;
    let saved;
    try { saved=JSON.parse(await fsp.readFile(this.storeFile,'utf8')); } catch(e) { if (e.code !== 'ENOENT') console.warn('NOVA downloads: queue could not be loaded:',e.message); return; }
    if (saved?.version !== 1 || !Array.isArray(saved.tasks)) return;
    this.fragments=[4,8,12,16].includes(saved.fragments)?saved.fragments:12;this.tall=TALL.includes(saved.tall)?saved.tall:0;
    this.maxConcurrent = Number.isInteger(saved.concurrency) && saved.concurrency>=1 && saved.concurrency<=5 ? saved.concurrency : this.maxConcurrent;
    this.speedKBps=Number.isInteger(saved.speedKBps)&&saved.speedKBps>=0&&saved.speedKBps<=10240?saved.speedKBps:0;
    this.maxRetries=Number.isInteger(saved.maxRetries)&&saved.maxRetries>=0&&saved.maxRetries<=3?saved.maxRetries:2;
    for (const row of saved.tasks.slice(0,3000)) {
      if (!row || typeof row.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(row.id) ||
        typeof row.filePath !== 'string' || !path.isAbsolute(row.filePath) ||
        typeof row.name !== 'string' || !MODES.has(row.format) || !this.validSource(row.source)) continue;
      // Work from the last unfinished chunk; never trust an expired session token.
      let status = ['completed','cancelled','paused','error'].includes(row.status) ? row.status : 'paused';
      const gone = status === 'completed' && !fs.existsSync(row.filePath);
      if (gone) status = 'error';
      const task = this.makeTask({id:row.id,url:null,source:row.source,name:row.name.slice(0,160),
        filePath:row.filePath,format:row.format,createdAt:row.createdAt,meta:row.meta,tall:TALL.includes(row.tall)?row.tall:0});
      task.status = status;
      task.received = Number.isFinite(row.received) && row.received > 0 ? row.received : 0;
      task.total = Number.isFinite(row.total) && row.total >= task.received ? row.total : null;
      task.error = gone ? 'الملف اتنقل أو اتمسح من مكانه' : status === 'error' ? REDACT(row.error) : '';
      if (status === 'paused') task.error = 'اضغط استكمال لاستئناف المهمة بعد إعادة تشغيل NOVA';
      this.tasks.set(task.id,task);
    }
    await this.flush();
  }
  validSource(source) {
    return source && typeof source.profileId==='string' && source.profileId.length<=120 &&
      REF_TYPES.has(source.type) && typeof source.id==='string' && /^[0-9a-f]{1,20}$/i.test(source.id) &&
      typeof source.ext==='string' && /^[a-z0-9]{2,5}$/i.test(source.ext) && MODES.has(source.format);
  }
  makeTask({id=randomUUID(),url,source=null,filePath,name,format='direct',ffmpeg=null,createdAt=Date.now(),meta=null,tall=this.tall}) {
    return {id,url,source,filePath,part:filePath+'.nova-part',name,format,ffmpeg,
      createdAt,status:'queued',received:0,total:null,error:'',speed:0,sampleAt:Date.now(),sampleBytes:0,
      controller:null,child:null,cancelMode:null,lastEvent:0,retryCount:0,pacerAt:0,meta:cleanMeta(meta),tall};
  }
  emit(t) { this.notify(this.public(t)); this.scheduleSave(); }
  scheduleSave() {
    if (!this.storeFile || this.stopping) return;
    if (this.saveTimer) return;
    this.saveTimer=setTimeout(()=>{this.saveTimer=null;this.flush().catch(e=>console.warn('NOVA queue save:',e.message));},800);
    this.saveTimer.unref?.();
  }
  async flush() {
    if (!this.storeFile) return;
    if (this.saveTimer) {clearTimeout(this.saveTimer);this.saveTimer=null;}
    const snapshot=this.snapshot();
    const store=this.storeFile;
    this.pendingSave=this.pendingSave.catch(()=>{}).then(async()=>{
      await fsp.mkdir(path.dirname(store),{recursive:true});
      const temp=store+'.tmp';
      await fsp.writeFile(temp,snapshot,{encoding:'utf8',mode:0o600});
      await fsp.rename(temp,store);
    });
    return this.pendingSave;
  }
  add({url,filePath,name,format='direct',ffmpeg=null,source=null,meta=null}) {
    if (!MODES.has(format)) throw new Error('Unknown download format');
    if (source && (!this.validSource(source) || source.format !== format)) throw new Error('مصدر تنزيل غير صالح');
    if (this.stopping) throw new Error('NOVA is closing');
    if (this.tasks.size >= 3000) throw new Error('وصلت للحد الأقصى لطابور التحميلات؛ امسح المهام القديمة');
    if ([...this.tasks.values()].some(t=>t.filePath.toLowerCase()===filePath.toLowerCase() && !['cancelled','completed'].includes(t.status))) throw new Error('يوجد تنزيل نشط بنفس اسم الملف');
    const t=this.makeTask({url,filePath,name,format,ffmpeg,source,meta});
    this.tasks.set(t.id,t);this.emit(t);this.pump();return this.public(t);
  }
  action(id,action) {
    const t=this.tasks.get(id);
    if (!t) throw new Error('التنزيل غير موجود');
    if (action==='pause' && ['queued','downloading','retrying'].includes(t.status)) {
      this.clearRetry(t.id);
      if (t.status==='queued'||t.status==='retrying') t.status='paused';
      else {t.cancelMode='pause';t.status='pausing';t.controller?.abort();stopWorker(t);}
      this.emit(t);
    } else if (action==='resume' && ['paused','error'].includes(t.status)) {
      t.error='';t.retryCount=0;t.status='queued';this.emit(t);this.pump();
    } else if (action==='cancel' && !['completed','cancelled'].includes(t.status)) {
      t.cancelMode='cancel';
      this.clearRetry(t.id);
      if (['queued','paused','error','retrying'].includes(t.status)) {
        t.status='cancelled';this.removeStaging(t).catch(()=>{});
      } else {t.controller?.abort();stopWorker(t);t.status='cancelling';}
      this.emit(t);
    } else if (action==='retry' && ['error','cancelled'].includes(t.status)) {
      t.error='';t.retryCount=0;t.received=0;t.total=null;t.status='queued';fsp.rm(t.part,{force:true}).then(()=>this.pump()).catch(()=>this.pump());this.emit(t);
    } else if (action==='remove' && ['completed','cancelled','error','paused'].includes(t.status)) {
      this.clearRetry(id);if(t.status!=='completed')this.removeStaging(t).catch(()=>{});this.tasks.delete(id);this.notify({id,removed:true});this.scheduleSave();
      return {id,removed:true};
    } else if (['up','down'].includes(action) && t.status==='queued') {
      const entries=[...this.tasks.entries()];
      const queued=entries.map((row,index)=>row[1].status==='queued'?index:-1).filter(index=>index>=0);
      const slot=queued.findIndex(index=>entries[index][0]===id);
      const a=queued[slot],b=queued[slot+(action==='up'?-1:1)];
      if(b!==undefined){
        [entries[a],entries[b]]=[entries[b],entries[a]];
        this.tasks=new Map(entries);
        this.scheduleSave();
      }
    } else throw new Error('هذا الإجراء غير متاح لحالة التنزيل');
    return this.public(t);
  }
  // Puts waiting tasks before another waiting task (or last), leaving everything else where it is.
  move(ids,before=null) {
    if(!Array.isArray(ids)||ids.length>3000)throw new Error('ترتيب غير صالح');
    const queued=[...this.tasks.values()].filter(t=>t.status==='queued'),wanted=new Set(ids);
    const moving=queued.filter(t=>wanted.has(t.id)),rest=queued.filter(t=>!wanted.has(t.id));
    const at=rest.findIndex(t=>t.id===before);
    rest.splice(at<0?rest.length:at,0,...moving);
    let i=0;this.tasks=new Map([...this.tasks.values()].map(t=>t.status==='queued'?rest[i++]:t).map(t=>[t.id,t]));
    this.scheduleSave();return this.list();
  }
  async removeStaging(t) {
    await fsp.rm(t.part,{force:true});
    if(t.format==='hls') await fsp.rm(stagePath(t),{recursive:true,force:true});
  }
  options() {return {concurrent:this.maxConcurrent,speedKBps:this.speedKBps,maxRetries:this.maxRetries,tall:this.tall};}
  setOptions(options={}) {
    if(options.fragments!==undefined){
      if(![4,8,12,16].includes(options.fragments))throw new Error('عدد الأجزاء المتزامنة غير صالح');
      this.fragments=options.fragments;
    }
    if(options.tall!==undefined){if(!TALL.includes(options.tall))throw new Error('جودة التنزيل غير صالحة');this.tall=options.tall;}
    const concurrent=options.concurrent??this.maxConcurrent, speedKBps=options.speedKBps??this.speedKBps, maxRetries=options.maxRetries??this.maxRetries;
    if(!Number.isInteger(concurrent)||concurrent<1||concurrent>5)throw new Error('الحد الأقصى 5 تنزيلات متزامنة');
    if(!Number.isInteger(speedKBps)||speedKBps<0||speedKBps>10240)throw new Error('حد السرعة غير صالح');
    if(!Number.isInteger(maxRetries)||maxRetries<0||maxRetries>3)throw new Error('اختر من 0 إلى 3 محاولات تلقائية');
    this.maxConcurrent=concurrent;this.speedKBps=speedKBps;this.maxRetries=maxRetries;
    this.scheduleSave();this.pump();return this.options();
  }
  clearRetry(id){const timer=this.retryTimers.get(id);if(timer){clearTimeout(timer);this.retryTimers.delete(id);}}
  shouldRetry(error,t){
    if(this.stopping||t.cancelMode||t.retryCount>=this.maxRetries)return false;
    const message=String(error?.message||'');
    return /HTTP (?:408|429|5\d\d)\b|fetch failed|premature close|ECONNRESET|ETIMEDOUT|EPIPE|network|socket hang up|terminated|HTTP Error (?:408|429|456|458|5\d\d)\b|timed out|Giving up after|Failed to establish|Unable to download|Connection (?:reset|aborted|broken)|IncompleteRead|fragment \d+ not found|التنزيل غير مكتمل/i.test(message);
  }
  scheduleRetry(t){
    t.retryCount++;t.retryFrom=t.received;
    t.status='retrying';t.error=`إعادة محاولة تلقائية ${t.retryCount} من ${this.maxRetries} بعد انقطاع مؤقت`;
    // yt-dlp has already tried for a while by itself, so an HLS task waits longer for the provider to recover.
    const delay=Math.min(30000,Math.max(10,this.retryDelayMs)*(t.format==='hls'?5:1)*Math.pow(2,t.retryCount-1));
    const timer=setTimeout(()=>{
      this.retryTimers.delete(t.id);
      if(this.stopping||t.status!=='retrying')return;
      t.status='queued';t.error='';this.emit(t);this.pump();
    },delay);
    this.retryTimers.set(t.id,timer);timer.unref?.();
  }
  setConcurrency(num) {
    if (!Number.isInteger(num) || num < 1 || num > 5) throw new Error('اختر من 1 إلى 5 تحميلات متزامنة');
    this.maxConcurrent=num;this.scheduleSave();this.pump();return num;
  }
  pauseAll() {for (const t of this.tasks.values()) if(['queued','downloading','retrying'].includes(t.status)) this.action(t.id,'pause');return this.list();}
  resumeAll() {for (const t of this.tasks.values()) if(['paused','error'].includes(t.status)) this.action(t.id,'resume');return this.list();}
  clearFinished() {
    for (const [id,t] of this.tasks) if (['completed','cancelled'].includes(t.status)) this.tasks.delete(id);
    this.scheduleSave();return this.list();
  }
  pump() {
    if (this.stopping) return;
    while(this.active<this.maxConcurrent) {
      const next=[...this.tasks.values()].find(t=>t.status==='queued'&&(!this.limitOf(t)||this.siblings(t)<this.limitOf(t)));
      if (!next) break;
      this.active++;next.status='downloading';next.cancelMode=null;next.speed=0;next.sampleAt=Date.now();next.sampleBytes=next.received;next.pacerAt=Date.now();this.emit(next);
      const job=(async()=>{
        try {
          if (next.format==='hls') await this.downloadHls(next);else await this.downloadDirect(next);
          if (next.cancelMode==='cancel') {await this.removeStaging(next).catch(()=>{});next.status='cancelled';}
          else if (next.cancelMode==='pause') next.status='paused';
          else {await fsp.rename(next.part,next.filePath);next.status='completed';next.error='';}
        } catch(error) {
          if (next.cancelMode==='cancel') {await this.removeStaging(next).catch(()=>{});next.status='cancelled';}
          else if (next.cancelMode==='pause') next.status='paused';
          else if(this.shouldRetry(error,next)){this.scheduleRetry(next);}
          else {next.status='error';next.error=REDACT(error.message);}
        } finally {next.controller=null;next.child=null;next.speed=0;this.active--;this.emit(next);this.running.delete(job);this.pump();}
      })();
      this.running.add(job);
    }
  }
  async freshUrl(t) {
    if (t.source && this.renewUrl) return this.renewUrl(t.source);
    if (!t.url) throw new Error('لا يمكن تجديد رابط التحميل؛ أضف المهمة مرة أخرى');
    return t.url;
  }
  updateProgress(t,bytes) {
    t.received=bytes;
    // Real progress since the last interruption earns the task its retries back.
    if(t.retryCount&&bytes-(t.retryFrom||0)>8*1048576)t.retryCount=0;
    const now=Date.now();
    if(now-t.sampleAt>=500) {
      const instant=Math.max(0,(bytes-t.sampleBytes)*1000/(now-t.sampleAt));
      t.speed=t.speed ? t.speed*.35+instant*.65 : instant;
      t.sampleAt=now;t.sampleBytes=bytes;
    }
    if(now-t.lastEvent>=250){t.lastEvent=now;this.emit(t);}
  }
  async downloadDirect(t) {
    let previous=0;
    try { previous=(await fsp.stat(t.part)).size; } catch {}
    t.received=previous;
    const ctrl=new AbortController();t.controller=ctrl;
    const res=await this.fetchImpl(await this.freshUrl(t),{headers:previous?{Range:`bytes=${previous}-`}:{},signal:ctrl.signal});
    if(res.status===415 && t.source && this.renewUrl && /\.(mp4|mkv)$/i.test(t.filePath)){
      await res.body?.cancel();
      if(t.cancelMode)throw Error('تم إيقاف التنزيل');
      t.format='hls';t.source={...t.source,format:'hls'};t.total=null;t.received=0;
      this.emit(t);
      return this.downloadHls(t);
    }
    if (res.status===416 && previous>0) {
      const m=(res.headers.get('content-range')||'').match(/^bytes \*\/(\d+)$/);
      if (m&&Number(m[1])===previous) {t.total=previous;return;}
      throw new Error('الخادم رفض الاستكمال؛ ألغِ المهمة وحمّلها من البداية');
    }
    if (![200,206].includes(res.status)) throw new Error(res.status===410?'انتهت صلاحية رابط التحميل':`HTTP ${res.status}`);
    if (!res.body) throw new Error('الخادم لم يُرسل بيانات الفيديو');
    const range=res.headers.get('content-range')||'';
    const start=/^bytes (\d+)-(\d+)\/(\d+|\*)$/.exec(range);
    if(res.status===206&&(!start||Number(start[1])!==previous))throw new Error('الخادم أعاد نطاقًا غير متوقع للملف');
    const append=previous>0&&res.status===206;
    if(!append){previous=0;t.received=0;}
    const length=Number(res.headers.get('content-length'));
    t.total=start&&start[3]!=='*'?Number(start[3]):Number.isFinite(length)&&length>0?previous+length:null;
    const count=new Transform({transform:(chunk,enc,cb)=>{
      // Limit applies per direct-file task. It intentionally does not claim to throttle FFmpeg/HLS.
      const rate=this.speedKBps*1024;
      if(!rate){this.updateProgress(t,t.received+chunk.length);cb(null,chunk);return;}
      t.pacerAt=Math.max(Date.now(),t.pacerAt||Date.now())+(chunk.length*1000/rate);
      const release=async()=>{
        while(Date.now()<t.pacerAt){
          if(ctrl.signal.aborted)throw new Error('Download interrupted');
          await wait(Math.min(200,t.pacerAt-Date.now()));
        }
        if(ctrl.signal.aborted)throw new Error('Download interrupted');
        this.updateProgress(t,t.received+chunk.length);
      };
      release().then(()=>cb(null,chunk),cb);
    }});
    await pipeline(Readable.fromWeb(res.body),count,fs.createWriteStream(t.part,{flags:append?'a':'w'}),{signal:ctrl.signal});
    if(t.total!==null&&t.received!==t.total)throw new Error('التنزيل غير مكتمل؛ اضغط استكمال');
  }
  async downloadHls(t) { return downloadFragments(t,this); }
  async shutdown() {
    this.stopping=true;
    for(const id of this.retryTimers.keys())this.clearRetry(id);
    for (const t of this.tasks.values()) {
      if (['downloading','pausing','cancelling'].includes(t.status)) {
        t.cancelMode='pause';t.controller?.abort();stopWorker(t);
      }
      if (t.status==='queued'||t.status==='retrying') t.status='paused';
    }
    await Promise.race([Promise.allSettled([...this.running]),wait(3500)]);
    for (const t of this.tasks.values()) if (!['completed','cancelled','error'].includes(t.status)) t.status='paused';
    await this.flush();
  }
}
module.exports={DownloadManager};
