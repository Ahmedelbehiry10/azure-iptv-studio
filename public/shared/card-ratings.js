const number=v=>{const n=Number.parseFloat(String(v??'').replace(',','.'));return n>0&&n<=10?n:0;};
export function providerScore(obj={}){
  return number(obj.rating?.average)||number(obj.rating)||number(obj.vote_average)||Math.min(10,2*number(obj.rating_5based));
}
export function cardRatings({request,makeUrl,escape:e,label,lang}){
  const cache=new Map(),jobs=new Map(),waiting=new Set();let busy=0;
  function set(node,n,source){
    node.textContent=n?'★ '+n.toFixed(1):'☆ —';node.title=label(n?'التقييم':'غير مُقيّم')+(n?' · '+source+' · '+n.toFixed(1)+'/10':'');
    node.setAttribute('aria-label',node.title);
  }
  function pump(){while(busy<3&&waiting.size){
    const node=waiting.values().next().value;waiting.delete(node);if(!node.isConnected)continue;
    const {title,type,year}=node.dataset,key=JSON.stringify([title,type,year,lang()]);
    if(cache.has(key)){const [n,src]=cache.get(key);set(node,n,src);continue;}
    let task=jobs.get(key);if(!task){busy++;task=request(makeUrl('/api/ratings',{title,type,year,lang:lang()})).then(data=>[number(data.average),data.sources?.[0]?.name||'']).catch(()=>[0,'']).then(value=>{cache.set(key,value);if(cache.size>1800)cache.delete(cache.keys().next().value);return value;}).finally(()=>{busy--;jobs.delete(key);pump();});jobs.set(key,task);}
    task.then(([n,src])=>{if(node.isConnected)set(node,n,src);});
  }}
  const io=new IntersectionObserver(entries=>{for(const x of entries)if(x.isIntersecting){waiting.add(x.target);io.unobserve(x.target);}else waiting.delete(x.target);pump();},{rootMargin:'0px'});
  const selector='.score59[data-title]';
  new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes){if(n.nodeType!==1)continue;if(n.matches(selector))io.observe(n);n.querySelectorAll(selector).forEach(x=>io.observe(x));}}).observe(document.body,{childList:true,subtree:true});
  function badge(item,type){
    if(!['movie','series'].includes(type))return '';
    const n=providerScore(item),title=String(item.name||'').slice(0,150),a=n?label('تقييم المزود')+' · '+n.toFixed(1)+'/10':label('غير مُقيّم');
    return `<span class="score59" dir="ltr" aria-label="${e(a)}" title="${e(a)}" ${!n&&title.length>=2?`data-title="${e(title)}" data-type="${type}" data-year="${e(item.year||'')}"`:''}>${n?'★ '+n.toFixed(1):'☆ —'}</span>`;
  }
  return {badge};
}
