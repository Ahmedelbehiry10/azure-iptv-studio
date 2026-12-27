/* The matches at work, beside the page. What gathers them, joins them and knows what to tell of is the same as in the Windows app. */
import './node/buffer.js';
import {net} from './net.js';
import {sportsBoard} from './desktop/sports-board.mjs';
import {sportsTables} from './desktop/sports-tables.mjs';
import {byId} from './desktop/sports-leagues.mjs';
import {matchReminders,wordsOf} from './desktop/sports-remind.mjs';
const board=sportsBoard({dir:'sports',fetchImpl:net,books:'mine',pause:350}),remind=matchReminders({dir:'sports',board}),tables=sportsTables({dir:'sports',board,fetchImpl:net}),HOUR=36e5,MIN=6e4;
let at=0;
/** Brings what is due, and says when it is there. The page of a day is not asked for again before its time. */
async function renew(force){
 if(!await board.wanted()&&!force||!force&&Date.now()-at<(board.state().trouble?4:19)*MIN)return;at=Date.now();
 const tell=setInterval(()=>postMessage({event:'some'}),2500);try{await board.renew();}finally{clearInterval(tell);postMessage({event:'some',done:true});}
}
const later=force=>void renew(force).catch(()=>{});
const ops={
 async menu(){const m=await board.menu();if(!m.busy)later(true);return {...m,remind:await remind.view()};},
 async matches({everything=false}){const got=await board.matches({everything,from:Date.now()-48*HOUR});for(const l of Object.values(got.leagues)){const book=byId.get(l.id),e=book?.espn||byId.get(book?.of)?.espn;if(e)l.espn=e;}return {...got,matches:await remind.mark(got.matches),remind:await remind.view()};},
 async live({league}={}){return board.live(league?m=>board.follows(m)||m.league===league:undefined);},
 table:({league})=>tables.table(league),team:({league,team})=>tables.results(league,team),
 async choose({leagues,teams}){const mine=await board.choose({leagues,teams});at=0;later(true);return mine;},
 fix:x=>board.fix(x),bell:({change})=>remind.set(change),
 async renew(){later(false);return board.wanted();},
 /** What happened since the last time it was asked: goals and ends. The shell tells of the beginnings, also while the app is shut. */
 async goals(){return await board.wanted()?(await remind.due()).filter(n=>n.kind!=='before'):[];},
 /** The notices that the shell keeps for later. */
 async plan(){
  if(!await board.wanted())return [];const {before}=await remind.view(),now=Date.now();
  return (await remind.mark((await board.all()).filter(m=>m.state==='soon'&&!m.unsure&&m.start-now<10*24*HOUR))).filter(m=>m.bell).map(m=>{const when=m.start-before*MIN,w=wordsOf({...m,kind:'before',channels:m.channels||[]},'ar',when);return {id:m.id,at:when,title:w.heading,text:w.body};}).filter(n=>n.at>now+MIN).sort((a,b)=>a.at-b.at).slice(0,60);
 }
};
onmessage=async({data:{id,op,...x}})=>{try{postMessage({id,ok:await ops[op](x)});}catch(e){postMessage({id,error:e?.message||'line'});}};
