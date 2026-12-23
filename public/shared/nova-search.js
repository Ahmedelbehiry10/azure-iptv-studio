/** Diacritic-insensitive Arabic/Latin search; cache normalized names by object reference. */
const normalizedNames = new WeakMap();
/** Remembers the answers for short texts: the names of a library are asked for again and again. */
export function remembered(work,max=150000){
  const kept=new Map();
  return input=>{const key=String(input??'');if(key.length>200)return work(key);let v=kept.get(key);if(v===undefined){v=work(key);if(kept.size>=max)kept.clear();kept.set(key,v);}return v;};
}
export const normalizeSearchText=remembered(input=>input
    .normalize('NFKC').toLocaleLowerCase()
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim().replace(/\s+/g, ' '));
export function searchCatalog(rows, input, limit = Infinity) {
  if (!Array.isArray(rows)) return [];
  const query = normalizeSearchText(input);
  if (!query) return rows.slice(0, Number.isFinite(limit) ? Math.max(0,limit) : rows.length);
  const words = query.split(' ').filter(Boolean), result=[];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    let name=normalizedNames.get(row);
    if (name === undefined) { name=normalizeSearchText(row.name);normalizedNames.set(row,name); }
    if (words.every(word => name.includes(word))) {
      result.push(row);
      if (result.length >= limit) break;
    }
  }
  return result;
}
