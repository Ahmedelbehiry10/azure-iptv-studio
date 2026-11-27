// A local language model can condense a natural question to search terms. Only grounded catalogue records become results.
export function localQueryPlanner({fetchImpl=fetch}={}){
 let last=0,model='';
 async function installed(){
   if(Date.now()-last<180000)return model;last=Date.now();
   try{const r=await fetchImpl('http://127.0.0.1:11434/api/tags',{redirect:'error',signal:AbortSignal.timeout(450)});if(!r.ok)return '';const data=await r.json();
     model=(data.models||[]).filter(m=>!m.name.includes('embed')&&/qwen|llama|mistral|gemma|phi/i.test(m.name)).sort((a,b)=>a.size-b.size)[0]?.name||'';
   }catch{model='';}return model;
 }
 return async q=>{
   const name=await installed();if(!name)return null;
   const schema={type:'object',properties:{actor:{type:'string'},type:{enum:['movie','series','all']},ar:{type:'string'},en:{type:'string'}},required:['type','actor','ar','en']};
   const messages=[{role:'system',content:'Convert this Egyptian Arabic or English media search to retrieval terms. Return short specific plot keywords in Arabic (ar) and English (en). Copy the name of an explicitly requested performing actor into actor, else use an empty string. Never infer a cast member, never propose titles. Preserve country, genre and time period.'},{role:'user',content:q.slice(0,550)}];
   try{const r=await fetchImpl('http://127.0.0.1:11434/api/chat',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:name,messages,format:schema,stream:false,options:{temperature:0,num_predict:130}}),signal:AbortSignal.timeout(8000)});if(!r.ok)return null;
     const out=JSON.parse((await r.json()).message.content);return Object.fromEntries(['actor','type','ar','en'].map(k=>[k,typeof out[k]==='string'?out[k].slice(0,160):'']));
   }catch{return null;}
 };
}

