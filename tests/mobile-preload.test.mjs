import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lines,parts} from '../scripts/preload.mjs';
test('the page asks for all its parts at once',()=>{
 const page=readFileSync(new URL('../mobile/www/index.html',import.meta.url),'utf8');
 assert.ok(parts().length>50);assert.ok(page.includes(lines()),'run node scripts/preload.mjs');
});
