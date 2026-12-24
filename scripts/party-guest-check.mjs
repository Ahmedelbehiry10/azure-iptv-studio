import assert from 'node:assert/strict';
export async function checkGuest(host,guest,desktop){
 await host.check('#partyConsent input');
 await host.check('#partyWait');
 await host.click('#partyStart');
 await host.waitForFunction(()=>!!document.querySelector('#partyPanel input[readonly]').value);
 await host.waitForSelector('.partyTicket canvas');
 await guest.setViewportSize({width:390,height:844});
 await guest.goto(await host.inputValue('#partyPanel input[readonly]'));
 await guest.locator('.seat [name=tint][value="2"]').check({force:true});
 await guest.fill('input','Test guest');
 await guest.click('form button');
 await host.waitForSelector('#partyMembers button');
 assert.equal(await guest.evaluate(()=>!!document.querySelector('video').srcObject),false);
 await host.click('#partyMembers button:first-of-type');
 await guest.waitForSelector('.azureLounge header button');
 await guest.fill('.azureLounge input','Hello room');
 await guest.click('.azureLounge form button');
 await host.waitForFunction(()=>document.querySelector('.azureLounge [role=log]').textContent.includes('Hello room'));
 assert.equal(await host.isDisabled('.azureLounge header button'),true);
 await guest.click('.azureLounge header button');
 const started=Date.now();
 await host.click('.azureLounge header button');
 await guest.waitForFunction(()=>document.querySelector('.azureLounge strong').textContent.includes('يبدأ'));
 assert.equal(await guest.evaluate(()=>!!document.querySelector('video').srcObject),false);
 await guest.waitForFunction(()=>document.querySelector('video').currentTime>0.5);
 const result=await guest.evaluate(()=>{
  const v=document.querySelector('video');
  return {width:v.videoWidth,tracks:v.srcObject.getTracks().map(t=>t.kind).sort()};
 });
 const elapsed=Date.now()-started;
 console.log('PARTY media',JSON.stringify({...result,elapsedIncludingCountdownMs:elapsed}));
 if(desktop){
  const stats=await desktop.evaluate(({app})=>app.getAppMetrics().reduce((m,p)=>({
    workingSetMiB:m.workingSetMiB+p.memory.workingSetSize/1024,
    cpuPercent:m.cpuPercent+p.cpu.percentCPUUsage
  }),{workingSetMiB:0,cpuPercent:0}));
  console.log('PARTY host sample',JSON.stringify(stats));
 }
 assert.deepEqual(result,{width:320,tracks:['audio','video']});
 await guest.waitForSelector('[data-seat="1"]');
 assert.ok(await guest.getAttribute('[data-seat="1"]','data-tint')==='2');
 await host.fill('.azureLounge form input','Overlay check');
 await host.click('.azureLounge form button');
 await guest.waitForSelector('.partyBubbles > div');
 await guest.click('.quietSwitch');
 assert.equal(await guest.locator('.partyBubbles > div').count(),0);
 await guest.waitForSelector('.quietSwitch[aria-pressed=true]');
 await guest.waitForSelector('.attendance',{state:'hidden'});
 assert.equal(await guest.isVisible('.attendance'),false);
 await guest.click('.quietSwitch');
 await guest.waitForSelector('.quietSwitch[aria-pressed=false]');
 await guest.waitForSelector('.attendance',{state:'visible'});
 assert.equal(await guest.isVisible('.attendance'),true);
 assert.ok(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await host.click('#partyStop');
 await guest.waitForFunction(()=>!document.querySelector('video').srcObject);
 console.log('Guest received media, then disconnected');
}
