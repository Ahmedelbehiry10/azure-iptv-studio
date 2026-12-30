#!/usr/bin/env node
// Publishes new versions in one step, so that every installed copy tells its person of them.
//
//   node scripts/release/publish.mjs [--phone X.apk] [--tv X.apk] [--home X.apk] [--windows X.zip] --news NEWS.txt [--go]
//
// NEWS.txt says in Arabic what is new, a line for each thing. A .json file may hold more languages: {"ar":"…","en":"…"}.
// Without --go nothing leaves this computer: the files are made in dist/publish and what would be sent is written out.
//
// The packages must be signed by scripts/sign-apk.mjs already. The letter that tells of them is signed here with the same key,
// and the apps believe no other. What is not given stays as it was last published.
import {createHash,createPrivateKey,createPublicKey,createSign,createVerify} from 'node:crypto';
import {execFileSync} from 'node:child_process';import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';import {homedir} from 'node:os';import {basename,dirname,extname,join,resolve} from 'node:path';import {inflateRawSync} from 'node:zlib';
import {who} from '../sign-apk.mjs';
export const REPO='Ahmedelbehiry10/azure-iptv-studio',TAG='tv',PHONE='phone',LETTER='infinity-update.json',CERT='c648ba9db074010b5095250f0b1a133d24d4668aa36576e6e73568705376da69';
export const APPS={phone:{file:'Infinity_Phone.apk',id:'com.ahmedelbehiry.infinitystudio',name:'Infinity Studio للهاتف والتابلت'},tv:{file:'Infinity_TV.apk',id:'com.ahmedelbehiry.infinitystudio',name:'Infinity Studio للتلفاز',code:'5609635'},home:{file:'Infinity_Home.apk',id:'com.ahmedelbehiry.infinitylauncher',name:'Infinity Home، الواجهة الرئيسية للتلفاز',code:'1604714'}};
/** One file out of a package. */
function entry(zip,name){
 let end=zip.length-22;while(end>=0&&zip.readUInt32LE(end)!==0x06054b50)end--;if(end<0)throw Error('not a package');
 for(let at=zip.readUInt32LE(end+16),n=zip.readUInt16LE(end+10);n--;){
  const long=zip.readUInt16LE(at+28);if(zip.toString('utf8',at+46,at+46+long)===name){const size=zip.readUInt32LE(at+20),head=zip.readUInt32LE(at+42),from=head+30+zip.readUInt16LE(head+26)+zip.readUInt16LE(head+28),b=zip.subarray(from,from+size);return zip.readUInt16LE(at+10)?inflateRawSync(b):b;}
  at+=46+long+zip.readUInt16LE(at+30)+zip.readUInt16LE(at+32);
 }
 throw Error('no '+name);
}
/** The words of a compiled manifest, and what stands in its elements. */
function elements(b){
 const pool=8,count=b.readUInt32LE(pool+8),utf8=b.readUInt32LE(pool+16)&256,text=pool+b.readUInt32LE(pool+20),words=[],out=[];
 for(let i=0;i<count;i++){let at=text+b.readUInt32LE(pool+28+i*4);if(utf8){at+=b[at]&128?2:1;let n=b[at++];if(n&128)n=(n&127)<<8|b[at++];words.push(b.toString('utf8',at,at+n));}else{let n=b.readUInt16LE(at);at+=2;if(n&0x8000){n=(n&0x7fff)<<16|b.readUInt16LE(at);at+=2;}words.push(b.toString('utf16le',at,at+n*2));}}
 for(let at=pool+b.readUInt32LE(pool+4);at<b.length;at+=b.readUInt32LE(at+4)){
  if(b.readUInt16LE(at)!==0x0102)continue;const x={tag:words[b.readUInt32LE(at+20)]};
  for(let i=0,n=b.readUInt16LE(at+28),a=at+16+b.readUInt16LE(at+24);i<n;i++,a+=20){const raw=b.readInt32LE(a+8);x[words[b.readUInt32LE(a+4)]]=raw>=0?words[raw]:b[a+15]===3?words[b.readUInt32LE(a+16)]:b.readInt32LE(a+16);}
  out.push(x);
 }
 return out;
}
/** What a package says of itself. */
export function about(apk){const all=elements(entry(apk,'AndroidManifest.xml')),m=all.find(x=>x.tag==='manifest');return {id:m.package,code:m.versionCode,version:String(m.versionName),kind:all.find(x=>x.tag==='meta-data'&&x.name==='renew')?.value||''};}
export const told=(apk,news)=>{const {code,version}=about(apk);return {code,version,size:apk.length,mark:createHash('sha256').update(apk).digest('hex'),news};};
export function letter(apps,key){const body=JSON.stringify({apps});return JSON.stringify({body,sign:createSign('sha256').update(body).sign(key,'base64')});}
export function opened(text,key){const x=JSON.parse(text);if(!createVerify('sha256').update(x.body).verify(createPublicKey(key),x.sign,'base64'))throw Error('the published letter is not signed by this key');return JSON.parse(x.body).apps;}

const [,me,...args]=process.argv,flag=n=>{const i=args.indexOf('--'+n);return i<0?'':args[i+1]||'';};
if(me?.replaceAll('\\','/').endsWith('/publish.mjs')){
 const die=m=>{console.error('✗ '+m);process.exit(1);},gh=(...a)=>execFileSync('gh',[...a,'-R',REPO],{encoding:'utf8',stdio:['ignore','pipe','pipe']}),go=args.includes('--go'),dir=resolve('dist/publish'),given=Object.keys(APPS).filter(k=>flag(k)),zip=flag('windows');
 if(!given.length&&!zip||!flag('news'))die('node scripts/release/publish.mjs --phone X.apk --tv X.apk --home X.apk --windows X.zip --news NEWS.txt [--go]');
 const raw=readFileSync(flag('news'),'utf8').replace(/^\uFEFF/,'').trim(),news=extname(flag('news'))==='.json'?JSON.parse(raw):{ar:raw.slice(0,1500)};if(!news.ar)die('NEWS has no Arabic');mkdirSync(dir,{recursive:true});
 const send=[];
 if(given.length){
  const key=createPrivateKey(readFileSync(flag('key')||join(homedir(),'.azure-release','infinity-android-key.pem')));let apps={};
  try{apps=opened(gh('release','download',TAG,'-p',LETTER,'-O','-'),key);}catch(e){if(!/no assets match|not found/i.test(String(e.stderr||e.message)))die(String(e.stderr||e.message));}
  for(const k of given){
   const apk=readFileSync(flag(k)),a=about(apk),s=who(apk),want=APPS[k];
   if(a.id!==want.id||a.kind!==k)die(`${flag(k)}: this is not the app for "${k}" (${a.id}, ${a.kind||'no kind'})`);if(!s?.right||s.cert!==CERT)die(`${flag(k)}: not signed with the lasting key`);
   if(apps[k]&&a.code<=apps[k].code)die(`${k}: ${a.version} (${a.code}) is not newer than what is published, ${apps[k].version} (${apps[k].code})`);
   apps[k]={...told(apk,news),file:want.file};copyFileSync(flag(k),join(dir,want.file));send.push(join(dir,want.file));console.log(`✓ ${want.name}  ${a.version}  (${a.code})`);
  }
  writeFileSync(join(dir,LETTER),letter(apps,key));
  // The phone app is shown in a release of its own. Its file is in "tv" as well, because the installed apps look for every update there.
  const link=(tag,f)=>`https://github.com/${REPO}/releases/download/${tag}/${f}`;
  const notes=(name,tag,keys,more=[])=>writeFileSync(join(dir,name),['أحدث نسخ تطبيقات Infinity لأجهزة Android (Android 8 أو أحدث).','',...keys.filter(k=>apps[k]).flatMap(k=>[`**${APPS[k].name}** (النسخة ${apps[k].version}):`,`\`${link(tag,APPS[k].file)}\``,...(APPS[k].code?[`الرمز في تطبيق Downloader: **${APPS[k].code}**`]:[]),'']),'الروابط ثابتة، وتحمل أحدث نسخة دائما. تثبت النسخة الجديدة تحديثا فوق القديمة، وتبلغك التطبيقات بكل نسخة جديدة.',...more].join('\n'));
  notes('notes.md',TAG,['tv','home'],['','الملفان Infinity_Phone.apk وinfinity-update.json هنا للتحديث التلقائي فقط. تطبيق الهاتف في إصداره الخاص.']);notes('phone.md',PHONE,['phone']);
 }
 let version='';if(zip){version=flag('version')||JSON.parse(readFileSync('package.json','utf8')).version;const txt=join(dir,'windows.txt');writeFileSync(txt,news.ar+'\n');process.stdout.write(execFileSync(process.execPath,[join(import.meta.dirname,'make-release.mjs'),'sign',zip,'--version',version,'--channel','preview','--notes',txt],{encoding:'utf8'}).split('\nارفع')[0]);}
 if(!go){console.log(`\nNothing was sent. The files are in ${dir}. Add --go to publish.`);process.exit();}
 // The packages go first and the letter last, so that nobody is told of what is not there yet.
 if(given.length){for(const f of send){console.log('↑ '+basename(f));gh('release','upload',TAG,f,'--clobber');}if(flag('phone')){gh('release','upload',PHONE,join(dir,APPS.phone.file),'--clobber');gh('release','edit',PHONE,'--notes-file',join(dir,'phone.md'));}gh('release','upload',TAG,join(dir,LETTER),'--clobber');gh('release','edit',TAG,'--notes-file',join(dir,'notes.md'));console.log('✓ Android');}
 if(zip){const at=dirname(resolve(zip));gh('release','create','v'+version,zip,join(at,'azure-update.json'),join(at,'azure-update.json.sig'),'--target',execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),'--title','Infinity Studio '+version,'--notes-file',join(dir,'windows.txt'),'--prerelease');console.log('✓ Windows '+version);}
}
