'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {spawn} = require('node:child_process');
const readline = require('node:readline');

function toolsFolders() {
  return [
    process.resourcesPath && path.join(process.resourcesPath, 'tools'),
    path.join(__dirname, '..', 'tools'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA,'InfinityStudio','tools'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA,'AzureIPTVStudio','tools'),
    // PATH is a last resort only: a packaged build ships its own tools.
    ...(process.resourcesPath && !process.defaultApp ? [] : (process.env.PATH || '').split(path.delimiter))
  ].filter(Boolean);
}
async function locateTool(name) {
  const exe = process.platform === 'win32' ? name + '.exe' : name;
  for (const dir of toolsFolders()) {
    const filename = path.join(dir,exe);
    try { if ((await fs.stat(filename)).isFile()) return filename; } catch {}
  }
  return null;
}
function stagePath(task) { return task.filePath + '.azure-' + task.id; }
function stopWorker(task) {
  const child=task.child;
  if(!child || child.exitCode!==null) return;
  if(process.platform==='win32' && child.pid) {
    const killer = spawn(path.join(process.env.SystemRoot || 'C:\\Windows','System32','taskkill.exe'),['/pid',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore',shell:false});
    killer.on('error',()=>child.kill());
  } else child.kill();
}
// The provider refused a connection. Subscriptions allow a fixed number of them, and every fragment thread uses one.
const REFUSED=/HTTP Error (?:403|429|456|458|503|509)\b/;
async function downloadFragments(task, manager) {
  const downloader=await (manager.resolveYtdlp || (()=>locateTool('yt-dlp')))();
  const ffmpeg=task.ffmpeg || await manager.resolveFfmpeg?.() || await locateTool('ffmpeg');
  if(!downloader || !ffmpeg) throw new Error('أدوات تنزيل HLS غير مكتملة. افتح مجلد tools في حزمة Infinity.');
  const input=await manager.freshUrl(task);
  const address=new URL(input);
  if(/^\/api\/external\/[a-f0-9]{48}$/.test(address.pathname)) address.pathname+='/stream.m3u8';
  const work=stagePath(task);
  await fs.mkdir(work,{recursive:true});
  if(task.cancelMode)throw new Error('Download interrupted');
  const format=path.extname(task.filePath).toLowerCase()==='.mkv'?'mkv':'mp4';
  const build=count=>{const args=['--ignore-config','--no-playlist','--newline','--no-colors','--force-ipv4',
    '--concurrent-fragments',String(count),'--retries','10','--fragment-retries','10',
    '--retry-sleep','fragment:2','--abort-on-unavailable-fragments','--continue','--no-overwrites',
    '--remux-video',format,'--ffmpeg-location',path.dirname(ffmpeg),
    '--progress-template','download:AZURE|%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.fragment_index)s|%(progress.fragment_count)s',
    '-o','media.%(ext)s'];
  if(task.tall)args.push('--format-sort','res:'+task.tall);
  if(manager.speedKBps)args.push('--limit-rate',manager.speedKBps+'K');
  args.push('--',address.href);return args;};
  let lastError='';
  const attempt=count=>new Promise((resolve,reject)=>{
    let refused=0,lowering=false,cause='';lastError='';
    const cp=manager.spawnImpl(downloader,build(count),{cwd:work,shell:false,windowsHide:true,stdio:['ignore','pipe','pipe']});
    task.child=cp;
    const noteRefusals=text=>{
      // yt-dlp ends with "fragment N not found" whatever the reason was; the real one is in its retry lines.
      cause=text.match(/Got error:\s*([^\r\n]*?)(?:\. Retrying|\r|\n|$)/)?.[1]?.trim()||cause;
      if(count<2||lowering||task.cancelMode)return;
      refused+=text.split(/\r?\n/).filter(line=>REFUSED.test(line)).length;
      if(refused>=3){lowering=true;stopWorker(task);}
    };
    const output=readline.createInterface({input:cp.stdout,crlfDelay:Infinity});
    output.on('line',line=>{
      if(!line.startsWith('AZURE|')){noteRefusals(line);return;}
      const [,bytes,total,estimate,index,count]=line.split('|').map((v,i)=>i?Number(v):v);
      task.total=Number.isFinite(total)&&total>0?total:Number.isFinite(estimate)&&estimate>0?estimate:null;
      if(Number.isFinite(index)&&Number.isFinite(count)&&count>0)task.fragmentPercent=Math.min(99,Math.round(index/count*100));
      if(Number.isFinite(bytes)&&bytes>=0)manager.updateProgress(task,bytes);
    });
    cp.stderr?.on('data',chunk=>{const text=String(chunk);lastError=(lastError+text).slice(-1400);noteRefusals(text);});
    cp.once('error',reject);
    cp.once('close',code=>{
      output.close();
      if(code===0 && !task.cancelMode)resolve(false);
      else if(!task.cancelMode && (lowering||(count>1&&REFUSED.test(lastError))))resolve(true);
      else reject(new Error(task.cancelMode?'تم إيقاف التنزيل':('yt-dlp ('+code+'): '+lastError.trim().split(/\r?\n/).pop()+(cause&&/fragment \d+ not found/i.test(lastError)?' ('+cause.slice(0,160)+')':''))));
    });
  });
  // Saved fragments are kept between attempts, so asking for fewer connections continues where it stopped.
  let count=manager.fragmentsFor?.(task)??manager.fragments;
  while(await attempt(count)){
    count=Math.max(1,Math.floor(count/2));manager.lowerFragments?.(task,count);
    await new Promise(ok=>setTimeout(ok,manager.lowerDelayMs??1500));
    if(task.cancelMode)throw new Error('تم إيقاف التنزيل');
  }
  const file=path.join(work,'media.'+format);
  const size=(await fs.stat(file)).size;
  if(!size)throw new Error('ملف الفيديو الناتج فارغ.');
  await fs.rename(file,task.part);
  task.received=size;task.total=size;
  await fs.rm(work,{recursive:true,force:true});
}
module.exports={locateTool,downloadFragments,stagePath,stopWorker};
