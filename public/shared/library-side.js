// The unified library's side filters, health strip and saved filter state. Markup only: no requests here.
export const QUALITIES=[['2160','4K'],['1080','FHD'],['720','HD'],['480','SD'],['0','']];
export const emptyFilters=()=>({rating:0,quality:[],from:'',to:'',lang:[],country:[],missing:[]});
const codes=(value,ok)=>(Array.isArray(value)?value:[]).map(String).filter(v=>ok.test(v)).slice(0,12);
const year=value=>/^(?:18|19|20)\d{2}$/.test(String(value||''))?String(value):'';
/** Filters that were saved earlier, or edited by hand, always come back as something that can be asked for. */
export function readFilters(f={}){
  return {rating:Math.min(9.5,Math.max(0,Number(f?.rating)||0)),quality:codes(f?.quality,/^(?:2160|1080|720|480|0)$/),from:year(f?.from),to:year(f?.to),
    lang:codes(f?.lang,/^(?:[a-z]{2,3}|unknown)$/),country:codes(f?.country,/^(?:[A-Z]{2}|unknown)$/),missing:codes(f?.missing,/^(?:story|rating)$/)};
}
export const filterQuery=f=>Object.fromEntries(Object.entries(readFilters(f)).map(([k,v])=>[k,Array.isArray(v)?v.join(','):v]).filter(([,v])=>v));
export const anyFilter=f=>Object.keys(filterQuery(f)).length>0;
export function toggleValue(list,value){return list.includes(value)?list.filter(v=>v!==value):[...list,value];}

export function namer(lang){
  const cache={language:null,region:null};
  return (kind,code)=>{try{return (cache[kind]??=new Intl.DisplayNames([lang,'en'],{type:kind})).of(code)||code;}catch{return code;}};
}
/** Biggest first; what is chosen never disappears, even at zero; "unknown" closes the list. */
export function rankFacet(counts={},chosen=[],open=false,short=6){
  const all=[...new Set([...Object.keys(counts),...chosen])].filter(k=>k!=='unknown').sort((a,b)=>(counts[b]||0)-(counts[a]||0)||a.localeCompare(b));
  const shown=open?[...all]:all.filter((k,i)=>i<short||chosen.includes(k));
  if(counts.unknown||chosen.includes('unknown'))shown.push('unknown');
  return {shown,more:all.length-shown.filter(k=>k!=='unknown').length};
}
export function sideFilters({type,filters:f,facets={},open={},escape:e,text,number,name,typeLabel,sources='',collections=''}){
  const row=(facet,value,title,count,on)=>`<button type="button" class="lib-opt" data-action="lib-filter" data-facet="${facet}" data-value="${e(value)}" aria-pressed="${on}"><span>${e(title)}</span><b>${number(count||0)}</b></button>`;
  const group=(key,title,body)=>`<section class="lib-group" data-group-name="${key}"><h3>${e(title)}</h3>${body}</section>`;
  const list=(facet,kind,title)=>{
    const {shown,more}=rankFacet(facets[facet],f[facet],open[facet]);if(!shown.length)return '';
    return group(facet,title,shown.map(k=>row(facet,k,k==='unknown'?text('غير معروف','Unknown'):name(kind,k),facets[facet]?.[k],f[facet].includes(k))).join('')+
      (more>0||open[facet]?`<button type="button" class="lib-more" data-action="lib-open" data-facet="${facet}" aria-expanded="${Boolean(open[facet])}">${e(open[facet]?text('عرض أقل','Show less'):text('عرض الكل','Show all')+' ('+number(more)+')')}</button>`:''));
  };
  const heights=QUALITIES.filter(([k])=>facets.quality?.[k]||f.quality.includes(k));
  return group('type',text('النوع','Type'),['all','movie','series','live'].map(k=>row('type',k,k==='all'?text('الكل','All'):typeLabel(k),facets.type?.[k],type===k)).join(''))+
    group('rating',text('أقل تقييم','Lowest rating'),`<label class="lib-range"><input type="range" id="libRating" min="0" max="9.5" step="0.5" value="${f.rating}" aria-label="${e(text('أقل تقييم','Lowest rating'))}"><output for="libRating">${f.rating?'★ '+f.rating:e(text('أي تقييم','Any'))}</output></label>`)+
    (heights.length?group('quality',text('الجودة','Quality'),`<div class="lib-chips">${heights.map(([k,n])=>row('quality',k,n||text('مش مكتوبة','Not stated'),facets.quality?.[k],f.quality.includes(k))).join('')}</div>`):'')+
    group('year',text('السنة','Year'),`<div class="lib-years"><input type="number" id="libFrom" min="1900" max="2100" inputmode="numeric" placeholder="${e(text('من','From'))}" aria-label="${e(text('من سنة','From year'))}" value="${e(f.from)}"><input type="number" id="libTo" min="1900" max="2100" inputmode="numeric" placeholder="${e(text('إلى','To'))}" aria-label="${e(text('إلى سنة','To year'))}" value="${e(f.to)}"></div>`)+
    list('lang','language',text('اللغة','Language'))+list('country','region',text('البلد','Country'))+
    group('missing',text('ناقص بيانات','Missing details'),row('missing','story',text('بلا نبذة','No story'),facets.missing?.story,f.missing.includes('story'))+row('missing','rating',text('بلا تقييم','No rating'),facets.missing?.rating,f.missing.includes('rating')))+
    group('sources',text('الاشتراكات','Subscriptions'),sources)+group('collections',text('مجموعات بتتحدّث لوحدها','Collections that update themselves'),collections);
}
export function healthStrip(h,{escape:e,text,number}){
  if(!h?.works)return '';
  const part=n=>Math.floor(100*Math.min(1,n)),items=[['story',text('نبذة','Story'),part(h.story/h.works)],['rating',text('تقييم','Rating'),part(h.rating/h.works)],['poster',text('بوستر','Poster'),part(h.poster/h.works)],['indexed',text('الفهرسة','Indexing'),part(h.indexed||0)]];
  return `<h2>${e(text('صحة المكتبة','Library health'))}</h2>`+items.map(([k,name,p])=>{
    const body=`<small>${e(name)}</small><strong>${number(p)}%</strong><i data-part="${p/100}"></i>`,find=k==='story'||k==='rating';
    return find?`<button type="button" class="lib-meter" data-action="lib-filter" data-facet="missing" data-value="${k}" title="${e(k==='story'?text('اعرض اللي بلا نبذة','Show titles without a story'):text('اعرض اللي بلا تقييم','Show titles without a rating'))}">${body}</button>`:`<div class="lib-meter">${body}</div>`;
  }).join('');
}
