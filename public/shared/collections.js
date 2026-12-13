export const collections={
  top:['تقييم ٨ فأعلى','Rated 8+'], classic:['قبل ٢٠٠٠','Before 2000'], modern:['من ٢٠٢٠','Since 2020'],
  multi:['أكثر من اشتراك','Multiple subscriptions'],uhd:['جودة 4K','4K'],
  comedy:['كوميديا','Comedy'],action:['أكشن','Action'],drama:['دراما','Drama'],crime:['جريمة','Crime'],
  science:['خيال علمي','Sci-fi'],doc:['وثائقيات','Documentaries'],family:['عائلي','Family'],horror:['رعب','Horror'],sports:['رياضة','Sports']
};
const genres={
  comedy:/كوميد|كومد|\bcomedy\b/, action:/اكشن|حرك[ةه]|\baction\b/, drama:/درام|\bdrama\b/,
  science:/خيال علمي|\bsci[ -]?fi\b|science fiction/,crime:/جريم|جرائم|\bcrime\b/,
  doc:/وثائق|\bdocumentar(?:y|ies)\b/, family:/عائلي|اطفال|\b(?:family|kids)\b/,
  horror:/رعب|\bhorror\b/,sports:/رياض[ية]|\bsports?\b/
};
export function tagsFor(source,type){
  const text=[source.genre,source.category].join(' ').toLowerCase().replace(/[أإآ]/g,'ا').replace(/[\u064b-\u065fـ]/g,'');
  const tags=[];
  for(const [key,re] of Object.entries(genres))if(re.test(text))tags.push(key);
  if(/\b(?:uhd|4k|2160p)\b/i.test(source.name+' '+text))tags.push('uhd');
  if(type!=='live'){
    const score=Number(String(source.rating||'').replace(',','.'));
    if(score>=8&&score<=10)tags.push('top');
  }
  return tags;
}
export function classify(groups,filter,byItem){
  const counts={all:groups.length}, chosen=[];
  for(const group of groups){
    const keys=new Set();
    let first;
    for(const s of group.sources){
      first??=s.profile;
      if(first!==s.profile)keys.add('multi');
      for(const tag of byItem.get(s.profile+'|'+s.type+'|'+s.id)||[])keys.add(tag);
    }
    const year=Number(group.year);
    if(group.type!=='live'&&year>=1888&&year<2000)keys.add('classic');
    if(group.type!=='live'&&year>=2020&&year<=new Date().getFullYear()+1)keys.add('modern');
    for(const k of keys)counts[k]=(counts[k]||0)+1;
    if(!filter||keys.has(filter))chosen.push(group);
  }
  return {counts,chosen};
}