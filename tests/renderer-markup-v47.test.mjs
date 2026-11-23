import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const root=new URL('../public/',import.meta.url);
test('4.7: all explicitly bound DOM player buttons exist in HTML',async()=>{
 const html=await readFile(new URL('index.html',root),'utf8');
 const js=await readFile(new URL('app.js',root),'utf8');
 const ids=[...new Set([...js.matchAll(/\$\('#([^']+)'\)\.addEventListener/g)].map(m=>m[1]))];
 const missing=ids.filter(id=>!html.includes(`id="${id}"`));
 assert.deepEqual(missing,[],`missing rendered controls: ${missing.join(', ')}`);
 for(const id of ['novaNativePanel','nativePause','nativeVolume','nativeAudio','nativeSubtitle','nativeStop'])assert.ok(html.includes(`id="${id}"`));
});
