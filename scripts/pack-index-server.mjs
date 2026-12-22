/** Collects the index server and exactly the modules it imports: node scripts/pack-index-server.mjs <folder> */
import {readFile,mkdir,copyFile,writeFile} from 'node:fs/promises';
import {dirname,join,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),out=resolve(process.argv[2]||join(root,'dist/index-server')),files=new Set();
async function walk(file){if(files.has(file))return;files.add(file);for(const m of (await readFile(file,'utf8')).matchAll(/\b(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g))await walk(resolve(dirname(file),m[1]));}
await walk(join(root,'index-server/server.mjs'));
for(const name of ['install-linux.sh','install-windows.ps1','README.md'])files.add(join(root,'index-server',name));
for(const file of files){const to=join(out,relative(root,file));await mkdir(dirname(to),{recursive:true});await copyFile(file,to);}
await writeFile(join(out,'package.json'),JSON.stringify({name:'azure-index-server',private:true,type:'module',engines:{node:'>=22.13'}},null,2)+'\n');
console.log(files.size+' files -> '+out);
