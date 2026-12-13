const path='/api/library/metadata';
const legacy={repair:'azure.libraryRepairs',edit:'azure.workCorrections'};
export function libraryMetadata(request,storage){
  const repair=Object.create(null),edit=Object.create(null);
  const apply=({kind,key,value})=>{
    const target=kind==='edit'?edit:repair;
    if(value===null)delete target[key];else target[key]=value;
  };
  async function write(rows,migration=false){
    const saved=await request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rows,migration})});
    if(!Array.isArray(saved)||saved.length!==rows.length||saved.some((r,i)=>r.key!==rows[i].key||r.kind!==rows[i].kind))throw Error('Unconfirmed metadata');
    saved.forEach(apply);
  }
  async function hydrate(){
    let failed=false;
    for(const [kind,id] of Object.entries(legacy)){
      try{
        const raw=storage.getItem(id);
        if(!raw)continue;
        const old=JSON.parse(raw);
        if(!old||typeof old!=='object'||Array.isArray(old))throw Error('Invalid legacy data');
        const rows=Object.entries(old).map(([key,value])=>({kind,key,value}));
        rows.forEach(apply);
        let batch=[],size=0;
        for(const row of rows){
          const bytes=new TextEncoder().encode(JSON.stringify(row)).length+1;
          if(batch.length&&(size+bytes>400000||batch.length===100)){
            await write(batch,true);batch=[];size=0;
          }
          batch.push(row);size+=bytes;
        }
        if(batch.length)await write(batch,true);
        if(storage.getItem(id)===raw)storage.removeItem(id);
      }catch{failed=true;}
    }
    let cursor=0;
    do{
      const result=await request(path+'?cursor='+cursor);
      result.rows.forEach(apply);
      cursor=result.next;
    }while(cursor!==null);
    if(failed)throw Error('Legacy data retained');
  }
  return {repair,edit,hydrate,save:(kind,key,value)=>write([{kind,key,value}])};
}
