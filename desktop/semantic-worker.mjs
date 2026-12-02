import {parentPort,workerData} from 'node:worker_threads';
import {createEncoder} from './semantic-encoder.mjs';
const encode=await createEncoder(workerData.folder);
let pending=Promise.resolve();
parentPort.on('message',({id,texts,close})=>{
  pending=pending.then(async()=>{
    if(close){try{await encode.close();}finally{parentPort.close();}return;}
    try{const vectors=await encode(texts);parentPort.postMessage({id,vectors},vectors.map(v=>v.buffer));}
    catch{parentPort.postMessage({id,error:'تعذر تشغيل نموذج البحث على الجهاز'});}
  });
});
