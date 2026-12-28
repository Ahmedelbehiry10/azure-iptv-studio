import test from 'node:test';import assert from 'node:assert/strict';import {linkOf,pack,unpack} from '../public/shared/share-link.js';
test('a shared link names the work and nothing of the subscription',()=>{
 const what={type:'series',name:'حكاية شارع',year:2023,season:2,episode:5,url:'http://provider.example/user/secret/5.mkv',id:'5',profile:'p'};
 for(const link of [linkOf(what,'https://party.example.workers.dev'),linkOf(what,'')]){assert.doesNotMatch(link+atob(pack(what).replaceAll('-','+').replaceAll('_','/')),/provider|secret|mkv/);assert.deepEqual(unpack('شوف ده\n'+(link.startsWith('https')?link:decodeURIComponent(link))),{type:'series',name:'حكاية شارع',year:2023,season:2,episode:5});}
 assert.match(linkOf(what,'https://party.example.workers.dev'),/^https:\/\/party\.example\.workers\.dev\/w#[\w-]+$/);assert.match(linkOf(what,'javascript:alert(1)'),/^infinity-studio:/);
});
test('what is not a link of a work is left alone',()=>{
 for(const x of ['','https://party.example/#'+'a'.repeat(64),'?w=!!!!','https://a.b/w#AAAAAAAAAAAA',null])assert.equal(unpack(x),null);
 assert.deepEqual(unpack('/w#'+btoa(JSON.stringify([1,'m','X',99999,-1,'5']))),{type:'movie',name:'X',year:0,season:0,episode:0});
});
test('a link of a work is taken by the Windows app, and by nothing that only looks like one',async()=>{
 const {default:task}=await import('../desktop/match-task.cjs'),link=linkOf({type:'movie',name:'ليل المدينة',year:2025},'');
 assert.equal(task.linkIn(['app.exe','--flag',link]),link);assert.equal(task.linkIn(['app.exe','https://a.b/w#x','infinity-studio-x://open']),'');assert.ok(task.mine(link));
 assert.equal(unpack(new URL(link).searchParams.get('link')).name,'ليل المدينة');
});
test('the page of a link offers the app and hides the way in where there is none',async()=>{
 const {readFileSync}=await import('node:fs'),page=readFileSync(new URL('../cloud/watch.html',import.meta.url),'utf8'),code=readFileSync(new URL('../cloud/watch.js',import.meta.url),'utf8');
 for(const [agent,where] of [['Android 15','/releases/download/tv/Infinity_Phone.apk'],['Windows NT 10.0','/releases'],['iPhone','']]){
  const made={},el=id=>made[id]??={textContent:'',hidden:false,href:''},location={hash:'#'+pack({type:'movie',name:'ليل المدينة',year:2025}),href:''};
  for(const id of ['open','get','why','what'])assert.match(page,new RegExp(`id="${id}"`));
  new Function('document','location','navigator','setTimeout',code)({querySelector:el},location,{userAgent:agent},f=>f());
  assert.equal(made.h1.textContent,'ليل المدينة');assert.ok(where?made['#get'].href.endsWith(where):made['#open'].hidden&&made['#get'].hidden);assert.equal(location.href.startsWith('infinity-studio:'),agent.startsWith('Android'));
 }
});
