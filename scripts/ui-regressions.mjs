import assert from 'node:assert/strict';
export async function verifyCatalogAndPlayer(page,provider,snap=async()=>{}){
  await page.evaluate(async url=>{const res=await fetch('/api/profiles',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'xtream',name:'UI fixture',url,username:'test',password:'test'})});if(!res.ok)throw Error(await res.text());},provider.url);
  await page.reload();await page.waitForSelector('#mediaNavToggle');
  await page.waitForFunction(()=>/2032|٢٠٣٢/.test(document.querySelector('#activeExpiry').textContent));
  async function visualSample(name){
    await page.waitForTimeout(260);
    const metrics=await page.evaluate(()=>({width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth-innerWidth,clipped:[...document.querySelectorAll('button,.feature-copy,.media-meta,.art-controls,.section-heading')].filter(el=>el.clientWidth>0&&el.scrollWidth-el.clientWidth>4).slice(0,10).map(el=>[el.id||el.className,el.scrollWidth-el.clientWidth])}));
    console.log('VISUAL '+name+' '+JSON.stringify(metrics));
    const raw=(await page.screenshot({type:'jpeg',quality:70})).toString('base64');
    const jpg=await page.evaluate(async bytes=>{
      const img=new Image();img.src='data:image/jpeg;base64,'+bytes;await img.decode();
      const canvas=document.createElement('canvas');canvas.width=840;canvas.height=Math.round(840*img.height/img.width);
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      return canvas.toDataURL('image/jpeg',.75).split(',')[1];
    },raw);
    for(let i=0;i<jpg.length;i+=3600)console.log('QAIMG '+name+' '+jpg.slice(i,i+3600));
  }
  const originalTheme = await page.locator('html').getAttribute('data-theme');
  assert.ok(['light', 'midnight'].includes(originalTheme));
  const otherTheme = originalTheme === 'light' ? 'midnight' : 'light';
  for (const theme of [otherTheme, originalTheme]) {
    const button = page.locator('#quickTheme [data-theme-choice="' + theme + '"]');
    await button.click();
    await page.waitForFunction(expected => document.documentElement.dataset.theme === expected, theme);
    await visualSample(theme);
    const session=await page.context().newCDPSession(page);
    try{
      for(const [width,height] of [[1008,681],[1366,768],[1920,1080]]){
        await session.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
        const state=await page.evaluate(()=>{
          const date=document.querySelector('#activeExpiry'),meta=date.parentElement;
          const rect=date.getBoundingClientRect(),bounds=meta.getBoundingClientRect();
          const tools=['#searchInput','#profileSelect','#quickTheme','#tvModeButton'].map(s=>document.querySelector(s).getBoundingClientRect());
          const conflict=tools.some((a,i)=>tools.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1));
          return {width:innerWidth,dateVisible:rect.width>0&&rect.left>=bounds.left-1&&rect.right<=bounds.right+1&&date.scrollWidth<=date.clientWidth+1,conflict,overflow:document.documentElement.scrollWidth-innerWidth};
        });
        console.log('VISUAL header',theme,JSON.stringify(state));
        assert.equal(state.width,width);assert.ok(state.dateVisible);assert.ok(!state.conflict);assert.ok(state.overflow<=1);
      }
    }finally{await session.send('Emulation.clearDeviceMetricsOverride');await session.detach();}
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#quickTheme [aria-pressed="true"]').count(), 1);
  }
  const tabs=page.locator('.spot-tabs button');
  if(await tabs.count()>1){
    const name=await tabs.nth(1).getAttribute('aria-label');
    await tabs.nth(1).click();
    assert.equal(await page.locator('.library-feature h1').textContent(),name);
    await tabs.first().click();
  }
  const preview=page.locator('.library-shelf .media-card:has(.home-preview)').first();
  await preview.waitFor();
  await page.locator('#tvModeButton').click();
  assert.equal(await page.locator('html').getAttribute('data-tv'),'true');
  await preview.focus();
  await page.keyboard.press('ArrowUp');
  assert.ok(!await preview.evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('html').getAttribute('data-tv'),'false');
  await preview.hover();
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('.library-shelf .media-card:hover')).some(el=>getComputedStyle(el,'::after').getPropertyValue('--preview-angle').trim()==='360deg'));
  assert.ok(await preview.evaluate(el=>el.offsetWidth>0));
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
  assert.deepEqual(await page.locator('#seasonSelect option').evaluateAll(rows=>rows.map(o=>o.value)),['1','2']);
  await page.locator('[data-action="correct-work"]').click();
  const editor=page.locator('.work-editor');
  await editor.locator('textarea').fill('اختبار حفظ نبذة العمل');
  await editor.locator('button.btn-primary').click();
  await page.locator('.work-story').filter({hasText:'اختبار حفظ نبذة العمل'}).waitFor();
  await page.locator('[data-action="correct-work"]').click();
  await page.locator('#undoMatch').click();
  await visualSample('series');
  assert.ok(await page.locator('.nova-detail-actions').evaluate(el=>Array.from(el.querySelectorAll('button')).every(b=>!b.clientWidth||b.scrollWidth<=b.clientWidth+2)));
  assert.equal(await page.locator('#detailsContent h2').first().evaluate(el=>getComputedStyle(el).textAlign),'right');
  const follow=page.locator('[data-action="follow-toggle"]');
  await follow.click({timeout:5000});
  assert.equal(await page.locator('[data-action="follow-auto"]').getAttribute('aria-pressed',{timeout:5000}),'false');
  await follow.click();
  assert.equal(await page.locator('[data-action="follow-auto"]').count(),0);
  await page.locator('[data-season-jump="2"]').click();
  assert.equal(await page.locator('#seasonSelect').inputValue(),'2');
  await page.locator('[data-season-jump="1"]').click();
  await page.locator('#seasonSelect').selectOption('2');await page.getByText('Next Season Episode',{exact:false}).first().waitFor();
  const episode=page.locator('[data-action=episode]').first();
  if(await episode.count()){await episode.click();await miniRoundTrip(page);await page.locator('#watchBack').evaluate(el=>el.click());await page.locator('.catalog-shell[data-type=series] .media-card').first().click();await page.locator('#seasonSelect').waitFor();}
  assert.equal(await page.locator('[data-action=detail-to-list]').innerText(),'إضافة إلى البلايليست');
  await page.locator('#closeDetails').click();
  const input=page.locator('#searchInput');await input.fill('هاتلي فيلم لعادل إمام');
  await page.locator('#globalResults .discovery-card').filter({hasText:'النوم في العسل'}).first().waitFor();
  assert.equal(await page.locator('#globalResults[popover]').count(),0);
  assert.equal(await page.locator('#mainView').isVisible(),false);
  assert.doesNotMatch(await page.locator('#globalResults').innerText(),/ظلموني الناس|Trust Game|حسن الإمام/);
  const titles=()=>page.locator('#globalResults .discovery-card strong').allTextContents();
  async function searchCards(query,expectedTitle){
    await input.fill(query);
    await page.waitForFunction(({query,expectedTitle})=>{
      const grid=document.querySelector('#globalResults');
      const titles=Array.from(grid.querySelectorAll('.discovery-card strong'));
      return document.querySelector('#searchInput').value===query&&grid.getAttribute('aria-busy')==='false'&&titles.some(el=>el.textContent===expectedTitle);
    },{query,expectedTitle},{timeout:45000});
    return titles();
  }
  for(const [ar,en,expected] of [['عادل إمام','Adel Emam','النوم في العسل'],['٧ دوجز','7 Dogs','7 Dogs'],['الفضاء','space','فيلم القمر']]){
    const first=await searchCards(ar,expected),second=await searchCards(en,expected);assert.deepEqual(first,second,'Rendered cards for '+ar+' / '+en);}
  await searchCards('هاتلي فيلم لعادل إمام','النوم في العسل');
  await snap('actor-cards');
  await input.fill('أفلام بس');
  await page.locator('#globalResults .refine-context').waitFor();
  await page.locator('#globalResults [data-global-choice]').filter({hasText:'النوم في العسل'}).first().waitFor();
  await input.fill('توم هانكس');
  const actor=page.locator('#globalResults [data-global-choice]').filter({hasText:'Tom Hanks'}).first();await actor.click();
  const credit=page.locator('[data-action=cast-search]').filter({hasText:'Tom Hanks'});await credit.waitFor();
  await page.locator('[data-action=play-detail]').click();await miniRoundTrip(page);await page.locator('#watchBack').evaluate(el=>el.click());
  await input.fill('القمر');
  const hit=page.locator('#globalResults [data-global-choice]').filter({hasText:'فيلم القمر'}).first();await hit.waitFor();
  const hitBox=await hit.boundingBox();assert.ok(hitBox?.width>0);
  assert.ok(await hit.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
  await hit.click();await page.waitForSelector('#detailsModal:not(.hidden)');await page.locator('#closeDetails').click();
  await page.locator('#mediaNavToggle').click();await page.locator('#mediaNavPanel [data-view=live]').click();
  await input.fill('رشحلي فيلم عن رواد فضاء يبحثون عن كوكب جديد لإنقاذ البشرية');
  const story=page.locator('#globalResults [data-global-choice]').filter({hasText:'ترشيح حسب القصة'}).first();
  await story.waitFor({timeout:90000});assert.match(await story.innerText(),/فيلم القمر/);
  await story.click();await page.waitForSelector('#detailsModal:not(.hidden)');await page.locator('#closeDetails').click();
  assert.equal(await page.locator('#cinemaAdvanced,#cinemaSettingsToggle,#novaSidebarSettings,.art-control-setting').count(),0);
  await input.fill('');
  for(const name of ['White HLS','White transport','QA Sports H265']){
    await page.locator('.media-card').filter({hasText:name}).first().click();
    await page.locator('[data-action=play-detail]').count().then(async n=>{if(n&&await page.locator('[data-action=play-detail]').isVisible())await page.locator('[data-action=play-detail]').click();});
    await page.waitForFunction(()=>{const v=document.querySelector('#video');return v.videoWidth>0&&v.currentTime>.1;},{},{timeout:35000});
    await miniRoundTrip(page);
    assert.ok(await page.locator('.art-control-azure-previous button').count());
    assert.ok(await page.locator('.art-control-azure-next button').count());
    await page.mouse.move(2,2);
    const v=page.locator('#video'),box=await v.boundingBox();assert.ok(box&&box.height>0);
    await page.mouse.move(box.x+box.width*.50,box.y+box.height*.75);
    const transport=page.locator('.art-bottom').first(),previous=page.locator('.art-control-azure-previous button').first();
    await page.waitForFunction(()=>{const b=document.querySelector('.art-bottom').getBoundingClientRect(),v=document.querySelector('.art-video-player').getBoundingClientRect(),h=document.querySelector('#watchBack').getBoundingClientRect();return b.top>h.bottom+10&&Math.abs(v.bottom-b.bottom)<5;});
    await transport.hover();
    const captions=page.locator('.art-control-azure-captions button').first();await captions.hover();const hint=page.locator('#playerHint');await hint.waitFor({state:'visible'});assert.equal(await hint.innerText(),await captions.getAttribute('aria-label'));
    assert.ok(await hint.evaluate(el=>{const b=el.getBoundingClientRect(),toolbar=document.querySelector('.art-bottom').getBoundingClientRect();const original=el.style.pointerEvents;el.style.pointerEvents='auto';const front=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)===el;el.style.pointerEvents=original;return front&&b.bottom<toolbar.bottom&&b.top>0;}),'Tooltip is legible above video');
    if(name==='White HLS')await visualSample('controls');
    const layout = await page.evaluate(() => {
      const video = document.querySelector('#video').getBoundingClientRect();
      const dock = document.querySelector('.art-bottom').getBoundingClientRect();
      const play = document.querySelector('.art-control-playAndPause').getBoundingClientRect();
      return {
        inside: dock.top >= video.top && dock.bottom <= video.bottom + 1,
        centered: Math.abs(play.x + play.width / 2 - video.x - video.width / 2) <= 2
      };
    });
    assert.ok(layout.inside, 'Floating controls stay inside the video viewport');
    assert.ok(layout.centered, 'Play is centered on the video');
    assert.ok(await previous.evaluate(el=>{const box=el.getBoundingClientRect();return box.width>0&&el.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));}),'Transport must receive pointer input');
    if(name.includes('H265')){await checkFrameColors(page);await snap(name);await page.locator('#watchBack').click();continue;}
    const clip={x:Math.floor(box.x+box.width*.55),y:Math.floor(box.y+box.height*.45),width:1,height:1};
    const screenshot=(await page.screenshot({clip})).toString('base64');
    const pixel=await page.evaluate(async base64=>{const blob=new Blob([Uint8Array.from(atob(base64),s=>s.charCodeAt(0))],{type:'image/png'});const bmp=await createImageBitmap(blob);const c=new OffscreenCanvas(1,1).getContext('2d');c.drawImage(bmp,0,0);return [...c.getImageData(0,0,1,1).data];},screenshot);
    assert.ok(pixel.slice(0,3).every(component=>component>=245),'Expected undimmed white video, displayed RGB '+pixel.slice(0,3).join(','));
    await snap(name);
    await page.locator('#watchBack').evaluate(el=>el.click());
  }
  await page.locator('.media-card').filter({hasText:'Interrupted live'}).first().click();
  const liveAction=page.locator('[data-action=play-detail]');if(await liveAction.isVisible())await liveAction.click();
  await page.waitForFunction(()=>document.querySelector('#video').currentTime>.1);
  const firstLive=await page.locator('#video').evaluate(v=>v.currentSrc);
  await page.waitForFunction(first=>{const v=document.querySelector('#video');return v.currentSrc&&v.currentSrc!==first&&v.currentTime>.1;},firstLive,{timeout:35000});
  assert.equal(await page.locator('#watchTitle').textContent(),'Interrupted live');
  await page.locator('#watchBack').evaluate(el=>el.click());
  const beforeOpen=provider.counts.delayedStarted||0,beforeCancel=provider.counts.delayedCancelled||0;
  async function waitForProvider(key,previous){
    const until=Date.now()+5000;
    while(!(provider.counts[key]>previous)&&Date.now()<until)await new Promise(resolve=>setTimeout(resolve,50));
    assert.ok(provider.counts[key]>previous,key);
  }
  await page.locator('.media-card').filter({hasText:'Delayed channel'}).first().click();
  if(await liveAction.isVisible())await liveAction.click();
  await waitForProvider('delayedStarted',beforeOpen);
  await page.locator('#watchBack').evaluate(el=>el.click());
  await waitForProvider('delayedCancelled',beforeCancel);
  await page.locator('.media-card').filter({hasText:'White HLS'}).first().click();
  if(await liveAction.isVisible())await liveAction.click();
  await page.waitForFunction(()=>document.querySelector('#watchTitle').textContent==='White HLS'&&document.querySelector('#video').currentTime>.1,null,{timeout:35000});
  console.log('Delayed channel cancelled at provider and next HLS channel playing.');
  await page.locator('#watchBack').evaluate(el=>el.click());
  await page.locator('.media-card').filter({hasText:'Arena 1 HQ 4M'}).first().click();
  if(await liveAction.isVisible())await liveAction.click();
  await page.waitForFunction(()=>document.querySelector('#channelVariant').options.length===3&&document.querySelector('#video').currentTime>.1,null,{timeout:35000});
  await page.locator('.art-control-azure-quality button').first().evaluate(el=>el.click());
  assert.ok(await page.locator('#channelVariant').isVisible());
  await page.locator('#channelVariant').selectOption('18');
  await page.waitForFunction(()=>document.querySelector('#watchTitle').textContent==='Arena 1 SD 2M'&&document.querySelector('#video').currentTime>.1&&document.querySelector('#channelVariant').value==='18',null,{timeout:35000});
  console.log('Verified provider quality menu and playback after manual downshift.');
  await page.locator('#watchBack').evaluate(el=>el.click());
  provider.counts.simulateSlow=true;
  await page.locator('.media-card').filter({hasText:'Arena 1 HQ 4M'}).first().click();
  if(await liveAction.isVisible())await liveAction.click();
  await page.waitForFunction(()=>document.querySelector('#watchTitle').textContent==='Arena 1 HQ 4M'&&document.querySelector('#video').currentTime>.1);
  await page.waitForFunction(()=>document.querySelector('#watchTitle').textContent==='Arena 1 SD 2M'&&document.querySelector('#video').currentTime>.1&&document.querySelector('#channelVariant').value==='auto',null,{timeout:40000});
  provider.counts.simulateSlow=false;
  console.log('Verified automatic downshift and resumed playback under slow segment delivery.');
  await page.locator('#watchBack').evaluate(el=>el.click());
  await page.locator('.media-card').filter({hasText:'Arena 2 H265 HD 2M'}).first().click();
  if(await liveAction.isVisible())await liveAction.click();
  await page.waitForFunction(()=>document.querySelector('#watchTitle').textContent==='Arena 2 H265 HD 2M'&&document.querySelector('#video').currentSrc.endsWith('/stream.mp4')&&document.querySelector('#video').currentTime>.1,null,{timeout:30000});
  await page.waitForFunction(()=>document.querySelector('#watchTitle').textContent==='Arena 2 H265 HQ 1M'&&document.querySelector('#video').currentSrc.endsWith('/stream.mp4')&&document.querySelector('#video').currentTime>.1&&document.querySelector('#channelVariant').value==='auto',null,{timeout:50000});
  console.log('Verified FFmpeg HEVC downshift from 2M to 1M and resumed playback.');
  await page.locator('#watchBack').evaluate(el=>el.click());
  provider.counts.testCold=true;
  await page.locator('.media-card').filter({hasText:'Arena 2 H265 HD 2M'}).first().click();
  if(await liveAction.isVisible())await liveAction.click();
  await page.waitForFunction(()=>document.querySelector('#watchTitle').textContent==='Arena 2 H265 HD 2M'&&document.querySelector('#video').currentSrc.endsWith('/stream.mp4'));
  await page.waitForFunction(()=>document.querySelector('#watchTitle').textContent==='Arena 2 H265 HQ 1M'&&document.querySelector('#video').currentSrc.endsWith('/stream.mp4')&&document.querySelector('#video').currentTime>.1&&document.querySelector('#channelVariant').value==='auto',null,{timeout:45000});
  console.log('Verified delayed HEVC startup recovery on lower rate.');
  await page.locator('#watchBack').evaluate(el=>el.click());
  await page.locator('#sidebar [data-view=unified]').click();await page.locator('.nova-unified-card').first().waitFor({timeout:12000});
  assert.equal(await page.locator('#tool-moods').isVisible(),false);
  const query64=page.locator('#unifiedQuery');
  await query64.fill('7 Dogs');
  await page.waitForFunction(()=>document.querySelector('.nova-unified-grid[aria-busy=false]')&&document.querySelector('.nova-unified-card')&&!document.querySelector('.nova-unified-grid').textContent.includes('النوم في العسل'));
  assert.ok(await query64.evaluate(el=>document.activeElement===el));
  await page.locator('[data-action="library-reset"]').click();
  await page.locator('.nova-unified-card').filter({hasText:'النوم في العسل'}).first().waitFor({timeout:10000});
  await page.locator('[data-pane="moods"]').click();
  await page.locator('[data-action="discover-mood"][data-choice="laugh"]').click();
  await page.locator('[data-action="discover-minutes"][data-choice="90"]').click();
  await page.locator('.nova-unified-card').filter({hasText:'النوم في العسل'}).first().waitFor({timeout:10000});
  assert.equal(await page.locator('.nova-unified-card').filter({hasText:'7 Dogs'}).count(),0);
  const filterTheme=await page.locator('html').getAttribute('data-theme');
  for(const theme of [filterTheme==='light'?'midnight':'light',filterTheme]){
    await page.locator('#quickTheme [data-theme-choice="'+theme+'"]').click();
    await page.waitForFunction(expected=>{
      if(document.documentElement.dataset.theme!==expected)return false;
      const active=document.querySelector('[data-pane="moods"][aria-expanded=true]');
      const inactive=document.querySelector('[data-pane="groups"][aria-expanded=false]');
      const chosen=document.querySelector('#tool-moods [aria-pressed=true]');
      const other=document.querySelector('#tool-moods [aria-pressed=false]');
      if(!active||!inactive||!chosen||!other)return false;
      const bg=el=>getComputedStyle(el).backgroundColor;
      return bg(active)!==bg(inactive)&&bg(chosen)!==bg(other)&&bg(chosen)===bg(active)
        &&getComputedStyle(chosen).color==='rgb(255, 255, 255)';
    },theme,{timeout:5000});
  }
  await page.locator('[data-action="discover-clear"]').click();
  await page.locator('.nova-unified-card').filter({hasText:'7 Dogs'}).first().waitFor({timeout:10000});
  await page.locator('[data-pane="groups"]').click();
  assert.equal(await page.locator('#tool-moods').isVisible(),false);
  await page.locator('#smartName').fill('QA 61');
  await page.locator('[data-action="smart-save"]').click();
  await page.locator('[data-action="smart-open"]').filter({hasText:'QA 61'}).click({timeout:5000});
  await page.locator('.nova-unified-card').first().waitFor({timeout:12000});
  await page.locator('.smart-rule').filter({hasText:'QA 61'}).locator('[data-action="smart-remove"]').click();
  await page.locator('[data-action="library-quality"]').click();
  await page.locator('.quality-center #selectBatch').waitFor();
  assert.equal(await page.locator('.coverage-grid progress').count(),4);
  assert.equal(await page.locator('.quality-center #fillAll').count(),1);
  await page.keyboard.press('Escape');
  await page.locator('[data-mode=offline]').click();
  await page.waitForSelector('.offline-still.ready');
  const cards=page.locator('.offline-card'),first=await cards.nth(0).locator('.offline-caption strong').innerText(),second=await cards.nth(1).locator('.offline-caption strong').innerText();
  await cards.nth(0).locator('[data-action=offline-play]').click();await page.waitForFunction(()=>document.querySelector('#video').currentTime>0.1);
  await page.locator('.art-control-azure-queue button').evaluate(el=>el.click());
  const sidebar=page.locator('#novaPlayerSidebar');
  assert.equal(await page.locator('.art-control-azure-inline-volume canvas').count(), 0);
  const toggle = await page.locator('.art-control-azure-queue').boundingBox();
  await sidebar.hover();
  const drawer=await sidebar.boundingBox();
  const viewport=await page.evaluate(()=>({width:window.innerWidth,height:window.innerHeight}));
  assert.ok(drawer, 'Open playlist must have a visible bounding box');
  assert.ok(toggle);
  assert.equal(drawer.x + drawer.width / 2 < viewport.width / 2,
    toggle.x + toggle.width / 2 < viewport.width / 2, 'Playlist opens on the side of its toggle');
  await page.mouse.move(drawer.x>viewport.width/3?20:viewport.width-20,viewport.height/2);
  await page.waitForFunction(()=>document.querySelector('#playerModal').classList.contains('nova-sidebar-collapsed'));
  assert.equal(await page.locator('.art-control-azure-cast button').getAttribute('aria-label'),'عرض على التلفزيون');
  const prev=page.locator('.art-control-azure-previous button'),next=page.locator('.art-control-azure-next button');
  assert.ok(await prev.isDisabled());assert.ok(await next.isEnabled());await next.evaluate(el=>el.click());
  await page.waitForFunction(name=>document.querySelector('#watchTitle').textContent===name,second);assert.ok(await prev.isEnabled());
  await prev.evaluate(el=>el.click());await page.waitForFunction(name=>document.querySelector('#watchTitle').textContent===name,first);
  await page.locator('.art-control-azure-queue button').evaluate(el=>el.click());
  const queueRows=page.locator('#cinemaQueueList .editable-queue-row');
  await queueRows.first().hover();
  const readable=await queueRows.first().evaluate(row=>{
    const title=row.querySelector('strong').getBoundingClientRect(),box=row.getBoundingClientRect();
    return title.width>80&&title.left>=box.left-1&&title.right<=box.right+1;
  });
  assert.ok(readable,'Queue title fills the space between the selection and action controls');
  const initialKey=await queueRows.first().getAttribute('data-queue-key');
  await queueRows.first().locator('[data-queue-grip]').dragTo(queueRows.nth(1));
  assert.equal(await queueRows.nth(1).getAttribute('data-queue-key'),initialKey);
  await queueRows.first().locator('[data-queue-check]').check();
  await queueRows.nth(1).locator('[data-queue-check]').check();
  await page.locator('#removeCheckedQueue').click();
  assert.equal(await queueRows.count(),0);
  await page.locator('#watchBack').evaluate(el=>el.click());
  await page.locator('[data-offline=folder]').click();await page.locator('#newFolderName').fill('Cinema');await page.locator('[data-offline=save-folder]').click();
  await page.locator('.offline-card [data-offline=organize]').first().click();await page.locator('#targetFolder').selectOption({label:'Cinema'});await page.locator('#targetKind').selectOption('movie');await page.locator('[data-offline=save-item]').click();await page.waitForFunction(()=>!document.querySelector('#libraryPicker').open);
  assert.equal(await cards.count(),1);const group=page.locator('.offline-folder').filter({hasText:'Cinema'});await group.waitFor();
  await cards.first().dragTo(group);await page.waitForFunction(()=>document.querySelectorAll('.offline-card').length===0);
  await group.click();await page.waitForFunction(()=>document.querySelectorAll('.offline-card').length===2);
  await page.locator('[data-offline=select-all]').click();assert.equal(await page.locator('[data-file-check]:checked').count(),2);
  await page.locator('[data-offline=bulk-move]').click();await page.locator('#bulkFolder').selectOption('');await page.locator('[data-offline=bulk-save]').click();
  await page.waitForFunction(()=>document.querySelectorAll('.offline-card').length===0);await page.locator('.folder-path [data-folder=""]').click();await page.waitForFunction(()=>document.querySelectorAll('.offline-card').length===2);
  await page.locator('[data-offline=select-all]').click();await page.locator('[data-offline=bulk-move]').click();await page.locator('#bulkFolder').selectOption({label:'Cinema'});await page.locator('[data-offline=bulk-save]').click();await page.waitForFunction(()=>document.querySelectorAll('.offline-card').length===0);
  await group.click();await page.waitForFunction(()=>document.querySelectorAll('.offline-card').length===2);
  await cards.filter({hasText:second}).dragTo(page.locator('.folder-path [data-folder=""]'));await page.waitForFunction(()=>document.querySelectorAll('.offline-card').length===1);
  await page.locator('.folder-path [data-folder=""]').click();await page.waitForFunction(()=>!!document.querySelector('.offline-folder'));assert.equal(await cards.count(),1);
  await page.locator('#offlineFolder').selectOption({label:'Cinema'});await page.locator('#offlineKind').selectOption('movie');await page.locator('.offline-card').first().waitFor();assert.equal(await page.locator('.offline-card').count(),1);
  await page.locator('[data-offline=drive]').click();await page.locator('[data-offline=connect]').waitFor();await page.keyboard.press('Escape');
  // The user has to see and confirm the destination after granting upload access.
  if(!await page.evaluate(()=>!!window.novaDesktop?.getBuildInfo)){
  await page.route('**/api/drive/status',r=>r.fulfill({json:{connected:true,upload:false}}));
  await page.evaluate(()=>{window.__testDriveCalls=0;window.novaDesktop||={};window.novaDesktop.driveConnect=async()=>{window.__testDriveCalls++;};});
  await page.locator('[data-offline=upload]').first().click();await page.route('**/api/drive/status',r=>r.fulfill({json:{connected:true,upload:true,uploadAccount:'test@example.invalid'}}));
  let premature=0;await page.route('**/api/drive/upload',r=>{premature++;return r.fulfill({status:500,json:{}});});await page.locator('[data-offline=upload-authorize]').click();
  await page.locator('[data-offline=upload-start]').waitFor();assert.match(await page.locator('#pickerBody').innerText(),/test@example.invalid/);assert.equal(premature,0);await page.keyboard.press('Escape');
  await page.unroute('**/api/drive/status');await page.unroute('**/api/drive/upload');
  }
  await snap('offline');
  await page.locator('.offline-card [data-offline=remove]').first().click();await page.locator('[data-offline=remove-confirm]').click();
  await page.waitForFunction(()=>!document.querySelector('.offline-card'));
  // Settings sits in the Tools menu since 6.5.5; open the menu first when it is there.
  if(await page.locator('#toolsNavToggle').count())await page.locator('#toolsNavToggle').click();
  await page.locator('#sidebar [data-view=settings]').click();
  await page.locator('#toolsNavPanel:popover-open').waitFor({state:'detached',timeout:5000}).catch(()=>{});
  // The API-key rows below are advanced settings, hidden in the default basic view.
  if(await page.locator('.settings-mode [data-mode=all]').count())await page.locator('.settings-mode [data-mode=all]').click();
  const layout=page.locator('#homeLayout > div');
  const firstShelf=await layout.first().locator('label').innerText();
  await layout.first().locator('button').last().click();
  assert.equal(await layout.nth(1).locator('label').innerText(),firstShelf);
  await layout.nth(1).locator('button').first().click();
  const keyRow=page.locator('[data-key-row="omdbKey"]');
  await keyRow.locator('[data-action="ratings-edit"]').click();
  await keyRow.locator('input').fill('fixture-only-for-credential-editor');
  await keyRow.locator('[data-action="ratings-save"]').click();
  await keyRow.locator('[data-action="ratings-remove"]').waitFor();
  assert.equal(await keyRow.locator('input').inputValue(),'');
  await keyRow.locator('[data-action="ratings-edit"]').click();
  await keyRow.locator('input').fill('fixture-replacement');
  await keyRow.locator('[data-action="ratings-save"]').click();
  await keyRow.locator('.key-editor').waitFor({state:'hidden'});
  await keyRow.locator('[data-action="ratings-remove"]').click();
  await keyRow.locator('[data-action="ratings-remove"]').waitFor({state:'hidden'});
  assert.ok(await page.locator('.settings-jump button').count()>=4);
  const theme=page.locator('[data-setting=theme]');assert.deepEqual(await theme.locator('option').evaluateAll(rows=>rows.map(o=>o.value)),['midnight','light']);
  for(const name of ['light','midnight']){
    await theme.selectOption(name);await page.waitForFunction(v=>document.documentElement.dataset.theme===v,name);
    const contrast=await page.evaluate(()=>{const css=getComputedStyle(document.documentElement);const lum=token=>{let s=css.getPropertyValue(token).trim().slice(1);if(s.length===3)s=[...s].map(c=>c+c).join('');const channels=s.match(/../g).map(x=>Number.parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return channels.reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);};const ratios=[];for(const bg of ['--surface','--elevated','--canvas'])for(const fg of ['--ink','--quiet']){const a=lum(bg),b=lum(fg);ratios.push((Math.max(a,b)+.05)/(Math.min(a,b)+.05));}return Math.min(...ratios);});
    const mark=await page.evaluate(()=>{
      const host=document.createElement('div');host.className='media-meta';
      const el=document.createElement('small');el.className='seen-mark';host.append(el);
      document.querySelector('#mainView').append(host);
      const color=getComputedStyle(el).color;host.remove();return color;
    });
    assert.equal(mark,name==='midnight'?'rgb(115, 234, 196)':'rgb(2, 116, 91)');
    assert.ok(contrast>=4.5,'Theme contrast '+contrast);await snap(name);
  }
}

async function miniRoundTrip(page){
  await page.waitForFunction(()=>document.querySelector('#video').currentTime>.1);
  const video = page.locator('#video');
  const picture = await video.boundingBox();
  await page.mouse.move(picture.x+75,picture.y+75);
  await page.mouse.move(picture.x+82,picture.y+82);
  const slider = page.locator('.azure-volume-slider');
  await slider.waitFor({state:'visible'});
  const hit = await slider.evaluate(el=>{
    const b=el.getBoundingClientRect(), v=document.querySelector('#video').getBoundingClientRect();
    return b.top>=v.top && b.bottom<=v.bottom && b.left>=v.left && b.right<=v.right &&
      document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)===el;
  });
  assert.ok(hit,'Volume slider is reachable inside the live or VOD picture');
  await slider.focus();
  await slider.press('Home');
  await slider.press('ArrowRight');
  await page.waitForFunction(()=>Math.abs(document.querySelector('#video').volume-.01)<.001);
  await slider.press('End');
  await slider.evaluate(el=>el.blur());
  const before=await page.evaluate(()=>{window.__qaVideo=document.querySelector('#video');return [innerWidth,innerHeight,window.__qaVideo.currentSrc];});
  await page.locator('.art-control-azure-pip button').evaluate(el=>el.click());
  await page.waitForFunction(()=>document.body.classList.contains('mini-playback')&&!document.querySelector('.app-shell').inert);
  const small=await page.locator('#playerModal').boundingBox();assert.ok(small.width<before[0]*.8);
  await page.locator('#restoreMini').click();
  await page.waitForFunction(()=>!document.body.classList.contains('mini-playback'));
  assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight,document.querySelector('#video').currentSrc]),before);
  assert.ok(await page.evaluate(()=>window.__qaVideo===document.querySelector('#video')));
  await page.mouse.move(100,100);await page.mouse.move(200,180);
  await page.waitForFunction(()=>{const el=document.querySelector('.art-bottom'),v=document.querySelector('#video').getBoundingClientRect(),box=document.querySelector('.art-video-player').getBoundingClientRect();return getComputedStyle(el).visibility==='hidden'&&Math.abs(v.bottom-box.bottom)<2;},null,{timeout:8500});
}

async function checkFrameColors(page){
  const {points}=await page.evaluate(()=>{
    const v=document.querySelector('#video'),b=v.getBoundingClientRect(),scale=Math.min(b.width/v.videoWidth,b.height/v.videoHeight),w=v.videoWidth*scale,h=v.videoHeight*scale;
    const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;const ctx=c.getContext('2d');ctx.drawImage(v,0,0);
    return {points:[1,2,3,4,5].map(i=>{const x=(i+.5)/7,y=.36;return {x:Math.floor(b.left+(b.width-w)/2+w*x),y:Math.floor(b.top+(b.height-h)/2+h*y),expected:[...ctx.getImageData(Math.floor(c.width*x),Math.floor(c.height*y),1,1).data].slice(0,3)};})};
  });
  assert.ok(new Set(points.map(p=>p.expected.join(','))).size>=4,'Expected different colours in decoded H.265 frames');
  const png=(await page.screenshot()).toString('base64');
  const actual=await page.evaluate(async({png,points})=>{const bmp=await createImageBitmap(new Blob([Uint8Array.from(atob(png),s=>s.charCodeAt(0))],{type:'image/png'}));const ctx=new OffscreenCanvas(bmp.width,bmp.height).getContext('2d');ctx.drawImage(bmp,0,0);return points.map(p=>[...ctx.getImageData(p.x,p.y,1,1).data].slice(0,3));},{png,points});
  for(let i=0;i<points.length;i++)assert.ok(actual[i].every((n,c)=>Math.abs(n-points[i].expected[c])<10),'Painted vs decoded RGB '+actual[i]+' / '+points[i].expected);
}
