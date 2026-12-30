import {test,after} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {cairo,nextOf,readFilgoal,readYallakora,readEspn,leaguesOfFilgoal,stateOf} from '../desktop/sports-sources.mjs';import {leagueOf,stageOf} from '../desktop/sports-leagues.mjs';import {NATIONS} from '../desktop/national-teams.mjs';import {joinMatches,alike,team,nationOf} from '../desktop/sports-join.mjs';import {sportsBoard,freshFor} from '../desktop/sports-board.mjs';import {byDay,monthGrid,dayKey} from '../public/shared/sports-view.js';
const HOUR=36e5,DAY=864e5;
// The pauses of the board do not hold the process open, so the tests do.
const alive=setInterval(()=>{},1000);after(()=>clearInterval(alive));
const fgRow=(id,h,a,when,{channel='',said='لم تبدأ'}={})=>`<div class="cin_cntnr"><a href="/matches/${id}/x"><div class="c-i-next"><div class="f"><img src="//img.example/${id}.png"><strong>${h}</strong><b></b></div><div class="m"><span class="status">${said}</span></div><div class="s"><strong>${a}</strong><b></b><img src="//img.example/a.png"></div></div><div class="match-aux">${channel?`<span><svg><use xlink:href="#fb_screen"></use></svg> ${channel}</span>`:''}<span><svg><use xlink:href="#fb_calendar"></use></svg>${when}</span></div></a></div>`;
const fgPage=(blocks,live=[])=>`<select id="dd-champions"><option value="0">x</option><option value="1">الدوري المصري</option></select><script>window.sportsEngineData.todayMatches = ${JSON.stringify(live)};
</script><div id="match-list-viewer">${blocks.map(([n,rows])=>`<div class="mc-block"><h6 style=""><span>${n}</span> <a href="/championships/1/x"></a></h6>${rows.join('')}</div>`).join('')}</div>`;
const ykPage=blocks=>blocks.map(([n,rows])=>`<div class="1 matchCard matchesList"><h2>${n}</h2>${rows.map(([id,h,a,time,ch='',said=''])=>`<div liveScoreMatchId="${id}" class="item liItem">${ch?`<div class="channel icon-channel">${ch}</div>`:''}<div class="matchStatus"><span>${said}</span></div><p>${h}</p><span class="score">-</span><span class="time">${time}</span><span class="score">-</span><p>${a}</p></div>`).join('')}</div>`).join('');
const esEvent=(id,h,a,date,state='pre',score=['0','0'],clock='')=>({id,name:h+' v '+a,date,competitions:[{date,status:{displayClock:clock,type:{state,name:'S'}},competitors:[{homeAway:'home',score:score[0],team:{displayName:h,logo:'https://img.example/e.png'}},{homeAway:'away',score:score[1],team:{displayName:a}}]}]});
test('the hour of Cairo is read with its summer time',()=>{assert.equal(new Date(cairo(2026,12,24,20,0)).toISOString(),'2026-12-24T18:00:00.000Z');assert.equal(new Date(cairo(2026,7,1,20,0)).toISOString(),'2026-07-01T17:00:00.000Z');});
test('the words of a page become a state',()=>{for(const [w,s] of [['لم تبدأ','soon'],['بعد قليل','soon'],['انتهت','over'],['مؤجل','off'],['تأجيل','off'],['تأجلت','off'],['ألغيت','off'],['استراحة','live'],['الشوط الثاني','live']])assert.equal(stateOf(w),s,w);});
test('the first page gives the channel, the crest and the running minute',()=>{
  const rows=readFilgoal(fgPage([['الدوري المصري',[fgRow(7,'الأهلي','الزمالك','24-12-2026 - 20:00',{channel:'On Sport MAX'})]],['الدوري الإماراتي',[fgRow(8,'العين','الوصل','24-12-2026 - 18:00')]]],[{Id:8,HomeScore:2,AwayScore:1,CurrentMatchStatus:{MatchStatusName:'الشوط الثاني',IsCounterEnabled:true,TimeElapsedBeforeStatus:45,TimeElapsed:{Minutes:7}}}]));
  assert.equal(rows.length,2);assert.deepEqual([rows[0].league,rows[0].home.name,rows[0].away.name,rows[0].channels,rows[0].state],['الدوري المصري','الأهلي','الزمالك',['On Sport MAX'],'soon']);assert.equal(rows[0].home.logo,'https://img.example/7.png');
  assert.deepEqual([rows[1].state,rows[1].minute,rows[1].score],['live',52,[2,1]]);assert.deepEqual(leaguesOfFilgoal(fgPage([])),['x','الدوري المصري']);assert.deepEqual(readFilgoal('<html>changed</html>'),[]);
});
test('a competition is found by its name, and an unknown one still gets its place',()=>{
  assert.equal(leagueOf('الدوري السعودي للمحترفين').id,'ksa1');assert.equal(leagueOf('الدوري الإنجليزي | الدرجة الأولى').id,'eng2');assert.equal(leagueOf('دوري أبطال إفريقيا - دور المجموعات').id,'cafcl');
  const women=leagueOf('الدوري المصري | سيدات');assert.deepEqual([women.group,women.country],['arab','مصر']);assert.notEqual(women.id,'egy1');assert.equal(leagueOf('الدوري المجري').group,'other');assert.equal(leagueOf('كأس مصر | كرة سلة').sport,'basketball');
});
test('one match out of three pages: Arabic names, the channel of the second, the hour that two agree on',()=>{
  const day=Date.UTC(2027,0,9),fg=readFilgoal(fgPage([['دوري أبطال إفريقيا',[fgRow(1,'يانج أفريكانز','الزمالك','09-01-2027 - 18:00'),fgRow(2,'هوريا','المغرب الفاسي','09-01-2027 - 18:00')]]]));
  const yk=readYallakora(ykPage([['دوري أبطال أفريقيا',[[11,'يانج افريكانز','الزمالك','15:00','بي إن سبورت 1'],[12,'حوريا كوناكري','المغرب الفاسي','18:00']]]]),'2027-01-09');
  const es=readEspn({events:[esEvent('5','Young Africans','Zamalek','2027-01-09T13:00Z')]}).map(r=>({...r,leagueId:'cafcl'})),{matches}=joinMatches({fg,yk,es,now:day-10*DAY});
  assert.equal(matches.length,2);const m=matches.find(x=>x.id==='fg1');assert.deepEqual([m.home.name,m.home.en,m.channels,new Date(m.start).toISOString(),m.unsure],['يانج أفريكانز','Young Africans',['بي إن سبورت 1'],'2027-01-09T13:00:00.000Z',undefined]);
});
test('names are learned from the only match of its hour, and a wrong live word is not believed',()=>{
  const at='2027-01-09T15:00Z',fg=[{id:'fg1',league:'الدوري الهولندي',start:Date.parse(at),home:{name:'تفينتي'},away:{name:'أوتريخت'},state:'soon',said:'',score:[null,null],channels:[]}],es=readEspn({events:[esEvent('9','FC Twente','FC Utrecht',at)]}).map(r=>({...r,leagueId:'ned1'})),r=joinMatches({fg,es,now:Date.parse(at)-DAY});
  assert.equal(r.matches.length,1);assert.equal(r.known[team('FC Twente')],'تفينتي');assert.equal(joinMatches({fg:[{...fg[0],state:'live',said:'كلمة جديدة'}],now:Date.parse(at)-DAY}).matches[0].state,'soon');
  const later=joinMatches({es:readEspn({events:[esEvent('10','FC Utrecht','FC Twente','2027-01-20T15:00Z')]}).map(x=>({...x,leagueId:'ned1'})),known:r.known,now:Date.parse(at)});assert.equal(later.matches[0].home.name,'أوتريخت');assert.ok(alike('abcd','abcx')<1);
});
test('the board keeps its pages, renews by age, and shows only what is followed',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'sports-'));let now=Date.UTC(2026,11,24,12),score=0;const asked=[];
  const fetchImpl=async(url,o)=>{asked.push(url);assert.equal(o.headers['user-agent'],'InfinityStudio');
    if(url.includes('espn'))return {ok:true,json:async()=>({events:[]})};if(url.includes('yallakora'))return {ok:true,text:async()=>''};
    const d=new URL(url).searchParams.get('date'),[y,m,dd]=d.split('-'),live=now>=Date.UTC(2026,11,24,18)&&d==='2026-12-24';
    return {ok:true,text:async()=>fgPage(d<='2026-12-25'&&d>='2026-12-24'?[['الدوري المصري',[fgRow(d==='2026-12-24'?1:2,'الأهلي','زد',`${dd}-${m}-${y} - 20:00`)]],['الدوري البحريني',[fgRow(3,'الرفاع','المحرق',`${dd}-${m}-${y} - 19:00`)]]]:[],live?[{Id:1,HomeScore:score,AwayScore:0,CurrentMatchStatus:{MatchStatusName:'الشوط الأول',IsCounterEnabled:true,TimeElapsedBeforeStatus:0,TimeElapsed:{Minutes:10}}}]:[])};};
  const b=sportsBoard({dir,fetchImpl,clock:()=>now,pause:0});assert.equal(await b.wanted(),false);await b.renew();const first=asked.length;await b.renew();assert.equal(asked.length,first,'nothing is asked twice while it is fresh');
  const menu=await b.menu();assert.deepEqual(menu.leagues.filter(l=>l.count).map(l=>[l.id,l.count]),[['egy1',2],['bhr1',2]]);assert.equal((await b.matches()).matches.length,0);
  await b.choose({leagues:['egy1','egy1',5],teams:'x'});assert.deepEqual((await b.menu()).mine,{leagues:['egy1'],teams:[],fixes:{},picked:true});assert.equal((await b.matches()).matches.length,2);assert.equal((await b.matches({everything:true})).matches.length,4);assert.ok((await b.menu()).teams.some(t=>t.name==='المحرق'));await b.choose({teams:['المحرق']});assert.equal((await b.matches()).matches.length,4);await b.choose({teams:[]});
  now=Date.UTC(2026,11,24,18,10);score=1;let live=await b.live();assert.equal(live.hot,true);assert.deepEqual(live.matches.find(m=>m.id==='fg1').score,[1,0]);assert.equal(live.matches.find(m=>m.id==='fg1').minute,10);
  const n=asked.length;await b.live();assert.equal(asked.length,n,'the live page is not asked again within the minute');now+=50e3;score=2;live=await b.live();assert.deepEqual(live.matches.find(m=>m.id==='fg1').score,[2,0]);
  await b.flush();const again=sportsBoard({dir,fetchImpl:async()=>{throw Error('offline');},clock:()=>now,pause:0});assert.equal((await again.matches()).matches.length,2,'the list opens without a connection');await again.renew();const m=await again.menu();assert.match(m.trouble,/offline/);assert.equal(m.leagues.filter(l=>l.count).length,2);
  assert.ok(!(await readFile(join(dir,'sports-v1.json'),'utf8')).includes('interests'));await rm(dir,{recursive:true,force:true});
});
test('national teams, the qualifying rounds of every part of the world, and the youth and women beside them',()=>{
  for(const [n,id] of [['تصفيات كأس العالم - إفريقيا','wcqcaf'],['تصفيات كأس العالم-أفريقيا','wcqcaf'],['تصفيات كأس العالم 2026 - أوروبا','wcquefa'],['تصفيات كأس العالم 2030 - آسيا','wcqafc'],['ملحق أوروبا لكأس العالم 2026','wcquefa'],['تصفيات كأس الأمم الإفريقية 2027','afconq'],['تصفيات كأس الأمم الإفريقية 2029','afconq'],['خليجي 27','gulf'],['خليجي 31','gulf'],['مباريات ودية - منتخبات','friendly'],['مباريات ودية - أندية','clubfriendly'],['كأس العالم | تحت 17','u17wc'],['كأس العالم للشباب | تحت 20','u20wc'],['كأس العالم','wc'],['دوري الأمم الأوروبية - المستوى الأول','unl'],['المباراة الفاصلة للصعود لدوري المحترفين','egypo']])assert.equal(leagueOf(n).id,id,n);
  assert.notEqual(leagueOf('كأس مصر - سيدات').id,'egycup');const ucl=leagueOf('دوري أبطال أوروبا');assert.deepEqual([[2026,7,19],[2026,8,16],[2027,4,30]].map(d=>stageOf(ucl,Date.UTC(...d,18)).id),['uclq','ucl','ucl']);
  assert.deepEqual(['Ivory Coast','ساحل العاج','كوت ديفوار'].map(n=>nationOf(n)?.name),Array(3).fill('كوت ديفوار'));assert.equal(nationOf('مصر | تحت 20'),null);assert.equal(nationOf('مصر (ب)'),null);assert.ok(NATIONS.length>205&&new Set(NATIONS.map(n=>n.name)).size===NATIONS.length);
  assert.equal(nextOf({leagues:[{calendar:[{entries:[{startDate:'2027-04-01T07:00Z'},{startDate:'2027-06-12T07:00Z'}]}]}]},Date.UTC(2027,0,1)),Date.UTC(2027,5,12,7));
});
test('a national team is followed apart from the club of its name, and older choices move with it',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'sports-')),now=Date.UTC(2026,11,24,12);await writeFile(join(dir,'sports-interests-v1.json'),JSON.stringify({leagues:['ucl','x-كاس-العالم-تحت-17'],teams:['مصر~عالمية','الأهلي~مصر'],fixes:{},picked:true}));
  const b=sportsBoard({dir,clock:()=>now,pause:0,fetchImpl:async url=>{if(url.includes('espn'))return {ok:true,json:async()=>({events:[]})};if(url.includes('yallakora'))return {ok:true,text:async()=>''};const d=new URL(url).searchParams.get('date');
    return {ok:true,text:async()=>fgPage(d==='2026-12-25'?[['الدوري الكويتي',[fgRow(1,'الكويت','القادسية','25-12-2026 - 18:00')]],['مباريات ودية دولية',[fgRow(2,'الكويت','عمان','25-12-2026 - 20:00'),fgRow(3,'مصر','غانا','25-12-2026 - 20:00')]],['كأس العالم تحت 17',[fgRow(4,'مصر','اليابان','25-12-2026 - 21:00')]]]:[],[])};}});
  await b.renew();const menu=await b.menu(),own=async()=>(await b.matches()).matches.filter(m=>m.fav).map(m=>m.id);assert.deepEqual(menu.mine,{leagues:['ucl','u17wc','uclq'],teams:['مصر~منتخب','الأهلي~مصر'],fixes:{},picked:true});assert.deepEqual(await own(),['fg3']);
  assert.ok(['wc','wcqcaf','afconq','uclq','cafclq'].every(id=>menu.leagues.some(l=>l.id===id)));assert.ok(menu.teams.some(t=>t.id==='البرازيل~منتخب'&&t.zone==='america'));
  await b.choose({teams:['الكويت~منتخب']});assert.deepEqual(await own(),['fg2']);await b.choose({teams:['الكويت~الكويت']});assert.deepEqual(await own(),['fg1']);await b.flush();await rm(dir,{recursive:true,force:true});
});
test('today is asked for more often than next month',()=>{assert.ok(freshFor(0,true)<freshFor(0)&&freshFor(0)<freshFor(2)&&freshFor(2)<freshFor(7)&&freshFor(7)<freshFor(30));});
test('the month starts on the first day of the week and marks the days that have matches',()=>{
  const now=new Date(2026,11,24,15).getTime(),cells=monthGrid(now,[{start:now+DAY},{start:now+DAY+HOUR}],6);assert.equal(new Date(cells[0].at).getDay(),6);assert.equal(cells.length%7,0);assert.equal(cells.find(c=>c.today).key,'2026-12-24');assert.equal(cells.find(c=>c.key==='2026-12-25').matches.length,2);assert.equal(new Set(cells.map(c=>c.key)).size,cells.length);
  assert.deepEqual(byDay([{start:now+DAY},{start:now}]).map(d=>d[0]),[dayKey(now),dayKey(now+DAY)]);
});
test('clubs of one name in two lands are two choices; an older choice without a land means both',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'sports-')),now=Date.UTC(2026,11,24,12),b=sportsBoard({dir,clock:()=>now,pause:0,fetchImpl:async url=>{
    if(url.includes('espn'))return {ok:true,json:async()=>({events:[]})};if(url.includes('yallakora'))return {ok:true,text:async()=>''};const d=new URL(url).searchParams.get('date');
    // The crest carries the number of its row.
    return {ok:true,text:async()=>fgPage(d==='2026-12-25'?[['الدوري المصري',[fgRow(1,'الأهلي','زد','25-12-2026 - 20:00')]],['الدوري السعودي للمحترفين',[fgRow(2,'الأهلي','الفتح','25-12-2026 - 20:00')]]]:[],[])};}});
  await b.renew();const own=async()=>(await b.matches()).matches.map(m=>m.league),ids=(await b.menu()).teams.filter(t=>t.name==='الأهلي').map(t=>t.id).sort();assert.deepEqual(ids,['الأهلي~السعودية','الأهلي~مصر']);
  await b.choose({teams:['الأهلي~مصر']});assert.deepEqual(await own(),['egy1']);assert.equal((await b.matches()).matches[0].fav,true);
  await b.choose({teams:['الأهلي']});assert.equal((await own()).length,2);assert.deepEqual((await b.menu()).mine.teams.sort(),ids);await b.flush();await rm(dir,{recursive:true,force:true});
});
