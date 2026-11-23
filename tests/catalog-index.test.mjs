import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCatalogIndex } from '../desktop/catalog-index.mjs';

async function inTemp(run){
  const dir=await mkdtemp(join(tmpdir(),'nova44-index-'));
  try{
    const idx=await createCatalogIndex(dir);
    if(!idx)return; // Node <22 fallback remains available
    try{await run(idx,dir);}finally{idx.close();}
  }finally{await rm(dir,{recursive:true,force:true});}
}
test('SQLite paging preserves provider order and never writes stream URLs or credentials',async()=>{
  await inTemp(async(index,dir)=>{
    index.replace('profile-1','movie',[
      {id:'9',name:'ثاني فيلم',categoryId:'A',url:'https://example.test/secret-user:password/movie.mp4'},
      {id:'3',name:'أول فيلم',categoryId:'B',logo:'https://example.test/logo.jpg'},
      {id:'7',name:'Movie Z',categoryId:'A',rating:'4.6'},
      {id:'9',name:'DUPLICATE',categoryId:'A'}]);
    const page=index.page('profile-1','movie',{limit:2});
    assert.equal(page.total,3);
    assert.deepEqual(page.items.map(x=>x.id),['9','3']);
    assert.equal(index.page('profile-1','movie',{limit:2,offset:2}).items[0].id,'7');
    assert.ok(!JSON.stringify(index.page('profile-1','movie',{limit:9}).items).includes('password'));
    assert.deepEqual(index.page('profile-1','movie',{category:'A'}).items.map(x=>x.id),['9','7']);
  });
});
test('Arabic normalized multiword search, rating and sort direction work across pages',async()=>{
  await inTemp(async(index)=>{
    index.replace('p','series',[
      {id:'1',name:'الإِمبراطُور الجزء الأول',rating:'3'},
      {id:'2',name:'الامبراطور الجزء الثاني',rating:'5'},
      {id:'3',name:'Comedy Show',rating:'4'}]);
    assert.deepEqual(index.page('p','series',{query:'إمبراطور الجزء'}).items.map(x=>x.id),['1','2']);
    assert.deepEqual(index.page('p','series',{sort:'rating'}).items.map(x=>x.id),['2','3','1']);
    assert.equal(index.page('p','series',{query:'%NoSuchTitle'}).total,0,'SQL wildcards are literal');
    assert.equal(index.page('p','series',{limit:10000}).limit,120);
  });
});
test('catalog snapshots persist after reopening and delete per profile',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'nova44-reopen-'));
  try{
    let index=await createCatalogIndex(dir);
    if(!index)return;
    index.replace('p','live',[{id:'100',name:'News'}],12345);
    index.close();
    index=await createCatalogIndex(dir);
    assert.deepEqual({...index.snapshot('p','live')},{at:12345,count:1});
    assert.equal(index.page('p','live').total,1);
    index.forget('p');
    assert.equal(index.snapshot('p','live'),null);
    assert.equal(index.page('p','live').total,0);
    index.close();
  }finally{await rm(dir,{recursive:true,force:true});}
});
