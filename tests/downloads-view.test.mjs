import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {downloadsMarkup,downloadRows,episodeOf,leftSeconds,leftText,percentOf,problemText} from '../public/shared/downloads-view.js';
import manager from '../desktop/download-manager.cjs';

const same=x=>x,e=v=>String(v).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const draw=options=>downloadsMarkup({options:{concurrent:2,speed:0,retries:2},label:same,escape:e,icon:n=>'<i '+n+'></i>',...options});
const task=(id,status,more={})=>({id,name:id+'.mp4',status,received:0,total:null,createdAt:1,error:'',speed:0,...more});

test('a season becomes one row, from saved details or from older file names',()=>{
  const tasks=[task('film','queued'),task('b','queued',{name:'Show - S01E02.mp4'}),task('a','completed',{name:'x.mp4',meta:{series:'Show',season:1,episode:1}}),task('c','queued',{name:'Show - S02E01.mp4'})];
  const rows=downloadRows(tasks);
  assert.deepEqual(rows.map(r=>[r.season,r.tasks.map(t=>t.id)]),[[false,['film']],[true,['a','b']],[false,['c']]]);
  assert.deepEqual(episodeOf({name:'Show - S01E02 (2).mkv'}),{series:'Show',season:1,episode:2});
  assert.equal(episodeOf({name:'A film.mp4'}),null);
});
test('progress and time left work with and without a known size',()=>{
  assert.equal(percentOf(task('a','downloading',{received:25,total:100})),25);
  assert.equal(leftSeconds(task('a','downloading',{received:25,total:100,speed:5})),15);
  assert.equal(leftSeconds(task('a','downloading',{received:50,fragmentPercent:50,speed:5})),10);
  assert.equal(leftSeconds(task('a','downloading',{received:1,fragmentPercent:1,speed:5})),0);
  assert.equal(leftText(3900,'en'),'1 hour 5 minutes');
  assert.match(leftText(90,'ar'),/دقيقة و30 ثانية/);
});
test('failures are explained, and unknown ones keep their text',()=>{
  assert.match(problemText('ERROR: HTTP Error 458: '),/رفض الاشتراك الاتصال/);assert.match(problemText('HTTP 403'),/رفض الاشتراك الاتصال/);
  assert.match(problemText('HTTP 503'),/لا يستجيب/);assert.match(problemText('ENOSPC: no space left'),/مساحة/);
  assert.equal(problemText('شيء آخر'),'شيء آخر');
});
test('names and addresses are escaped, and filters choose the rows',()=>{
  const tasks=[task('x','error',{meta:{title:'<img onerror=1>',art:'http://a/"x'},error:'<b>'}),task('y','completed')];
  const html=draw({tasks,image:same});
  assert.doesNotMatch(html,/<img onerror|title="<b>/);assert.match(html,/src="http:\/\/a\/&#34;x"/);
  assert.equal(draw({tasks,filter:'completed'}).match(/<article/g).length,1);
  assert.match(draw({tasks,query:'zzz'}),/dl-none/);
});
test('the queue can be reordered, and details survive a restart without a login in the address',async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'azure-dl-'));
  try{
    const make=()=>{const m=new manager.DownloadManager({storeFile:path.join(dir,'q.json')});m.pump=()=>{};return m;};
    const m=make(),source={profileId:'p',type:'movie',id:'1',ext:'mp4',format:'direct'};
    const ids=['1','2','3','4'].map(n=>m.add({url:'http://127.0.0.1/'+n,name:n+'.mp4',filePath:path.join(dir,n+'.mp4'),source,meta:{title:'T'+n,art:n==='1'?'http://u:p@h/a.png':n==='2'?'http://h/a.png?username=u&password=p':'http://h/a.png'}}).id);
    const names=()=>m.list().map(t=>t.name[0]).join('');
    m.tasks.get(ids[1]).status='downloading';
    m.move([ids[2],ids[3]],ids[0]);assert.equal(names(),'3241');
    m.move([ids[2]]);assert.equal(names(),'4213');
    m.move([ids[1]],ids[3]);assert.equal(names(),'4213','a running download stays where it is');
    await m.flush();assert.doesNotMatch(await readFile(path.join(dir,'q.json'),'utf8'),/u:p@|password/);
    const again=make();await again.initialize();
    assert.deepEqual(again.list().map(t=>[t.meta.title,t.meta.art]),[['T4','http://h/a.png'],['T2',''],['T1',''],['T3','http://h/a.png']]);
  }finally{await rm(dir,{recursive:true,force:true});}
});
