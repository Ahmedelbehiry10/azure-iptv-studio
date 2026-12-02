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
        control('back','رجوع 10 ثوان','back10',actions.back,'10','left'),
        control('forward','تقديم 10 ثوان','fwd10',actions.forward,'10','left'),
        control('queue','قائمة التشغيل','list',actions.queue),
        control('captions','الصوت والترجمة','captions',actions.captions),
        control('quality','جودة الصورة','',actions.quality,'الجودة'),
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
  const clearHint=playerTooltip(shell,transport);art.on('destroy',clearHint);
  const measure=()=>{const h=transport.getBoundingClientRect().height;if(h>0)shell.style.setProperty('--transport-height',Math.ceil(h)+'px');};
  const size=new ResizeObserver(measure);size.observe(transport);measure();art.on('destroy',()=>size.disconnect());
  shell.classList.add('azure-art-ready');
  return art;
}
