import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {socialRoom} from '../public/party/social.js';
import {createParty} from '../desktop/party.mjs';
import {cloudServer} from './fixtures/cloud-server.mjs';
import {appDoor} from '../public/party/lounge.js';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=file('mobile/www/invite.js');
// The reader of invitations has no need of a browser; the rest of its file does.
const {read}=await import('data:text/javascript,'+encodeURIComponent(source.slice(source.indexOf('const HOME='),source.indexOf('const refused='))));
const home='http://192.168.1.7:51234/#'+'a1'.repeat(24),wide='https://party.example.dev/#'+'b2'.repeat(32);
test('an invitation is found inside a message, and nothing else is taken for one',()=>{
 assert.deepEqual(read(`تعالى نتفرج ${home} مستنيك`),{kind:'home',base:'http://192.168.1.7:51234',token:'a1'.repeat(24),link:home});
 assert.equal(read(wide).kind,'wide');
 for(const bad of ['',null,'http://8.8.8.8:80/#'+'a1'.repeat(24),'http://172.32.0.1:8000/#'+'a1'.repeat(24),'https://party.example.dev/#abc','http://party.example.dev/#'+'b2'.repeat(32),'javascript:alert(1)','http://192.168.1.7:51234/x#'+'a1'.repeat(24)])assert.equal(read(bad),null,String(bad));
});
test('the picture of the film is only the host’s to give, is checked, and goes with the film',()=>{
 const g={name:'سارة'},s=socialRoom(new Map([['g',g]]));s.admit(g);
 s.act({op:'title',title:'Film'});s.act({op:'art',file:'AAAA'});
 s.act({op:'film',on:true});s.act({op:'art',file:'QUJD'},g);assert.notEqual(s.peek().art,'QUJD');
 s.act({op:'art',file:'QUJD'});assert.equal(s.peek().art,'QUJD');assert.equal(s.peek().title,'Film');
 for(const bad of ['"><img>','A'.repeat(120004),5]){s.act({op:'art',file:bad});assert.equal(s.peek().art,null);}
 s.act({op:'art',file:'QUJD'});s.act({op:'film',on:false});assert.equal(s.peek().art,null);assert.equal(s.peek().title,'');
});
test('whoever holds the invitation sees who waits, but no key, message or seat',async()=>{
 const r=await createParty('127.0.0.1');
 try{
  const {origin,hash}=new URL(r.url),post=token=>fetch(origin+'/signal',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({token,action:'peek'})});
  const ok=await post(hash.slice(1));assert.equal(ok.status,200);
  assert.deepEqual(Object.keys(await ok.json()).sort(),['art','count','faces','host','live','look','place','title']);
  assert.equal((await post('0'.repeat(48))).status,403);
 }finally{r.handle({token:r.owner,action:'stop'});}
});
test('the Android build carries every page and module that the app opens, under names that the app may ask for',()=>{
 const gradle=file('mobile/android/app/build.gradle'),list=dir=>readdirSync(new URL('../'+dir,import.meta.url)),names=list('mobile/www').filter(n=>n!=='node'),node=list('mobile/www/node'),taken=new Set([...gradle.matchAll(/'([a-z-]+\.m?js)'/g)].map(m=>m[1]));
 for(const n of [...names,...node])assert.match(n,/^[a-z-]+\.[a-z0-9]+$/);
 // Each module, and what it opens in its turn: from the page, the room, the shared parts, and the parts of the Windows app.
 const map=JSON.parse(/<script type="importmap">(.*?)<\/script>/.exec(file('mobile/www/index.html'))[1]).imports,seen=new Set(),line=names.filter(n=>n.endsWith('.js')).map(n=>'/'+n);
 while(line.length){const at=line.pop();if(seen.has(at))continue;seen.add(at);const [,dir,name]=/^\/(?:(party|shared|desktop|node)\/)?([a-z-]+\.m?js)$/.exec(at)||[];assert.ok(name,at);
  if(!dir)assert.ok(names.includes(name),at);else if(dir==='node')assert.ok(node.includes(name),at);else assert.ok(taken.has(name),at);if(at==='/party/hls.js')continue;
  const text=file(dir==='desktop'?'desktop/'+name:dir&&dir!=='node'?'public'+at:'mobile/www'+at);
  for(const m of text.matchAll(/(?:^|[;\n])\s*(?:import|export)\s*(?:[^'";]*?\sfrom\s*)?['"]([^'"]+)['"]|import\(['"]([^'"]+)['"]\)/g)){const to=m[1]||m[2];if(to.startsWith('node:')){assert.ok(map[to],to);line.push(new URL(map[to],'http://x/').pathname);continue;}const p=new URL(to,'http://x'+at).pathname;line.push(p.startsWith('/public/shared/')?p.slice(7):p);}}
 for(const n of ['/desktop/public-metadata.mjs','/shared/media-identity.js','/party/online.js'])assert.ok(seen.has(n),n);
});
test('the page runs the one list of modules whose mark it carries, and the shell asks only the open places',async()=>{
 const page=file('mobile/www/index.html'),{createHash}=await import('node:crypto');assert.ok(page.includes("'sha256-"+createHash('sha256').update(/<script type="importmap">(.*?)<\/script>/.exec(page)[1]).digest('base64')+"'"));
 const shell=file('mobile/android/app/src/main/java/com/ahmedelbehiry/infinitystudio/Library.java'),open=/OPEN = Set\.of\(([^)]*)\)/.exec(shell)[1];
 for(const name of ['public-metadata','localized-story','cast-photos','title-identity'])for(const [,host] of file(`desktop/${name}.mjs`).matchAll(/https:\/\/([a-z0-9.-]+\.[a-z]+)\/(?:w\/|wiki\/Special:Entity|catalog|search|meta\/|get\?|sparql)/g))assert.ok(open.includes('"'+host+'"'),host);
});
test('the shell opens one origin, keeps its key out of the repository and speaks only to a home address',()=>{
 const main=file('mobile/android/app/src/main/java/com/ahmedelbehiry/infinitystudio/MainActivity.java'),room=file('mobile/android/app/src/main/java/com/ahmedelbehiry/infinitystudio/Room.java');
 assert.match(main,/Collections\.singleton\("https:\/\/" \+ HOST\)/);assert.match(main,/setAllowFileAccess\(false\)/);assert.match(main,/!HOST\.equals\(ask\.getOrigin\(\)\.getHost\(\)\)/);
 assert.doesNotMatch(main,/addJavascriptInterface/);assert.match(room,/setInstanceFollowRedirects\(false\)/);assert.match(room,/HOME\.matcher\(base\)\.matches\(\)/);
 assert.doesNotMatch(file('mobile/android/app/build.gradle'),/storePassword = '/);
});
test('the page of an invitation offers the app on an Android phone, with a link that the app takes',()=>{
 const made=[],document={createElement:()=>({setAttribute(){}})},form={append:(...x)=>made.push(...x)},old=globalThis.document;globalThis.document=document;
 try{
  const agent='Mozilla/5.0 (Linux; Android 15; Pixel 8) Chrome/140',go=(token,origin,who=agent)=>appDoor(form,token,{agent:who,origin});
  for(const link of [home,wide]){const {origin,hash}=new URL(link),a=go(hash.slice(1),origin);assert.ok(a.href.startsWith('infinity-studio://open?link='));assert.equal(read(new URL(a.href).searchParams.get('link')).link,link);}
  assert.equal(go('a1'.repeat(24),'http://192.168.1.7:51234','Mozilla/5.0 (iPhone)'),null);assert.equal(go('a1'.repeat(24),'https://192.168.1.7:51235'),null);assert.equal(go('"><img>','http://192.168.1.7:51234'),null);
 }finally{globalThis.document=old;}
 const manifest=file('mobile/android/app/src/main/AndroidManifest.xml');assert.match(manifest,/android:scheme="infinity-studio" android:host="open"/);assert.match(manifest,/supportsPictureInPicture="true"/);
});
test('the door of an online room shows the invitation before a seat is asked for',async()=>{
 const secret='ab'.repeat(32),{room}=await cloudServer(secret,{}),{owner,invite}=await room.create(secret);
 await room.call(owner,'social',{op:'place',name:'سهرة السبت'});
 assert.equal((await room.call(invite,'peek')).place,'سهرة السبت');
 await assert.rejects(room.call(invite,'social',{op:'view'}),e=>e.status===403);await assert.rejects(room.call('0'.repeat(64),'peek'),e=>e.status===410);
});
