import {Worker} from 'node:worker_threads';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
export function toolsDirectory(){
  return process.versions.electron&&import.meta.url.includes('.asar/')?join(process.resourcesPath,'tools'):fileURLToPath(new URL('../tools/',import.meta.url));
}
export function semanticModel(){
  if(process.versions.electron){
    let encoder,closing,previous=Promise.resolve();
    return {encode(texts){
      if(closing)return Promise.reject(Error('Search closed'));
      encoder??=import('./semantic-encoder.mjs').then(m=>m.createEncoder(join(toolsDirectory(),'discovery')));
      const result=previous.then(async()=>{const encode=await encoder;return encode(texts);});previous=result.catch(()=>{});return result;
    },close(){return closing??=previous.then(async()=>{const fn=await encoder;await fn?.close();}).catch(()=>{});}};
  }
  let worker,serial=0,running=false,stopping=false,finished;const jobs=[],sent=new Map();
  function dispatch(){
    if(stopping||running||!jobs.length)return;
    if(!worker){
      const w=new Worker(new URL('./semantic-worker.mjs',import.meta.url),{workerData:{folder:join(toolsDirectory(),'discovery')},execArgv:[]});worker=w;
      w.on('message',m=>{const task=sent.get(m.id);if(!task)return;sent.delete(m.id);running=false;m.error?task.reject(Error(m.error)):task.resolve(m.vectors);if(!stopping)w.unref();dispatch();});
      const failed=()=>{if(worker!==w)return;worker=null;running=false;for(const task of [...sent.values(),...jobs])task.reject(Error('تعذر بدء نموذج البحث على الجهاز'));sent.clear();jobs.length=0;};
      w.on('error',failed);w.on('exit',failed);w.unref();
    }
    const task=jobs.shift(),id=++serial;running=true;sent.set(id,task);worker.ref();worker.postMessage({id,texts:task.texts});
  }
  return {encode(texts,priority=false){
    if(stopping)return Promise.reject(Error('Search closed'));
    return new Promise((resolve,reject)=>{const task={texts,resolve,reject};priority?jobs.unshift(task):jobs.push(task);dispatch();});
  },close(){
    if(stopping)return finished;stopping=true;
    for(const job of jobs.splice(0))job.reject(Error('Search closed'));
    if(!worker)return finished=Promise.resolve();
    const w=worker;w.ref();finished=new Promise(done=>w.once('exit',done));w.postMessage({close:true});return finished;
  }};
}
