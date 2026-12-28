// Films and episodes that are kept on an Android phone: they come down, survive a broken line and a refusal, and play without the server.
// Needs `adb` with one device, the app installed, and ffmpeg. node mobile/test/saves.mjs OUTPUT_FOLDER phone
import {createHash} from 'node:crypto';
import {spawn,spawnSync} from 'node:child_process';
import {createWriteStream,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {networkInterfaces,tmpdir} from 'node:os';
import path from 'node:path';
import {adb,pageOf,sleep,until,calm,clear} from './phone.mjs';
import {provider} from './provider.mjs';
const out=process.argv[2]||'saves',APP='com.ahmedelbehiry.infinitystudio';mkdirSync(out,{recursive:true});
const ip=Object.values(networkInterfaces()).flat().find(a=>a.family==='IPv4'&&!a.internal&&/^(10\.|192\.168\.)/.test(a.address)).address;
const seller=await provider({folder:mkdtempSync(path.join(tmpdir(),'films-')),host:ip}),report={wrong:[]};let shots=0,phone,talk;
const sh=(...a)=>adb('shell',...a).toString(),pid=()=>{try{return sh('pidof',APP).trim().split(' ')[0];}catch{return '';}};
const shot=name=>{clear();writeFileSync(path.join(out,`${++shots}-${name}.png`),adb('exec-out','screencap','-p'));};
const click=q=>phone.run(q=>{const b=document.querySelector(q);if(!b)throw Error('no '+q);b.click();},q),at=s=>until('the page '+s,()=>phone.run(s=>document.body.dataset.s===s,s));
const open=async()=>{sh('am','start','-W','-n',APP+'/.MainActivity');const id=await until('the app',pid);adb('forward','tcp:9334','localabstract:webview_devtools_remote_'+id);phone=await pageOf(9334);await until('the page',()=>phone.run(()=>!!document.body.dataset.s));};
const list=()=>phone.run(async()=>(await import('./downloads.js')).saves.list.map(({row,...s})=>s));
const back=async s=>{await calm(phone);sh('input','keyevent','4');await at(s);await sleep(2000);};
const title=async i=>{await until('the film '+i,()=>phone.run(i=>{const b=[...document.querySelectorAll('.s-movies .poster')].find(b=>String(b.row.i)===i);b?.click();return !!b;},i));await at('title');await until('the story',()=>phone.run(()=>document.querySelector('.s-title .plot')?.textContent.length>40));};
/** Presses the button of the page and waits for the end of it, good or bad. */
const keep=async(name,q,pick='')=>{const was=pid(),had=(await list()).length;await click(q);try{if(pick)report[name+' offers']=await until('the qualities',()=>phone.run(pick=>{const all=[...document.querySelectorAll('.sheet .row')];all.find(b=>b.innerText.includes(pick))?.click();return all.length&&all.map(b=>b.innerText.replace('\n',' / '));},pick),20000);const s=await until('the end of '+name,async()=>{if(pid()!==was)return {state:'the app fell'};const l=await list();return l.length>had&&/done|lost/.test(l.at(-1).state)&&l.at(-1);},50000);report[name]=s;}catch(e){report[name]={state:e.message,list:await list().catch(()=>null)};}
 await sleep(1500);report[name].note=await phone.run(()=>document.querySelector('#note').textContent).catch(()=>'');report[name].fell=pid()!==was;shot(name);if(report[name].fell){phone.close();await open();await sleep(4000);await phone.run(()=>document.querySelector('.dock button[data-k=movies]').click());}return report[name];};
const good=(name,ok)=>{if(!ok)report.wrong.push(name);};
try{
 sh('wm','size','720x1600');sh('wm','density','280');sh('pm','grant',APP,'android.permission.POST_NOTIFICATIONS');sh('settings','put','secure','immersive_mode_confirmations','confirmed');
 adb('logcat','-c');talk=spawn('adb',['logcat','-v','time'],{stdio:['ignore','pipe','ignore']});talk.stdout.pipe(createWriteStream(path.join(out,'log.txt')));
 await open();await until('the first page',()=>phone.run(()=>!!document.querySelector('.s-home .way')));await sleep(3000);await click('.s-home .way');await at('join');
 await phone.run(v=>{document.querySelector('.s-join input[type=url]').value=v;document.querySelector('.s-join .main').click();},`${seller.url}/get.php?username=test&password=test&type=m3u_plus`);
 await until('the library',()=>phone.run(()=>!!document.querySelector('.s-home .lead')),90000);await sleep(4000);await click('.dock button[data-k=movies]');
 await title('100');good('film',(await keep('film','.s-title .save-key')).state==='done'&&!report.film.fell);
 // The kept film plays from the phone: the server is not asked for it.
 const asked=()=>Object.entries(seller.seen).filter(([k])=>/^\/(movie|files)\//.test(k)).reduce((n,[,v])=>n+v,0),before=asked();
 await click('.s-title .main');report.plays=await until('the kept film',()=>phone.run(()=>{const w=document.querySelector('.s-watch'),[m,s]=w.querySelector('.at').textContent.split(':').map(Number);return !w.classList.contains('has-error')&&m*60+s>2&&m*60+s;}),40000).catch(e=>e.message);report.asked=asked()-before;good('plays',report.plays>2&&report.asked===0);shot('plays');
 await back('title');await back('movies');
 for(const [name,i,want] of [['ending','122','done'],['broken','121','done'],['refused','123','lost']]){await title(i);const s=await keep(name,'.s-title .save-key');good(name,s.state===want&&!s.fell&&(want==='done'||s.why==='refused'));if(!s.fell)await back('movies');}
 // A film that the server only has in locked pieces: it comes down, and plays with nothing asked of the server.
 await title('119');good('pieces',(await keep('pieces','.s-title .save-key','480p')).state==='done'&&!report.pieces.fell&&report.pieces.got>1e6);
 {const count=()=>Object.values(seller.seen).reduce((n,v)=>n+v,0),was=count();await click('.s-title .main');report.piecesPlay=await until('the film in pieces',()=>phone.run(()=>{const w=document.querySelector('.s-watch'),[m,s]=w.querySelector('.at').textContent.split(':').map(Number);return !w.classList.contains('has-error')&&m*60+s>2&&{at:m*60+s,all:w.querySelector('.all').textContent};}),40000).catch(e=>e.message);
  report.piecesAsked=Object.keys(seller.seen).filter(k=>/cut/.test(k)).length&&count()-was;shot('pieces-play');good('pieces play',report.piecesPlay.at>2&&/1:3\d/.test(report.piecesPlay.all));await back('title');await back('movies');}
 // Into the Downloads folder of the phone: a film of one file, by a long press in the list, and the one in locked pieces with its voice beside it.
 {const probe=name=>{const f=path.join(out,'moved-'+name);writeFileSync(f,adb('exec-out','cat',`'/sdcard/Download/${name}'`));const r=spawnSync('ffprobe',['-v','error','-show_entries','stream=codec_type,start_time:format=duration','-of','json',f],{encoding:'utf8'}),j=JSON.parse(r.stdout||'{}');return {bytes:readFileSync(f).length,kinds:(j.streams||[]).map(s=>s.codec_type).sort().join(),starts:(j.streams||[]).map(s=>+s.start_time),seconds:+j.format?.duration||0,error:r.stderr.slice(0,200)};},before=(await list()).find(s=>s.title&&s.state==='done'&&s.id.endsWith('100'));
  await phone.run(()=>document.querySelector('.s-home .face').closest('button').click());await at('me');await phone.run(()=>[...document.querySelectorAll('.s-me button')].find(b=>/التنزيلات/.test(b.innerText)).click());await at('downloads');await sleep(1500);
  const names=()=>sh('ls','/sdcard/Download').split('\n').map(s=>s.trim()).filter(Boolean);report.folder=names();
  const move=async(k,name)=>{const p=await phone.run(k=>{const s=[...document.querySelectorAll('.kept-row')].find(w=>w.innerText.includes(k)).querySelector('.kept-go').getBoundingClientRect(),d=devicePixelRatio;return [Math.round((s.x+s.width/2)*d),Math.round((s.y+s.height/2)*d)];},k);sh('input','swipe',...p.map(String),...p.map(String),'900');await until('the choices of '+name,()=>phone.run(()=>{const b=[...document.querySelectorAll('.sheet .row')].find(b=>/نقل/.test(b.innerText));b?.click();return !!b;}),8000);shot('move-'+name);
   return until('the move of '+name,async()=>{const s=(await list()).find(s=>s.title===k);if(s.stuck)throw Error('stuck '+s.stuck);return s.out&&s;},60000).catch(e=>({stuck:e.message}));};
  const l=await list(),one=l.find(s=>s===before||s.id===before?.id)||l[0],cut=l.at(-1);
  report.moved=await move(one.title,'film');report.movedCut=await move(cut.title,'pieces');await sleep(1200);shot('moved');report.names=names();report.files=report.names.filter(n=>!report.folder.includes(n)).map(n=>({n,...probe(n)}));
  good('moved',report.files.length===2&&report.files.every(f=>f.kinds.includes('audio')&&f.kinds.includes('video')&&f.seconds>60&&Math.max(...f.starts)-Math.min(...f.starts)<.3));good('the first copies are gone',!/film|parts/.test(sh('ls',`/sdcard/Android/data/${APP}/files/Films`).split('\n').filter(n=>n.includes(one.id)||n.includes(cut.id)).join()));
  await click('.dock button[data-k=movies]');await title('100');const asked_=asked();await click('.s-title .main');report.movedPlays=await until('the moved film',()=>phone.run(()=>{const w=document.querySelector('.s-watch'),[m,s]=w.querySelector('.at').textContent.split(':').map(Number);return !w.classList.contains('has-error')&&m*60+s>2&&m*60+s;}),40000).catch(e=>e.message);good('moved plays',report.movedPlays>2&&asked()===asked_);await back('title');await back('movies');}
 // The other picture of the same film takes the place of the first, once that is taken away.
 await phone.run(async()=>{const {saves}=await import('./downloads.js'),{shell}=await import('./shell.js');await shell.saveDo(saves.list.at(-1).id,'remove');});await sleep(1500);
 await title('119');good('small picture',(await keep('small','.s-title .save-key','360p')).state==='done'&&!report.small.fell&&report.small.got<report.pieces.got/2);await back('movies');
 await click('.dock button[data-k=series]');await until('the shows',()=>phone.run(()=>{const b=document.querySelector('.s-series .poster');b?.click();return !!b;}));await until('the episodes',()=>phone.run(()=>document.querySelectorAll('.ep-box .save-key').length>5));await sleep(1500);
 good('episode',(await keep('episode','.ep-box .save-key')).state==='done'&&!report.episode.fell);
 good('episode in pieces',(await keep('episode2','.ep-box:nth-child(2) .save-key')).state==='done'&&!report.episode2.fell);
 // The app gives itself to a television of the home, from a page of this phone.
 const gift=await phone.run(async()=>{const {shell}=await import('./shell.js');return shell.gift('open');}),[host,port]=gift.at.split(':');
 const take=way=>{const b=adb('exec-out',`(printf 'GET ${way} HTTP/1.1\\r\\nHost: ${gift.at}\\r\\n\\r\\n'; sleep 8) | nc ${host} ${port}`),k=b.indexOf('\r\n\r\n');return {head:b.subarray(0,k).toString(),body:b.subarray(k+4)};};
 const file=take('/phone.apk'),own=sh('sha256sum',sh('pm','path',APP).trim().replace('package:','')).split(' ')[0];report.gift={at:gift.at,page:/href="\/phone.apk"/.test(take('/').body.toString()),bytes:file.body.length,same:createHash('sha256').update(file.body).digest('hex')===own,stranger:take('/../databases').head.split('\r\n')[0]};good('gift',report.gift.page&&report.gift.same);
 await phone.run(async()=>{const {shell}=await import('./shell.js');return shell.gift('close');});
 // A new start of the app finds them again.
 const kept=(await list()).filter(s=>s.state==='done').length;phone.close();sh('am','force-stop',APP);await open();report.again=await until('the list again',async()=>(await list()).filter(s=>s.state==='done').length,20000).catch(()=>0);good('again',report.again===kept&&kept>0);
 await phone.run(async()=>{const {saves}=await import('./downloads.js');return saves.list.length;});await sleep(1500);shot('again');
 report.problems=phone.problems;if(report.wrong.length||report.problems.length)throw Error('not right: '+report.wrong);report.result='PASSED';
}catch(e){report.result='FAILED: '+e.message;process.exitCode=1;try{shot('failed');}catch{}}
talk?.kill();writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));console.log(report);phone?.close();seller.close();setTimeout(()=>process.exit(),500);
