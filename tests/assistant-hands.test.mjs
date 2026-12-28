import test from 'node:test';
import assert from 'node:assert/strict';
import {isLasting,hidePrivate,saysNo} from '../public/shared/app-hands.js';
import {plainCall,longName,sung,reallyCalled,DECOYS,nameHeard,isGoodbye,fitName,bursts} from '../public/shared/wake-name.js';
import {readStep,callStep,typedRules,spokenRules,chatInput} from '../desktop/assistant-chat.mjs';
import {aiService} from '../desktop/ai-service.mjs';

test('what cannot be undone is known by its name or its action, and harmless things are not stopped',()=>{
  for(const [n,a] of [['حذف الاشتراك',''],['مسح الكاش','cache-clear'],['إعادة ضبط','settings-reset'],['Delete',''],['x','project-delete'],['استعادة نسخة','']])assert.ok(isLasting(n,a),n);
  for(const [n,a] of [['إزالة من المفضلة','favorite'],['تشغيل','play'],['امسح البحث',''],['الأفلام','go'],['إلغاء المتابعة','follow-toggle']])assert.ok(!isLasting(n,a),n);
  assert.ok(saysNo('لا متمسحش')&&saysNo('No, wait')&&!saysNo('أيوه امسح')&&!saysNo('لازم تمسحه'));
});
test('addresses and account names never leave the page',()=>{
  const s=hidePrivate('بيت أحمد http://host.example:8080/get.php?username=u&password=p me@mail.com 10.0.0.5:80 host.example:8080 00:1A:2b:3c:4d:5e',['بيت أحمد']);
  assert.doesNotMatch(s,/أحمد|host|mail|10\.0|password|1A/);assert.match(s,/اشتراك 1/);assert.equal(hidePrivate('The Dream 2.5 Dr.Strange'),'The Dream 2.5 Dr.Strange');
});
test('the name is heard at the start of a sentence only, with what was asked after it',()=>{
  for(const [t,n,rest] of [['إيه جارفيس؟','جارفيس',''],['ينور','نور',''],['يلو لو.','لولو',''],['يا جارفيس شغل فيلم كوميدي','جارفيس','شغل فيلم كوميدي'],['يا أزوره.','أزور',''],['Hey Jarvis play','Jarvis','play']])assert.equal(nameHeard(t,n),rest,t);
  for(const [t,n] of [['سلام عليكم','جارفيس'],['سلام عليكم','لولو'],['افتح البابي','نور'],['يا محمد تعالى','نور'],['الدنيا نور','نور'],['نوران جت','نور'],['لو سمحت','لولو'],['','نور'],['أي حاجة','']])assert.equal(nameHeard(t,n),null,t);
  assert.equal(nameHeard('جهه الافيز شغل','جارفيس',['جهه الافيز']),'شغل','what this voice sounds like was learned');
});
test('goodbye is one of the closing words by itself, not a request that begins with one',()=>{
  for(const t of ['سلام','سلام يا جارفيس','يا جارفيس اسكت','اقفل','خلاص شكرا سلام','اسكت بقى','مع السلامة','اسكوت.','سلامون.','Stop.'])assert.ok(isGoodbye(t,'جارفيس'),t);
  for(const t of ['السلام عليكم','سلام عليكم','اقفل الفيلم','اسكت الصوت','وقف','شغل سلام','سلامات','كملا.','شغل الاولي.','',null])assert.ok(!isGoodbye(t,'جارفيس'),String(t));
  assert.deepEqual(['ا','سلام','يا','<b>نور</b>',' زيزو  '].map(fitName),['','','','bنورb','زيزو']);
});
test('a name that the recogniser joined to its call is still the name',()=>{
  for(const t of ['ياربكيزة.','يربكيزة','ياباكيزة شغلي فيلم','يبكيزتي عوز مسلسل جديد'])assert.notEqual(nameHeard(t,'بكيزة'),null,t);
  for(const [t,rest] of [['يأتي بكيزة شغلي فيلم','شغلي فيلم'],['الحكاية بكيزة','']])assert.equal(nameHeard(t,'بكيزة'),rest,t);assert.equal(nameHeard('سلام يا بكيزة','بكيزة'),null);
  for(const t of ['يا محمد تعالى','يلا بينا نمشي','بكرة نشوف','يا كريمة','يمكن بكرة','ياريت نتفرج'])assert.equal(nameHeard(t,'بكيزة'),null,t);
});
test('a burst of speech is given whole, and a long one in pieces as well',()=>{
  const got=[],b=bursts({onPiece:(f,whole,early)=>got.push([f.length,whole,early])}),push=(n,l)=>{for(let i=0;i<n;i++)b.push(new Int16Array(1600),l);};
  push(20,.002);push(7,.08);push(9,.002);
  // A short word is looked at when the voice stops, and once more when it stayed silent.
  assert.deepEqual(got.map(x=>x.slice(1)),[[false,true],[true,undefined]]);assert.ok(got[0][0]<got[1][0]);push(1,.08);push(9,.002);assert.equal(got.length,2);
  push(60,.08);push(9,.002);assert.deepEqual(got.slice(2).map(x=>x[1]),[false,false,false,true]);assert.ok(got[2][0]<=14,'the beginning of a long sentence is not kept waiting');
});
test('the assistant may work the whole app, with known actions and settings only',()=>{
  const c=callStep('app',{action:'scroll_down',text:'x'});assert.deepEqual([c.tool,c.action],['app','scroll_down']);assert.equal(callStep('app',{action:'format'}).action,'');
  assert.equal(callStep('setting',{setting:'theme',text:'light'}).setting,'theme');assert.equal(callStep('setting',{setting:'__proto__',text:'1'}).setting,'');
  const p=callStep('press',{control:7});assert.deepEqual([p.control,p.confirmed],[7,false]);assert.equal(readStep({tool:'press',control:2,confirmed:'yes'}).confirmed,false);
  const rules=typedRules(2026,'نور');assert.match(rules,/Your name is نور/);assert.match(rules,/theme \(midnight\|light\|space\|stark/);assert.doesNotMatch(typedRules(2026),/Your name/);
  const long='[app] '+'x'.repeat(5000),m=[{role:'user',content:'a'}];for(let i=0;i<4;i++)m.push({role:'assistant',content:'s'},{role:'user',content:long});const sent=chatInput(m);assert.ok(sent.filter(x=>x.content.length>4000).length<=2);
});
test('the name is kept with the settings; another name forgets what was learned',async()=>{
  let v=null;const s=aiService({login:{status:()=>({}),token:async()=>''},key:()=>'',options:{read:async()=>v,write:async n=>{v=n;}},usage:{read:async()=>null,write:async()=>{}},works:()=>({}),search:async()=>({}),client:{localModel:async()=>'',forget(){}}});
  await s.change({wake:true});assert.equal((await s.called()).wake,false,'nothing to listen for without a name');
  await s.change({name:'جارفيس',wake:true});await s.change({heard:['جهه الافيز','<x>','سلام']});assert.deepEqual(await s.called(),{name:'جارفيس',wake:true,heard:['جهه الافيز','x'].filter(x=>x.length>1)});
  await s.change({name:'نور'});assert.deepEqual(await s.called(),{name:'نور',wake:true,heard:[]});await s.change({name:'سلام'});assert.deepEqual(await s.called(),{name:'',wake:false,heard:[]});
});
test('switching off is understood, and noise that comes out as the name does not wake it',()=>{
  for(const w of ['اطفي','اقفل','اسكت','اطفي خالص','طب اقفل بقى','جارفيس اطفي'])assert.equal(isGoodbye(w,'جارفيس'),true,w);
  for(const w of ['اطفي الترجمة','اقفل الفيلم'])assert.equal(isGoodbye(w,'جارفيس'),false,w);
  const [d]=DECOYS;assert.equal(reallyCalled('يا '+d,'جارفيس',d),false);assert.equal(reallyCalled('','جارفيس',d),false);assert.equal(reallyCalled('شكرا للمشاهدة','جارفيس',d),false);
  for(const w of ['يا جارفيس','جارفس شغل فيلم','يا جرفيز','Jarvis'])assert.equal(reallyCalled(w,'جارفيس',d),true,w);
});
test('a call said in full opens at once, and the name alone is looked at again',()=>{
  for(const [t,n] of [['ياربكيزة.','بكيزة'],['يأتي بكيزة.','بكيزة'],['يا بكيزة شغلي فيلم','بكيزة'],['نعم جارفيس.','جارفيس'],['ينور','نور'],['يا نور','نور'],['Hey Jarvis play','Jarvis']])assert.equal(plainCall(t,n),true,t);
  for(const [t,n] of [['بكيزة.','بكيزة'],['نور.','نور'],['أخبرك بكيزة.','بكيزة'],['يا بكيزة بكيزة بكيزة بكيزة بكيزة','بكيزة'],['أجل لكيزة.','بكيزة'],['الدنيا نور','نور'],['يا محمد تعالى','نور'],['سلام يا بكيزة','بكيزة'],['سلام بكيزة','بكيزة'],['','نور'],['يا نور','']])assert.equal(plainCall(t,n),false,t+n);
});
test('a long name without its call opens at once only when a throat made the sound',()=>{
  for(const [t,n,yes] of [['بكيزة شورني.','بكيزة',true],['جارفيس','جارفيس',true],['نور.','نور',false],['أجل لكيزة','بكيزة',false],['بكرة نشوف','بكيزة',false]])assert.equal(longName(t,n),yes,t);
  const make=f=>Array.from({length:6},(_,k)=>({pcm:Int16Array.from({length:1600},(_,i)=>f(k*1600+i))}));let seed=1;const noise=()=>(seed=seed*16807%2147483647)/2147483647-.5;
  assert.equal(sung(make(i=>4000*Math.sin(i*2*Math.PI*140/16000)+1500*Math.sin(i*2*Math.PI*280/16000))),true);assert.equal(sung(make(()=>9000*noise())),false);assert.equal(sung(make(()=>0)),false);
});
test('the workshop manner comes with the theme only, and is never read out as something on the screen',()=>{
  assert.doesNotMatch(typedRules(2026),/inventor/);assert.match(typedRules(2026,'',{manner:'butler'}),/inventor in their own high-tech workshop/);
  const spoken=spokenRules(2026,{now:{manner:'butler'}});assert.match(spoken,/inventor/);assert.doesNotMatch(spoken,/On screen now/);assert.match(spokenRules(2026,{now:{manner:'butler',title:'Heat'}}),/On screen now: .*Heat/);
  assert.match(typedRules(2026,"",{manner:"guide"}),/ancient gate in an Egyptian temple/);assert.doesNotMatch(typedRules(2026,"",{manner:"butler"}),/ancient gate/);
});
