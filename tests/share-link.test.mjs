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
