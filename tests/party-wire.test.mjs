import test from 'node:test';
import assert from 'node:assert/strict';
import {wire} from '../public/party/wire.js';
/** A line that is open and says nothing until `speaks`. */
function lines(speaks){
 const made=[];
 return [made,class{
  constructor(){this.readyState=0;this.said=[];this.speaks=speaks(made.length);made.push(this);setTimeout(()=>{this.readyState=1;this.onopen?.();},5);}
  send(text){this.said.push(text);if(this.speaks)setTimeout(()=>this.onmessage?.({data:JSON.stringify({n:JSON.parse(text).n,result:'yes'})}),5);}
  close(){this.readyState=3;}
 }];
}
test('a line that went dead without closing is left for a new one, which asks again',async()=>{
 const [made,Socket]=lines(i=>i>0),line=wire('http://x','t',Socket,40);
 assert.equal(await line.ask('poll',{},5000),'yes');assert.equal(made.length,2);assert.equal(made[0].readyState,3);line.close();
});
test('what may not happen twice is given up on a dead line, not sent again',async()=>{
 const [made,Socket]=lines(i=>i>0),line=wire('http://x','t',Socket,40);await new Promise(ok=>setTimeout(ok,15));
 await assert.rejects(line.ask('social',{op:'chat',text:'x'},5000));await new Promise(ok=>setTimeout(ok,1100));assert.equal(made[1]?.said.length||0,0);line.close();
});
test('a line that answers, and one that nobody asks, stays as it is',async()=>{
 const [made,Socket]=lines(()=>true),line=wire('http://x','t',Socket,20);
 for(let i=0;i<6;i++){await line.ask('poll');await new Promise(ok=>setTimeout(ok,30));}
 await new Promise(ok=>setTimeout(ok,200));assert.equal(made.length,1);line.close();
});
