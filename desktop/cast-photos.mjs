// Actor photos without a key. The title's own cast page on elCinema comes first (every actor in one request, no
// namesakes), then by name: Wikipedia, the person's Wikidata photo or elCinema page, and TVmaze.
// A photo is used only when the page describes a performer and the name matches, so a namesake is never shown.
import {readFile,writeFile,rename} from 'node:fs/promises';
import {castNames} from '../public/shared/cast-search.js';
import {normalizeSearchText} from '../public/shared/nova-search.js';
import {seasonParts} from '../public/shared/series-seasons.js';

const FOUND=30*86400000,MISSING=3*86400000;
const pause=250;
const arabic=name=>/[\u0600-\u06ff]/.test(name);
const PERFORMER=/ممثل|ممثّل|كوميدي|فنان|مغن|مطرب|مخرج|راقص|مذيع|\b(?:actor|actress|comedian|comic|performer|entertainer|singer|filmmaker|director|presenter|rapper|dancer|wrestler)\b/i;
const FILE=/^https:\/\/(?:(?:upload|thumb)\.wikimedia\.org|static\.tvmaze\.com|media\d*\.elcinema\.com\/uploads)\//;
// Same person, other spelling ("Saif El Nasr", "Seif El-Nasr"). Vowels still count: Hassan is not Hussein.
const spelling=name=>normalizeSearchText(name).split(' ').map(w=>w.length>3?w.replace(/e$/,''):w).join('').replace(/ou|oo/g,'u').replace(/[aei]i|ee|ea|[ey]/g,'i').replace(/o/g,'u').replace(/(.)\1+/g,'$1');
export function sameName(a,b){
  if(normalizeSearchText(a).replaceAll(' ','')===normalizeSearchText(b).replaceAll(' ',''))return true;
  return !arabic(a)&&!arabic(b)&&/\s/.test(a.trim())&&/\s/.test(b.trim())&&spelling(a)===spelling(b);
}
const text=html=>html.replace(/<[^>]*>/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)%1114112)).replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
// The bare title, without the year and quality marks providers add to it.
export function workTitle(title,type){
  const name=String(title||'').normalize('NFKC').replace(/\s*[(\[](?:19|20)\d{2}[)\]]/g,'').replace(/(?:\s*[|·]\s*|\s+)(?:4k|uhd|fhd|hd|sd|1080p|720p|2160p)\b.*$/i,'').trim();
  return (type==='series'?seasonParts(name).name:name).trim().slice(0,150);
}
export function castPage(html){
  const rows=[];
  for(const block of String(html).split('<div class="thumbnail-wrapper">').slice(1)){
    const id=block.match(/href="\/(?:en\/)?person\/(\d+)\/?"/)?.[1],image=block.match(/data-src="(https:[^"]+)"/)?.[1]||'';
    const name=text(block.match(/<li>\s*<a href="\/(?:en\/)?person\/\d+\/?">([\s\S]*?)<\/a>/)?.[1]||'');
    if(id&&name&&FILE.test(image))rows.push({name,url:image,link:'https://elcinema.com/person/'+id+'/'});
  }
  return rows;
}
export function castPhotos({fetchImpl=fetch,file,identify}={}){
  const cache=new Map(),inflight=new Map(),works=new Map();let writes=Promise.resolve(),line=Promise.resolve();
  const loaded=file?readFile(file,'utf8').then(raw=>{for(const [k,v] of JSON.parse(raw))cache.set(k,v);}).catch(()=>{}):Promise.resolve();
  async function get(url,again=true){
    const r=await fetchImpl(url,{signal:AbortSignal.timeout(12000),headers:{Accept:'application/json','User-Agent':'Azure-IPTV-Studio/6.5'}});
    if(!r.ok){
      await r.body?.cancel().catch(()=>{});
      // Asked too quickly: wait as told, once.
      if(again&&[429,503].includes(r.status)){await new Promise(ok=>setTimeout(ok,Math.min(6,Number(r.headers.get('retry-after'))||1)*1000));return get(url,false);}
      throw Error('Photos HTTP '+r.status);
    }
    return r.json();
  }
  async function page(url){
    const r=await fetchImpl(url,{signal:AbortSignal.timeout(12000),redirect:'error',headers:{Accept:'text/html','User-Agent':'Azure-IPTV-Studio/6.5'}});
    if(!r.ok){await r.body?.cancel().catch(()=>{});throw Error('Photos HTTP '+r.status);}
    return (await r.text()).slice(0,1500000);
  }
  const wiki=(lang,more)=>get('https://'+lang+'.wikipedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',formatversion:'2',redirects:'1',
    prop:'pageimages|description|langlinks|pageprops',ppprop:'wikibase_item',lllang:lang==='en'?'ar':'en',lllimit:'max',piprop:'thumbnail',pithumbsize:'500',pilimit:'50',...more}));
  const photo=(lang,page)=>FILE.test(page.thumbnail?.source||'')?{url:page.thumbnail.source.split('?')[0],credit:'Wikipedia',link:'https://'+lang+'.wikipedia.org/wiki/'+encodeURIComponent(page.title.replaceAll(' ','_'))}:null;
  // found: name -> photo; other: name -> the same person's name in the other language, for the next source.
  async function wikipedia(lang,names,found,other,items){
    const variants=name=>lang==='ar'?[name,name+' (ممثل)',name+' (ممثلة)']:[name,name+' (actor)',name+' (actress)'];
    for(let i=0;i<names.length;i+=16){
      const group=names.slice(i,i+16),data=await wiki(lang,{titles:group.flatMap(variants).join('|')});
      const moved=new Map([...(data.query?.normalized||[]),...(data.query?.redirects||[])].map(x=>[x.from,x.to]));
      const pages=new Map((data.query?.pages||[]).map(p=>[p.title,p]));
      for(const name of group)for(const title of variants(name)){
        let at=title;for(let hop=0;hop<3&&moved.has(at);hop++)at=moved.get(at);
        const page=pages.get(at);if(!page||page.missing||!PERFORMER.test(page.description||''))continue;
        const other_=page.langlinks?.[0]?.title;if(other_)other.set(name,other_.replace(/\s*\([^)]*\)$/,''));else if(lang==='en')other.set(name,page.title);
        const image=photo(lang,page),item=page.pageprops?.wikibase_item;if(image)found.set(name,image);else if(/^Q\d+$/.test(item||''))items.set(name,item);
        break;
      }
    }
  }
  // English credits are spelled many ways ("Dalal Abdelaziz"): search, then accept only the same-sounding name.
  async function spelled(name,found,other,items){
    const data=await wiki('en',{generator:'search',gsrsearch:name,gsrlimit:'4'});
    const page=(data.query?.pages||[]).sort((a,b)=>a.index-b.index).find(p=>PERFORMER.test(p.description||'')&&sameName(name,p.title.replace(/\s*\([^)]*\)$/,'')));
    if(!page)return;
    const image=photo('en',page);if(image)found.set(name,image);else{other.set(name,page.title);if(/^Q\d+$/.test(page.pageprops?.wikibase_item||''))items.set(name,page.pageprops.wikibase_item);}
  }
  // The item of a page already accepted as this performer, so these need no name check.
  async function linked(items,found,unsure){
    const rows=await get('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent('SELECT ?i ?img ?person WHERE{VALUES ?i{'+[...new Set(items.values())].map(q=>'wd:'+q).join(' ')+'} OPTIONAL{?i wdt:P18 ?img} OPTIONAL{?i wdt:P3136 ?person}}'));
    const facts=new Map();for(const b of rows.results?.bindings||[])facts.set(b.i.value.split('/').pop(),{person:b.person?.value,image:b.img?.value});
    let pages=0;
    for(const [name,item] of items){
      const {person,image}=facts.get(item)||{};
      if(image){const file=decodeURIComponent(image.split('/').pop());found.set(name,{url:'https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(file)+'?width=500',credit:'Wikipedia',link:'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file)});continue;}
      if(!/^\d+$/.test(person||'')||++pages>14)continue;
      try{
        const link='https://elcinema.com/person/'+person+'/',url=(await page(link)).match(/og:image"\s+content="([^"]+)"/)?.[1]||'';
        if(FILE.test(url))found.set(name,{url,credit:'elCinema',link});
      }catch{unsure.add(name);}
      await new Promise(ok=>setTimeout(ok,pause));
    }
  }
  async function television(name,found,other){
    for(const term of [...new Set([other.get(name),name])].filter(Boolean)){
      const rows=await get('https://api.tvmaze.com/search/people?q='+encodeURIComponent(term));
      const hits=(Array.isArray(rows)?rows:[]).map(r=>r.person).filter(p=>p?.name&&(sameName(term,p.name)||sameName(name,p.name)));
      const hit=hits.length===1&&hits[0],url=String(hit?.image?.medium||'').replace(/^http:/,'https:');
      if(FILE.test(url)){found.set(name,{url,credit:'TVmaze',link:'https://www.tvmaze.com/people/'+Number(hit.id)});return;}
    }
  }
  async function resolve(names){
    const found=new Map(),other=new Map(),items=new Map(),unsure=new Set();
    const attempt=async(list,job)=>{try{await job();}catch{for(const name of list)unsure.add(name);}};
    const ar=names.filter(arabic),en=names.filter(n=>!arabic(n)),left=()=>names.filter(n=>!found.has(n));
    if(ar.length)await attempt(ar,()=>wikipedia('ar',ar,found,other,items));
    if(en.length)await attempt(en,()=>wikipedia('en',en,found,other,items));
    for(const name of left().filter(n=>!arabic(n)&&!other.has(n)&&/\s/.test(n)).slice(0,10))await attempt([name],()=>spelled(name,found,other,items));
    if(items.size)await attempt([...items.keys()],()=>linked(items,found,unsure));
    // TVmaze allows 20 requests in 10 seconds.
    for(const name of left().slice(0,14)){await attempt([name],()=>television(name,found,other));await new Promise(ok=>setTimeout(ok,pause));}
    const now=Date.now();
    for(const name of names){
      if(found.has(name))cache.set(name,{at:now,photo:found.get(name)});
      else if(!unsure.has(name))cache.set(name,{at:now,photo:null});
    }
    while(cache.size>4000)cache.delete(cache.keys().next().value);
    if(file){writes=writes.catch(()=>{}).then(async()=>{await writeFile(file+'.tmp',JSON.stringify([...cache]),{mode:0o600});await rename(file+'.tmp',file);});await writes.catch(()=>{});}
  }
  // work: {title,type,year}. Kept per title, because another film may credit a namesake.
  async function fromWork(value,work){
    const names=castNames(value).slice(0,40);if(!identify||!names.length||!work?.title)return {};
    const key=JSON.stringify([work.type,work.title,work.year||'',work.elcinema||'']);let known=works.get(key);
    if(!known||Date.now()-known.at>86400000){
      known={at:Date.now(),id:Promise.resolve(work.elcinema?{elcinema:work.elcinema}:identify(work)).then(x=>/^\d+$/.test(x?.elcinema||'')?x.elcinema:'').catch(()=>{works.delete(key);return '';}),pages:new Map()};
      works.set(key,known);while(works.size>300)works.delete(works.keys().next().value);
    }
    const id=await known.id;if(!id)return {};
    const out={};
    for(const lang of ['','en/']){
      const wanted=names.filter(n=>arabic(n)===!lang);if(!wanted.length)continue;
      if(!known.pages.has(lang))known.pages.set(lang,page('https://elcinema.com/'+lang+'work/'+id+'/cast').then(castPage).catch(()=>{known.pages.delete(lang);return [];}));
      const rows=await known.pages.get(lang);
      for(const name of wanted){const hits=rows.filter(r=>sameName(name,r.name));if(new Set(hits.map(r=>r.link)).size===1)out[name]={url:hits[0].url,credit:'elCinema',link:hits[0].link};}
    }
    return out;
  }
  async function lookup(value){
    await loaded;
    const names=castNames(value).slice(0,40);
    const fresh=name=>{const c=cache.get(name);return Boolean(c)&&Date.now()-c.at<(c.photo?FOUND:MISSING);};
    const need=names.filter(name=>!fresh(name)&&!inflight.has(name));
    if(need.length){
      const task=line=line.catch(()=>{}).then(()=>resolve(need));
      for(const name of need)inflight.set(name,task);
      task.catch(()=>{}).finally(()=>{for(const name of need)inflight.delete(name);});
    }
    await Promise.allSettled([...new Set(names.map(name=>inflight.get(name)).filter(Boolean))]);
    return Object.fromEntries(names.map(name=>[name,cache.get(name)?.photo]).filter(([,p])=>p));
  }
  return {lookup,fromWork};
}
