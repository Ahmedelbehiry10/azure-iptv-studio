import {Worker} from 'node:worker_threads';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
export function toolsDirectory(){
  return process.versions.electron&&import.meta.url.includes('.asar/')?join(process.resourcesPath,'tools'):fileURLToPath(new URL('../tools/',import.meta.url));
}
export function semanticModel(){
  if(globalThis.__azureSemantic)return {encode:(texts,first)=>globalThis.__azureSemantic.encode(texts,first),async close(){}};
  if(process.versions.electron){
    let child,serial=0,current=null,closed=false;const jobs=[];
    async function next(){
      if(closed||current||!jobs.length)return;const task=current=jobs.shift();task.id=++serial;
      try{
        if(!child){
          const {utilityProcess}=(await import('electron')).default;if(closed)return;
          const c=child=utilityProcess.fork(fileURLToPath(new URL('./semantic-child.mjs',import.meta.url)),[],{serviceName:'Infinity story search',stdio:'ignore'});
          c.on('message',m=>{if(current?.id!==m.id)return;const t=current;current=null;m.error?t.reject(Error(m.error)):t.resolve(m.vectors);void next();});
          c.on('exit',()=>{if(child!==c)return;child=null;const t=current;current=null;t?.reject(Error('تعذر بدء نموذج البحث على الجهاز'));void next();});
        }
        child.postMessage({id:task.id,texts:task.texts,folder:join(toolsDirectory(),'discovery')});
      }catch(error){if(current===task)current=null;task.reject(error);}
    }
    return {encode(texts,priority=false){
      if(closed)return Promise.reject(Error('Search closed'));
      return new Promise((resolve,reject)=>{const task={texts,resolve,reject};priority?jobs.unshift(task):jobs.push(task);void next();});
    },async close(){closed=true;for(const t of [current,...jobs.splice(0)])t?.reject(Error('Search closed'));current=null;const c=child;child=null;c?.kill();}};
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
