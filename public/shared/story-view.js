import {tidyPlot} from './content-quality.js';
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
  if(!best){const other=options[0];return '<div class="work-story"><p role="status">'+e(label(detail.storyPending?'جاري جلب النبذة…':'النبذة غير متاحة بهذه اللغة'))+'</p>'+(other?'<details open><summary>'+e(label('عرض النبذة بلغتها الأصلية'))+'</summary><p dir="auto">'+e(other.plot)+'</p></details>':'')+'</div>';}
  const text=tidyPlot(best.plot);
  const credit=best.url?'<a class="metadata-link" target="_blank" rel="noopener noreferrer" href="'+e(best.url)+'">'+e(best.credit)+'</a>':e(best.credit||'');
  return '<div class="work-story"><p class="cinema-description" dir="auto">'+e(text)+'</p>'+(credit?'<small class="metadata-credit">'+e(label('مصدر النبذة'))+' · '+credit+'</small>':'')+'</div>';
}
export function detailScores(rated,detail,e){
  const scores=(rated?.sources||[]).filter(x=>x.name!=='Rotten Tomatoes');
  const rt=detail.rt||rated?.sources?.find(x=>x.name==='Rotten Tomatoes');
  const rtMark=rt?.url?'<a href="'+e(rt.url)+'" class="metadata-link" target="_blank" rel="noopener noreferrer">Rotten Tomatoes</a>':'Rotten Tomatoes';
  // One chip per source that has a score; a source without one is simply not listed.
  return scores.map(x=>'<span class="score-chip"><i>'+e(x.name)+'</i> <b dir="ltr">'+e(x.display||x.rating)+'</b></span>').join('')+
    (rt?.display?'<span class="score-chip tomatometer" title="Tomatometer"><i>'+rtMark+'</i> <b dir="ltr">'+e(rt.display)+'</b></span>':'');
}
