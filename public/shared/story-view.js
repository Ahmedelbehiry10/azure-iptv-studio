const arabic=s=>/[\u0600-\u06ff]/.test(s);
function inLanguage(text,lang,declared){
  if(!text)return false;
  if(lang==='ar'||arabic(text))return lang==='ar'&&arabic(text);
  if(declared)return declared===lang;
  const words={en:/\b(the|with|their|from|who|finds|when|after|must|his|her|and|about)\b/gi,fr:/\b(les|avec|dans|pour|une|leur|des|après|est|qui)\b/gi,it:/\b(gli|con|della|nel|per|una|che|suo|dopo)\b/gi,es:/\b(los|con|cuando|por|que|para|del|tras|las|una)\b/gi};
  const top=Object.entries(words).map(([l,re])=>[l,(text.match(re)||[]).length]).sort((a,b)=>b[1]-a[1]);return top[0][1]>0&&top[0][1]>top[1][1]&&top[0][0]===lang;
}
export function detailStory({provider,rated,detail,lang,label,escape:e}){
  const options=[detail.story,rated?.plot?{...rated,lang:rated.plotLang}:null,provider?{plot:provider,credit:label('المزود')}:null].filter(s=>s?.plot);
  const best=options.filter(s=>inLanguage(s.plot,lang,s.lang)).sort((a,b)=>b.plot.length-a.plot.length)[0];
  if(!best){const other=options[0];return '<div class="work-story"><p role="status">'+e(label(detail.storyPending?'جاري جلب النبذة…':'النبذة غير متاحة بهذه اللغة'))+'</p>'+(other?'<details><summary>'+e(label('عرض النبذة بلغتها الأصلية'))+'</summary><p dir="auto">'+e(other.plot)+'</p></details>':'')+'</div>';}
  const text=String(best.plot).trim(),cut=text.length>340?text.slice(0,300).search(/[.!؟?]\s+[^\s][\s\S]{0,100}$/):-1;
  const stop=cut>80?cut+1:text.lastIndexOf(' ',285);const short=text.length>340&&stop>0?text.slice(0,stop):text;
  const credit=best.url?'<a class="metadata-link" target="_blank" rel="noopener noreferrer" href="'+e(best.url)+'">'+e(best.credit)+'</a>':e(best.credit||'');
  return '<div class="work-story"><p class="cinema-description" dir="auto">'+e(short)+'</p>'+(short.length<text.length?'<details class="story-continuation" '+(detail.expanded?'open':'')+'><summary>'+e(label('النبذة الكاملة'))+'</summary><p dir="auto">'+e(text.slice(stop).trim())+'</p></details>':'')+(credit?'<small class="metadata-credit">'+e(label('مصدر النبذة'))+' · '+credit+'</small>':'')+'</div>';
}
export function detailScores(rated,detail,label,e){
  const scores=(rated?.sources||[]).filter(x=>x.name!=='Rotten Tomatoes');
  const rt=detail.rt||rated?.sources?.find(x=>x.name==='Rotten Tomatoes');
  const value=rt?.display||label(detail.rtPending?'جاري البحث…':'غير متاح');
  const mark=rt?.url?'<a href="'+e(rt.url)+'" class="metadata-link" target="_blank" rel="noopener noreferrer">Rotten Tomatoes</a>':'Rotten Tomatoes';
  return '<div class="azure-external-ratings"><div><span class="tomatometer" title="Tomatometer">'+mark+' · <b dir="auto">'+e(value)+'</b></span>'+scores.map(x=>'<span>★ '+e(x.name)+' · <b dir="ltr">'+e(x.display||String(x.rating)+'/10')+'</b></span>').join('')+'</div></div>';
}
