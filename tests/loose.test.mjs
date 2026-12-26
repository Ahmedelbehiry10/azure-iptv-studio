import test from 'node:test';import assert from 'node:assert/strict';import {partAt} from '../public/shared/loose.js';
test('what is on the screen of an answer changes only from one piece to the next, and holds the word that is being said',()=>{
 const whole='عندي ليك كام فيلم حلوين. The Quiet Signal قصته غامضة ومشوقة وفيها مفاجآت كتير لحد آخر دقيقة والممثلين فيه أحسن من كل اللي شفته قبل كده بصراحة ومن غير مبالغة. تقييمه 7.5 من عشرة! تحب أشغله؟',seen=[];
 for(let to=0;to<=whole.length;to++){const {text,from}=partAt(whole,to);assert.equal(whole.slice(from,from+text.length),text);assert.ok(text.length<=105);assert.ok(to>=from-1&&to<=from+text.length+1,`${to} is outside ${from}`);if(seen.at(-1)!==text)seen.push(text);}
 assert.equal(new Set(seen).size,seen.length);assert.ok(seen.some(t=>t==='تقييمه 7.5 من عشرة!'));
 // More words arrive while the first ones are said: the piece keeps its beginning.
 for(let n=30;n<whole.length;n++)assert.equal(partAt(whole.slice(0,n),26).from,partAt(whole,26).from);
});
