import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,rm} from 'node:fs/promises';
import {castPhotos,castPage,sameName,workTitle} from '../desktop/cast-photos.mjs';

const thumb=n=>({source:'https://thumb.wikimedia.org/x/'+n+'.jpg?utm_source=a'});
function web({fail=()=>false}={}){
  const calls=[];
  const pages={
    'عادل إمام':{description:'ممثل مصري',thumbnail:thumb('adel')},
    'محمد رمضان':{description:'صفحة توضيح ويكيميديا',thumbnail:thumb('wrong')},'محمد رمضان (ممثل)':{description:'ممثل ومغني مصري',thumbnail:thumb('ramadan')},
    'أحمد راتب':{description:'ممثل مصري',langlinks:[{title:'Ahmed Rateb (actor)'}]},
    'Same Name':{description:'British politician',thumbnail:thumb('politician')}
  };
  const people={'Ahmed Rateb':[{person:{id:7,name:'Ahmed Rateb',image:{medium:'http://static.tvmaze.com/r.jpg'}}}],'Tim Hanks':[{person:{id:8,name:'Tom Hanks',image:{medium:'https://static.tvmaze.com/t.jpg'}}}],
    'Odd Host':[{person:{id:9,name:'Odd Host',image:{medium:'https://evil.example/x.jpg'}}}]};
  const fetchImpl=async url=>{
    calls.push(url);const u=new URL(url);if(fail(u))return new Response('',{status:429});
    if(u.hostname==='api.tvmaze.com')return Response.json(people[u.searchParams.get('q')]||[]);
    if(u.searchParams.get('generator'))return Response.json({query:{pages:u.searchParams.get('gsrsearch')==='Dalal Abdelaziz'?[{index:1,title:'Amy Ghanem',description:'Egyptian actress',thumbnail:thumb('amy')},{index:2,title:'Dalal Abdel Aziz',description:'Egyptian actress',thumbnail:thumb('dalal')}]:[]}});
    return Response.json({query:{pages:u.searchParams.get('titles').split('|').map(title=>pages[title]?{title,...pages[title]}:{title,missing:true})}});
  };
  return {calls,fetchImpl};
}
test('photos come only from performers whose name matches',async()=>{
  const w=web(),p=castPhotos({fetchImpl:w.fetchImpl});
  const r=await p.lookup(['عادل إمام','محمد رمضان','أحمد راتب','Same Name','Dalal Abdelaziz','Tim Hanks','Odd Host']);
  assert.deepEqual(Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v.url])),{'عادل إمام':'https://thumb.wikimedia.org/x/adel.jpg','محمد رمضان':'https://thumb.wikimedia.org/x/ramadan.jpg','أحمد راتب':'https://static.tvmaze.com/r.jpg','Dalal Abdelaziz':'https://thumb.wikimedia.org/x/dalal.jpg'});
});
test('answers are kept, missing ones included, but a refused request is asked again',async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'azure-faces-'));
  try{
    const file=path.join(dir,'p.json'),w=web();
    await castPhotos({fetchImpl:w.fetchImpl,file}).lookup(['عادل إمام','مجهول تماما']);const n=w.calls.length;
    const again=castPhotos({fetchImpl:w.fetchImpl,file});assert.ok((await again.lookup(['عادل إمام','مجهول تماما']))['عادل إمام']);assert.equal(w.calls.length,n);
    let down=true;const q=web({fail:()=>down}),r=castPhotos({fetchImpl:q.fetchImpl});
    assert.deepEqual(await r.lookup(['عادل إمام']),{});down=false;assert.ok((await r.lookup(['عادل إمام']))['عادل إمام']);
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('spellings of one name match, different people do not',()=>{
  for(const [a,b] of [['Dalal Abdelaziz','Dalal Abdel Aziz'],['Sherine Saif El Nasr','Shereen Seif El-Nasr'],['عادل إمام','عادل امام'],['Adel Emam','Adel Imam']])assert.ok(sameName(a,b),a+' / '+b);
  for(const [a,b] of [['Tom Hanks','Tim Hanks'],['Hassan Fahmy','Hussein Fahmy'],['حسن فهمي','Hussein Fahmy'],['حسن فهمي','حسين فهمي'],['Yousra','Yosra El Lozy'],['Ahmed Zaki','Mona Zaki'],['Emma Stone','Sharon Stone']])assert.ok(!sameName(a,b),a+' / '+b);
});

const row=(id,name,image,en='')=>`<li><div class="thumbnail-wrapper"><a href="/${en}person/${id}/"><img class="lazy-loaded th" data-src="${image}" src="" /></a><ul class="description"><li><a href="/${en}person/${id}/">${name}</a></li><li class="subheader">&nbsp; (دور)</li></ul></div></li>`;
const img=n=>'https://media0110.elcinema.com/uploads/_315x420_'+n+'.jpg';
test('a title\'s own cast page gives its photos, in the language of the credits',async()=>{
  const calls=[],fetchImpl=async url=>{calls.push(url);return new Response(url.includes('/en/')?row(3,'Adel Imam',img('c'),'en/'):row(1,'عبدالعظيم عبدالحق',img('a'))+row(2,'محمد يوسف',img('b'))+row(5,'محمد يوسف',img('z'))+row(4,'غريب','https://evil.example/x.jpg'));};
  const p=castPhotos({fetchImpl,identify:async w=>w.title==='فيلم'?{elcinema:'77'}:null}),work={title:'فيلم',type:'movie',year:'1996'};
  const r=await p.fromWork(['عبد العظيم عبد الحق','محمد يوسف','غريب','Adel Emam'],work);
  assert.deepEqual(Object.keys(r),['عبد العظيم عبد الحق','Adel Emam']);assert.equal(r['Adel Emam'].url,img('c'));
  await p.fromWork(['Adel Emam'],work);assert.deepEqual(calls,['https://elcinema.com/work/77/cast','https://elcinema.com/en/work/77/cast']);
  assert.deepEqual(await p.fromWork(['Adel Emam'],{title:'غير معروف',type:'movie'}),{});
  assert.equal(castPage('<p>changed page</p>').length,0);
});
test('a performer without a Wikipedia photo gets the linked one',async()=>{
  const fetchImpl=async url=>{const u=new URL(url);
    if(u.hostname==='ar.wikipedia.org')return Response.json({query:{pages:[{title:'كمال الشناوي',description:'ممثل مصري',pageprops:{wikibase_item:'Q1'}},{title:'ممثلة ما',description:'ممثلة',pageprops:{wikibase_item:'Q2'}}]}});
    if(u.hostname==='query.wikidata.org')return Response.json({results:{bindings:[{i:{value:'http://www.wikidata.org/entity/Q1'},person:{value:'55'}},{i:{value:'http://www.wikidata.org/entity/Q2'},img:{value:'http://commons.wikimedia.org/wiki/Special:FilePath/A%20b.jpg'}}]}});
    if(u.pathname==='/person/55/')return new Response('<meta property="og:image" content="'+img('k')+'" />');
    return Response.json([]);};
  const r=await castPhotos({fetchImpl}).lookup(['كمال الشناوي','ممثلة ما']);
  assert.equal(r['كمال الشناوي'].url,img('k'));assert.equal(r['ممثلة ما'].url,'https://commons.wikimedia.org/wiki/Special:FilePath/A%20b.jpg?width=500');
});
test('provider marks are removed from the title',()=>{assert.equal(workTitle('النوم في العسل (1996) | FHD','movie'),'النوم في العسل');});
