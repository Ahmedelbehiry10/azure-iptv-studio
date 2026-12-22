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
// Some sources cut a story in the middle of a character and leave a "\uFFFD" behind. End it at the last whole sentence.
export function tidyPlot(value){
  let text=String(value||'').trim();
  const broken=/\s*\uFFFD[\s.…\uFFFD]*$/.exec(text);
  if(broken){
    text=text.slice(0,broken.index);
    const ends=[...text.matchAll(/[.!?؟。](?=\s|$)/g)],last=ends.at(-1)?.index??-1;
    text=last>text.length*.55?text.slice(0,last+1):text.replace(/\s+\S*$/,'')+'…';
  }
  return text.replace(/\uFFFD/g,'');
}
export function bestStory(rows,lang){
  const options=rows.filter(r=>typeof r?.plot==='string'&&r.plot.trim()&&!/^(?:n\/a|null|undefined|-+)$/i.test(r.plot.trim()))
    .map(r=>({...r,plot:tidyPlot(r.plot),plotLang:/[\u0600-\u06ff]/.test(r.plot)?'ar':r.plotLang||r.lang||'en'}));
  return options.sort((a,b)=>Number(b.plotLang===lang)-Number(a.plotLang===lang)||b.plot.length-a.plot.length)[0]||{};
}
