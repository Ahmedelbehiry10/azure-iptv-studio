/** Playlist Studio: stable manual ordering across media types and subscriptions.
 * Entries here contain only catalog IDs and display metadata, never playback URLs or credentials.
 */
export function selectionKey(profile, type, id) {
  return JSON.stringify([String(profile), String(type), String(id)]);
}
export function normalizeEpisodeOrder(input) {
  if (!Array.isArray(input)) return [];
  const seen = new Set(), out = [];
  for (const episode of input.slice(0,3000)) {
    if (!episode || episode.id == null) continue;
    const id=String(episode.id).trim().slice(0,120);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({id, season:String(episode.season??'').slice(0,20),
      number:String(episode.number??'').slice(0,20),
      title:String(episode.title??'').replace(/[\r\n\x00-\x1f]/g,' ').slice(0,180)});
  }
  return out;
}
export function setEpisodeOrder(rows, key, order, custom=true) {
  return normalizeSelection(rows.map(row=>row.key===key && row.type==='series' ?
    {...row,episodeMode:custom?'custom':'all',episodeOrder:custom?normalizeEpisodeOrder(order):[]} : row));
}
export function orderEpisodeEntries(row,entries) {
  if(row.type!=='series' || row.episodeMode!=='custom')return entries;
  const wanted=normalizeEpisodeOrder(row.episodeOrder);
  if(!wanted.length)throw new Error(`لم تختر حلقات للمسلسل ${row.name}`);
  const byId=new Map(entries.map(x=>[String(x.episodeId||''),x]));
  const missing=wanted.filter(x=>!byId.has(x.id));
  if(missing.length)throw new Error(`تعذر العثور على ${missing.length} حلقة مختارة من «${row.name}». لم يتم تصدير قائمة ناقصة.`);
  return wanted.map(x=>byId.get(x.id));
}
export function normalizeSelection(input) {
  if (!Array.isArray(input)) return [];
  const result = [], seen = new Set();
  for (const row of input.slice(0, 3000)) {
    if (!row || !['live','movie','series'].includes(row.type)) continue;
    if (!row.profile || row.id == null || String(row.id) === '') continue;
    const profile = String(row.profile).slice(0, 150), id = String(row.id).slice(0, 150);
    const key = selectionKey(profile, row.type, id);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ key, profile, type: row.type, id,
      name: String(row.name || id).slice(0, 350), sourceName: String(row.sourceName || '').slice(0, 180),
      alias: String(row.alias || '').replace(/[\r\n\x00-\x1f]/g,' ').trim().slice(0, 200),
      group: String(row.group || '').replace(/[\r\n\x00-\x1f]/g,' ').trim().slice(0, 150),
      episodeMode:row.type==='series' && row.episodeMode==='custom'?'custom':'all',
      episodeOrder:row.type==='series'&&row.episodeMode==='custom'?normalizeEpisodeOrder(row.episodeOrder):[],
      pickedOrder: Number.isSafeInteger(row.pickedOrder) && row.pickedOrder >= 0 ? row.pickedOrder : result.length });
  }
  return result;
}
/** Keep editable playlist metadata bound to immutable profile+type+catalog ID. */
export function updateSelectionMetadata(rows,key,{alias='',group=''}={}) {
  return normalizeSelection(rows.map(row=>row.key===key?{...row,alias,group}:row));
}
/** Apply user-defined labels/groups after provider results have been safely resolved. */
export function customizeOrderedEntries(rows, fetchedGroups) {
  const byKey=new Map();
  for (const group of fetchedGroups) for (const entry of group.entries||[]) {
    const key=selectionKey(group.profile,group.type,entry.parentId);
    if(!byKey.has(key))byKey.set(key,[]);
    byKey.get(key).push(entry);
  }
  return rows.flatMap(row=>orderEpisodeEntries(row,byKey.get(row.key)||[]).map(entry=>{
    const alias=String(row.alias||'').trim();
    let name=entry.name;
    let group=entry.group;
    if(alias){
      if(row.type==='series') {
        const original=String(row.name||'');
        name=original && String(name).startsWith(original) ? alias+String(name).slice(original.length) : alias+' - '+name;
        if(!row.group && original && String(group||'').startsWith(original))group=alias+String(group).slice(original.length);
      } else name=alias;
    }
    if(row.group)group=row.group;
    return {...entry,name,group};
  }));
}
export function addSelection(rows, candidate) {
  const normalized = normalizeSelection([candidate]);
  if (!normalized.length) return rows;
  const item = normalized[0];
  if (rows.some(x => x.key === item.key) || rows.length >= 3000) return rows;
  const nextOrder = rows.reduce((max, x) => Math.max(max, x.pickedOrder), -1) + 1;
  return [...rows, { ...item, pickedOrder: nextOrder }];
}
export function removeSelection(rows, key) { return rows.filter(x => x.key !== key); }
export function moveSelection(rows, fromKey, toKey) {
  const from = rows.findIndex(x => x.key === fromKey), to = rows.findIndex(x => x.key === toKey);
  if (from < 0 || to < 0 || from === to) return rows;
  const result = rows.slice(), [item] = result.splice(from, 1); result.splice(to, 0, item);
  return result;
}
export function shiftSelection(rows, key, offset) {
  const i = rows.findIndex(x => x.key === key);
  if (i < 0) return rows;
  const target = Math.max(0, Math.min(rows.length - 1, i + offset));
  return moveSelection(rows, key, rows[target].key);
}
export function sortSelection(rows, mode) {
  const arr = rows.slice();
  const nameCompare = (a,b) => a.name.localeCompare(b.name, 'ar', {numeric:true,sensitivity:'base'});
  if (mode === 'picked') return arr.sort((a,b) => a.pickedOrder - b.pickedOrder);
  if (mode === 'name') return arr.sort(nameCompare);
  if (mode === 'name-desc') return arr.sort((a,b) => nameCompare(b,a));
  if (mode === 'type') return arr.sort((a,b)=>a.type.localeCompare(b.type) || nameCompare(a,b));
  if (mode === 'source') return arr.sort((a,b)=>a.sourceName.localeCompare(b.sourceName,'ar') || nameCompare(a,b));
  return arr;
}
/** Group requests efficiently, but reconstruct in exact user-picked order afterwards. */
export function groupedSelections(rows) {
  const grouped = new Map();
  for (const item of rows) {
    const key = JSON.stringify([item.profile, item.type]);
    if (!grouped.has(key)) grouped.set(key, { profile:item.profile, type:item.type, ids:[] });
    grouped.get(key).ids.push(item.id);
  }
  return [...grouped.values()];
}
export function restoreEntryOrder(rows, fetchedGroups) {
  const bySelectionKey = new Map();
  for (const {profile,type,entries} of fetchedGroups) {
    for (const entry of entries || []) {
      const key = selectionKey(profile, type, entry.parentId);
      if (!bySelectionKey.has(key)) bySelectionKey.set(key, []);
      bySelectionKey.get(key).push(entry);
    }
  }
  return rows.flatMap(row => bySelectionKey.get(row.key) || []);
}
/** Optional duplicate collapse; keeps the first chosen item and its current position. */
export function removeDuplicateNames(rows) {
  const seen=new Set();
  return normalizeSelection(rows).filter(row=>{
    const label=String(row.name||'').normalize('NFKC').toLocaleLowerCase()
      .replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
      .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    const key=`${row.type}:${label}`;
    if(!label||seen.has(key))return false;
    seen.add(key);return true;
  });
}
