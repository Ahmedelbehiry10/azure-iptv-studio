import assert from 'node:assert/strict';
export async function verifyCatalogAndPlayer(page,provider,snap=async()=>{}){
  await page.evaluate(async url=>{const res=await fetch('/api/profiles',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'xtream',name:'UI fixture',url,username:'test',password:'test'})});if(!res.ok)throw Error(await res.text());},provider.url);
  await page.reload();await page.waitForSelector('#mediaNavToggle');
  for(const [type,expected,old] of [['live','Live desk','Film shelf'],['movie','Film shelf','Live desk'],['series','Series shelf','Film shelf']]){
    await page.locator('#mediaNavToggle').click();await page.locator('#mediaNavPanel [data-view='+type+']').click();
    await page.waitForFunction(s=>document.querySelector('.catalog-sidebar')?.textContent.includes(s),expected);
    assert.ok(!(await page.locator('.catalog-sidebar').innerText()).includes(old));
  }
  const badge=page.locator('.catalog-shell[data-type=series] .media-card .score59').first();await badge.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>[...document.querySelectorAll('.catalog-shell[data-type=series] .score59')].some(el=>el.innerText.includes('7.5')&&el.getBoundingClientRect().width>0));
  assert.match(await badge.innerText(),/7\.5/);
  await page.locator('.media-card').first().click();await page.waitForSelector('.episode-score');
  assert.match(await page.locator('.episode-score').first().innerText(),/8\.3/);
  assert.equal(await page.locator('[data-action=detail-to-list]').innerText(),'إضافة إلى البلايليست');
  await page.locator('#closeDetails').click();
  const input=page.locator('#searchInput');await input.fill('القمر');
  const hit=page.locator('#globalResults [data-global-choice]').filter({hasText:'فيلم القمر'}).first();await hit.waitFor();
  const hitBox=await hit.boundingBox();assert.ok(hitBox?.width>0);
  assert.ok(await hit.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
  await hit.click();await page.waitForSelector('#detailsModal:not(.hidden)');await page.locator('#closeDetails').click();
  await page.locator('#mediaNavToggle').click();await page.locator('#mediaNavPanel [data-view=live]').click();
  for(const name of ['White HLS','White transport']){
    await page.locator('.media-card').filter({hasText:name}).first().click();
    await page.locator('[data-action=play-detail]').count().then(async n=>{if(n&&await page.locator('[data-action=play-detail]').isVisible())await page.locator('[data-action=play-detail]').click();});
    await page.waitForFunction(()=>{const v=document.querySelector('#video');return v.videoWidth>0&&v.currentTime>.1;},{},{timeout:35000});
    assert.ok(await page.locator('.art-control-azure-previous button').count());
    assert.ok(await page.locator('.art-control-azure-next button').count());
    await page.mouse.move(2,2);
    const v=page.locator('#video'),box=await v.boundingBox();assert.ok(box&&box.height>0);
    const clip={x:Math.floor(box.x+box.width*.55),y:Math.floor(box.y+box.height*.45),width:1,height:1};
    const screenshot=(await page.screenshot({clip})).toString('base64');
    const pixel=await page.evaluate(async base64=>{const blob=new Blob([Uint8Array.from(atob(base64),s=>s.charCodeAt(0))],{type:'image/png'});const bmp=await createImageBitmap(blob);const c=new OffscreenCanvas(1,1).getContext('2d');c.drawImage(bmp,0,0);return [...c.getImageData(0,0,1,1).data];},screenshot);
    assert.ok(pixel.slice(0,3).every(component=>component>=245),'Expected undimmed white video, displayed RGB '+pixel.slice(0,3).join(','));
    await snap(name);
    await page.locator('#watchBack').evaluate(el=>el.click());
  }
  await page.locator('#sidebar [data-view=unified]').click();await page.locator('[data-mode=offline]').click();
  await page.waitForSelector('.offline-still.ready');
  const cards=page.locator('.offline-card'),first=await cards.nth(0).locator('.offline-caption strong').innerText(),second=await cards.nth(1).locator('.offline-caption strong').innerText();
  await cards.nth(0).locator('[data-action=offline-play]').click();await page.waitForFunction(()=>document.querySelector('#video').currentTime>0.1);
  const prev=page.locator('.art-control-azure-previous button'),next=page.locator('.art-control-azure-next button');
  assert.ok(await prev.isDisabled());assert.ok(await next.isEnabled());await next.evaluate(el=>el.click());
  await page.waitForFunction(name=>document.querySelector('#watchTitle').textContent===name,second);assert.ok(await prev.isEnabled());
  await prev.evaluate(el=>el.click());await page.waitForFunction(name=>document.querySelector('#watchTitle').textContent===name,first);
  await page.locator('#watchBack').evaluate(el=>el.click());
  await page.locator('[data-offline=folder]').click();await page.locator('#newFolderName').fill('Cinema');await page.locator('[data-offline=save-folder]').click();
  await page.locator('.offline-card [data-offline=organize]').first().click();await page.locator('#targetFolder').selectOption({label:'Cinema'});await page.locator('#targetKind').selectOption('movie');await page.locator('[data-offline=save-item]').click();await page.waitForFunction(()=>!document.querySelector('#libraryPicker').open);
  await page.locator('#offlineFolder').selectOption({label:'Cinema'});await page.locator('#offlineKind').selectOption('movie');await page.locator('.offline-card').first().waitFor();assert.equal(await page.locator('.offline-card').count(),1);
  await page.locator('[data-offline=drive]').click();await page.locator('[data-offline=connect]').waitFor();await page.keyboard.press('Escape');
  await snap('offline');
  await page.locator('.offline-card [data-offline=remove]').first().click();await page.locator('[data-offline=remove-confirm]').click();
  await page.waitForFunction(()=>!document.querySelector('.offline-card'));
  await page.locator('#sidebar [data-view=settings]').click();
  const theme=page.locator('[data-setting=theme]');assert.deepEqual(await theme.locator('option').evaluateAll(rows=>rows.map(o=>o.value)),['midnight','light']);
  for(const name of ['light','midnight']){
    await theme.selectOption(name);await page.waitForFunction(v=>document.documentElement.dataset.theme===v,name);
    const contrast=await page.evaluate(()=>{const css=getComputedStyle(document.documentElement);const lum=token=>{let s=css.getPropertyValue(token).trim().slice(1);if(s.length===3)s=[...s].map(c=>c+c).join('');const channels=s.match(/../g).map(x=>Number.parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return channels.reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);};const ratios=[];for(const bg of ['--surface','--elevated','--canvas'])for(const fg of ['--ink','--quiet']){const a=lum(bg),b=lum(fg);ratios.push((Math.max(a,b)+.05)/(Math.min(a,b)+.05));}return Math.min(...ratios);});
    assert.ok(contrast>=4.5,'Theme contrast '+contrast);await snap(name);
  }
}
