import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync,readdirSync} from 'node:fs';
// The sheets of the parts are all on one page. A bare class that two of them draw hid the call and the messages of the room once.
test('no part of the phone app draws over a class of the room',()=>{
 const own=name=>{const s=readFileSync(new URL('../mobile/www/'+name+'.css',import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,''),out=new Set();for(const [,sel] of s.matchAll(/(?:^|[{};])\s*([^{};@]+)\{/g))for(const one of sel.split(',')){const m=/^\s*\.([a-z-]+)\s*$/.exec(one);if(m&&!/^(?:is|has)-/.test(m[1]))out.add(m[1]);}return out;};
 const room=own('room');assert.ok(room.has('say')&&room.has('call'));for(const other of ['watch','helper','title','sports','tables','downloads'])assert.deepEqual([...own(other)].filter(c=>room.has(c)),[],other);
 assert.deepEqual([...own('pages')].filter(c=>room.has(c)),['ends']);
});

test('a bare class is laid out by one sheet of the phone app only',()=>{
 // The line of the subtitles once took the name of the subscriptions, and both the box of the subscriptions and the search of a channel went out of sight.
 const seen=new Map();for(const name of ['app','pages','room','watch','helper','title','sports','tables','downloads','lists']){const s=readFileSync(new URL('../mobile/www/'+name+'.css',import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  for(const [,sel,body] of s.matchAll(/(?:^|[{};])\s*([^{};@]+)\{([^{}]*)\}/g))if(/(?:^|;)\s*(?:position:(?:absolute|fixed)|display:none)/.test(body))for(const one of sel.split(',')){const m=/^\s*\.([a-z-]+)\s*$/.exec(one);if(m)seen.set(m[1],name);}}
 const clash=[];for(const [c,name] of seen)for(const other of ['app','pages','room','watch','helper','title','sports','tables','downloads','lists'])if(other!==name&&new RegExp('(?:^|[,}])\\s*\\.'+c+'(?![\\w-])').test(readFileSync(new URL('../mobile/www/'+other+'.css',import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/:(?:is|not|has)\([^()]*\)/g,'')))clash.push(name+' '+c+' '+other);
 assert.deepEqual(clash,[]);
});

// A film with a long name once made the playlist wider than the phone: its columns took the width of their longest word.
test('no column of the phone app or of the room grows with a long name',()=>{
 const files=[...readdirSync(new URL('../mobile/www/',import.meta.url)).filter(f=>f.endsWith('.css')).map(f=>'../mobile/www/'+f),'../public/party/lounge.css'],bad=[];
 for(const f of files)if(/grid-template-columns:1fr 1fr/.test(readFileSync(new URL(f,import.meta.url),'utf8')))bad.push(f);
 assert.deepEqual(bad,[]);
 const app=readFileSync(new URL('../mobile/www/app.css',import.meta.url),'utf8');
 assert.match(app,/:where\(\*\)\{grid-auto-columns:minmax\(0,1fr\)\}/);assert.match(app,/\.sheet\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
});
