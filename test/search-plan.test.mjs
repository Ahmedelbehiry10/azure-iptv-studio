import test from 'node:test';
import assert from 'node:assert/strict';
import {compileSearch} from '../public/shared/search-plan.js';
const rows=[
 {name:'A',year:1994,cast:'عادل إمام، يسرا',type:'movie'},
 {name:'B',year:2002,cast:'Adel Imam',type:'movie'},
 {name:'C',year:1992,cast:'حسن الإمام',plot:'إخراج عادل إمام',type:'movie'},
 {name:'7 Dogs (2026)'},{name:'٧ دوجز'},{name:'17 dogs'},
 {name:'Mars',plot:'Lost in outer space'},{name:'القمر',plot:'رحلة في الفضاء'},
 {name:'Interstellar'},{name:'Inception'}];
const ids=q=>compileSearch(q).search(rows).map(h=>h.row.name);
test('actor aliases bind to credited cast only',()=>{
 for(const q of ['عادل إمام','Adel Emam','3adel imam','هاتلي فيلم لعادل إمام'])assert.deepEqual(ids(q),['A','B'],q);
});
test('actor filters preserve the decade across scripts',()=>{
 for(const q of ['هاتلي أفلام لعادل إمام في التسعينات','movies starring Adel Emam in the 90s','أفلام لعادل إمام قبل ٢٠٠٠'])assert.deepEqual(ids(q),['A'],q);
});
test('numeric title aliases respect number boundaries',()=>{
 for(const q of ['7 دوجز','7 dogs','٧ دوجز'])assert.deepEqual(ids(q).sort(),['7 Dogs (2026)','٧ دوجز'].sort());
});
test('topic aliases include descriptions',()=>{
 for(const q of ['space','الفضاء','espacio'])assert.deepEqual(ids(q),['Mars','القمر']);
});
test('single swapped letters accepted in long title',()=>assert.deepEqual(ids('Inceptoin'),['Inception']));