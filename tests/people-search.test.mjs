import test from 'node:test';
import assert from 'node:assert/strict';
import {samePerson,spellings} from '../public/shared/person-names.js';
import {peopleIndex} from '../desktop/people-index.mjs';
import {searchWorks,readPlan} from '../desktop/smart-search.mjs';

test('one person in two alphabets is one person',()=>{
  for(const [a,b] of [['عادل إمام','Adel Emam'],['عادل إمام','Adel Imam'],['نور الشريف','Nour El-Sherif'],['كريم عبد العزيز','Karim Abdel Aziz'],['منى زكي','Mona Zaki'],['توم هانكس','Tom Hanks'],['روبرت دي نيرو','Robert De Niro'],['دنزل واشنطن','Denzel Washington'],['ليوناردو دي كابريو','Leonardo DiCaprio'],['كيت وينسلت','Kate Winslet'],['يسرا','Yousra'],['عبد الغني النجدي','عبدالغني النجدي'],['بيومي فؤاد','Bayoumi Fouad']]){assert.ok(samePerson(a,b),a+' = '+b);assert.ok(samePerson(b,a),b+' = '+a);}
});
test('people whose names only look alike stay apart',()=>{
  for(const [a,b] of [['محمد سعد','Mahmoud Said'],['محمد سعد','Mohamed Said'],['أحمد السقا','Ahmad Al Saqeya'],['سعيد صالح','Sayed Salah'],['جاكي شان','Jake Shane'],['عادل إمام','عادل أدهم'],['Tom Hanks','Tom Hardy'],['منى','Mona']])assert.ok(!samePerson(a,b),a+' ≠ '+b);
});
test('one spelling leads to the others, and a slip is forgiven only when nobody has the name',()=>{
  const names=['Adel Emam','Adel Imam','عادل إمام','عادل أدهم','Tom Hanks'];
  assert.deepEqual([...spellings('Adel Emam',names)].sort(),['Adel Emam','Adel Imam','عادل إمام'].sort());
  assert.ok(spellings('عادل امامم',names).has('عادل إمام'));assert.equal(spellings('عادل حمودة',names).size,0);
});
test('a person brings every title, from both indexes, and the count follows new titles',async()=>{
  let rows=Array.from({length:130},(_,i)=>({ref:'p|movie|'+i,cast:[i%2?'عادل إمام':'Adel Emam','يسرا'],title:''})),mark=1,at=0;rows.push({ref:'p|series|x',cast:'محمد هنيدي, Someone',title:'The Original Name'});
  const index=peopleIndex({credits:async function*(){yield* rows;},stamp:()=>mark,clock:()=>at,age:10});
  const all=await index.find('عادل امام');assert.equal(all.known,true);assert.equal(all.refs.size,130);
  assert.equal((await index.find('هنيدي')).refs.size,0);const part=await index.find('هنيدي',{part:true});assert.equal(part.known,false);assert.deepEqual([...part.refs.keys()],['p|series|x']);
  assert.deepEqual([...await index.titled('original name')],['p|series|x']);
  const groups=rows.map(r=>{const [profile,type,id]=r.ref.split('|');return {type,name:'N'+id,sources:[{profile,type,id}]};});
  const found=searchWorks(groups,readPlan({people:['عادل إمام']}),{limit:3000,credited:s=>all.refs.get(s.profile+'|'+s.type+'|'+s.id)});assert.equal(found.rows.length,130);assert.equal(found.rows[0].facts.actor.length>0,true);
  rows=[...rows,{ref:'p|movie|new',cast:['عادل إمام'],title:''}];mark=2;at=20;await index.find('عادل إمام');for(let i=0;i<100&&(await index.find('عادل إمام')).refs.size!==131;i++)await new Promise(r=>setTimeout(r,30));assert.equal((await index.find('عادل إمام')).refs.size,131);
});
