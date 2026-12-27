import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const memory=new Map();globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
const at=p=>new URL('../'+p,import.meta.url).href,{WORDS}=await import('../mobile/www/words.js'),{tongue,say}=await import('data:text/javascript,'+encodeURIComponent(fs.readFileSync(new URL('../mobile/www/tongue.js',import.meta.url),'utf8').replace("'./shared/azure-i18n.js'",JSON.stringify(at('public/shared/azure-i18n.js'))).replace("'./words.js'",JSON.stringify(at('mobile/www/words.js')))));
const arabic=/[\u0621-\u064a]/;
test('Every line of the phone is there in the four other languages',()=>{
 const seen=new Set();for(const row of WORDS){assert.equal(row.length,5,row[0]);assert.ok(row.every(x=>x.trim()),row[0]);assert.ok(row.slice(1).every(x=>!arabic.test(x)),row[0]);assert.ok(!seen.has(row[0]),'twice: '+row[0]);seen.add(row[0]);const holes=s=>s.split('{}').length;for(const x of row.slice(1))assert.equal(holes(x),holes(row[0]),row[0]);}
 assert.ok(WORDS.length>600);
});
test('What the pages write is known in every language',()=>{
 const missing=[];for(const f of ['app','pages','room','watch','ballot','lists','downloads','share','host','helper','sports','ui','remote','receive','tv','choices','renewal','me']){const src=fs.readFileSync(new URL(`../mobile/www/${f}.js`,import.meta.url),'utf8');
  for(const m of src.matchAll(/(?:note|button|round|sheet|choice|way)\((?:'[a-z -]*',)?'([^'\\]+)'/g))if(arabic.test(m[1]))for(const k of ['en','fr','it','es']){tongue.set(k);if(arabic.test(say(m[1])))missing.push(k+' '+m[1]);}}
 assert.deepEqual(missing,[]);tongue.set('en');assert.equal(say('الموسم 2 · الحلقة 5'),'Season 2 · Episode 5');assert.equal(say('متبقي 12 دقيقة'),'12 min left');
});
