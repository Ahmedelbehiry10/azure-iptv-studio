// A table that moves with the goals. The sources count a match only when it is over, so what is being played is added here, and taken
// out again as soon as the source has counted it.
import {team,alike} from './sports-join.mjs';
const MIN=6e4,HOUR=60*MIN;
const played=m=>(m.state==='live'||m.state==='over')&&m.home&&m.away&&Array.isArray(m.score)&&m.score.every(n=>Number.isInteger(n));
const names=x=>[x.en,x.name].filter(Boolean).map(team);
/** The row of a team, by its name in either language, or by the one row whose name is nearly the same. */
export function rowOf(rows,t){
  const own=names(t),same=rows.filter(r=>names(r).some(n=>own.includes(n)));if(same.length)return same.length===1?same[0]:null;
  const near=rows.filter(r=>names(r).some(n=>own.some(x=>alike(n,x)>=.8)));return near.length===1?near[0]:null;
}
/** Places by points. Teams that are level and not playing stay as the source put them: it knows the rules of its league. */
function rank(rows,touched){
  const notes=[...rows].sort((a,b)=>a.place-b.place).map(({note,tone})=>note?{note,tone}:{}),level=new Map();for(const r of rows)level.set(r.points,[...(level.get(r.points)||[]),r]);
  const order=[...level].sort((a,b)=>b[0]-a[0]).flatMap(([,l])=>l.sort(l.some(r=>touched.has(r))?(a,b)=>b.goals-b.against-a.goals+a.against||b.goals-a.goals||a.place-b.place:(a,b)=>a.place-b.place));
  return order.map((r,i)=>{const {note,tone,...rest}=r;return {...rest,place:i+1,...(r.place!==i+1?{was:r.place}:{}),...notes[i]};});
}
/**
 * @param marks what each team had played when a match of it was first seen on; kept between calls, and shows when the source has counted it.
 * @param at when the source was read.
 */
export function liveGroups({groups,rounds=[],matches,marks={},at=0,now=Date.now()}){
  const list=matches.filter(m=>played(m)&&m.start<now&&m.start>now-24*HOUR);if(!list.length)return groups;
  // Once the knockout rounds have begun, a match belongs to them and not to the groups.
  if(rounds.some(r=>/^(?!preliminary|qualif)/.test(r.slug)&&r.ties.some(t=>t.legs.some(l=>l.state!=='soon'))))return groups;
  return groups.map(g=>{
    const rows=g.rows.map(r=>({...r})),touched=new Set();
    for(const m of list){
      const h=rowOf(rows,m.home),a=rowOf(rows,m.away);if(!h||!a||h===a||h.live||a.live)continue;const mark=marks[m.id];if(m.state==='live'&&!mark&&at>m.start-20*HOUR)marks[m.id]={at:now,played:[h.played,a.played]};
      [[h,0],[a,1]].forEach(([r,k])=>{
        const had=(mark||marks[m.id])?.played[k],counted=had===undefined?at>m.start+100*MIN:r.played>had,[own,other]=k?[m.score[1],m.score[0]]:m.score;
        if(m.state==='live')r.live={score:[own,other],minute:m.minute??null,said:m.said||'',with:(k?m.home:m.away).name};if(counted)return;
        touched.add(r);r.played++;r.goals+=own;r.against+=other;if(own>other){r.won++;r.points+=3;}else if(own<other)r.lost++;else{r.drawn++;r.points++;}
      });
    }
    return touched.size||rows.some(r=>r.live)?{...g,rows:touched.size?rank(rows,touched):rows}:g;
  });
}
/** The goals of a cup tie as they happen, on the leg that is being played. */
export function liveRounds({rounds,matches,now=Date.now()}){
  const list=matches.filter(m=>played(m)&&m.start<now&&m.start>now-24*HOUR);if(!list.length)return rounds;
  return rounds.map(r=>({...r,ties:r.ties.map(t=>{
    if(t.teams.some(x=>!x.id))return t;for(const m of list){
      const h=rowOf(t.teams,m.home),a=rowOf(t.teams,m.away);if(!h||!a||h===a)continue;const n=t.legs.findIndex(l=>Math.abs(l.start-m.start)<12*HOUR);if(n<0||t.legs[n].state==='over')continue;
      const score=t.teams[0]===h?m.score:[m.score[1],m.score[0]],legs=t.legs.map((l,i)=>i===n?{...l,state:m.state,score,...(m.state==='live'?{minute:m.minute??null,said:m.said||''}:{})}:l),sum=k=>legs.reduce((s,l)=>s+(l.score[k]??0),0),d=sum(0)-sum(1);
      return {...t,legs,winner:t.winner??(legs.every(l=>l.state==='over')&&d?d>0?0:1:null)};
    }return t;})}));
}
