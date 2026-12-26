import test from 'node:test';import assert from 'node:assert/strict';
import {findTable,tableRequest,tableText,treeText} from '../public/shared/sports-ask.js';import {nearRows} from '../public/shared/sports-match.js';import {readStep,callStep,spokenTools,VIEWS} from '../desktop/assistant-chat.mjs';
const leagues=[['egy1','الدوري المصري','Egyptian Premier League'],['egypro','دوري المحترفين المصري','Egyptian Second Division'],['egycup','كأس مصر','Egypt Cup'],['egycap','كأس عاصمة مصر','Capital Cup'],['eng1','الدوري الإنجليزي','English Premier League'],['ucl','دوري أبطال أوروبا','UEFA Champions League'],['cafcl','دوري أبطال أفريقيا','CAF Champions League']].map(([id,name,en])=>({id,name,en}));
const t=(name,en='')=>({id:name,name,en}),teams={egy1:[t('الأهلي'),t('الزمالك'),t('المصري'),t('بيراميدز')],egycup:[t('الأهلي'),t('الزمالك')],eng1:[t('ليفربول','Liverpool'),t('مانشستر سيتي','Manchester City'),t('مانشستر يونايتد','Manchester United')],ucl:[t('ليفربول','Liverpool')],cafcl:[t('الأهلي')]},matches=[{league:'ucl',home:t('ليفربول','Liverpool'),away:t('x')},{league:'eng1',home:t('ليفربول','Liverpool'),away:t('مانشستر سيتي','Manchester City')},{league:'egy1',home:t('الأهلي'),away:t('المصري')}];
const ask=(q,o={})=>findTable(q,{leagues,matches,mine:['egy1','eng1','ucl'],rowsOf:async id=>teams[id]||[],...o}).then(r=>[r.id,r.team]);
test('the words lead to the competition and the team that were meant',async()=>{
  for(const [q,id,team] of [['وريني ترتيب الدوري المصري','egy1',''],['ترتيب الأهلي في الدوري المصري','egy1','الأهلي'],['مخطط كأس مصر','egycup',''],['مركز ليفربول','eng1','ليفربول'],['ليفربول في دوري أبطال أوروبا','ucl','ليفربول'],['ترتيب المصري','egy1','المصري'],['مانشستر سيتي في الدوري','eng1','مانشستر سيتي'],['English Premier League table','eng1',''],['الأهلي دوري أبطال أفريقيا','cafcl','الأهلي'],['دوري المحترفين المصري','egypro',''],['مخطط أبطال أوروبا','ucl',''],['الإنجليزي','eng1','']])assert.deepEqual(await ask(q),[id,team],q);
  assert.deepEqual(await ask('',{shown:'ucl'}),['ucl','']);assert.deepEqual(await ask(''),['egy1','']);assert.deepEqual(await ask('الجدول بتاع الزمالك',{shown:'egycup'}),['egycup','الزمالك']);assert.deepEqual(await ask('ترتيب فريق مش موجود'),['','']);assert.deepEqual(await ask('مخطط الأهلي',{mine:['egy1','egycup'],fits:id=>id==='egycup'}),['egycup','الأهلي']);
});
test('a plain request about a table is known without a model, and others are left alone',()=>{
  assert.equal(tableRequest('وريني ترتيب الدوري الإسباني').view,'table');assert.equal(tableRequest('افتح مخطط كأس مصر').view,'tree');for(const q of ['ماتشات بكرة','عاوز فيلم','جدول الماتشات','رتب القايمة'])assert.equal(tableRequest(q),null,q);
});
test('the assistant has the tool in both ways of talking',()=>{
  assert.deepEqual([readStep({do:{tool:'standings',view:'tree',text:'كأس مصر',by:'goals',ref:2}})].map(s=>[s.tool,s.view,s.text,s.by,s.ref])[0],['standings','tree','كأس مصر','goals',2]);
  const s=callStep('standings',{view:'nonsense',by:'x'});assert.deepEqual([s.view,s.by],['read','place']);assert.deepEqual(spokenTools[0].functionDeclarations.find(f=>f.name==='standings').parameters.properties.view.enum,VIEWS);
});
test('tables and trees are told in short lines, a team with its neighbours only',()=>{
  const who=x=>x.name,rows=Array.from({length:18},(_,i)=>({name:'ف'+(i+1),place:i+1,points:40-i,played:15,won:9,drawn:3,lost:3,goals:20+i,against:10})),[g]=tableText([{name:'',rows}],{who,team:'ف9'});
  assert.deepEqual(g.rows.map(r=>r.split(':')[0]),['1. ف1','7. ف7','8. ف8','9. ف9','10. ف10','11. ف11']);assert.match(tableText([{name:'',rows}],{who,by:'goals'})[0].rows[0],/^18\. ف18/);
  assert.deepEqual(nearRows(rows,[rows[1],rows[11]]).map(r=>r?.place??'-'),[1,2,3,'-',11,12,13]);
  const tie={teams:[{id:'1',name:'أ'},{id:'2',name:'ب'}],legs:[{start:0,state:'over',score:[2,1]}],winner:0},open={teams:[{id:'',name:''},{id:'3',name:'ج'}],legs:[{start:0,state:'soon',score:[null,null]}],winner:null},r=treeText([{slug:'semifinals',ties:[tie]},{slug:'final',ties:[open]}],{who});
  assert.equal(r[0].round,'final');assert.match(r[1].ties[0],/^أ - ب: 2-1, أ went through$/);assert.equal(treeText([{slug:'semifinals',ties:[tie]},{slug:'final',ties:[open]}],{who,team:'ب'}).length,1);
});
