// Runtime of a film in whole minutes, or 0 when the provider's value is missing or ambiguous.
export function filmMinutes(item={}){
  const valid=n=>Number.isFinite(n)&&n>0&&n<=1440?Math.ceil(n):0;
  const s=valid(Number(item.duration_secs)/60);
  if(s)return s;
  const d=String(item.duration||'').trim();
  const parts=d.match(/^(\d{1,2}):([0-5]\d):([0-5]\d)(?:\.\d+)?$/);
  if(parts)return valid(+parts[1]*60 + +parts[2] + +parts[3]/60);
  const mins=d.match(/^(\d+)\s*(?:min(?:utes?)?|دقيقة|دقائق)$/i);
  return valid(Number(mins?.[1]||item.runtime_minutes||item.duration_minutes||item.filmMinutes));
}
export function lengthText(item,lang='ar'){
  const total=filmMinutes(item);
  if(!total){const raw=String(item?.duration||'').trim();return /^[\d:.\s]*$/.test(raw)?'':raw;}
  const h=Math.floor(total/60),m=total%60;
  if(lang!=='ar')return [h?h+'h':'',m?m+'m':''].filter(Boolean).join(' ');
  const hours=h===1?'ساعة':h===2?'ساعتان':h?h+' ساعات':'';
  const minutes=!m?'':m===1?'دقيقة':m===2?'دقيقتان':m<=10?m+' دقائق':m+' دقيقة';
  return hours&&minutes?hours+' و'+minutes:hours||minutes;
}
