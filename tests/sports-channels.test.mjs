import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {readChannel,sortChannels,firstChoice,channelsFor,usualBrands,channelTitle,nameHas} from '../public/shared/sports-channels.js';import {sportsBoard} from '../desktop/sports-board.mjs';
const key=n=>readChannel(n)?.key??null,list=(names,profile='p',categories=[])=>({profile,categories,items:names.map((n,i)=>typeof n==='string'?{id:String(i+1),name:n}:n)});
test('the names of a page and of a subscription come down to one key',()=>{
  for(const [n,k] of [['بى ان سبورت 3 HD','bein:3'],['BEIN SPORT 3 H265 FHD 4M','bein:3'],['BEIN SPORT 3 PURE 4/8M','bein:3'],['AR: beIN SPORTS 3 HD','bein:3'],['BEIN SPORT 1 MINI 512K','bein:1'],['beIN SPORT AFC 2 HD','bein:afc2'],['بي إن ماكس 2','bein:max2'],['ON  SPORT  MAX FHD H265','on:max'],['ON Sport PLUS','on:plus'],['On Sport','on:'],['أون تايم سبورت 2','on:2'],['أبوظبي الرياضية - HD1','ad:1'],['AD Sport 1 HD','ad:1'],['AD Sports 1 Asia HD','ad:asia1'],['Al Kass Two HD','kass:2'],['الكأس 2','kass:2'],['Libya Sports  2HD','libya:2'],['STARZPLAY 1 FHD','starz:1'],['ثمانية 1','thmanyah:1']])assert.equal(key(n),k,n);
  for(const n of ['Bein Movies HD1','beIN SERIES 1 4K','Starz.Comedy','شاهد أفلام','News One','','TRT.Sport','Shahid Aflam 1 HD'])assert.equal(key(n),null,n);
  assert.equal(channelTitle(readChannel('BEIN SPORT AFC 2 HD')),'beIN SPORTS AFC 2');
});
test('one channel gathers its qualities, without the namesakes of other countries',()=>{
  const own=sortChannels([list(['BEIN SPORT 1 SD 2M','BEIN SPORT 1 HQ 4M','BEIN SPORT 1 H265 POWER 8M','Beinsport1','BeinSport.Max4',{id:'9',name:'beIN SPORTS 1 HD',categoryId:'tr'}],'p',[{id:'tr',name:'TR | SPOR'}])]);
  assert.deepEqual([...own.keys()],['bein:1']);assert.deepEqual(own.get('bein:1').options.map(o=>o.quality),['H265 POWER 8M','HQ 4M','SD 2M']);
  const {options}=own.get('bein:1');assert.equal(firstChoice(options).quality,'HQ 4M');assert.equal(firstChoice(options,'SD 2M').quality,'SD 2M');assert.equal(firstChoice([]),null);
});
test('an announced channel is played at once; a bare brand or a guess asks which number',()=>{
  const own=sortChannels([list(['BEIN SPORT 1 HD','BEIN SPORT 2 HD','BEIN SPORTS','ON SPORT HD','ON SPORT MAX HD'])]),m=(o)=>({id:'fg1',league:'eng1',channels:[],...o});
  let [c]=channelsFor(m({channels:['On Sport MAX']}),own);assert.deepEqual([c.sure,c.group.key,c.choices.length],[true,'on:max',0]);
  [c]=channelsFor(m({channels:['بي إن سبورت']}),own);assert.equal(c.group,null);assert.deepEqual(c.choices.map(g=>g.key).slice(0,2),['bein:1','bein:2']);
  [c]=channelsFor(m({}),own);assert.equal(c.sure,false);assert.equal(c.group,null);assert.ok(c.choices.length>=2);
  [c]=channelsFor(m({channels:['ثمانية 1']}),own);assert.deepEqual([c.sure,c.group,c.choices],[true,null,[]]);
  assert.deepEqual(channelsFor(m({league:'irq1'}),own),[]);assert.equal(channelsFor(m({channels:['بي إن سبورت 1','بي إن سبورت 2']}),own).length,2);
});
test('what the person chose wins, and what was announced before wins over the table',()=>{
  const own=sortChannels([list(['BEIN SPORT 1 HD','BEIN SPORT 2 HD'])]),match={id:'fg1',league:'eng1',channels:['بي إن سبورت 1']};
  let [c]=channelsFor(match,own,{fixes:{'tv:bein:1':{profile:'p',id:'2',name:'BEIN SPORT 2 HD'}}});assert.equal(c.fixed,true);assert.equal(c.group.options[0].item.id,'2');
  const odd={id:'77',name:'My Channel'};[c]=channelsFor({...match,channels:[]},own,{fixes:{'m:fg1':{profile:'p',id:'77',name:'My Channel'}},find:f=>f.id==='77'?odd:null});assert.equal(c.group.options[0].item,odd);
  [c]=channelsFor(match,own,{fixes:{'tv:bein:1':{profile:'gone',id:'2',name:'x'}}});assert.equal(c.fixed,undefined);assert.equal(c.group.key,'bein:1');
  const bare={...match,channels:['بي إن سبورت']};[c]=channelsFor(bare,own);assert.equal(c.fix,'m:fg1');
  [c]=channelsFor(bare,own,{fixes:{'m:fg1':{profile:'p',id:'2',name:'BEIN SPORT 2 HD'}}});assert.equal(c.group.options[0].item.id,'2');[c]=channelsFor({...bare,id:'fg2'},own,{fixes:{'m:fg1':{profile:'p',id:'2',name:'BEIN SPORT 2 HD'}}});assert.equal(c.fixed,undefined);
  assert.deepEqual(usualBrands('eng1'),['bein']);assert.deepEqual(usualBrands('eng1',{eng1:{starz:1,on:4}}),['on','starz']);assert.deepEqual(usualBrands('uae1',{uae1:{dubai:1}}),['dubai','ad','sharjah','starz']);assert.deepEqual(usualBrands('x-new'),[]);
});
test('the names of any provider are understood, not those of one',()=>{
  const names=`|AR| beIN SPORTS 1 ᶠᴴᴰ=bein:1;AR: BEIN SPORTS HD3=bein:3;★ QA: beIN 3 4K=bein:3;[AR] BeIN Sports 2 HEVC=bein:2;AR | beIN SPORT 1 FULL HD=bein:1;BEIN1=bein:1;BEINSPORTS1HD=bein:1;beIN.Sports.1.HD=bein:1;AR - beIN Max 1 HD=bein:max1;VIP | BEIN SPORTS MAX 2=bein:max2;beIN Sports Premium 1=bein:premium1;beIN SPORTS XTRA 1=bein:xtra1;beIN SPORTS ENGLISH 2=bein:en2;بي ان سبورت ١=bein:1;AR-BEIN SPORTS 5 1080p=bein:5;beIN Sports 1 Arabic=bein:1;TR: beIN SPORTS 1=-;FR| BEIN SPORTS 1=-;beIN SPORTS 1 TR=-;BEIN SPORTS 2 FRANCE=-;US: beIN SPORTS=-;AU| beIN SPORTS 1=-;beIN MOVIES 1=-;beIN DRAMA=-;beIN Junior=-;EG| ON TIME SPORTS 1 HD=on:1;ONTIME SPORTS 2=on:2;ON SPORT+=on:plus;ON TIME SPORTS MAX=on:max;AR: ON E=-;KSA | SSC 1 HD=ssc:1;SA: SSC EXTRA 2=ssc:xtra2;SSC SPORTS 5 4K=ssc:5;KSA SPORTS 2=ksa:2;SAUDI SPORTS 1=ksa:1;AR: THMANYAH 1=thmanyah:1;Thamania 2 FHD=thmanyah:2;UAE: ABU DHABI SPORTS 1 HD=ad:1;AD SPORTS PREMIUM 1=ad:premium1;UAE| DUBAI SPORTS 2=dubai:2;DUBAI RACING=-;QA| ALKASS ONE=kass:1;AL KASS 5 HD=kass:5;KTV SPORT=kuwait:;KUWAIT TV SPORTS=kuwait:;IQ: IRAQIA SPORTS=iraq:;ARRYADIA HD=arryadia:;MA| Arriyadia TNT=arryadia:;STARZPLAY SPORTS 1=starz:1;Bahrain Sports 2=bahrain:2;Online News=-;Beinteractive=-;ONE SPORT=-;Kassel TV=-`;
  for(const row of names.split(';')){const i=row.lastIndexOf('='),n=row.slice(0,i),k=row.slice(i+1);assert.equal(key(n)??'-',k,n);}
  // An M3U list gives the group's title instead of a category number.
  const own=sortChannels([{profile:'m',categories:[],items:[{id:'a',name:'beIN SPORTS 1',category:'TURKEY SPORTS',categoryId:'TURKEY SPORTS'},{id:'b',name:'beIN SPORTS 1 FHD',category:'AR | BEIN SPORTS',categoryId:'AR | BEIN SPORTS'}]},list(['BEINSPORTS1HD','BEINSPORTSMAX1'],'g')]);
  assert.deepEqual(own.get('bein:1').options.map(o=>o.item.id),['b','1']);assert.ok(own.get('bein:max1'));
  // A channel without a rule of its own is found by its name; the first of a family may stand without its number.
  const more=sortChannels([list(['TN| Al Wataniya 1 HD','AR: ON TIME SPORTS'])]),at=n=>channelsFor({id:'x',league:'egy1',channels:[n]},more)[0].group?.options[0].item.id;assert.equal(at('Al Wataniya 1'),'1');assert.equal(at('On Sport 1'),'2');assert.equal(at('Al Wataniya 2'),undefined);
});
test('4K is a size and not a rate',()=>{const own=sortChannels([list(['beIN SPORTS 1 SD','beIN SPORTS 1 HD','beIN SPORTS 1 4K','beIN SPORTS 1 FHD'])]);assert.deepEqual(own.get('bein:1').options.map(o=>o.quality),['4K','FHD','HD','SD']);});
test('searching by hand takes a number as a whole',()=>{assert.ok(nameHas('BEIN SPORT 1 MINI 512K','bein 1'));assert.ok(!nameHas('BEIN SPORT 2 MINI 512K','bein 1'));assert.ok(nameHas('Beinsport1','bein 1'));assert.ok(!nameHas('x',' '));});
test('the choice is kept with the interests, and a bad one is refused',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'sports-fix-')),b=()=>sportsBoard({dir,fetchImpl:async()=>{throw Error('offline');}}),one=b();
  await one.choose({leagues:['egy1']});await one.fix({key:'tv:on:max',channel:{profile:'p',id:5,name:'ON MAX'}});await one.choose({leagues:['egy1','eng1']});
  assert.deepEqual((await b().matches()).fixes,{'tv:on:max':{profile:'p',id:'5',name:'ON MAX'}});
  await assert.rejects(one.fix({key:'__proto__',channel:null}));await assert.rejects(one.fix({key:'tv:x',channel:{profile:'p',id:'http://host/user/pass/1',name:'x'}}));
  await one.fix({key:'tv:on:max',channel:null});assert.deepEqual((await b().matches()).fixes,{});await rm(dir,{recursive:true,force:true});
});
