// The parts of the page of the phone and the television that are needed at the start, so that they are asked for together and not one after the other.
// node scripts/preload.mjs   writes them into mobile/www/index.html
import {readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const at=new URL('../',import.meta.url),read=f=>readFileSync(new URL(f,at),'utf8'),NAMES=Object.entries(JSON.parse(read('mobile/names.json')));
const file=n=>/^(party|shared)\//.test(n)?'public/'+n:n.startsWith('desktop/')?n:'mobile/www/'+n;
export function parts(first='app.js'){
 const seen=new Set([first]);
 for(const n of seen){let s=read(file(n));if(n.startsWith('desktop/'))for(const [a,b] of NAMES)s=s.replaceAll(a,b);
  for(const m of s.matchAll(/(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w*{][^'"`;()]*?from\s*)?['"](\.[^'"]+)['"]/g))seen.add(path.posix.normalize(path.posix.join(path.posix.dirname(n),m[1])));}
 return [...seen].slice(1);
}
export const lines=()=>parts().map(n=>`<link rel="modulepreload" href="${n}">`).join('');
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){const f=new URL('mobile/www/index.html',at),s=read('mobile/www/index.html').replace(/<link rel="modulepreload"[^>]*>/g,'').replace('</head>',()=>lines()+'</head>');writeFileSync(f,s);console.log(parts().length+' parts');}
