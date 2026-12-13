import {DatabaseSync} from 'node:sqlite';

const limits={name:1024,year:32,imdb:32,tmdb:32,logo:8192,plot:64000,ratingCredit:256,rating:32,rating_5based:32,vote_average:32};
function validate({kind,key,value},migration){
  if(!['repair','edit'].includes(kind)||typeof key!=='string'||!/^[^:\s]{1,128}:(movie|series):.{1,256}$/u.test(key))throw Error('Invalid work key');
  if(value===null&&!migration&&kind==='edit')return;
  if(!value||typeof value!=='object'||Array.isArray(value)||!Object.keys(value).length)throw Error('Invalid work data');
  for(const [field,v] of Object.entries(value)){
    if(!Object.hasOwn(limits,field)||!['number','string'].includes(typeof v)||String(v).length>limits[field])throw Error('Invalid work field');
    if(field==='logo'&&v){
      const u=new URL(v);
      if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Invalid poster');
    }
  }
}
export function openWorkStore(file){
  const db=new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS metadata(kind TEXT NOT NULL,k TEXT NOT NULL,data TEXT,PRIMARY KEY(kind,k));');
  const get=db.prepare('SELECT data FROM metadata WHERE kind=? AND k=?');
  const put=db.prepare('INSERT INTO metadata(kind,k,data) VALUES(?,?,?) ON CONFLICT(kind,k) DO UPDATE SET data=excluded.data');
  const page=db.prepare('SELECT rowid AS cursor,kind,k AS key,data FROM metadata WHERE rowid>? AND data IS NOT NULL ORDER BY rowid LIMIT 100');
  function write(rows,migration=false){
    if(!Array.isArray(rows)||!rows.length||rows.length>100)throw Error('Invalid batch');
    db.exec('BEGIN IMMEDIATE');
    try{
      const result=[];
      for(const row of rows){
        validate(row,migration);
        const {kind,key}=row;
        const current=get.get(kind,key);
        if(!current||!migration){
          const value=kind==='repair'?{...JSON.parse(current?.data||'{}'),...row.value}:row.value;
          put.run(kind,key,value===null?null:JSON.stringify(value));
        }
        const saved=get.get(kind,key);
        if(!saved)throw Error('Missing work');
        result.push({kind,key,value:JSON.parse(saved.data)});
      }
      db.exec('COMMIT');
      return result;
    }catch(error){db.exec('ROLLBACK');throw error;}
  }
  function read(cursor=0){
    if(!Number.isSafeInteger(cursor)||cursor<0)throw Error('Invalid cursor');
    const rows=page.all(cursor);
    return {next:rows.length===100?rows.at(-1).cursor:null,rows:rows.map(({kind,key,data})=>({kind,key,value:JSON.parse(data)}))};
  }
  return {write,read,close:()=>db.close()};
}
