import test from 'node:test';import assert from 'node:assert/strict';import {EventEmitter} from 'node:events';import {createRequire} from 'node:module';
const {tvScreens}=createRequire(import.meta.url)('../desktop/tv-screens.cjs'),turn=()=>new Promise(r=>setTimeout(r,15));
function computer(){
  const main={id:1,label:'Laptop',bounds:{x:0,y:0,width:1536,height:864},workArea:{x:0,y:0,width:1536,height:824},size:{width:1536,height:864},scaleFactor:1.25},tv={id:2,label:'Living room',bounds:{x:1536,y:0,width:1920,height:1080},workArea:{x:1536,y:0,width:1920,height:1080},size:{width:1920,height:1080},scaleFactor:1};
  const s=Object.assign(new EventEmitter(),{all:[main],getAllDisplays(){return this.all;},getPrimaryDisplay:()=>main,getDisplayMatching(b){return this.all.find(d=>b.x>=d.bounds.x&&b.x<d.bounds.x+d.bounds.width)||main;}});
  const w={b:{x:100,y:60,width:1200,height:700},full:false,max:true,getBounds(){return this.b;},getNormalBounds(){return this.b;},setBounds(b){this.b=b;},isDestroyed:()=>false,isFullScreen(){return this.full;},setFullScreen(v){this.full=v;},isMaximized(){return this.max;},maximize(){this.max=true;},unmaximize(){this.max=false;},isMinimized:()=>false,restore(){}};
  const told=[],t=tvScreens({screen:s,window:()=>w,tell:v=>told.push(v),settle:1});
  return {s,w,t,tv,told,plug(){s.all=[main,tv];s.emit('display-added',{},tv);},pull(){s.all=[main];s.emit('display-removed',{},tv);}};
}
test('the television that is connected after asking for it gets the film, and gives it back',async()=>{
  const c=computer();assert.deepEqual(c.t.view().screens,[]);assert.ok(c.t.wait().waiting);c.plug();await turn();
  assert.deepEqual([c.w.b.x,c.w.full,c.t.view().on],[1536,true,2]);assert.deepEqual(c.t.view().screens,[{id:2,name:'Living room',width:1920,height:1080}]);
  await c.t.back();assert.deepEqual([c.w.b,c.w.full,c.w.max,c.t.view().on],[{x:100,y:60,width:1200,height:700},false,true,0]);
});
test('a screen that nobody asked for is only offered, and one that goes away does not take the window with it',async()=>{
  const c=computer();c.plug();await turn();assert.equal(c.t.view().on,0);assert.equal(c.w.b.x,100);assert.equal(c.told.at(-1).screens.length,1);
  await c.t.move(2);c.t.left();await turn();assert.equal(c.t.view().on,0,'leaving full screen brings it back');await c.t.move('2');c.pull();await turn();assert.deepEqual([c.w.b.x,c.t.view().on],[100,0]);await assert.rejects(c.t.move(2));
});
