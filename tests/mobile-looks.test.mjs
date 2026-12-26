import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
// The sheets of the parts are all on one page. A bare class that two of them draw hid the call and the messages of the room once.
test('no part of the phone app draws over a class of the room',()=>{
 const own=name=>{const s=readFileSync(new URL('../mobile/www/'+name+'.css',import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,''),out=new Set();for(const [,sel] of s.matchAll(/(?:^|[{};])\s*([^{};@]+)\{/g))for(const one of sel.split(',')){const m=/^\s*\.([a-z-]+)\s*$/.exec(one);if(m&&!/^(?:is|has)-/.test(m[1]))out.add(m[1]);}return out;};
 const room=own('room');assert.ok(room.has('say')&&room.has('call'));for(const other of ['watch','helper','title','sports','tables','downloads'])assert.deepEqual([...own(other)].filter(c=>room.has(c)),[],other);
 assert.deepEqual([...own('pages')].filter(c=>room.has(c)),['ends']);
});
