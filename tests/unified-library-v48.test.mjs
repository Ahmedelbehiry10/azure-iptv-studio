import test from 'node:test';
import assert from 'node:assert/strict';
import { groupUnifiedResults, sanitizeUnifiedItem } from '../public/shared/unified-library.js';

const entry=(profile,id,name,year='',type='movie')=>({profile,profileName:profile,id,name,year,type,extension:'mp4'});
test('unified library groups matching Arabic titles with same year and preserves alternate sources',()=>{
  const groups=groupUnifiedResults([
    entry('p1','1','الإِمبراطور',2024),entry('p2','8','الامبراطور','2024'),
    entry('p3','9','الامبراطور','2020'),entry('p4','3','مسلسل شهير','2024','series')
  ]);
  assert.equal(groups.length,3);
  assert.equal(groups[0].sources.length,2);
  assert.deepEqual(groups[0].sources.map(s=>s.profile),['p1','p2']);
  assert.equal(groups.some(g=>g.year==='2020'),true);
  assert.equal(groupUnifiedResults([entry('p1','1','Title'),entry('p2','2','Title')],{collapse:false}).length,2);
});
test('unified search projection strips stream URLs, secrets and sensitive poster query values',()=>{
  const item={id:'100',name:'One Film',logo:'https://img.example/poster.jpg?token=secret',url:'https://provider.example/u/pass/movie/100.mp4',streamUrl:'http://secret',container_extension:'mp4'};
  const a=sanitizeUnifiedItem(item,{id:'p1',name:'Subscribed provider',username:'u',password:'pass'},'movie');
  assert.equal(a.logo,'');
  assert.equal(a.url,undefined);assert.equal(a.streamUrl,undefined);
  assert.ok(!JSON.stringify(a).includes('secret'));
  assert.equal(sanitizeUnifiedItem({...item,id:'',name:'Title'}, {id:'p1',name:'a'},'movie'),null);
});
