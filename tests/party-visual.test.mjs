import {test} from 'node:test';
import assert from 'node:assert/strict';
import {safeTitle,drawCode} from '../public/party/ticket.js';
import {socialRoom} from '../public/party/social.js';
import {matrix} from '../public/party/qr.js';

test('private titles are not printed as file paths, credentials or URLs',()=>{
 for(const value of ['https://example.invalid/watch?id=1','C:\\Media\\video.mp4','password=demo','user@example.test','/home/files/video'])assert.equal(safeTitle(value),'سهرة خاصة');
 assert.equal(safeTitle('أفلام السهرة'),'أفلام السهرة');
});
test('QR stays within ticket and has a white border for both invitation modes',()=>{
 for(const url of ['http://192.168.1.10:43020/#'+'a'.repeat(48),'https://example.invalid/#'+'b'.repeat(64)]){
  const qr=matrix(url),n=qr.length,u=Math.floor(330/(n+8)),pad=Math.floor((330-n*u)/2);
  assert.ok(pad>=4*u);
  const pixels=[];
  drawCode({fillRect(x,y,w,h){pixels.push([x,y,w,h])}},url,52,250,330);
  assert.deepEqual(pixels.shift(),[52,250,330,330]);
  assert.equal(pixels.length,qr.flat().filter(Boolean).length);
  for(const [x,y,w,h] of pixels){
   assert.ok(x>=52+pad&&y>=250+pad&&x+w<=382-pad&&y+h<=580-pad);
  }
 }
});
test('avatars are from a fixed set and only admitted seats see speaker activity',()=>{
 let time=0;
 const a={avatar:3},b={avatar:'<svg>'},c={};
 const room=socialRoom(new Map([['A',a],['B',b],['C',c]]),()=>time);
 room.admit(a);room.admit(b);
 assert.deepEqual(room.view().people.map(p=>p.avatar),[3,0]);
 const voice={op:'voice',blocks:[Buffer.alloc(6400,2).toString('base64')]};
 room.act(voice,a);
 assert.deepEqual(room.view(c),{pending:true});
 assert.deepEqual(room.view(b).speaking,[1]);
 time+=1300;
 assert.deepEqual(room.view(b).speaking,[]);
 room.act(voice,b);
 room.act({op:'restrict',number:2,blocked:true});
 assert.deepEqual(room.view(a).speaking,[]);
});
