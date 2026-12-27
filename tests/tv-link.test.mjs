import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import {call,answer} from '../desktop/tv-link.mjs';
const PHONE='0123456789ab',TV={id:'ba9876543210',name:'تلفاز غرفة المعيشة'};
async function home(house){const lines=[],s=net.createServer(c=>{lines.push(answer(c,TV,house).catch(e=>e));});await new Promise(ok=>s.listen(0,'127.0.0.1',ok));return {lines,port:s.address().port,close:()=>s.close()};}
test('the right number makes one long key on both sides, and later lines need no number',async()=>{
 const keys=new Map();let code='0731';const h=await home({code:()=>{const c=code;code=null;return c;},key:p=>keys.get(p)||null});
 const a=await call({host:'127.0.0.1',port:h.port,id:PHONE,name:'Pixel',code:'0731'}),b=await h.lines[0];assert.equal(a.id,TV.id);assert.equal(a.name,TV.name);assert.equal(b.id,PHONE);assert.deepEqual(a.kept,b.kept);assert.equal(b.fresh,true);keys.set(PHONE,b.kept);
 const big='ف'.repeat(900000);a.send({op:'move',big});a.send({op:'key',k:'up'});assert.equal((await b.read()).big,big);assert.equal((await b.read()).k,'up');b.send({op:'state'});assert.equal((await a.read()).op,'state');a.close();
 const c=await call({host:'127.0.0.1',port:h.port,id:PHONE,name:'Pixel',key:a.kept}),d=await h.lines[1];c.send({op:'x'});assert.equal((await d.read()).op,'x');c.close();
 await assert.rejects(call({host:'127.0.0.1',port:h.port,id:PHONE,name:'Pixel',code:'0731'}),/shut/);h.close();
});
test('a wrong number, a strange phone and a false key are kept out',async()=>{
 const h=await home({code:()=>'4000',key:p=>p===PHONE?Buffer.alloc(32,7):null});
 for(const code of ['4001','0000','9999'])await assert.rejects(call({host:'127.0.0.1',port:h.port,id:PHONE,name:'x',code}),/code/);
 await assert.rejects(call({host:'127.0.0.1',port:h.port,id:'ffffffffffff',name:'x',key:Buffer.alloc(32,7)}),/gone/);
 await assert.rejects(call({host:'127.0.0.1',port:h.port,id:PHONE,name:'x',key:Buffer.alloc(32,8)}));for(const l of h.lines)assert.ok(await l instanceof Error);h.close();
});
test('a letter that was changed or sent twice ends the line',async()=>{
 const h=await home({code:()=>'1111',key:()=>null}),a=await call({host:'127.0.0.1',port:h.port,id:PHONE,name:'x',code:'1111'}),b=await h.lines[0];let copy;const put=a.put.bind(a);a.put=x=>{copy=x;put(x);};
 a.send({op:'one'});assert.equal((await b.read()).op,'one');put(copy);await assert.rejects(b.read());a.close();h.close();
});
