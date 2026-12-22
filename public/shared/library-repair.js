import {bestStory} from './content-quality.js';
import {providerScore} from './card-ratings.js';

export async function fetchRepair({work,owner,type,item,missing},job,{request,makeUrl,historyArt}){
  const query={title:work.name.slice(0,150),year:work.year||'',type,lang:job.lang,profile:owner,id:item.id};
  const [info,external]=await Promise.allSettled([
    request(makeUrl('/api/info',{profile:owner,type,id:item.id,title:item.name})),
    request(makeUrl('/api/ratings',{...query,imdb:work.imdb||'',tmdb:work.tmdb||''}))
  ]);
  if(info.status==='rejected'&&external.status==='rejected')throw Error('Metadata unavailable');
  const meta=info.value?.info||{},data=external.value||{},patch={};
  if(missing.includes('صورة')){
    const art=historyArt(meta);
    const url=art&&URL.canParse(art)?new URL(art):null;
    if(url&&/^https?:$/.test(url.protocol)&&!url.username&&!url.password&&!url.search)patch.logo=art;
  }
  if(missing.includes('نبذة')){
    const stories=[data,{plot:meta.plot},{plot:meta.description}];
    let best=bestStory(stories,job.lang);
    if(!job.stop&&best.plotLang!==job.lang){
      const extra=await request(makeUrl('/api/story',query)).catch(()=>null);
      if(extra?.story)best=bestStory([...stories,extra.story],job.lang);
    }
    if(best.plot)patch.plot=String(best.plot).trim().slice(0,16000);
  }
  if(missing.includes('تقييم')){
    const provider=providerScore(meta),score=provider||Number(data.average);
    if(score>0&&score<=10){
      patch.rating=score;
      patch.ratingCredit=provider?'المزود':data.sources?.[0]?.name;
    }
  }
  return patch;
}
