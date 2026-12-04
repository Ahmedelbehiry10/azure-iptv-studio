import test from 'node:test';
import assert from 'node:assert/strict';
import {subscriptionChrome} from '../public/shared/subscription-chrome.js';
const now=new Date(2026,11,5,23,59);
test('calendar day countdown and provider status',()=>{
  assert.deepEqual(subscriptionChrome({expires:'2026-12-28',status:'Active'},now),{state:'active',days:23,date:'2026-12-28'});
  assert.equal(subscriptionChrome({expires:'2026-12-12'},now).state,'soon');
  assert.equal(subscriptionChrome({expires:'2026-12-05'},now).days,0);
  assert.equal(subscriptionChrome({expires:'2026-12-04'},now).state,'expired');
});
test('unknown dates, invalid dates and unconfirmed activation',()=>{
  assert.equal(subscriptionChrome(null,now).state,'none');
  assert.equal(subscriptionChrome({expires:'2026-02-30'},now).date,null);
  assert.equal(subscriptionChrome({expires:'2027-01-01'},now).state,'dated');
  assert.equal(subscriptionChrome({status:'Active',failed:true},now).state,'unknown');
  assert.equal(subscriptionChrome({status:'Disabled',expires:'2027-01-01'},now).state,'inactive');
  assert.equal(subscriptionChrome({unlimited:true},now).state,'unlimited');
});
