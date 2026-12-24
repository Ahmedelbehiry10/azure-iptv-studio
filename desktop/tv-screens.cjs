'use strict';
// Televisions that are a screen of this computer: wireless ones (Miracast) and those on a cable. Windows makes the connection,
// and the window with the film then moves there, fills it, and comes back to where it was.
const WAIT=150000;
function tvScreens({screen,window:win,tell=()=>{},settle=350}){
  let home=null,on=0,until=0,timer=null,moving=false;
  const alive=()=>{const w=win();return w&&!w.isDestroyed()?w:null;},sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const mine=()=>{const w=alive();return w?screen.getDisplayMatching(w.getBounds()).id:0;};
  const view=()=>{const here=home?.display||mine();return {on,waiting:until>Date.now(),screens:screen.getAllDisplays().filter(d=>d.id!==here).map(d=>({id:d.id,name:String(d.label||'').slice(0,60),width:Math.round(d.size.width*(d.scaleFactor||1)),height:Math.round(d.size.height*(d.scaleFactor||1))}))};};
  const say=()=>tell(view());
  async function place(w,bounds,full,maximized){
    moving=true;try{
      if(w.isFullScreen()){w.setFullScreen(false);await sleep(settle);}if(w.isDestroyed())return;
      if(w.isMaximized())w.unmaximize();if(w.isMinimized())w.restore();w.setBounds(bounds);if(maximized)w.maximize();if(full)w.setFullScreen(true);await sleep(settle);
    }finally{moving=false;}
  }
  async function move(id){
    const w=alive(),to=screen.getAllDisplays().find(d=>d.id===Number(id));if(!w||!to)throw Error('الشاشة دي مش موصلة دلوقتي');
    stop();if(!home)home={display:mine(),bounds:w.getNormalBounds(),full:w.isFullScreen(),max:w.isMaximized()};
    on=to.id;await place(w,to.bounds,true,false);say();return view();
  }
  async function back(){
    stop();const w=alive(),was=home;home=null;on=0;if(w&&was){
      // The screen that it came from may be gone or have another size by now.
      const b=was.bounds,area=(screen.getAllDisplays().find(d=>d.id===was.display)||screen.getPrimaryDisplay()).workArea,width=Math.min(b.width,area.width),height=Math.min(b.height,area.height);
      await place(w,{width,height,x:Math.max(area.x,Math.min(b.x,area.x+area.width-width)),y:Math.max(area.y,Math.min(b.y,area.y+area.height-height))},was.full,was.max);
    }say();return view();
  }
  function stop(){until=0;clearTimeout(timer);timer=null;}
  /** The next screen that is connected is the television that the person chose just now. */
  function wait(){stop();until=Date.now()+WAIT;timer=setTimeout(()=>{stop();say();},WAIT);timer.unref?.();return view();}
  screen.on('display-added',(_e,d)=>{if(until>Date.now())void move(d.id).catch(()=>{});else say();});
  screen.on('display-removed',(_e,d)=>{if(d.id===on)void back();else say();});
  return {view,move,back,wait,cancel(){stop();return view();},
    /** The person left full screen on the television: the film comes back. */
    left(){if(on&&!moving)void back();}};
}
module.exports={tvScreens};
