import test from 'node:test';
import assert from 'node:assert/strict';
import {browseWorks,clearUnified} from '../desktop/unified-catalog.mjs';
import {tagsFor} from '../public/shared/collections.js';
test('tags use genre in either language and real ratings',()=>{
 assert.deepEqual(tagsFor({genre:'أكشن، كوميديا',rating:8},'movie').sort(),['action','comedy','top']);
 assert.deepEqual(tagsFor({category:'Sci-Fi',rating:99},'series'),['science']);
 assert.deepEqual(tagsFor({name:'Drama',rating:9},'live'),[]);
});
test('classify before pagination and count merged works once',async()=>{
 clearUnified();
 const profiles=['qa61a','qa61b'].map(id=>({id,name:id,kind:'xtream'}));
 const load=async()=>Array.from({length:55},(_,i)=>({name:'Story '+String.fromCharCode(65+i%26)+String.fromCharCode(65+Math.floor(i/26)),id:String(i+1),year:'1999',genre:i===54?'Comedy':'Drama'}));
 const data=await browseWorks(profiles,new URLSearchParams('type=movie&collection=comedy&limit=1'),load);
 assert.equal(data.total,1);
 assert.equal(data.groups[0].sources.length,2);
 assert.equal(data.counts.multi,55);
 assert.equal(data.counts.classic,55);
 assert.equal(data.next,null);
 clearUnified();
});