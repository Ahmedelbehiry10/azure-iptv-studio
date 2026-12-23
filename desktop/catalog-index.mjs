/**
 * NOVA 4.4: optional on-disk index of *sanitized Xtream catalog metadata*.
 * No stream URLs, Xtream credentials or media grants are ever persisted here.
 * Requires a Node/Electron runtime exposing node:sqlite; the app retains its
 * pre-4.4 catalog path when SQLite is unavailable.
 */
import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { normalizeSearchText } from '../public/shared/nova-search.js';

const TYPES = new Set(['live','movie','series']);
const SORTS = {
  default: 'ordinal ASC',
  'name-asc': 'name_search ASC, ordinal ASC',
  'name-desc': 'name_search DESC, ordinal ASC',
  newest: 'date_value DESC, ordinal ASC',
  oldest: 'date_value ASC, ordinal ASC',
  rating: 'rating_value DESC, ordinal ASC'
};
function boundedInt(value, fallback, min, max) {
  const n = Number(value);
  return Number.isInteger(n) ? Math.min(max, Math.max(min,n)) : fallback;
}
function safeRow(row) {
  if (!row || typeof row !== 'object') return null;
  const id=String(row.id||'').slice(0,40);
  if (!id) return null;
  const get=(key,max)=>String(row[key]??'').slice(0,max);
  // Artwork can carry expiring tokens; never keep embedded credentials in the
  // persistent index. Covers with credential-like query fields are omitted.
  let logo='';
  try{
    const url=new URL(get('logo',2000));
    if(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password&&
       ![...url.searchParams.keys()].some(key=>/^(?:user(?:name)?|pass(?:word)?|token|auth|api_?key|key|signature)$/i.test(key))){logo=url.href;}
  }catch{}

  return {
    id, name:get('name',400), categoryId:get('categoryId',100), logo,
    imdb:get('imdb',14),tmdb:get('tmdb',10),genre:get('genre',160),cast:get('cast',1500),plot:get('plot',16000),
    rating:get('rating',30), year:get('year',40), added:get('added',40),
    extension:get('extension',12), epgId:get('epgId',120)
  };
}
function escapeLike(term) { return term.replace(/[!%_]/g, char=>'!'+char); }
import {setImmediate as tick} from 'node:timers/promises';
import {eased} from './breathe.mjs';
export async function createCatalogIndex(dataDir, {sqliteModule}={}) {
  let mod=sqliteModule;
  if (!mod) {
    try { mod=await import('node:sqlite'); } catch { return null; }
  }
  if (typeof mod.DatabaseSync!=='function') return null;
  await mkdir(dataDir,{recursive:true,mode:0o700});
  const db=new mod.DatabaseSync(join(dataDir,'catalog-v44.sqlite'));
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS items (
      profile TEXT NOT NULL, type TEXT NOT NULL, id TEXT NOT NULL,
      ordinal INTEGER NOT NULL, name_search TEXT NOT NULL,
      category TEXT NOT NULL, date_value REAL NOT NULL, rating_value REAL NOT NULL,
      item_json TEXT NOT NULL, PRIMARY KEY(profile,type,id)
    );
    CREATE INDEX IF NOT EXISTS idx_items_profile_category ON items(profile,type,category,ordinal);
    CREATE INDEX IF NOT EXISTS idx_items_profile_sort ON items(profile,type,ordinal);
    CREATE INDEX IF NOT EXISTS idx_items_profile_rating ON items(profile,type,rating_value);
    CREATE TABLE IF NOT EXISTS snapshots (profile TEXT NOT NULL, type TEXT NOT NULL, at INTEGER NOT NULL,
      row_count INTEGER NOT NULL, PRIMARY KEY(profile,type));`);
  // A new list is written beside the present one, a little at a time, and then takes its place at once.
  if(!db.prepare('PRAGMA table_info(snapshots)').all().some(c=>c.name==='slot'))db.exec("ALTER TABLE snapshots ADD COLUMN slot TEXT NOT NULL DEFAULT ''");
  const slotRead=db.prepare('SELECT slot FROM snapshots WHERE profile=? AND type=?'),slot=(profile,type)=>type+(slotRead.get(profile,type)?.slot||'');
  const part=db.prepare('DELETE FROM items WHERE rowid IN (SELECT rowid FROM items WHERE profile=? AND type=? LIMIT 300)');
  const values=raw=>{
    const item=safeRow(raw);if(!item)return null;
    const date=Number(item.year?.match(/\b(?:19|20)\d{2}\b/)?.[0]) || Number(item.added)||0;
    return [item.id,normalizeSearchText(item.name),item.categoryId,date,Number(item.rating)||0,JSON.stringify(item)];
  };
  async function empty(profile,place){while(!closed&&part.run(profile,place).changes)await tick();}
  let closed=false,cleaning=Promise.resolve();
  const insert=db.prepare(`INSERT INTO items(profile,type,id,ordinal,name_search,category,date_value,rating_value,item_json) VALUES (?,?,?,?,?,?,?,?,?)`);
  const clear=db.prepare('DELETE FROM items WHERE profile=? AND type=?');
  const snapshotWrite=db.prepare('INSERT OR REPLACE INTO snapshots(profile,type,at,row_count,slot) VALUES(?,?,?,?,?)');
  const snapshotRead=db.prepare('SELECT at,row_count AS count FROM snapshots WHERE profile=? AND type=?');
  const forgetItems=db.prepare('DELETE FROM items WHERE profile=?');
  const forgetSnapshots=db.prepare('DELETE FROM snapshots WHERE profile=?');
  return {
    replace(profile,type,rows,at=Date.now()) {
      if (!TYPES.has(type) || !Array.isArray(rows) || rows.length>60000) throw new Error('Invalid catalog index');
      db.exec('BEGIN IMMEDIATE');
      try {
        const place=slot(profile,type);
        clear.run(profile,place);
        let index=0;
        const seen=new Set();
        for(const raw of rows) {
          const made=values(raw);
          if (!made || seen.has(made[0])) continue;
          seen.add(made[0]);
          insert.run(profile,place,made[0],index++,...made.slice(1));
        }
        snapshotWrite.run(profile,type,at,index,place.slice(type.length));
        db.exec('COMMIT');
        return index;
      } catch(err) {db.exec('ROLLBACK');throw err;}
    },
    /** The same without holding anybody up. */
    async refresh(profile,type,rows,at=Date.now()) {
      if (!TYPES.has(type) || !Array.isArray(rows) || rows.length>60000) throw new Error('Invalid catalog index');
      const old=slot(profile,type),place=old===type?type+'~':type,seen=new Set(),list=[];
      // What is left of an earlier list is gone before its place is written to again.
      await cleaning;
      await eased(rows,raw=>{const made=values(raw);if(made&&!seen.has(made[0])){seen.add(made[0]);list.push(made);}});
      await empty(profile,place);
      for(let i=0;i<list.length;i+=250){
        if(closed)return 0;
        db.exec('BEGIN IMMEDIATE');
        try{list.slice(i,i+250).forEach((v,k)=>insert.run(profile,place,v[0],i+k,...v.slice(1)));db.exec('COMMIT');}catch(err){db.exec('ROLLBACK');throw err;}
        await tick();
      }
      if(closed)return 0;
      snapshotWrite.run(profile,type,at,list.length,place.slice(type.length));
      cleaning=cleaning.then(()=>empty(profile,old)).catch(()=>{});
      return list.length;
    },
    // Replaces the provider's rating with the scores the app gathered, for the "highest rated" order.
    rate(profile,type,score) {
      const rows=db.prepare('SELECT id,rating_value,item_json FROM items WHERE profile=? AND type=?').all(profile,slot(profile,type));
      const now=new Map(rows.map(r=>[r.id,r.rating_value])),change=score(rows.map(r=>JSON.parse(r.item_json))).filter(([id,v])=>now.has(id)&&now.get(id)!==v);
      if(!change.length)return 0;
      const put=db.prepare('UPDATE items SET rating_value=? WHERE profile=? AND type=? AND id=?');
      db.exec('BEGIN IMMEDIATE');
      try{for(const [id,value] of change)put.run(value,profile,slot(profile,type),id);db.exec('COMMIT');}catch(err){db.exec('ROLLBACK');throw err;}
      return change.length;
    },
    snapshot(profile,type) {
      return snapshotRead.get(profile,type)||null;
    },
    page(profile,type,{category='',query='',offset=0,limit=60,sort='default'}={}) {
      if (!TYPES.has(type)) throw new Error('Invalid catalog type');
      const safeOffset=boundedInt(offset,0,0,1000000);
      const safeLimit=boundedInt(limit,60,1,120);
      const where=['profile=?','type=?'];const args=[profile,slot(profile,type)];
      if (category) {where.push('category=?');args.push(String(category).slice(0,100));}
      const words=normalizeSearchText(query).slice(0,140).split(' ').filter(Boolean).slice(0,8);
      for(const word of words) {where.push("name_search LIKE ? ESCAPE '!'");args.push('%'+escapeLike(word)+'%');}
      const clause=where.join(' AND ');
      const total=db.prepare(`SELECT COUNT(*) AS n FROM items WHERE ${clause}`).get(...args).n;
      const order=SORTS[sort] || SORTS.default;
      const rows=db.prepare(`SELECT item_json FROM items WHERE ${clause} ORDER BY ${order} LIMIT ? OFFSET ?`).all(...args,safeLimit,safeOffset);
      return {total,items:rows.map(x=>JSON.parse(x.item_json)),offset:safeOffset,limit:safeLimit};
    },
    forget(profile) {db.exec('BEGIN IMMEDIATE');try{forgetItems.run(profile);forgetSnapshots.run(profile);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}},
    close(){closed=true;db.close();}
  };
}
