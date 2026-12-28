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
test('a television starts on black with the name and a line that fills, and nothing is lit over the whole screen at each key',()=>{
 const at=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),res='mobile/android/app/src/main/res/',main=at('mobile/android/app/src/main/java/com/ahmedelbehiry/infinitystudio/MainActivity.java'),css=at('mobile/www/tv.css');
 assert.match(at(res+'values/styles.xml'),/name="night">#000000</);assert.match(at(res+'values-television-v31/styles.xml'),/AnimatedIcon">@drawable\/nothing</);assert.match(main,/if \(big\) frame\.addView\(opening = new Opening/);assert.match(main,/case "opened":\s+if \(opening != null\) opening\.leave\(\)/);assert.match(at('mobile/www/app.js'),/shell\.opened/);
 // The name is drawn from lines, so no screen is too large for it.
 for(const p of [res+'drawable/logo.xml','mobile/android/launcher/src/main/res/drawable/logo.xml','mobile/android/launcher/src/main/res/drawable/logo_day.xml'])assert.match(at(p),/<vector /);
 assert.match(css,/\.on-tv \.lead\{animation:none\}/);assert.match(css,/\.on-tv \.glow canvas\{animation:none\}/);assert.match(css,/:has\(\.s-title\) #film\{filter:none/);
});
