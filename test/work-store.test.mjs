import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openWorkStore} from '../desktop/work-store.mjs';
import {libraryMetadata} from '../public/shared/library-metadata.js';
import {fillQueue} from '../public/shared/library-quality.js';
const key='p:movie:9';
function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'work-db-'));
 const open=()=>openWorkStore(join(dir,'library.sqlite'));
 let db=open();
 t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 const old=new Map();
 const storage={getItem:k=>old.get(k),removeItem:k=>old.delete(k)};
 const request=async (path,options)=>{
   if(!options)return db.read(Number(path.split('=')[1]));
   const {rows,migration}=JSON.parse(options.body);
   return db.write(rows,migration);
 };
 return {old,request,storage,reopen(){db.close();db=open();},client:()=>libraryMetadata(request,storage)};
}
test('migration reads all pages across restart and preserves manual precedence',async t=>{
 const f=fixture(t);
 const records=Object.fromEntries(Array.from({length:230},(_,i)=>['p:movie:'+i,{plot:'قصة '+i}]));
 f.old.set('azure.libraryRepairs',JSON.stringify(records));
 f.old.set('azure.workCorrections',JSON.stringify({[key]:{name:'التصحيح'}}));
 const c=f.client();await c.hydrate();assert.equal(f.old.size,0);
 await c.save('repair',key,{rating:8});f.reopen();
 const next=f.client();await next.hydrate();
 assert.equal(Object.keys(next.repair).length,230);
 assert.deepEqual(next.repair[key],{plot:'قصة 9',rating:8});
 assert.equal(next.edit[key].name,'التصحيح');
 await next.save('edit',key,null);f.reopen();
 const check=f.client();await check.hydrate();
 assert.equal(check.edit[key],undefined);assert.equal(check.repair[key].rating,8);
});
test('lost migration acknowledgement keeps legacy data without overwriting newer edits',async t=>{
 const f=fixture(t),k='azure.workCorrections';
 f.old.set(k,JSON.stringify({[key]:{name:'old'}}));
 const client=libraryMetadata(async(p,o)=>{const result=await f.request(p,o);if(o)throw Error('offline');return result;},f.storage);
 await assert.rejects(client.hydrate());assert.ok(f.old.has(k));
 await f.client().save('edit',key,{name:'new'});
 const next=f.client();await next.hydrate();
 assert.equal(next.edit[key].name,'new');assert.equal(f.old.size,0);
});
test('malformed row rolls back whole batch',()=>{
 const db=openWorkStore(':memory:');
 try{assert.throws(()=>db.write([{kind:'repair',key,value:{rating:8}},{kind:'repair',key,value:{url:'secret'}}]));
 assert.deepEqual(db.read().rows,[]);}finally{db.close();}
});
test('asynchronous write failure leaves missing data unchanged',async()=>{
 const job={done:0,changed:0,errors:0,rows:[{missing:['تقييم']}]};
 await fillQueue(job,async()=>({rating:7}),async()=>{throw Error('disk');},()=>{},()=>{});
 assert.equal(job.storageError,true);assert.equal(job.done,0);assert.deepEqual(job.rows[0].missing,['تقييم']);
});
test('a failed write does not change the visible value',async()=>{
 const c=libraryMetadata(async()=>{throw Error('disk');},{});
 c.repair[key]={rating:8};await assert.rejects(c.save('repair',key,{rating:9}));
 assert.equal(c.repair[key].rating,8);
});