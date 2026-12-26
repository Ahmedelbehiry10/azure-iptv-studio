/* How the name of an actor is written: an Arab actor's in Arabic, everybody else's in Latin letters, whatever the seller wrote.
 * Wikidata tells who is who. Names that it does not know are looked for at elCinema when they belong to an Arab work, and stay as they are otherwise. */
import {readFile,rename,writeFile} from 'node:fs/promises';
import {normalizeSearchText} from '../public/shared/nova-search.js';
import {samePerson} from '../public/shared/person-names.js';
import {peopleOf} from './film-credits.mjs';
const JOBS='33999 10800557 10798782 2405480 2526255 177220 245068 3387717 947873 28389 3282637'.split(' '),ARAB=new Set('79 170468 124943 851 878 858 822 810 219060 796 817 398 846 842 805 1016 948 262 1028 1049 1025 23792 407199'.split(' ').map(n=>'Q'+n)),TONGUES=new Set(['Q13955','Q29919','Q56232','Q56467']);
const arabic=s=>/[\u0621-\u064a]/.test(s),MONTH=30*864e5;
/** The ways in which sellers and Wikidata write one Arabic name. */
const ways=n=>arabic(n)?[...new Set([n,n.replace(/[أإآ]/g,'ا'),n.replace(/^ا(?=[دحشمكيس])/,'أ').replace(/ ا(?=[دحشمكيس])/g,' أ'),n.replace(/(^| )ا(?=[مسب])/g,'$1إ'),n.replace(/ي(?= |$)/g,'ى'),n.replace(/ى(?= |$)/g,'ي'),n.replace(/ه(?= |$)/g,'ة')])]:[n,n.toLowerCase().replace(/(^|[ '.-])\p{L}/gu,m=>m.toUpperCase())];
export function actorNames({fetchImpl=fetch,file}={}){
  const kept=new Map(),ready=file?readFile(file,'utf8').then(s=>{for(const [k,v] of JSON.parse(s))kept.set(k,v);}).catch(()=>{}):Promise.resolve();let save=Promise.resolve();
  async function ask(names){
    const said=new Map();for(const n of names)for(const w of ways(n))said.set(w+(arabic(n)?'@ar':'@en'),n);
    const q=`SELECT ?n ?p ?ar ?en ?c ?l ?links WHERE{VALUES ?n{${[...said.keys()].map(k=>JSON.stringify(k.slice(0,-3))+k.slice(-3)).join(' ')}} ?p (rdfs:label|skos:altLabel) ?n;wdt:P31 wd:Q5;wdt:P106 ?job;wikibase:sitelinks ?links. VALUES ?job{${JOBS.map(j=>'wd:Q'+j).join(' ')}} OPTIONAL{?p wdt:P27 ?c} OPTIONAL{?p wdt:P103 ?l} OPTIONAL{?p rdfs:label ?ar FILTER(lang(?ar)="ar")} OPTIONAL{?p rdfs:label ?en FILTER(lang(?en)="en")}}`;
    const r=await fetchImpl('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(q),{signal:AbortSignal.timeout(20000),headers:{Accept:'application/sparql-results+json','User-Agent':'Infinity-Studio/6.5 (desktop app)'}});if(!r.ok){await r.body?.cancel?.().catch(()=>{});throw Error('names '+r.status);}
    const people=new Map();for(const b of (await r.json()).results.bindings){const n=said.get(b.n.value+'@'+b.n['xml:lang']),id=b.p.value.split('/').pop(),k=n+'\n'+id,p=people.get(k)||{n,links:+b.links.value,ar:b.ar?.value||'',en:b.en?.value||'',arab:false};if(ARAB.has(b.c?.value.split('/').pop())||TONGUES.has(b.l?.value.split('/').pop()))p.arab=true;people.set(k,p);}
    const out={};for(const p of [...people.values()].sort((a,b)=>b.links-a.links))out[p.n]??=p;return out;
  }
  async function cinema(name){const r=await fetchImpl('https://elcinema.com/en/search/?q='+encodeURIComponent(name),{signal:AbortSignal.timeout(12000),headers:{Accept:'text/html','User-Agent':'Infinity-Studio/6.5'}});if(!r.ok){await r.body?.cancel?.().catch(()=>{});return '';}
    const one=peopleOf((await r.text()).slice(0,3e6)).find(p=>samePerson(p.name,name));if(!one)return '';const page=await fetchImpl('https://elcinema.com/person/'+one.id+'/',{signal:AbortSignal.timeout(12000),headers:{Accept:'text/html','Accept-Language':'ar','User-Agent':'Infinity-Studio/6.5'}});if(!page.ok)return '';
    const t=/<title>\s*([^<|]{3,60}?)\s*(?:[-–|]|<)/.exec(await page.text())?.[1]||'';return arabic(t)?t.replace(/\s+/g,' ').trim():'';}
  /** {the name as it was given: the name as it is shown}. Only names that are shown otherwise are told. `arab`: the work is Arab. */
  return async function shown(names,{arab=false}={}){
    await ready;names=[...new Set(names.map(n=>String(n||'').trim()).filter(n=>n.length>2&&n.length<80&&!/["\\]/.test(n)))].slice(0,24);const key=n=>normalizeSearchText(n)+(arab?'+':''),out={},left=[];
    for(const n of names){const had=kept.get(key(n));if(had&&Date.now()-had.at<MONTH)had.is&&(out[n]=had.is);else left.push(n);}
    if(left.length){
      const found=await ask(left).catch(()=>null);if(found){
        await Promise.all(left.map(async n=>{const p=found[n];let is='';if(p)is=p.arab?p.ar:p.en;else if(arab&&!arabic(n))is=await cinema(n).catch(()=>'');if(is===n)is='';if(is)out[n]=is;kept.set(key(n),{at:Date.now(),is});}));
        while(kept.size>3000)kept.delete(kept.keys().next().value);if(file)save=save.then(async()=>{await writeFile(file+'.tmp',JSON.stringify([...kept]),{mode:0o600});await rename(file+'.tmp',file);}).catch(()=>{});}
    }
    return out;
  };
}
