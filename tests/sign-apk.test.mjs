import test from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {who} from '../scripts/sign-apk.mjs';
test('two packages signed by the signer have one signature, and a changed one is known',()=>{
 const dir=mkdtempSync(join(tmpdir(),'sign-')),run=(...a)=>spawnSync(process.execPath,[fileURLToPath(new URL('../scripts/sign-apk.mjs',import.meta.url)),...a.map(n=>join(dir,n))]),end=n=>{const b=Buffer.alloc(22);b.writeUInt32LE(0x06054b50);b.writeUInt32LE(n,16);return b;};
 try{for(const [n,size] of [['a',2.5e6],['b',4096]])writeFileSync(join(dir,n),Buffer.concat([Buffer.alloc(size,n),end(size)]));
  for(const n of ['a','b'])assert.equal(run(n,n+'2','key').status,0);assert.equal(run('a2','a3','key').status,0);
  const [a,b,again]=['a2','b2','a3'].map(n=>readFileSync(join(dir,n)));assert.ok(who(a).right&&who(b).right&&who(again).right);assert.equal(who(a).cert,who(b).cert);assert.equal(again.length,a.length);a[5]^=1;assert.equal(who(a).right,false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
