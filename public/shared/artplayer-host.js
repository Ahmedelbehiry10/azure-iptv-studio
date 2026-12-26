import {playerTooltip} from './player-tooltip.js';
import ar from '../vendor/artplayer-ar.js';
import {translateLabel} from './azure-i18n.js';

/** Share the media element and playback clock with the library and watch history. */
export function mountArtPlayer(video, actions, language) {
  const Artplayer = window.Artplayer;
  if (!Artplayer) throw new Error('تعذر فتح ملفات ArtPlayer المرفقة.');
  Artplayer.LOG_VERSION = false;
  Artplayer.RECONNECT_TIME_MAX = 0;
  function control(name, title, symbol, click, text = '', position='right') {
    title=translateLabel(title, language);
    const content = symbol ? '<svg aria-hidden="true"><use href="#i-'+symbol+'"></use></svg>' : '';
    return {
      name:'azure-'+name, position, tooltip:title,
      html:'<button type="button" class="azure-art-button" aria-label="'+title+'">'+content+(text?'<span>'+translateLabel(text,language)+'</span>':'')+'</button>',
      click
    };
  }
  const container = video.parentElement;
  video.remove();
  let art;
  try {
    art = new Artplayer({
      container, proxy: () => video, url:'', lang:language || 'ar', i18n:{ar},
      theme:'#ed3556', volume:video.volume, playbackRate:false,
      fullscreen:false, fullscreenWeb:false, pip:false, setting:false,
      hotkey:false, autoSize:false, autoPlayback:false, mutex:false, playsInline:true,
      screenshot:false, lock:false, miniProgressBar:false,
      moreVideoAttr:{preload:'metadata',playsInline:true},
      controls:[
        control('previous','العنصر السابق','skip',actions.previous,'','left'),
        control('next','العنصر التالي','skip',actions.next,'','left'),
        control('back','رجوع 10 ثوان','back10',actions.back,'','left'),
        control('forward','تقديم 10 ثوان','fwd10',actions.forward,'','left'),
        control('queue','قائمة التشغيل','list',actions.queue),
        control('captions','الصوت والترجمة','captions',actions.captions),
        control('quality','جودة الصورة','',actions.quality,'الجودة'),
        control('party',language==='en'?'Watch Party':'مشاهدة جماعية','user',()=>document.getElementById('partyEntry')?.click()),
        control('share','انسخ لينك للمشاركة','share',actions.share),
        control('cast','عرض على التلفزيون','cast',actions.cast),
        control('pip','صورة مصغرة','expand',actions.pip),
        control('fullscreen','ملء الشاشة','expand4',actions.fullscreen)
      ]
    });
    if (art.template.$video !== video) throw new Error('تعذر ربط المشغّل بسجل المشاهدة.');
  } catch(error) {
    art?.destroy();
    container.replaceChildren(video);
    throw error;
  }
  const shell=container.closest('#playerModal'),transport=container.querySelector('.art-bottom');
  const volumeControl=document.createElement('div');
  volumeControl.className='art-control-azure-inline-volume';
  const mute=document.createElement('button');
  mute.type='button';mute.className='azure-art-button azure-volume-mute';
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('aria-hidden','true');
  const use=document.createElementNS('http://www.w3.org/2000/svg','use');
  icon.append(use);mute.append(icon);
  const slider=document.createElement('input');
  slider.type='range';slider.min='0';slider.max='100';slider.step='1';
  slider.className='azure-volume-slider';
  slider.setAttribute('aria-label',translateLabel('الصوت',language));
  const syncVolume=()=>{
    const muted=video.muted||video.volume===0;
    const value=video.muted?0:Math.round(video.volume*100);
    slider.value=String(value);
    level.textContent = value + '%';
    slider.setAttribute('aria-valuetext',value+'%');
    const title=translateLabel(muted?'إلغاء كتم الصوت':'كتم الصوت',language);
    mute.setAttribute('aria-label',title);mute.title=title;
    mute.setAttribute('aria-pressed',String(muted));
    use.setAttribute('href',muted?'#i-muted':'#i-volume2');
  };
  mute.addEventListener('click',event=>{event.stopPropagation();actions.mute();syncVolume();});
  slider.addEventListener('input',()=>{actions.volume(Number(slider.value));syncVolume();});
  // Prevent player surface gestures from swallowing slider interactions.
  for(const event of ['pointerdown','pointerup','mousedown','mouseup','click','dblclick','keydown'])
    volumeControl.addEventListener(event,e=>e.stopPropagation());
  const level = document.createElement('span');
  level.className = 'azure-volume-level';
  level.setAttribute('aria-hidden', 'true');
  volumeControl.append(mute, slider, level);
  const left = transport.querySelector('.art-controls-left');
  const center = transport.querySelector('.art-controls-center');
  const time = left.querySelector('.art-control-time');
  transport.prepend(time);
  for (const name of ['azure-previous', 'azure-back', 'playAndPause', 'azure-forward', 'azure-next']) {
    center.append(left.querySelector('.art-control-' + name));
  }
  left.append(volumeControl);

  const queueToggle = '.art-control-azure-queue, #azureSideHandle, #nativeQueueQuick';
  function alignQueue(event) {
    const toggle = event.target.closest(queueToggle);
    if (!toggle) return;
    const button = toggle.getBoundingClientRect();
    const player = shell.getBoundingClientRect();
    if (button.width && player.width) {
      shell.dataset.queueEdge = button.left + button.width / 2 < player.left + player.width / 2 ? 'left' : 'right';
    }
  }
  shell.addEventListener('click', alignQueue, true);
  shell.addEventListener('pointerover', alignQueue);
  art.on('destroy', () => {
    shell.removeEventListener('click', alignQueue, true);
    shell.removeEventListener('pointerover', alignQueue);
    delete shell.dataset.queueEdge;
  });
  shell.classList.add('azure-inline-volume-ready');
  video.addEventListener('volumechange',syncVolume);syncVolume();
  art.on('destroy',()=>{
    video.removeEventListener('volumechange',syncVolume);
    shell.classList.remove('azure-inline-volume-ready');
  });
  const clearHint=playerTooltip(shell,transport);art.on('destroy',clearHint);
  const measure=()=>{const h=transport.getBoundingClientRect().height;if(h>0)shell.style.setProperty('--transport-height',Math.ceil(h)+'px');};
  const size=new ResizeObserver(measure);size.observe(transport);measure();art.on('destroy',()=>size.disconnect());
  shell.classList.add('azure-art-ready');
  return art;
}
