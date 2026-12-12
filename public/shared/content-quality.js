export function mergeScores(...lists){
  const seen=new Set(), scores=[];
  for(const list of lists)for(const row of Array.isArray(list)?list:[]){
    const name=String(row?.name||'').trim();
    const id=/^(imdb|internet movie database)$/i.test(name)?'imdb':name.toLowerCase();
    const rating=Number(String(row?.rating??'').trim().replace(',','.'));
    if(!id||seen.has(id)||!(rating>0&&rating<=10))continue;
    seen.add(id);scores.push({...row,name,rating});
  }
  return scores;
}
export function bestStory(rows,lang){
  const options=rows.filter(r=>typeof r?.plot==='string'&&r.plot.trim()&&!/^(?:n\/a|null|undefined|-+)$/i.test(r.plot.trim()))
    .map(r=>({...r,plot:r.plot.trim(),plotLang:/[\u0600-\u06ff]/.test(r.plot)?'ar':r.plotLang||r.lang||'en'}));
  return options.sort((a,b)=>Number(b.plotLang===lang)-Number(a.plotLang===lang)||b.plot.length-a.plot.length)[0]||{};
}
