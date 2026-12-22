import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
const require=createRequire(import.meta.url),flow=require('../desktop/backup-flow.cjs'),index=require('../desktop/index-folder.cjs');
const PASS='كلمة سر طويلة';
async function place(root,name,{title='x',favorite='1'}={}){
  const dirs={user:join(root,name,'user'),data:join(root,name,'data'),index:join(root,name,'app','Azure-Index')};for(const d of Object.values(dirs))await mkdir(d,{recursive:true});
  await writeFile(join(dirs.user,'azure-ui-state-v1.json'),JSON.stringify({'nova.studio.settings':'{"language":"ar"}','nova.favorites':'["http://host/user/pass/'+favorite+'"]'}));
  await writeFile(join(dirs.user,'azure-watch-progress-v1.json'),'{"progress":{}}');await writeFile(join(dirs.data,'assistant-v1.json'),'{"source":"gemini"}');await writeFile(join(dirs.data,'chatgpt.enc.json'),'session-'+name);
  const db=new DatabaseSync(join(dirs.index,'library-works-v1.sqlite'));db.exec('PRAGMA journal_mode=WAL;CREATE TABLE works(name TEXT)');const put=db.prepare('INSERT INTO works VALUES(?)');for(let i=0;i<4000;i++)put.run(title+i);
  const parts=v=>({profiles:[{id:'p1',name:'اشتراكي',username:'secret-user',password:v}],ratings:{tmdbKey:'tmdb-'+v},assistant:{gemini:'gem-'+v},openai:''});
  const privateParts={read:async o=>{const p=parts(name);return {...(o.subscriptions?{profiles:p.profiles}:{}),...(o.keys?{ratings:p.ratings,assistant:p.assistant,openai:p.openai}:{})};},
    async seal(p,dir){if(p.profiles)await writeFile(join(dir,'profiles.enc.json'),'sealed:'+JSON.stringify(p.profiles));if(p.ratings)await writeFile(join(dir,'ratings.enc.json'),'sealed:'+JSON.stringify(p.ratings));}};
  return {dirs,privateParts,db};
}
const words=dirs=>{const db=new DatabaseSync(join(dirs.index,'library-works-v1.sqlite'));try{return db.prepare('SELECT name FROM works LIMIT 1').get().name;}finally{db.close();}};

test('a backup of a library in use comes back on another computer, and tells nothing without the password',async()=>{
  const root=await mkdtemp(join(tmpdir(),'azure-backup-'));
  try{
    const a=await place(root,'a',{title:'فيلم',favorite:'A'}),b=await place(root,'b',{title:'other',favorite:'B'}),file=join(root,'x.azbackup'),seen=[];
    const r=await flow.save({file,password:PASS,subscriptions:true,keys:true,dirs:a.dirs,privateParts:a.privateParts,version:'1',onProgress:p=>seen.push(p)});
    assert.deepEqual(r.summary.subscriptions,['اشتراكي']);assert.deepEqual(r.summary.keys,['TMDb','Gemini']);assert.ok(r.summary.index);assert.equal(seen.at(-1),1);assert.ok(!existsSync(join(a.dirs.index,'backup-pending')));
    const raw=await readFile(file);for(const word of ['secret-user','tmdb-a','اشتراكي','gem-a'])assert.ok(!raw.includes(Buffer.from(word)),word);assert.ok(!existsSync(file+'.part'));
    a.db.close();b.db.close();
    const go=(password,f=file)=>flow.prepare({file:f,password,dirs:b.dirs,privateParts:b.privateParts});
    await assert.rejects(go('wrong password'),e=>e.reason==='password');
    // One changed byte anywhere: nothing is prepared.
    const bad=Buffer.from(raw);bad[bad.length-5000]^=1;await writeFile(join(root,'bad'),bad);await assert.rejects(go(PASS,join(root,'bad')),e=>e.reason==='damaged');
    await writeFile(join(root,'cut'),raw.subarray(0,raw.length-9000));await assert.rejects(go(PASS,join(root,'cut')),e=>e.reason==='damaged');
    await writeFile(join(root,'not'),'hello world, this is no backup');await assert.rejects(go(PASS,join(root,'not')),e=>e.reason==='format');
    assert.equal(flow.apply(b.dirs),false);assert.equal(words(b.dirs),'other0');
    await go(PASS);assert.equal(words(b.dirs),'other0','nothing changes before the restart');
    assert.equal(flow.apply(b.dirs),'whole');assert.equal(words(b.dirs),'فيلم0');
    assert.match(readFileSync(join(b.dirs.user,'azure-ui-state-v1.json'),'utf8'),/pass\/A/);assert.match(readFileSync(join(b.dirs.data,'profiles.enc.json'),'utf8'),/^sealed:.*secret-user/);
    assert.equal(readFileSync(join(b.dirs.data,'chatgpt.enc.json'),'utf8'),'session-b','the ChatGPT sign-in is not carried over');
    assert.deepEqual((await readdir(b.dirs.data)).filter(n=>/pending|ready/.test(n)),[]);assert.deepEqual((await readdir(b.dirs.index)).filter(n=>/pending|before/.test(n)),[]);
    assert.equal(flow.apply(b.dirs),false,'it is done once');
  }finally{await rm(root,{recursive:true,force:true});}
});
test('without the subscriptions a backup holds choices only',async()=>{
  const root=await mkdtemp(join(tmpdir(),'azure-backup-'));
  try{
    const a=await place(root,'a'),file=join(root,'s.azbackup'),r=await flow.save({file,password:PASS,subscriptions:false,keys:false,dirs:a.dirs,privateParts:a.privateParts,version:'1'});a.db.close();
    assert.deepEqual([r.summary.subscriptions,r.summary.keys,r.summary.index],[[],[],false]);
    const {openBackup}=await import('../desktop/backup.mjs'),got={},b=await openBackup({file,password:PASS});const kept=await b.extract(name=>{got[name]=1;return 'memory';});
    assert.deepEqual(Object.keys(got).sort(),['data/assistant-v1.json','user/azure-ui-state-v1.json']);assert.deepEqual(Object.keys(JSON.parse(kept['user/azure-ui-state-v1.json'])),['nova.studio.settings']);
    await assert.rejects(flow.save({file,password:'short',subscriptions:false,keys:false,dirs:a.dirs,privateParts:a.privateParts,version:'1'}),e=>e.reason==='short');
    const c=await place(root,'b',{favorite:'B'});c.db.close();await flow.prepare({file,password:PASS,dirs:c.dirs,privateParts:c.privateParts});assert.equal(flow.apply(c.dirs),'choices');
    assert.match(readFileSync(join(c.dirs.user,'azure-ui-state-v1.json'),'utf8'),/pass\/B/,'the present favourites stay');assert.ok(!existsSync(join(c.dirs.data,'profiles.enc.json')));
  }finally{await rm(root,{recursive:true,force:true});}
});
test('a file that names other places cannot write there, and a failed swap puts everything back',async()=>{
  const root=await mkdtemp(join(tmpdir(),'azure-backup-'));
  try{
    const {writeBackup}=await import('../desktop/backup.mjs'),a=await place(root,'a',{title:'mine'}),file=join(root,'e');a.db.close();
    await writeBackup({file,password:PASS,summary:{},parts:[{name:'../../evil.txt',data:Buffer.from('x')},{name:'data/../chatgpt.enc.json',data:Buffer.from('x')},{name:'data/assistant-v1.json',data:Buffer.from('{"source":"local"}')}]});
    await flow.prepare({file,password:PASS,dirs:a.dirs,privateParts:a.privateParts});assert.deepEqual(await readdir(join(a.dirs.data,'restore-pending')),['data__assistant-v1.json']);
    // The second part is gone when its turn comes.
    const ready=join(a.dirs.data,'restore-ready.json');writeFileSync(ready,JSON.stringify({index:a.dirs.index,names:['data/assistant-v1.json','index/library-works-v1.sqlite']}));
    assert.equal(flow.apply(a.dirs),false);assert.match(readFileSync(join(a.dirs.data,'assistant-v1.json'),'utf8'),/gemini/);assert.equal(words(a.dirs),'mine0');
    await writeBackup({file,password:PASS,summary:{},parts:[{name:'index/library-works-v1.sqlite',data:Buffer.from('not a database at all')}]});
    await assert.rejects(flow.prepare({file,password:PASS,dirs:a.dirs,privateParts:a.privateParts}),e=>e.reason==='damaged');
  }finally{await rm(root,{recursive:true,force:true});}
});
test('the index moves beside the app, a newer app in a new folder carries on, and an installed one stays put',async()=>{
  const root=await mkdtemp(join(tmpdir(),'azure-place-'));
  try{
    const data=join(root,'home'),one=join(root,'v1'),two=join(root,'v2'),three=join(root,'v3');for(const d of [data,one,two,three])mkdirSync(d);
    const name='library-works-v1.sqlite',open=d=>new DatabaseSync(join(d,name)),room=()=>1e12,at=(dir,more={})=>index.indexFolder({exe:join(dir,'Azure.exe'),packaged:true,data,env:{},room,...more});
    let db=open(data);db.exec("PRAGMA journal_mode=WAL;CREATE TABLE works(name TEXT);INSERT INTO works VALUES('old')");
    const first=at(one);assert.equal(first,join(one,'Azure-Index'));db.close();assert.equal(words({index:first}),'old','unfinished writes come along');
    db=open(first);db.exec("UPDATE works SET name='newer'");db.close();assert.equal(at(one),first);assert.equal(words({index:first}),'newer','it is filled once');
    assert.equal(words({index:at(two)}),'newer','the newest index is the one that is carried on');
    assert.equal(index.keepCopy(join(two,'Azure-Index'),data),1);await rm(one,{recursive:true});await rm(two,{recursive:true});
    assert.equal(words({index:at(three)}),'newer','deleting the old folders loses nothing');
    writeFileSync(join(three,'Uninstall Azure IPTV Studio.exe'),'');assert.equal(at(three),data);
    assert.equal(at(three,{packaged:false}),data);const small=join(root,'v4');mkdirSync(small);assert.equal(at(small,{room:()=>1000}),data,'a full disk leaves it where it was');
    assert.equal(at(small,{env:{PORTABLE_EXECUTABLE_DIR:root}}),join(root,'Azure-Index'));
  }finally{await rm(root,{recursive:true,force:true});}
});
