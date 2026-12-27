// Titles side by side, for somebody who cannot decide: the facts in rows, and in each row the one that wins it.
export function compareView({page,text,escape:e,number,image,genre}){
  const box=document.createElement('section');box.className='orbit-compare';box.hidden=true;page.append(box);
  const best=(values,better)=>{const known=values.map(Number).filter(v=>v>0);if(known.length<2)return -1;const top=better==='low'?Math.min(...known):Math.max(...known);return known.filter(v=>v===top).length>1?-1:values.findIndex(v=>Number(v)===top);};
  function show(rows){
    const f=rows.map(({row})=>row.facts||{}),year=rows.map(({row},i)=>f[i].year||row.year||''),line=(name,shown,win=-1)=>shown.some(Boolean)?`<tr><th scope="row">${e(name)}</th>${shown.map((v,i)=>`<td class="${i===win?'is-best':''}"><span dir="auto">${e(v||'—')}</span></td>`).join('')}</tr>`:'';
    box.innerHTML=`<table><thead><tr><td></td>${rows.map(({ref,row})=>{const art=image(row);return `<th scope="col">${art?`<img src="${e(art)}" alt="" referrerpolicy="no-referrer">`:''}<strong dir="auto">${e(row.name||row.sources[0].name)}</strong><button type="button" class="btn btn-primary" data-talk-play="${Number(ref)}">${e(text('تشغيل','Play'))}</button></th>`;}).join('')}</tr></thead><tbody>${
      line(text('التقييم','Rating'),f.map(x=>x.rating?'★ '+x.rating:''),best(f.map(x=>x.rating)))}${line(text('السنة','Year'),year.map(String),best(year))}${line(text('المدة','Length'),f.map(x=>x.minutes?number(x.minutes)+text(' دقيقة',' min'):''),best(f.map(x=>x.minutes),'low'))}${
      line(text('النوع','Genre'),f.map(x=>(x.genres||[]).slice(0,3).map(genre).join('، ')))}${line(text('بطولة','With'),f.map(x=>x.actor||''))}${line(text('القصة','Story'),f.map(x=>(x.story||'').slice(0,190)))}</tbody></table><button type="button" class="icon-btn orbit-compare-close" data-talk="compare-close" aria-label="${e(text('إغلاق المقارنة','Close the comparison'))}">×</button>`;
    for(const i of box.querySelectorAll('img'))i.onerror=()=>i.remove();
    box.hidden=false;page.classList.add('is-comparing');
  }
  return {show,hide(){box.hidden=true;box.textContent='';page.classList.remove('is-comparing');},get isOpen(){return !box.hidden;}};
}
