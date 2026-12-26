const number=v=>{const n=Number.parseFloat(String(v??'').replace(',','.'));return n>0&&n<=10?n:0;};
export function providerScore(obj={}){
  return number(obj.rating?.average)||number(obj.rating)||number(obj.vote_average)||Math.min(10,2*number(obj.rating_5based));
}
export function cardRatings({request,makeUrl,escape:e,label,lang,profile:account=()=>''}){
  const cache=new Map(),jobs=new Map(),waiting=new Set();let busy=0;
  function set(node,n,source){
    node.textContent=n?'★ '+n.toFixed(1):'☆ —';node.classList.toggle('is-blank',!n);node.title=label(n?'التقييم':'غير مُقيّم')+(n?' '+source+' '+n.toFixed(1)+'/10':'');
    node.setAttribute('aria-label',node.title);
  }
  function pump(){while(busy<3&&waiting.size){
    const node=waiting.values().next().value;waiting.delete(node);if(!node.isConnected)continue;
    const {title,type,year,imdb,tmdb,profile='',work=''}=node.dataset,key=JSON.stringify([title,type,year,imdb,tmdb,profile,work,lang()]);
    if(cache.has(key)){const [n,src]=cache.get(key);set(node,n,src);continue;}
    let task=jobs.get(key);if(!task){busy++;task=request(makeUrl('/api/ratings',{title,type,year,imdb:imdb||'',tmdb:tmdb||'',lang:lang(),...(work?{profile,id:work,light:'1'}:{})})).then(data=>[number(data.average),data.sources?.[0]?.name||'']).catch(()=>[0,'']).then(value=>{if(value[0]>0)cache.set(key,value);if(cache.size>1800)cache.delete(cache.keys().next().value);return value;}).finally(()=>{busy--;jobs.delete(key);pump();});jobs.set(key,task);}
    task.then(([n,src])=>{if(node.isConnected)set(node,n,src);});
  }}
  const io=new IntersectionObserver(entries=>{for(const x of entries)if(x.isIntersecting){waiting.add(x.target);io.unobserve(x.target);}else waiting.delete(x.target);pump();},{rootMargin:'0px'});
  const tomatoes=new Map(),tomatoQueue=new Set(),flights=new Map();let checking=0;
  const place=(node,data)=>{if(!node.isConnected||!data?.score?.display)return;node.textContent='RT '+data.score.display;node.title='Rotten Tomatoes Tomatometer '+data.score.display;node.setAttribute('aria-label',node.title);node.classList.add('known');};
  function nextTomato(){while(checking<2&&tomatoQueue.size){const n=tomatoQueue.values().next().value;tomatoQueue.delete(n);if(!n.isConnected)continue;
    const {title,type,year,profile='',work=''}=n.dataset,key=JSON.stringify([title,type,year,profile,work]);if(tomatoes.has(key)){place(n,tomatoes.get(key));continue;}
    let task=flights.get(key);if(!task){checking++;task=request(makeUrl('/api/tomatometer',{title,type,year,...(work?{profile,id:work}:{})})).catch(()=>null).then(data=>{if(data?.score?.display)tomatoes.set(key,data);if(tomatoes.size>2000)tomatoes.delete(tomatoes.keys().next().value);return data;}).finally(()=>{checking--;flights.delete(key);nextTomato();});flights.set(key,task);}task.then(data=>place(n,data));
  }}
  const rtIO=new IntersectionObserver(changes=>{for(const c of changes)if(c.isIntersecting){tomatoQueue.add(c.target);rtIO.unobserve(c.target);}else tomatoQueue.delete(c.target);nextTomato();});
  const watch=node=>node.matches('.rt-score')?rtIO.observe(node):io.observe(node);
  const selector='.score59[data-title],.rt-score[data-title]';
  new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes){if(n.nodeType!==1)continue;if(n.matches(selector))watch(n);n.querySelectorAll(selector).forEach(watch);}}).observe(document.body,{childList:true,subtree:true});
  function badge(item,type){
    if(!['movie','series'].includes(type))return '';
    const n=providerScore(item),title=String(item.name||'').slice(0,150),who=item.profile||account(),owner=who&&item.id&&!item.corrected?` data-profile="${e(who)}" data-work="${e(item.id)}"`:'',a=n?(item.ratingCredit||label('تقييم المزود'))+' '+n.toFixed(1)+'/10':label('غير مُقيّم');
    return `<span class="score59${n?'':' is-blank'}" dir="ltr" aria-label="${e(a)}" title="${e(a)}" ${!n&&title.length>=2?`data-title="${e(title)}" data-type="${type}" data-imdb="${e(item.imdb||item.imdb_id||'')}" data-tmdb="${e(item.tmdb||item.tmdb_id||'')}" data-year="${e(item.year||'')}"${owner}`:''}>${n?'★ '+n.toFixed(1):'☆ —'}</span>${title.length>=2?'<span class="rt-score" dir="ltr" data-title="'+e(title)+'" data-year="'+e(item.year||'')+'" data-type="'+type+'"'+owner+'></span>':''}`;
  }
  /** Drops what was shown for one title, after its work was changed. */
  function forget(id){for(const map of [cache,tomatoes])for(const key of map.keys())if(JSON.parse(key).includes(String(id)))map.delete(key);}
  return {badge,forget};
}
