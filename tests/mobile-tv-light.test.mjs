import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=n=>readFileSync(new URL('../mobile/www/'+n,import.meta.url),'utf8');
const java=n=>readFileSync(new URL('../mobile/android/app/src/main/java/com/ahmedelbehiry/infinitystudio/'+n+'.java',import.meta.url),'utf8');
test('what is written on a television can be read in its two looks, and also on the thing that is lit',()=>{
 const src=java('stage/Skin'),light=h=>{const [r,g,b]=[16,8,0].map(n=>{const v=(h>>n&255)/255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b;},far=(a,b)=>{const [x,y]=[light(a),light(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05);};
 for(const name of ['NIGHT','DAY']){const [bg,ink,soft,gold,card,card2,,on,lit,lit2,,hot]=new RegExp(name+' = new Skin\\((?:true|false), ([^)]*)\\)').exec(src)[1].split(', ').map(x=>parseInt(x)&0xffffff||0);
  for(const under of [bg,card,card2])for(const over of [ink,soft,gold,hot])assert.ok(far(over,under)>=4.5,`${name} ${over.toString(16)} on ${under.toString(16)}`);for(const under of [lit,lit2])assert.ok(far(on,under)>=4.5,name+' lit');}
 assert.match(file('app.js'),/LOOKS=onTv\?\[\['gold','[^']+'\],\['day','[^']+'\]\]/);
});
test('the pages of a television take nothing that the drawing does not know',()=>{
 // Every name that is brought from another part is really there: a wrong one would leave the television black.
 for(const f of ['stage','form','screens','arena','theatre','tv'])for(const [,names,from] of file(f+'.js').matchAll(/import \{([^}]+)\} from '\.\/([\w-]+)\.js'/g)){const there=file(from+'.js');
  for(const n of names.split(',').map(x=>x.trim().split(' as ')[0]).filter(Boolean))assert.ok(new RegExp('export (?:async )?(?:const|let|function\\*?|class) (?:[^;\\n]*[ ,{])?'+n.replace('$','\\$')+'\\b').test(there)||new RegExp('export (?:const|let) [^\\n]*\\b'+n+'\\b').test(there),`${f}.js: ${n} of ${from}.js`);}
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
 // The page behind the drawing is never painted, and nothing in it moves.
 assert.match(css,/visibility:hidden/);assert.match(css,/animation:none!important/);
});
test('an arrow that is held leaves out the steps that a slow box cannot draw, and a fresh key never',()=>{
 const tv=file('tv.js'),main=readFileSync(new URL('../mobile/android/app/src/main/java/com/ahmedelbehiry/infinitystudio/MainActivity.java',import.meta.url),'utf8');
 assert.match(main,/arrow = name\.matches\("up\|down\|left\|right"\)/);assert.match(main,/getRepeatCount\(\) > 0 && arrow \? name \+ "\+" : name/);
 // The views take the steps by the clock of the screen, from the first word that the key is down until it goes up.
 assert.match(main,/if \(arrow && stage != null\) stage\.free\(\);/);assert.match(main,/getRepeatCount\(\) > 0 && stage != null && stage\.hold\(name\)\) return true;/);assert.match(java('stage/Glide'),/void flow\(float where, float secs\)/);assert.match(java('stage/Stage'),/boolean held = name\.endsWith\("\+"\);/);
});
test('the key of the host stops a film that only waits for its next part',()=>{
 assert.match(file('host.js'),/get wants\(\)\{return shown&&\(deck\?deck\.state\.want/);assert.match(file('room.js'),/steer\(running\(\)\?'pause':'play'\)/);assert.match(file('room.js'),/running=\(\)=>boss\?\.shown\?boss\.wants:place\(\)\.playing/);
});
