// The room of the internet over plain HTTP, with an SFU that only answers, for the tests.
import http from 'node:http';
import {cloudRoom,digest} from '../../cloud/room.js';
export async function cloudServer(secret,{now=Date.now,store=new Map(),calls=[]}={}){
 let n=0;const room=cloudRoom({hash:await digest(secret),now,store:{get:async k=>store.get(k),put:async(k,v)=>void store.set(k,v)},
  sfu:async(path,body,method='POST')=>{calls.push({path,body,method});return path==='/sessions/new'?{sessionId:'s'+(++n)}:{sessionDescription:{sdp:'v=0 from '+path},tracks:(body.tracks||[]).map((t,i)=>({...t,mid:t.mid??String(i+1)}))};}});
 const server=http.createServer(async(req,res)=>{
  const parts=[];for await(const c of req)parts.push(c);const token=(req.headers.authorization||'').slice(7),action=req.url.slice(1),body=JSON.parse(Buffer.concat(parts).toString()||'{}');
  try{const out=['create','usage'].includes(action)?await room[action](token):await room.call(token,action,body.data??body);res.setHeader('Content-Type','application/json');res.end(JSON.stringify(out));}
  catch(e){res.writeHead(e.status||500);res.end('{}');}
 });
 return Object.assign(server,{room,calls,store});
}
