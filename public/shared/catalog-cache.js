/** IndexedDB catalog cache. Never stores Xtream credentials or raw M3U URL items. */
const DB_NAME='nova.catalog.cache.v1';
const STORE='catalogs';
const MAX_ENTRIES=18;
let opening;
function openCache() {
  if (typeof indexedDB==='undefined') return Promise.resolve(null);
  if (opening) return opening;
  opening = new Promise(resolve => {
    let req;
    try { req=indexedDB.open(DB_NAME,1); }
    catch { resolve(null); return; }
    req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE,{keyPath:'key'});};
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>resolve(null);
    req.onblocked=()=>resolve(null);
  });
  return opening;
}
function transaction(db, mode, run) {
  return new Promise(resolve => {
    if(!db) {resolve(null);return;}
    let tx;
    try {tx=db.transaction(STORE,mode);}
    catch {resolve(null);return;}
    const store=tx.objectStore(STORE);
    let req;
    try{req=run(store);}catch{resolve(null);return;}
    if(!req){tx.oncomplete=()=>resolve(true);tx.onerror=()=>resolve(null);return;}
    req.onsuccess=()=>resolve(req.result??null);
    req.onerror=()=>resolve(null);
  });
}
export function catalogCacheKey(profileId,type,category='') { return JSON.stringify([String(profileId),String(type),String(category)]); }
export async function readCachedCatalog(key, maxAgeMinutes, {allowStale=false}={}) {
  const db=await openCache(), row=await transaction(db,'readonly',store=>store.get(key));
  if(!row || !Array.isArray(row.items) || !Number.isFinite(row.at)) return null;
  const age=Date.now()-row.at;
  if(age<0 || age>(allowStale?7*86400000:maxAgeMinutes*60000)) return null;
  return {items:row.items,at:row.at,stale:age>maxAgeMinutes*60000};
}
export async function writeCachedCatalog(key,items) {
  // The caller must refuse M3U-source items, because their URLs can contain credentials.
  if(!Array.isArray(items) || items.length>60_000) return false;
  const db=await openCache();if(!db)return false;
  const safeItems=items.map(({id,name,logo,year,rating,added,extension,categoryId,epgId})=>({id,name,logo,year,rating,added,extension,categoryId,epgId}));
  const ok=await transaction(db,'readwrite',store=>store.put({key,items:safeItems,at:Date.now()}));
  // IDB put() returns the key; keep a hard cap on stale cache entries.
  if(ok===null)return false;
  try {
    const rows=await transaction(db,'readonly',store=>store.getAllKeys());
    if(Array.isArray(rows) && rows.length>MAX_ENTRIES) {
      const records=await transaction(db,'readonly',store=>store.getAll());
      if(Array.isArray(records)) {
        const oldest=records.sort((a,b)=>(a.at||0)-(b.at||0)).slice(0,rows.length-MAX_ENTRIES);
        for(const row of oldest)await transaction(db,'readwrite',store=>store.delete(row.key));
      }
    }
  }catch{/* nonessential cleanup */}
  return true;
}
export async function clearCachedCatalog(profileId=null) {
  const db=await openCache();if(!db)return false;
  if(profileId===null){await transaction(db,'readwrite',store=>store.clear());return true;}
  const rows=await transaction(db,'readonly',store=>store.getAllKeys());
  if(!Array.isArray(rows))return false;
  for(const key of rows) {
    try {if(JSON.parse(key)[0]===profileId)await transaction(db,'readwrite',store=>store.delete(key));}catch{}
  }
  return true;
}
