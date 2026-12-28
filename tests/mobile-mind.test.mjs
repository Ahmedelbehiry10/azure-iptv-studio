import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const at=p=>new URL('../'+p,import.meta.url),file=p=>readFileSync(at(p),'utf8'),data=s=>'data:text/javascript,'+encodeURIComponent(s);
/** A module of the page, with the parts that stand beside it in the app. */
const page=(name,more=[])=>{let s=file('mobile/www/'+name).replace(/(['"])\.\/(desktop|shared)\/([a-z-]+\.m?js)\1/g,(_,q,d,n)=>JSON.stringify(at((d==='shared'?'public/':'')+d+'/'+n).href));for(const [a,b] of more)s=s.replace(a,b);return data(s);};
const m=await import(page('manners.js')),chat=await import('../desktop/assistant-chat.mjs');

test('the phone has the character of the assistant, without the things that only Windows has',()=>{
 const how={history:[],speaker:'Charon'},windows=chat.spokenRules(2026,{...how,now:{}}),phone=m.rules({page:'home'},how);
 for(const x of m.ELSEWHERE){const l=windows.split('\n').find(l=>l.startsWith(x));assert.ok(l,x);assert.ok(!phone.includes(l),x);}
 assert.match(phone,/player on Android/);assert.doesNotMatch(phone,/a Windows player|a mouse, a keyboard/);assert.match(m.written({page:'home'},'Kore'),/ten to\s+fifteen real works/);
});
test('each tool of the phone has a name of its own, and a typed step knows the same ones',()=>{
 const names=m.tools[0].functionDeclarations.map(f=>f.name),typed=m.schema.properties.do.anyOf.map(x=>x.properties.tool.enum[0]);
 assert.equal(new Set(names).size,names.length);assert.deepEqual(names.filter(n=>n!=='show').sort(),typed.filter(n=>n!=='none').sort());for(const gone of ['playlist','fill','news'])assert.ok(!names.includes(gone),gone);
 const run=file('mobile/www/helper.js');for(const n of names)assert.ok(run.includes(`'${n}'`),n);for(const p of m.PAGES)assert.ok(file('mobile/www/app.js').includes(`'${{evening:'empty',search:'find'}[p]||p}'`),p);
 for(const l of m.LOOKS)assert.ok(file('mobile/www/look.css').includes(`[data-look=${l}]`),l);
});
test('the television has rules of its own, and every setting that is promised is there',()=>{
 const tv=m.written({page:'home',television:true},'Leda'),hand=m.written({page:'home'},'Leda');assert.match(tv,/person's television/);assert.doesNotMatch(tv,/they touch the screen/);assert.match(hand,/they touch the screen/);assert.doesNotMatch(hand,/person's television\. They sit/);
 const code=file('mobile/www/setting.js');for(const k of m.tools[0].functionDeclarations.find(f=>f.name==='setting').parameters.properties.key.enum)assert.ok(new RegExp(`['\\s{,]${k}['\\s:,]`).test(code),k);
 assert.deepEqual((({key,value})=>[key,value])(m.stepOf('setting',{key:'subtitles',value:'off'})),['subtitles','off']);assert.equal(m.stepOf('setting',{key:'pin'}).key,'state');assert.equal(m.stepIn({say:'x',more:true,do:{tool:'page',page:'live'}}).more,true);
});
test('plain orders are understood on the device, and names of films are left alone',async()=>{
 const {orders:o}=await import(page('orders.js')),one=t=>{const l=o(t);return l&&l.map(x=>[x.tool,x.player||x.key||x.page||x.look||x.action||x.move||x.door?.action||'',x.value||x.text||x.nth||x.episode||''].filter(Boolean).join(' ')).join(' + ');};
 for(const [t,w] of Object.entries({'اقفل التليفزيون بعد نص ساعة':'setting sleep_timer 30','وقف التليفزيون بعد ساعة ونص':'setting sleep_timer 90','turn off the tv in 30 minutes':'setting sleep_timer 30','اطفي التليفزيون':'launcher turn_off','شيل الترجمة':'player captions off','شغل الترجمة ووطي الصوت':'player captions any + player quieter','عاوزك تكبر الخط':'setting text_size big','خلي الصوت 30':'player volume 30','قدم 5 دقايق':'player forward 300','رجع 30 ثانية':'player back 30','روح للدقيقة 40':'player seek 40','رجع من الأول':'player restart','شغل التاني':'play 2','شغل الأول':'play 1','play the second one':'play 2','شغل الحلقة الخامسة':'episode 5','اللي بعده':'turn next','وديني على القنوات':'page live','افتح الإعدادات':'page me','خلي المظهر أبيض':'theme day','غير لغة التطبيق للإنجليزي':'setting language en','ضيفه للمفضلة':'love'}))assert.equal(one(t),w,t);
 for(const t of ['هات أفلام عادل إمام','رشحلي فيلم رعب','شغل فيلم الجزيرة','حب البنات','الأول','night','Dark','Up','افتح قناة الجزيرة','مباريات اليوم','الليلة الكبيرة','شغل إنسبشن','شغل قناة النيل','',null,'هات فيلم اسمه الأبيض والأسود'])assert.equal(o(t),null,String(t));
});
test('what the model asks for is held within bounds',()=>{
 const s=m.stepOf('find',{type:'game',titles:['Dark (2017)',7,'<b>x','',null],genres:['comedy','nothing'],year_from:3000,rating_min:99,sort:'newest'});
 assert.deepEqual(s.find,{type:'all',titles:['Dark (2017)','7','b x'],people:[],genres:['comedy'],from:0,to:0,rating:0,sort:'new'});
 assert.equal(m.stepOf('page',{page:'settings'}).page,'home');assert.equal(m.stepOf('app',{action:'delete_all'}).action,'');assert.equal(m.stepOf('theme',{look:'x'}).look,'');assert.deepEqual(m.stepOf('launcher',{action:'move_app',app:'YouTube',number:2}).door,{action:'move_app',app:'YouTube',name:'',value:'',number:2});assert.equal(m.stepOf('launcher',{action:'erase'}).door.action,'');assert.equal(m.stepOf('play',{ref:2}).ref,2);
 assert.equal(m.stepIn({say:'أهو',do:{tool:'page',page:'sports'}}).page,'sports');assert.equal(m.stepIn({say:'x'}).tool,'none');
});
test('the key goes to Google only, is locked on the phone, and is not in the page or its store',()=>{
 const mind=file('mobile/www/mind.js'),helper=file('mobile/www/helper.js'),java=file('mobile/android/app/src/main/java/com/ahmedelbehiry/infinitystudio/Mind.java');
 assert.deepEqual([...file('mobile/www/index.html').matchAll(/https:\/\/[^\s;"]+/g)].map(x=>x[0]),['https://generativelanguage.googleapis.com']);
 for(const [,host] of file('desktop/gemini-live.mjs').matchAll(/(?:https|wss):\/\/([^/'"]+)/g))assert.equal(host,'generativelanguage.googleapis.com');
 assert.match(java,/Accounts\.lock\(text\)/);assert.doesNotMatch(java,/Log\./);assert.doesNotMatch(helper,/localStorage\.setItem\('[^']*key/);assert.doesNotMatch(mind,/localStorage|console\./);
 assert.match(helper,/type:'password'/);assert.match(helper,/hidden:x=>\['url','password'\]/);
});
test('the works that the model names are looked for in the library, and the missing ones are told',async()=>{
 const search=data(file('public/shared/nova-search.js')),c=await import(data(file('mobile/www/catalog.js').replace("'./shared/nova-search.js'",JSON.stringify(search))));
 const row=(i,n,x={})=>({i,n,c:'1',l:'',r:0,a:+i,...x}),s=c.shelf('movie',[row('1','Inception (2010)',{r:8.8}),row('2','EN - Interstellar (2014) [4K]',{r:8.6}),row('3','الفيل الأزرق (2014)',{r:8}),row('4','Old One (1950)',{r:5})],[{id:'1',name:'x'}]);
 const src=file('mobile/www/store.js'),a=src.indexOf(' seek({'),b=src.indexOf('\n copies:',a),seek=(await import(data(`export default (parts,genresOf)=>({${src.slice(a,b)}}).seek`))).default({movie:s},()=>[]);
 const r=seek({type:'movie',titles:['Inception (2010)','The Matrix (1999)','الفيل الأزرق (2014)','Interstellar (2014)','Heat (1995)']});assert.deepEqual(r.rows.map(x=>x.i),['1','3','2']);assert.deepEqual(r.lack,['The Matrix (1999)','Heat (1995)']);
 assert.deepEqual(seek({type:'movie',from:2000,rating:8.5,sort:'best'}).rows.map(x=>x.i),['1','2']);assert.equal(seek({type:'movie',titles:['Old One'],from:2000}).rows.length,0);
});
test('what a person wants is understood without any model',async()=>{
 const {sense:s}=await import(page('sense.js'));assert.deepEqual([s('هات أفلام عادل امام').words,s('هات أفلام عادل امام').as[0],s('هات أفلام عادل امام').find.type],['عادل امام','people','movie']);
 assert.deepEqual([s('عاوز فيلم صايع بحر').words,s('عاوز فيلم صايع بحر').as[0]],['صايع بحر','titles']);assert.equal(s('ازيك').hello,true);assert.equal(s('وقف').player,'pause');assert.equal(s('افتح التنزيلات').page,'downloads');assert.equal(s('كمل اللي كنت بتفرج عليه').recent,true);assert.equal(s(''),null);
});
test('Arabic, English, both together and Arabic in Latin letters are understood alike',async()=>{
 const {sense:s}=await import(page('sense.js')),wish=t=>{const w=s(t);return [w.words,w.as[0],w.find.type,w.find.genres[0],w.find.land].filter(Boolean).join('|');};
 for(const t of ['3ayez film Inception','find me the movie Inception','عاوز فيلم Inception','do you have the movie Inception'])assert.equal(wish(t),'inception|titles|movie',t);
 for(const t of ['3awez aflam adel emam','movies with Adel Emam','هات movies لـ Adel Emam'])assert.equal(wish(t),'adel emam|people|movie',t);
 for(const t of ['show me comedy movies','hat aflam comedy','what are the best comedy movies','عاوز أفلام تضحك'])assert.equal(wish(t),'movie|comedy',t);
 for(const t of ['turkish series','وريني المسلسلات التركي','hat mosalsalat turkish'])assert.equal(wish(t),'series|tr',t);
 assert.equal(s('series like Breaking Bad').like,'breaking bad');assert.equal(s('رشحلي فيلم زي Inception').like,'inception');assert.equal(s('turn it up').player,'louder');assert.equal(wish('sha8al film el gezira'),'el gezira|titles|movie');assert.equal(wish('حب البنات'),'حب البنات|titles|all');
});
test('a name that is written as it sounds finds its film',async()=>{
 const c=await import(page('catalog.js'));assert.equal(c.bones('انسبشن'),c.bones('Inception'));assert.equal(c.bones('el gezira'),c.bones('الجزيرة'));assert.equal(c.bones('3omar we salma'),c.bones('عمر وسلمى'));assert.equal(c.bones('صايع باهر'),c.bones('صايع بحر'));assert.notEqual(c.bones('ليل المدينة'),c.bones('حكاية شارع'));
 const s=c.shelf('movie',[{i:'1',n:'Inception (2010)',c:'1',l:'',r:8,a:1},{i:'2',n:'صايع بحر (2004)',c:'1',l:'',r:7,a:2}],[{id:'1',name:'x'}]);assert.equal(s.guess('انسبشن')[0]?.i,'1');assert.equal(s.guess('صايع باهر')[0]?.i,'2');assert.equal(s.guess('بتنجان').length,0);
});
test('the examples that the phone writes itself are understood',async()=>{
 const {sense:s}=await import(page('sense.js'));assert.equal(s('رشح لي فيلما لليلة').find.type,'movie');assert.deepEqual(s('ما أفضل الأعمال الكوميدية؟').find.genres,['comedy']);assert.deepEqual(s('تابع ما كنت أشاهده'),{recent:true});assert.equal(s('أريد مشاهدة فيلم رعب').words,'');
});
test('when a model of Google is tired another one goes on, and the caller learns which one it was',async()=>{
 const {aiClient}=await import('../desktop/ai-client.mjs'),asked=[],answer=(status,x)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json'}});
 const c=aiClient({fetchImpl:async u=>{u=String(u);if(/models\?/.test(u))return answer(200,{models:['gemini-3-flash','gemini-3-flash-lite'].map(n=>({name:'models/'+n,supportedGenerationMethods:['generateContent']}))});asked.push(/models\/([^:]+):/.exec(u)[1]);return asked.at(-1)==='gemini-3-flash'?answer(429,{error:{status:'RESOURCE_EXHAUSTED'}}):answer(200,{candidates:[{finishReason:'STOP',content:{parts:[{text:'{"say":"x"}'}]}}]});}});
 const ask=skip=>c.askGemini({key:'k',quality:'quick',skip,instructions:'a',input:[{role:'user',content:'x'}],schema:{},flat:true});
 await assert.rejects(ask([]),e=>e.reason==='limit'&&e.model==='gemini-3-flash');assert.equal((await ask(['gemini-3-flash'])).data.say,'x');await assert.rejects(ask(['gemini-3-flash','gemini-3-flash-lite']),e=>e.reason==='none-listed');assert.deepEqual([...new Set(asked)],['gemini-3-flash','gemini-3-flash-lite']);
});
