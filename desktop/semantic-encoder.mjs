import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {Tokenizer} from '@huggingface/tokenizers';
import * as ort from 'onnxruntime-node';

export async function createEncoder(folder){
const tokenizer=new Tokenizer(JSON.parse(await readFile(join(folder,'tokenizer.json'),'utf8')),JSON.parse(await readFile(new URL('./discovery-tokenizer.json',import.meta.url),'utf8')));
const session=await ort.InferenceSession.create(join(folder,'semantic.onnx'),{executionProviders:['cpu'],intraOpNumThreads:2,interOpNumThreads:1,executionMode:'sequential',graphOptimizationLevel:'all'});
async function encode(texts){
  const result=[];
  for(let i=0;i<texts.length;i+=8){
    const rows=texts.slice(i,i+8).map(text=>{const ids=tokenizer.encode(String(text).slice(0,4500)).ids;return ids.length>128?[...ids.slice(0,127),ids.at(-1)]:ids;});
    const n=Math.max(...rows.map(r=>r.length)),total=rows.length*n,ids=new BigInt64Array(total).fill(1n),mask=new BigInt64Array(total);
    for(let r=0;r<rows.length;r++)rows[r].forEach((v,c)=>{ids[r*n+c]=BigInt(v);mask[r*n+c]=1n;});
    const dims=[rows.length,n],feeds={input_ids:new ort.Tensor('int64',ids,dims),attention_mask:new ort.Tensor('int64',mask,dims)};
    if(session.inputNames.includes('token_type_ids'))feeds.token_type_ids=new ort.Tensor('int64',new BigInt64Array(total),dims);
    const output=await session.run(feeds),tensor=output.last_hidden_state||output.token_embeddings||output[session.outputNames[0]],width=tensor.dims.at(-1);
    for(let r=0;r<rows.length;r++){
      const vector=new Float32Array(width);
      for(let k=0;k<rows[r].length;k++)for(let j=0;j<width;j++)vector[j]+=tensor.data[(r*n+k)*width+j];
      const norm=Math.sqrt(vector.reduce((sum,v)=>sum+v*v,0))||1;
      for(let j=0;j<width;j++)vector[j]/=norm;
      result.push(vector);
    }
    for(const t of Object.values(output))t.dispose?.();
  }
  return result;
}
  encode.close=()=>session.release();
  return encode;
}
