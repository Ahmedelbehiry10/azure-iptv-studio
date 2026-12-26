// One match with everything round it: the score, the two teams in their table or their tie of the cup, and the ways to both.
// Also the crests that fly from the place that was left to the place that is opened.
const still=()=>document.documentElement.dataset.motion==='off'||matchMedia('(prefers-reduced-motion:reduce)').matches;
/** The rows round the two teams: each with its neighbours, and a gap where rows were left out. */
export function nearRows(rows,places,most=7){
  const all=[...rows].sort((a,b)=>a.place-b.place);if(all.length<=most)return all;
  const at=places.map(r=>all.indexOf(r)).filter(i=>i>=0),keep=new Set(at.flatMap(i=>[i-1,i,i+1]).filter(i=>i>=0&&i<all.length)),out=[];let last=null;
  for(const i of [...keep].sort((a,b)=>a-b)){if(last!==null&&i>last+1)out.push(null);out.push(all[i]);last=i;}return out;
}
/** Remembers where the crests of a match stand, to fly them when their new places are drawn. */
export function crestFlight(){
  let held=null;const badges=box=>[...box?.querySelectorAll('.sp-side .sp-badge,.sp-face .sp-badge')||[]].slice(0,2);
  const take=(n,el)=>{const r=el.getBoundingClientRect();return r.width&&r.bottom>0&&r.top<innerHeight?{n,copy:el.cloneNode(true),r}:null;};
  return {
    from(box,only){held=null;if(!box||still())return;const list=(Array.isArray(box)?box:badges(box)).map((el,n)=>el&&(only===undefined||n===only)?take(n,el):null).filter(Boolean);if(list.length)held={list,until:Date.now()+2500};},
    /** `els` in the order home, away; a missing one is skipped. */
    to(els){
      const h=held;held=null;if(!h||Date.now()>h.until||still())return;
      for(const {n,copy,r} of h.list){const el=els[n],b=el?.getBoundingClientRect();if(!b?.width||b.bottom<0||b.top>innerHeight)continue;
        copy.classList.add('sp-flying');for(const [k,v] of Object.entries({left:b.left,top:b.top,width:b.width,height:b.height}))copy.style[k]=v+'px';document.body.append(copy);el.style.opacity='0';
        const dx=r.left+r.width/2-b.left-b.width/2,dy=r.top+r.height/2-b.top-b.height/2,go=copy.animate([{transform:`translate(${dx}px,${dy}px) scale(${r.width/b.width})`},{transform:`translate(${dx*.4}px,${dy*.4-34}px) scale(${Math.max(1.5,r.width/b.width)})`,offset:.55},{transform:'none'}],{duration:640,delay:n*50,easing:'cubic-bezier(.3,.75,.25,1)',fill:'both'});
        const done=()=>{copy.remove();el.style.opacity='';};go.finished.then(done,done);setTimeout(done,1200);}
    }
  };
}
export function matchSheet({e,L,icon,lang,badge,who,middle,foot,leagueName,when,tables,count}){
  let box=null,id='',find=null,was='',from=null;const ar=()=>lang()==='ar',bdi=n=>`<bdi>${n}</bdi>`;
  const LETTERS={won:['ف','W','فوز'],drawn:['ت','D','تعادل'],lost:['خ','L','خسارة']};
  function form(list){return list.length?`<span class="sp-form">${list.map(x=>`<i class="is-${x.end}" title="${e(L(LETTERS[x.end][2])+' · '+who(x.home)+' '+(x.home.goals??'')+' - '+(x.away.goals??'')+' '+who(x.away))}">${LETTERS[x.end][ar()?0:1]}</i>`).join('')}</span>`:'';}
  function versus([a,b]){
    const line=(t,x,y,less=false)=>{const top=Math.max(1,x,y);return `<li><b class="${less?x<y:x>y?'is-more':''}">${bdi(x)}</b><span class="sp-bar is-a"><i data-part="${(x/top).toFixed(3)}"></i></span><em>${e(L(t))}</em><span class="sp-bar"><i data-part="${(y/top).toFixed(3)}"></i></span><b class="${y>x!==less&&x!==y?'is-more':''}">${bdi(y)}</b></li>`;};
    return `<section><h3>${e(L('الفريقين جنب بعض'))}</h3><ul class="sp-versus">${line('النقاط',a.points,b.points)}${line('فاز',a.won,b.won)}${line('الأهداف',a.goals,b.goals)}${line('دخل فيه',a.against,b.against,true)}</ul></section>`;
  }
  function html(m){
    const x=tables.about(m),face=(t,n)=>{const r=x.rows[n],place=tables.rank(m,n),inner=`${badge(t)}<strong dir="auto">${e(who(t))}</strong>${place?`<small class="sp-rank">${place}</small>`:''}${r?form(x.form[n]):''}`;return x.has?`<button type="button" class="sp-face" data-sp="totable" data-id="${e(m.id)}" data-n="${n}">${inner}</button>`:`<span class="sp-face">${inner}</span>`;};
    const near=x.group&&nearRows(x.group.rows,x.rows.filter(Boolean)),n=count(m.league),both=x.rows[0]&&x.rows[1]&&x.rows.every(r=>r.played);
    const go=[x.group?`<button type="button" class="btn btn-secondary" data-sp="totable" data-id="${e(m.id)}" data-tab="table">${icon('list')}${e(L('افتح الجدول كله'))}</button>`:'',x.tie?`<button type="button" class="btn btn-secondary" data-sp="totable" data-id="${e(m.id)}" data-tab="tree">${icon('list')}${e(L('شوفه في المخطط'))}</button>`:'',n?`<button type="button" class="btn btn-secondary" data-sp="ofleague" data-id="${e(m.league)}" data-match="${e(m.id)}">${icon('ball')}${e(L('كل ماتشات البطولة'))} ${bdi(n)}</button>`:''].join('');
    return `<header><p>${e(leagueName(m.league))}${x.round?` · ${e(x.round)}`:''}<span>${e(when(m))}</span></p><button type="button" class="icon-btn" data-sp="unmatch" data-key="close" aria-label="${e(L('إغلاق'))}">×</button></header>
      <div class="sp-faces">${face(m.home,0)}<div class="sp-mid">${middle(m)}</div>${face(m.away,1)}</div><div class="sp-foot">${foot(m)}</div>
      ${x.tie?`<section><h3>${e(L('مكانه في المخطط'))}</h3><ul class="sp-one-tie">${x.tieHtml}</ul></section>`:''}
      ${near?`<section><h3>${e(L('مكانهم في الجدول'))}${x.groupName?` · ${e(x.groupName)}`:''}${x.live?`<span class="sp-now-on">${e(L('مباشر'))}</span>`:''}</h3><table class="sp-near"><thead><tr><th>#</th><th>${e(L('الفريق'))}</th><th>${e(L('لعب'))}</th><th>${e(L('الفارق'))}</th><th>${e(L('النقاط'))}</th></tr></thead><tbody>${near.map(r=>r?`<tr class="${x.rows.includes(r)?'is-aim':''} ${r.tone?'t-'+r.tone:''}"><td>${r.place}</td><th scope="row"><button type="button" data-sp="torow" data-id="${e(m.league)}" data-row="${e(x.group.name+'|'+(r.id||r.name))}" data-key="${e('n'+(r.id||r.name))}">${badge(r)}<span dir="auto">${e(who(r))}</span></button></th><td>${bdi(r.played)}</td><td>${bdi((r.goals>r.against?'+':'')+(r.goals-r.against))}</td><td><b>${bdi(r.points)}</b></td></tr>`:'<tr class="is-gap"><td colspan="5">⋯</td></tr>').join('')}</tbody></table></section>`:x.waiting?`<p class="sp-none">${e(L('بيجيب الجدول…'))}</p>`:''}
      ${both?versus(x.rows):''}${go?`<div class="sp-ways">${go}</div>`:''}`;
  }
  function draw(){
    if(!box)return;const m=find(id);if(!m){box.close();return;}const now=html(m);if(now===was)return;was=now;const key=box.contains(document.activeElement)&&document.activeElement!==box?document.activeElement.dataset.key||'':'',y=box.scrollTop;box.innerHTML=now;box.scrollTop=y;
    for(const x of box.querySelectorAll('[data-part]'))x.style.setProperty('--part',x.dataset.part);if(key)box.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({preventScroll:true});
  }
  return {draw,box:()=>box,now:()=>box?find(id):null,close(){box?.close();},
    open(m,look,host){
      box?.close();from=document.activeElement;id=m.id;find=look;was='';const mine=box=Object.assign(document.createElement('dialog'),{className:'sp-dialog sp-sheet'});box.setAttribute('aria-label',`${who(m.home)} - ${who(m.away)}`);
      box.addEventListener('click',ev=>{if(ev.target===mine)mine.close();});box.addEventListener('close',()=>{mine.remove();if(box===mine){box=null;const back=from;from=null;if(back?.isConnected)back.focus({preventScroll:true});}});
      host.append(box);draw();if(box)box.showModal();
    }};
}
