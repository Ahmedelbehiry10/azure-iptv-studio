// What the trials on an Android phone share: `adb`, waiting, and the page behind a debugging port.
import {execFileSync} from 'node:child_process';
export const adb=(...a)=>execFileSync('adb',a,{maxBuffer:5e7,timeout:60000}),sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
export const until=async(what,look,ms=30000)=>{for(const end=Date.now()+ms;Date.now()<end;await sleep(400)){const v=await Promise.resolve().then(look).catch(()=>null);if(v)return v;}throw Error('too late: '+what);};
/** The page behind a debugging port, with the one thing that is needed of it. */
export async function pageOf(port,which=()=>true){
 const {webSocketDebuggerUrl}=await until('page on '+port,async()=>(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(p=>p.type==='page'&&which(p)));
 const ws=new WebSocket(webSocketDebuggerUrl),waits=new Map(),problems=[];let n=0;await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=()=>no(Error('debugger'));});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){waits.get(m.id)?.(m);waits.delete(m.id);}else if(m.method==='Runtime.exceptionThrown')problems.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
 const ask=(method,params={})=>new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('no answer from the page')),20000);waits.set(++n,m=>{clearTimeout(t);ok(m);});ws.send(JSON.stringify({id:n,method,params}));});await ask('Runtime.enable');
 return {problems,close:()=>ws.close(),ask,async run(f,...args){const {result,error}=await ask('Runtime.evaluate',{expression:`(${f})(...${JSON.stringify(args)})`,awaitPromise:true,returnByValue:true,userGesture:true});if(error||result.exceptionDetails)throw Error(error?.message||result.exceptionDetails.exception?.description||'page');return result.result.value;}};
}
/** The slow emulator complains of its own launcher, over the app that is tried. That one is shut; a complaint about the app itself stays. */
export const clear=()=>{try{for(const [,app] of adb('shell','dumpsys','window','windows').toString().matchAll(/Application Not Responding: ([\w.]+)/g))if(app!=='com.ahmedelbehiry.infinitystudio')adb('shell','am','force-stop',app);}catch{}};
/** The emulator draws without a graphics card. What comes next waits until it has caught up, or Android takes the app for a stuck one and shuts it. */
export const calm=phone=>(clear(),until('a calm screen',()=>phone.run(()=>new Promise(ok=>{const t=performance.now();let n=0;const f=()=>++n<6?requestAnimationFrame(f):ok(performance.now()-t<2500);requestAnimationFrame(f);})),60000).catch(()=>{}));
