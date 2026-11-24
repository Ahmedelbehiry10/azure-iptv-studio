import {parentPort,workerData} from 'node:worker_threads';
import {createEncoder} from './semantic-encoder.mjs';
const encode=await createEncoder(workerData.folder);
parentPort.on('message',async({id,texts})=>{
  try{const vectors=await encode(texts);parentPort.postMessage({id,vectors},vectors.map(v=>v.buffer));}
  catch{parentPort.postMessage({id,error:'تعذر تشغيل نموذج البحث على الجهاز'});}
});
