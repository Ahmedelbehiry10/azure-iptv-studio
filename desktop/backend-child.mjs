// The server, away from the window. It asks the window's process only for what Windows gives to that one alone.
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{backendLink}=require('./backend-link.cjs'),{WatchProgressStore}=require('./watch-progress.cjs'),{net}=require('electron');
const port=process.parentPort,api={},line=backendLink(m=>port.postMessage(m),api),keys=line.remote.keys;
let running=null,opening=null;
api.open=watchFile=>opening??=(async()=>{
  const sealed=await keys.available();
  globalThis.__azureKeyProtector={available:()=>sealed,encrypt:async v=>Buffer.from(await keys.encrypt(v)),decrypt:async v=>Buffer.from(await keys.decrypt(v))};
  globalThis.__azureSemantic={encode:(texts,first=false)=>line.remote.semantic.encode(texts,first)};
  const server=await import('../server.mjs');
  server.useWatchProgressStore(new WatchProgressStore(watchFile));
  if(net?.fetch)server.useMetadataFetch((url,options)=>net.fetch(url,options));
  for(const [name,value] of Object.entries(server))if(name!=='startServer')api[name]=value;
  running=await server.startServer();return {url:running.url,sessionToken:running.sessionToken};
})();
api.close=async()=>{await running?.close();};
port.on('message',({data})=>{void line.receive(data);});
