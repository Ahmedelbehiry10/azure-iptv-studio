export const moods={laugh:['عاوز أضحك','Make me laugh'],light:['خفيف قبل النوم','Wind down'],thrill:['شدّ أعصابي','Suspense'],explore:['عاوز أكتشف','Learn something']};
export function filmMinutes(item={}){
  const valid=n=>Number.isFinite(n)&&n>0&&n<=1440?Math.ceil(n):0;
  const s=valid(Number(item.duration_secs)/60);
  if(s)return s;
  const d=String(item.duration||'').trim();
  const parts=d.match(/^(\d{1,2}):([0-5]\d):([0-5]\d)$/);
  if(parts)return valid(+parts[1]*60 + +parts[2] + +parts[3]/60);
  const mins=d.match(/^(\d+)\s*(?:min(?:utes?)?|دقيقة|دقائق)$/i);
  return valid(Number(mins?.[1]||item.runtime_minutes||item.duration_minutes||item.filmMinutes));
}
export function fitsMood(key,tags,genre){
  if(!key)return true;
  const has=k=>tags.includes(k);
  const tense=has('crime')||has('horror')||/اثار[هة]|تشويق|غموض|\b(thriller|mystery|suspense)\b/i.test(String(genre).replace(/[أإآ]/g,'ا'));
  if(key==='laugh')return has('comedy');
  if(key==='light')return !tense&&!has('action')&&(has('family')||has('comedy')||/رومانسي|\bromance\b/i.test(genre));
  if(key==='thrill')return tense||has('action');
  return key==='explore'&&has('doc');
}