/** Diacritic-insensitive Arabic/Latin search; cache normalized names by object reference. */
const normalizedNames = new WeakMap();
export function normalizeSearchText(input) {
  return String(input ?? '')
    .normalize('NFKC').toLocaleLowerCase()
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim().replace(/\s+/g, ' ');
}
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
