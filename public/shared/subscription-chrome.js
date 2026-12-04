// Date-only subscription information; never infer provider activation from a future date.
const DAY=86400000;
export function subscriptionChrome(profile,now=new Date()){
  if(!profile)return {state:'none',days:null,date:null};
  const raw=String(profile.expires??'');
  const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  let date=null,days=null;
  if(match){
    const utc=new Date(raw+'T00:00:00Z');
    if(Number.isFinite(utc.getTime())&&utc.toISOString().slice(0,10)===raw){
      date=raw;
      days=Math.round((utc.getTime()-Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))/DAY);
    }
  }
  const status=String(profile.status??'').trim().toLowerCase();
  let state='unknown';
  if(status==='expired'||(days!==null&&days<0))state='expired';
  else if(['disabled','banned','inactive','suspended'].includes(status))state='inactive';
  else if(profile.failed)state='unknown';
  else if(days!==null&&days<=7)state='soon';
  else if(status==='active')state='active';
  else if(days!==null)state='dated';
  else if(profile.unlimited)state='unlimited';
  return {state,days,date};
}
