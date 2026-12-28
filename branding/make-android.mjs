// The name of the app as drawings for Android, so that it is as sharp on a large television as on a small one:  node branding/make-android.mjs
// They come from the same two files that the page of the app shows. Run make-logo.mjs and copy the logos first when the name changes.
import fs from 'node:fs';import {fileURLToPath} from 'node:url';
const at=p=>fileURLToPath(new URL('../'+p,import.meta.url)),APP='mobile/android/app/src/main/res/drawable/',HOME='mobile/android/launcher/src/main/res/drawable/';
function drawing(file){
 const svg=fs.readFileSync(at(file),'utf8'),[,,w,h]=/viewBox="([^"]+)"/.exec(svg)[1].split(' ');let out='';
 for(const [,x,y,k,body] of svg.matchAll(/<g transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)">(.*?)<\/g>/g)){
  out+=`    <group android:translateX="${+x}" android:translateY="${+y}" android:scaleX="${+k}" android:scaleY="${+k}">\n`;
  for(const [,p] of body.matchAll(/<path ([^>]*?)\/>/g)){const of=n=>new RegExp(`(?:^| )${n}="([^"]+)"`).exec(p)?.[1];out+=`        <path ${of('stroke')?`android:strokeColor="${of('stroke')}" android:strokeWidth="${of('stroke-width')}"`:`android:fillColor="${of('fill')}"`} android:pathData="${of('d')}" />\n`;}
  out+='    </group>\n';
 }
 return `<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${w}dp" android:height="${h}dp" android:viewportWidth="${w}" android:viewportHeight="${h}">\n${out}</vector>\n`;
}
const night=drawing('mobile/www/logo.svg'),day=drawing('mobile/www/logo-day.svg');
fs.writeFileSync(at(APP+'logo.xml'),night);fs.writeFileSync(at(HOME+'logo.xml'),night);fs.writeFileSync(at(HOME+'logo_day.xml'),day);
