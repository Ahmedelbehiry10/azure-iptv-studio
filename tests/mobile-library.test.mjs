import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),data=s=>'data:text/javascript,'+encodeURIComponent(s);
// In the app the rules of the search stand beside the page; here they are put in by hand.
const c=await import(data(file('mobile/www/catalog.js').replace("'./shared/nova-search.js'",JSON.stringify(data(file('public/shared/nova-search.js'))))));
const java=n=>file(`mobile/android/app/src/main/java/com/ahmedelbehiry/infinitystudio/${n}.java`);

test('the name of a film is freed from what sellers write round it',()=>{
 for(const [raw,title,year,height] of [['EN - The Last Harbor (2024) [4K]','The Last Harbor','2024',2160],['AR | ليل المدينة (2025) FHD','ليل المدينة','2025',1080],['Glass Mountain - 2018','Glass Mountain','2018',0],['1917 (2019)','1917','2019',0],['It','It','',0],['','بدون اسم','',0]]){
  const n=c.neat(raw);assert.equal(n.title,title,raw);assert.equal(n.year,year,raw);assert.equal(n.height,height,raw);}
 assert.equal(c.neat('Paper Boats مدبلج').dub,'مدبلج');
});
test('a library is read whole, wherever the network cuts it',()=>{
 const list=[{a:'} ] { "x\\'},{b:{c:[1,{d:2}]}},{e:'سلام'}],text=JSON.stringify(list);
 for(let size=1;size<=text.length;size++){const got=[],cut=c.cutter(o=>got.push(o));for(let i=0;i<text.length;i+=size)cut(text.slice(i,i+size));assert.deepEqual(got,list,'parts of '+size);}
 const byKey=[];c.cutter(o=>byKey.push(o))('{"1":{"id":1},"2":{"id":2}}');assert.equal(byKey.length,2);
});
test('rows of any seller become one shape, and broken ones are left out',()=>{
 assert.equal(c.row({name:'x'},'movie'),null);assert.equal(c.row({stream_id:'../5'},'movie'),null);
 const r=c.row({stream_id:7,name:'A',rating_5based:'3,5',added:'1700000000',category_id:2,category_ids:[2,5],container_extension:'MKV'},'movie');
 assert.deepEqual([r.i,r.r,r.a,r.c,r.cs,r.e],['7',7,1700000000,'2',['2','5'],'mkv']);assert.equal(c.row({stream_id:1,container_extension:'a/b'},'movie').e,'mp4');
});
test('copies of one film stand behind one card, and the search finds Arabic and English',()=>{
 const rows=[['1','The Last Harbor (2024) 1080p'],['2','EN - The Last Harbor (2024) [4K]'],['3','The Last Harbor (1999)'],['4','أحلام المدينة (2020)'],['5','ليل المدينه (2021)']].map(([i,n],k)=>({i,n,c:'1',l:'',r:k,a:k+1})),s=c.shelf('movie',rows,[{id:'1',name:'x'},{id:'9',name:'empty'}]);
 assert.equal(s.list().total,4);assert.deepEqual(s.copies('1').map(x=>[x.i,x.h]),[['1',1080],['2',2160]]);assert.equal(s.list({text:'المدينة'}).total,2);assert.equal(s.list({text:'last harbor'}).total,2);
 assert.deepEqual(s.list({sort:'best'}).rows.map(r=>r.i),['5','4','3','1']);assert.deepEqual(s.counts().map(x=>[x.id,x.n]),[['1',5]]);assert.equal(s.list({from:3,n:5}).rows.length,1);
});
test('an M3U list gives films, shows with their episodes, and channels',()=>{
 const text='#EXTM3U\n#EXTINF:-1 tvg-logo="http://a/l.png" group-title="Films, new",A, B (2020)\nhttp://a/movie/u/p/1.mkv\n#EXTINF:-1 group-title="S",شارع النور S01E02 النهاية\nhttp://a/series/u/p/3.mp4\n#EXTINF:-1 group-title="S",شارع النور S01E01\nhttp://a/series/u/p/2.mp4\n#EXTINF:-1 group-title="TV",One\n#EXTVLCOPT:http-user-agent=Box\nhttp://a/live/1.m3u8\n#EXTINF:-1,Bad\nfile:///etc/passwd\n#EXTINF:-1,Two\nhttp://a/9|Referer=http://b/';
 for(const size of [1,7,5000]){const p=c.playlist();for(let i=0;i<text.length;i+=size)p.add(text.slice(i,i+size));const {rows,opened,cats}=p.end();assert.ok(opened);assert.equal(rows.movie.length,1);assert.equal(rows.movie[0].n,'A, B (2020)');assert.equal(cats.movie[0].name,'Films, new');
  assert.equal(rows.series.length,1);assert.deepEqual(c.parts(rows.series[0].eps)[0].list.map(e=>e.e),[1,2]);assert.deepEqual(rows.live.map(r=>r.n),['One','Two']);assert.equal(rows.live[0].ua,'Box');assert.equal(rows.live[1].rf,'http://b/');}
 const none=c.playlist();none.add('<html>');assert.equal(none.end().opened,false);
});
test('the address of a subscription is understood however it was pasted',()=>{
 assert.deepEqual(c.address('رابطك: http://tv.example:8080/get.php?username=a&password=b%26c&type=m3u_plus شكرا'),{kind:'xtream',url:'http://tv.example:8080',user:'a',pass:'b&c'});
 assert.equal(c.address('https://x.example/list.m3u').kind,'m3u');assert.equal(c.address('javascript:alert(1)'),null);
 assert.equal(c.server('tv.example:8080/player_api.php'),'http://tv.example:8080');assert.equal(c.server('http://tv.example/c/'),'http://tv.example');assert.equal(c.server(''),'');
});
test('seasons, stories and the guide are read from the shapes that servers send',()=>{
 const ep=(id,n)=>({id:String(id),episode_num:n,title:`Show - S01E0${n} - Name ${n}`,container_extension:'mkv',info:{duration_secs:1500}});
 for(const episodes of [{1:[ep(2,2),ep(1,1)]},[[ep(2,2),ep(1,1)]]]){const [s]=c.seasons({episodes});assert.equal(s.n,1);assert.deepEqual(s.list.map(x=>[x.i,x.e,x.m]),[['1',1,25],['2',2,25]]);assert.equal(c.episodeName(s.list[0],'Show'),'Name 1');}
 assert.deepEqual(c.seasons({episodes:[]}),[]);assert.deepEqual(c.seasons(null),[]);
 const f=c.facts({info:{plot:'n/a',description:'قصة',cast:'أ, ب',duration:'01:55:00',backdrop_path:['javascript:x']}},'movie');assert.deepEqual([f.plot,f.cast,f.minutes,f.wide],['قصة',['أ','ب'],115,'']);
 const b=s=>Buffer.from(s).toString('base64');assert.deepEqual(c.guide({epg_listings:[{title:b('التالي'),start_timestamp:200,stop_timestamp:300},{title:b('الآن'),start_timestamp:50,stop_timestamp:200},{title:b('فات'),start_timestamp:1,stop_timestamp:50}]},100).map(x=>x.t),['الآن','التالي']);
});
test('the first page is filled from what there is, and needs nothing that is missing',()=>{
 const rows=Array.from({length:30},(_,k)=>({i:String(k),n:`Film ${k} (2020)`,c:'1',l:'http://a/'+k,r:6+k%4,a:k})),f=c.front({movie:c.shelf('movie',rows,[{id:'1',name:'x'}])},3);
 assert.equal(f.lead.length,6);assert.equal(new Set(f.lead.map(x=>x.i)).size,6);assert.ok(f.shelves.length>=3);assert.deepEqual(c.front({}),{lead:[],shelves:[]});
});
test('the word of a subscription stays with the phone, and a server cannot send the app into the home network',()=>{
 const a=java('Accounts'),n=java('Net');assert.match(a,/AndroidKeyStore/);assert.match(a,/AES\/GCM\/NoPadding/);
 const shown=a.slice(a.indexOf('private static JSONObject shown'),a.indexOf('/** The same on every device'));assert.doesNotMatch(shown,/"(?:pass|user|url)"/);
 assert.match(n,/setInstanceFollowRedirects\(false\)/);assert.match(n,/isSiteLocalAddress/);assert.match(n,/isLoopbackAddress/);
 for(const p of ['library','pages','watch','store','read','shell'])assert.doesNotMatch(file(`mobile/www/${p}.js`),/localStorage[^;\n]*pass/);
});
test('a question to the reader beside the page never covers the number that its answer comes back under',()=>{
 for(const m of file('mobile/www/library.js').matchAll(/ask\('[a-z]+',(\{[^}]*\})/g))assert.doesNotMatch(m[1],/(?:^\{|,)\s*(?:id|op)\s*[,:}]/,m[0]);
});
test('the film fills the screen without losing a part of the picture, and only lying down',()=>{
 const p=java('Player'),w=file('mobile/www/watch.js');assert.match(p,/RESIZE_MODE_FILL/);assert.equal(p.match(/RESIZE_MODE_ZOOM/g).length,1);assert.match(p,/optBoolean\("crop"\) \? AspectRatioFrameLayout\.RESIZE_MODE_ZOOM/);assert.doesNotMatch(w,/crop:/);/* Only a person who chose it for the room gets a cut picture. */assert.match(file('mobile/www/app.js'),/crop=\(\)=>pref\.fit==='crop'/);assert.match(w,/\{fill:fill&&wide\(\)\}/);
 assert.match(file('mobile/www/pages.js'),/hole\.onclick=\(\)=>watch\.full\(\)/);assert.match(w,/القناة السابقة/);
});
test('the player shows its own sound: the keys of the phone come to the page only over a film, and a volume that is not ours has no key',()=>{
 const m=java('MainActivity'),w=file('mobile/www/watch.js'),t=file('mobile/www/tv.js');
 assert.match(m,/if \(sound\.isVolumeFixed\(\)\) return -1;/);assert.match(m,/loudKeys = !big && ask\.optBoolean\("on"\)/);assert.match(m,/case "ready":\s+loudKeys = false;/);assert.match(m,/\(remote \|\| tv\.on\(\) \|\| loudKeys\)/);
 assert.match(w,/shell\.loudKeys\(here&&!tv&&now==='watch'\)/);assert.match(file('mobile/www/shell.js'),/m\.v>=0\?m\.v:null/);assert.match(file('mobile/www/watch.css'),/\.no-loud \.of-sound\{display:none\}/);
 assert.match(t,/k==='back'&&watch\.loud/);assert.doesNotMatch(w,/gauge|tv-deck|pill fit/);
});
test('the screen of the phone stays lit while any film or channel runs, and may sleep when it is paused',()=>{
 const p=java('Player');assert.match(p,/stage\.setKeepScreenOn\(exo\.getPlayWhenReady\(\) && error\.isEmpty\(\) && \(live \|\| state != ExoPlayer\.STATE_ENDED\)\);/);
 assert.match(p,/void stop\(\) \{[^}]*setKeepScreenOn\(false\)/);assert.match(file('mobile/www/app.js'),/shell\.awake\(true\);fit\(\);go\('room'\)/);
});
test('every reason that a television gives has words on the phone, and the page never tells it the subscription',()=>{
 const w=file('mobile/www/watch.js'),far=w.slice(w.indexOf('FAR={'),w.indexOf('};',w.indexOf('FAR={'))),t=java('Tv');
 for(const why of ['format','away','unasked','noanswer','lost','screen'])assert.match(far,new RegExp('\\b'+why+':'),why);
 assert.match(t,/"tv-code"/);assert.match(java('Relay'),/guest\.equals\(ask\.peer\)/);assert.match(java('TvPage'),/ask\.host\.equals\(at\)/);
});
