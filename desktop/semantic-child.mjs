// The model that understands stories, in a process of its own: loading it takes the better part of a second.
import {createEncoder} from './semantic-encoder.mjs';
const port=process.parentPort;let encoder=null,pending=Promise.resolve();
port.on('message',({data:{id,texts,folder}})=>{
  pending=pending.then(async()=>{
    try{encoder??=createEncoder(folder);port.postMessage({id,vectors:await (await encoder)(texts)});}
    catch(error){encoder=null;port.postMessage({id,error:String(error?.message||error).slice(0,200)});}
  });
});
