import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const repo=join(import.meta.dirname,'..');
async function run(dir,port,work){
  const child=spawn(process.execPath,['server.mjs'],{cwd:repo,env:{...process.env,PORT:String(port),NOVA_DATA_DIR:dir,NOVA_NO_OPEN:'1',NOVA_NO_BROWSER:'1',NOVA_OPEN_BROWSER:'0'},stdio:'ignore'}),base='http://127.0.0.1:'+port;
  let cookie='';
  try{for(let i=0;i<100&&!cookie;i++){try{cookie=(await fetch(base+'/')).headers.get('set-cookie')?.split(';')[0]||'';}catch{}if(!cookie)await new Promise(r=>setTimeout(r,60));}
    return await work(async(path,body)=>{const r=await fetch(base+path,{method:body?'POST':'GET',headers:{cookie,'Content-Type':'application/json',Origin:base},...(body?{body:JSON.stringify(body)}:{})});assert.equal(r.status,200,path);return r.json();});}
  finally{const over=new Promise(r=>child.once('exit',r));child.kill();await over;}
}
test('private keys and choices are still there after the app was closed and opened again',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'azure-stay-'));
  try{
    await run(dir,45931,async call=>{await call('/api/ai/key',{source:'gemini',key:'g'.repeat(30)+'1111'});await call('/api/ai/key',{source:'claude',key:'c'.repeat(30)+'2222'});await call('/api/ai/options',{name:'نور',wake:true,quality:'precise'});});
    for(let i=0;i<3;i++)await run(dir,45932+i,async call=>{const s=await call('/api/ai/status');assert.deepEqual([s.keys.gemini.last,s.keys.claude.last,s.name,s.wake,s.quality],['1111','2222','نور',true,'precise']);});
  }finally{await rm(dir,{recursive:true,force:true});}
});

import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync,readFileSync,existsSync,readdirSync,utimesSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const {dataHome,settled,takeBack,origin,NAME}=createRequire(import.meta.url)('../desktop/data-home.cjs'),INDEX='library-works-v1.sqlite';
const book=(dir,word)=>{mkdirSync(dir,{recursive:true});const db=new DatabaseSync(join(dir,INDEX));db.exec(`PRAGMA journal_mode=WAL;CREATE TABLE works(name TEXT);INSERT INTO works VALUES('${word}')`);return db;};
const word=dir=>{const db=new DatabaseSync(join(dir,INDEX));try{return db.prepare('SELECT name FROM works').get().name;}finally{db.close();}};
async function computer(work){
  const home=await mkdtemp(join(tmpdir(),'azure-home-')),appData=join(home,'AppData','Roaming'),user=join(appData,'Azure IPTV Studio Preview'),data=join(home,'.nova-iptv-preview');
  const put=(file,text)=>{mkdirSync(join(file,'..'),{recursive:true});writeFileSync(file,text);},open=(more={})=>dataHome({home,appData,room:()=>1e12,busy:()=>false,...more});
  try{await work({home,appData,user,data,put,open,root:join(home,NAME)});}finally{await rm(home,{recursive:true,force:true});}
}
test('what earlier versions kept moves into one folder once, with the newest index, and every version then reads it',()=>computer(({home,user,data,put,open,root})=>{
  put(join(user,'Local State'),'lock');put(join(user,'azure-ui-state-v1.json'),'{"a":1}');put(join(user,'Cache','big'),'x');put(join(user,'Local Storage','leveldb','LOCK'),'');put(join(user,'Local Storage','leveldb','1.log'),'l');
  put(join(data,'local.key.protected'),'key');put(join(data,'profiles.enc.json'),'accounts');put(join(data,'airplay-venv','x'),'x');
  book(data,'old').close();utimesSync(join(data,INDEX),new Date(1e12),new Date(1e12));const beside=join(home,'v1','Azure-Index'),live=book(beside,'newest');put(join(data,'index-home.json'),JSON.stringify({dir:beside}));
  const a=open({exe:join(home,'v2','Azure.exe')});live.close();
  assert.deepEqual([a.user,a.data],[join(root,'App'),join(root,'Library')]);assert.equal(readFileSync(join(a.user,'Local State'),'utf8'),'lock');assert.equal(readFileSync(join(a.data,'local.key.protected'),'utf8'),'key');assert.equal(readFileSync(join(a.data,'profiles.enc.json'),'utf8'),'accounts');
  assert.deepEqual(readdirSync(join(a.user,'Local Storage','leveldb')),['1.log']);assert.ok(!existsSync(join(a.user,'Cache'))&&!existsSync(join(a.data,'airplay-venv')));assert.equal(word(a.data),'newest','unfinished writes come along');
  assert.equal(readFileSync(join(data,'profiles.enc.json'),'utf8'),'accounts','the originals stay');assert.ok(!existsSync(root+'.new'));
  settled(root);writeFileSync(join(a.data,'profiles.enc.json'),'changed');writeFileSync(join(data,'profiles.enc.json'),'older version');
  assert.deepEqual(open({exe:join(home,'v3','Azure.exe'),busy:()=>true}),a);assert.equal(readFileSync(join(a.data,'profiles.enc.json'),'utf8'),'changed');assert.equal(takeBack(root),false,'a good folder is never taken away');
}));
test('keys that did not open are copied anew, and trouble changes nothing',()=>computer(({user,data,put,open,root})=>{
  put(join(user,'Local State'),'wrong');put(join(data,'local.key.protected'),'key');
  assert.throws(()=>open({busy:()=>true}),e=>e.code==='running');assert.throws(()=>open({room:()=>1000}),e=>e.code==='space');assert.ok(!existsSync(root)&&!existsSync(root+'.new'));
  mkdirSync(root+'.new');assert.throws(()=>open(),e=>e.code==='moving');assert.ok(!existsSync(root));open({clock:()=>Date.now()+3e6});
  assert.equal(takeBack(root),true);put(join(user,'Local State'),'right');const b=open();assert.equal(readFileSync(join(b.user,'Local State'),'utf8'),'right');
}));
test('a new person gets an empty folder, and files of something else are left alone',()=>computer(({open,root,put})=>{
  put(join(root,'mine.txt'),'x');assert.throws(()=>open(),e=>e.code==='taken');assert.deepEqual(readdirSync(root),['mine.txt']);
}).then(()=>computer(({open,root})=>{const a=open();assert.ok(existsSync(a.user)&&existsSync(a.data));assert.equal(takeBack(root),false);})));
test('the folder of the app under its earlier name moves whole, and changes made there before the first start are not lost',()=>computer(({home,user,data,put,open,root})=>{
  const old=join(home,'Azure IPTV Data'),A=join(old,'App'),L=join(old,'Library'),later=file=>utimesSync(file,new Date(Date.now()+9e6),new Date(Date.now()+9e6));
  put(join(old,'azure-data.json'),JSON.stringify({at:1,checked:true}));put(join(A,'Local State'),'lock');put(join(A,'azure-ui-state-v1.json'),'{"a":1}');put(join(A,'updates','settings.json'),'{"auto":false}');put(join(A,'match-task.txt'),'x');
  put(join(L,'profiles.enc.json'),'sealed');put(join(L,'sports-interests-v1.json'),'{}');put(join(L,'offline-previews','a.jpg'),'pic');book(L,'mine').close();
  // Something older lies about as well.
  put(join(data,'profiles.enc.json'),'ancient');put(join(user,'Local State'),'ancient');
  const a=open();assert.equal(a.root,root);assert.match(root,/Infinity Studio Data$/);
  assert.deepEqual([readFileSync(join(a.user,'Local State'),'utf8'),readFileSync(join(a.data,'profiles.enc.json'),'utf8'),readFileSync(join(a.user,'updates','settings.json'),'utf8'),readFileSync(join(a.data,'offline-previews','a.jpg'),'utf8'),word(a.data)],['lock','sealed','{"auto":false}','pic','mine']);
  assert.ok(existsSync(join(a.data,'sports-interests-v1.json'))&&!existsSync(join(a.user,'match-task.txt')));assert.equal(origin(root).user,A);
  assert.equal(readFileSync(join(L,'profiles.enc.json'),'utf8'),'sealed');
  put(join(A,'azure-ui-state-v1.json'),'{"a":2}');later(join(A,'azure-ui-state-v1.json'));
  assert.throws(()=>open({busy:dir=>dir===A}),e=>e.code==='running');
  assert.equal(readFileSync(join(open().user,'azure-ui-state-v1.json'),'utf8'),'{"a":2}');
  settled(root);put(join(A,'azure-ui-state-v1.json'),'{"a":3}');later(join(A,'azure-ui-state-v1.json'));put(join(root,'App','azure-ui-state-v1.json'),'{"new":1}');
  assert.equal(readFileSync(join(open().user,'azure-ui-state-v1.json'),'utf8'),'{"new":1}');
}));
test('a copy under the earlier name whose keys never opened is passed over for what it was made from',()=>computer(({home,user,data,put,open})=>{
  put(join(home,'Azure IPTV Data','azure-data.json'),'{"checked":false}');put(join(home,'Azure IPTV Data','Library','profiles.enc.json'),'broken');put(join(data,'profiles.enc.json'),'good');put(join(user,'Local State'),'x');
  assert.equal(readFileSync(join(open().data,'profiles.enc.json'),'utf8'),'good');
}));
test('what the earlier name left in Windows goes once, and nothing that belongs to another program',async()=>{
  const {retire}=createRequire(import.meta.url)('../desktop/old-name.cjs'),dir=await mkdtemp(join(tmpdir(),'azure-old-')),ran=[],run=async a=>{ran.push(a[2]);throw Error('none');};
  try{for(const n of ['Azure IPTV Studio.lnk','Azure IPTV Studi.lnk','Other.lnk'])writeFileSync(join(dir,n),'');
    const o={from:'C:\\x\\App',user:dir,menu:dir,id:'me',run,readLink:f=>({appUserModelId:f.includes('Studio')?'me':'else'})};
    assert.equal(await retire(o),true);assert.equal(await retire(o),false);assert.equal(ran.length,1);assert.match(ran[0],/^Azure IPTV Studio Matches [0-9a-f]{10}$/);
    assert.deepEqual(readdirSync(dir).filter(f=>f.endsWith('.lnk')).sort(),['Azure IPTV Studi.lnk','Other.lnk']);
  }finally{await rm(dir,{recursive:true,force:true});}
});
