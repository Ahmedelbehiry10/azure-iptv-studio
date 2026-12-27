import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=n=>readFileSync(new URL('../mobile/www/'+n,import.meta.url),'utf8');
test('a television has the two looks of its first screen, in the same colours',()=>{
 const css=file('tv.css'),look=readFileSync(new URL('../mobile/android/launcher/src/main/java/com/ahmedelbehiry/infinitylauncher/Look.java',import.meta.url),'utf8');
 for(const [here,there] of [['gold','night'],['day','light']]){const mine=new RegExp(`\\.on-tv\\[data-look=${here}\\][^{]*\\{([^}]*)\\}`).exec(css)[1],its=new RegExp(`"${there}", new Look\\("${there}", "[^"]+", ("[^)]*)\\)`).exec(look)[1].match(/#[0-9a-f]{6}/g);
  const long=c=>c.length===4?'#'+[...c.slice(1)].map(x=>x+x).join(''):c;['night','field','text','soft','accent','fill','on'].forEach((k,n)=>assert.equal(long(new RegExp(`--${k}:(#[0-9a-f]+)`).exec(mine)[1]),its[n],here+' '+k));}
 assert.match(file('app.js'),/LOOKS=onTv\?\[\['gold','[^']+'\],\['day','[^']+'\]\]/);
});
test('a television that nobody touches is left to rest',()=>{
 assert.match(file('app.js'),/if\(onTv\)return;if\(document\.hidden/);assert.match(file('tv.css'),/section\.is-away\{content-visibility:hidden\}/);
 for(const l of file('pages.js').split('\n').filter(l=>l.includes("setProperty('--y'")))assert.match(l,/if\(!onTv\)document\.documentElement\.style\.setProperty\('--y'/);
});
