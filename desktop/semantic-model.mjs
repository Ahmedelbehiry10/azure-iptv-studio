import {Worker} from 'node:worker_threads';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
export function toolsDirectory(){
  return process.versions.electron&&import.meta.url.includes('.asar/')?join(process.resourcesPath,'tools'):fileURLToPath(new URL('../tools/',import.meta.url));
}
export function semanticModel(){
  if(process.versions.electron){
    let encoder,previous=Promise.resolve();
    return {encode(texts){
      encoder??=import('./semantic-encoder.mjs').then(m=>m.createEncoder(join(toolsDirectory(),'discovery')));
      const result=previous.then(async()=>{const encode=await encoder;return encode(texts);});previous=result.catch(()=>{});return result;
    },close(){return previous;}};
  }
  let worker,serial=0,running=false;const jobs=[],sent=new Map();
  function dispatch(){
    if(running||!jobs.length)return;
    if(!worker){
      const w=new Worker(new URL('./semantic-worker.mjs',import.meta.url),{workerData:{folder:join(toolsDirectory(),'discovery')},execArgv:[]});worker=w;
      w.on('message',m=>{const task=sent.get(m.id);if(!task)return;sent.delete(m.id);running=false;m.error?task.reject(Error(m.error)):task.resolve(m.vectors);w.unref();dispatch();});
      const failed=()=>{if(worker!==w)return;worker=null;running=false;for(const task of [...sent.values(),...jobs])task.reject(Error('تعذر بدء نموذج البحث على الجهاز'));sent.clear();jobs.length=0;};
      w.on('error',failed);w.on('exit',failed);w.unref();
    }
    const task=jobs.shift(),id=++serial;running=true;sent.set(id,task);worker.ref();worker.postMessage({id,texts:task.texts});
  }
  return {encode(texts,priority=false){return new Promise((resolve,reject)=>{const task={texts,resolve,reject};priority?jobs.unshift(task):jobs.push(task);dispatch();});},async close(){const w=worker;if(w)await w.terminate();}};
}
