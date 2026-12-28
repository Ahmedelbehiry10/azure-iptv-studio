import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {skinOf} from '../mobile/www/tones.js';
const file=n=>readFileSync(new URL('../mobile/www/'+n,import.meta.url),'utf8');
const java=n=>readFileSync(new URL('../mobile/android/app/src/main/java/com/ahmedelbehiry/infinitystudio/'+n+'.java',import.meta.url),'utf8');
test('what is written on a television can be read in all of its colours, by night and by day, and also on the thing that is lit',()=>{
 const light=h=>{const [r,g,b]=[0,2,4].map(n=>{const v=parseInt(h.slice(1+n,3+n),16)/255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b;},far=(a,b)=>{const [x,y]=[light(a),light(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05);};
 const css=file('tones.css'),worn={};for(const [,sel,body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)){const v=Object.fromEntries([...body.matchAll(/--(\w+):\s*(#[0-9a-f]{6})/gi)].map(m=>[m[1],m[2]])),t=/data-tone=["']?(\w+)/.exec(sel)?.[1],l=/data-look=["']?(\w+)/.exec(sel)?.[1];if(v.night&&v.two)worn[t+' '+l]=v;}
 assert.equal(Object.keys(worn).length,16);const look=readFileSync(new URL('../mobile/android/launcher/src/main/java/com/ahmedelbehiry/infinitylauncher/Look.java',import.meta.url),'utf8');
 for(const [name,v] of Object.entries(worn)){
  const [tone,l]=name.split(' '),s=skinOf(k=>v[k],l==='day');for(const under of [s.bg,s.card,s.top,s.card2])for(const over of [s.ink,s.soft,s.gold,s.hot])assert.ok(far(over,under)>=4.5,`${name}: ${over} on ${under} is ${far(over,under).toFixed(2)}`);
  for(const under of [s.lit,s.lit2])assert.ok(far(s.on,under)>=4.4,`${name}: lit ${far(s.on,under).toFixed(2)}`);for(const under of [s.glow,s.glow2])assert.ok(far(s.ink,under)>=4.5,`${name}: the light in the corner ${far(s.ink,under).toFixed(2)}`);
  // The launcher has the same colours.
  assert.ok(look.includes(`tone("${l==='day'?'light':'night'}", "${tone}", ${['night','field','lift','text','soft','accent','fill','on','two'].map(k=>`"${v[k]}"`).join(', ')})`),name+' of the launcher');
 }
});
test('the pages of a television take nothing that the drawing does not know',()=>{
 // Every name that is brought from another part is really there: a wrong one would leave the television black.
 for(const f of ['stage','form','screens','arena','theatre','tv','centre'])for(const [,names,from] of file(f+'.js').matchAll(/import \{([^}]+)\} from '\.\/([\w-]+)\.js'/g)){const there=file(from+'.js');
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
test('the page of a title stands before any server has answered, and all words are of eight sizes',()=>{
 assert.match(file('screens.js'),/moved\(s\)\{[^}]*?if\(s==='title'\)drawTitle\(\);\}/);
 const sizes=/SIZES=\[([\d,]+)\]/.exec(file('stage.js'))[1],look=readFileSync(new URL('../mobile/android/launcher/src/main/java/com/ahmedelbehiry/infinitylauncher/Look.java',import.meta.url),'utf8');
 assert.equal(sizes.split(',').length,8);assert.ok(look.includes(`SIZES = {${sizes.split(',').join(', ')}}`));
});
