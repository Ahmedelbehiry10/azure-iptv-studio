// The assistant: one conversation, typed in the search box or spoken, that knows the library and works the app.
// While it lasts the page's posters follow what is said; afterwards everything is as it was.
import {loose,partAt} from './loose.js';
import {talker} from './talk.js';
import {spots} from './speech-script.js';
import {orbit} from './orbit.js';
import {appHands} from './app-hands.js';
import {wakeListener,isGoodbye} from './wake-name.js';
import {sportsRequest,tableRequest} from './sports-ask.js';
import {compareView} from './compare-view.js';
const GENRES={comedy:['كوميدي','Comedy'],action:['أكشن','Action'],drama:['دراما','Drama'],crime:['جريمة','Crime'],horror:['رعب','Horror'],romance:['رومانسي','Romance'],thriller:['إثارة','Thriller'],scifi:['خيال علمي','Sci-fi'],fantasy:['فانتازيا','Fantasy'],adventure:['مغامرات','Adventure'],
  animation:['رسوم متحركة','Animation'],family:['عائلي','Family'],documentary:['وثائقي','Documentary'],war:['حرب','War'],history:['تاريخي','History'],mystery:['غموض','Mystery'],music:['موسيقى','Music'],western:['ويسترن','Western'],sport:['رياضة','Sport'],religious:['ديني','Religious']};
const KIND={movie:['فيلم','Film'],series:['مسلسل','Series'],live:['قناة','Channel']};
export const REASONS={signin:['سجل الدخول بحساب ChatGPT لأتمكن من إجابتك.','Sign in with ChatGPT so that I can answer you.'],'plan-off':['تم تسجيل الدخول بدون السماح باستخدام باقتك. سجل الدخول مجددا ووافق عليه.','You are signed in, but without permission to use your plan. Sign in again and allow it.'],
  'not-eligible':['لا تسمح OpenAI لهذا الحساب باستخدام الباقة من التطبيق.','OpenAI does not let this account use its plan from this app.'],limit:['بلغت حد الاستخدام الآن. أعد المحاولة بعد قليل.','You reached the usage limit for now. Try again later.'],'none-listed':['لا يتوفر نموذج مناسب لهذا المفتاح.','This key has no suitable model.'],credit:['نفد رصيد المفتاح.','The key has no credit left.'],cap:['بلغت حد الإنفاق الشهري الذي حددته.','You reached the monthly limit that you set.'],
  'no-key':['لا يوجد مفتاح محفوظ للخدمة المختارة.','No key is saved for the service that you chose.'],denied:['رفضت الخدمة الدخول. راجع المفتاح أو سجل الدخول مجددا.','The service refused. Check the key, or sign in again.'],off:['الاتصال الخارجي متوقف من الإعدادات.','Outside connections are switched off in settings.'],none:['لا يوجد نموذج يعمل على الجهاز.','No model is running on this computer.'],
  offline:['تعذر الاتصال بالخدمة.','The service cannot be reached.'],unclear:['لم أفهم. قلها بطريقة أخرى.','I did not get that. Try other words.'],service:['لم تستجب الخدمة بشكل صحيح.','The service did not answer properly.'],timeout:['انتهت مهلة الدخول. أعد المحاولة.','Signing in took too long. Try again.'],
  declined:['ألغي الدخول من صفحة OpenAI.','Signing in was declined on the OpenAI page.'],cancelled:['ألغي الدخول.','Signing in was cancelled.'],account:['هذا حساب ChatGPT مختلف. اختر «حساب آخر».','That is a different ChatGPT account. Choose "Another account".'],identity:['تعذر التأكد من هوية الحساب.','The account could not be verified.'],
  permission:['اسمح للتطبيق باستخدام الميكروفون من إعدادات ويندوز.','Allow this app to use the microphone in Windows settings.'],microphone:['الميكروفون لا يعمل أو انفصل.','The microphone is not working or was unplugged.'],desktop:['التحدث متاح من تطبيق ويندوز.','Talking is available in the Windows app.'],quiet:['توقف الميكروفون بعد فترة صمت. اضغط زر التحدث لنتابع.','It was quiet, so I closed the microphone. Press the talk button to go on.']};
export const KEYNAMES={key:'OpenAI',gemini:'Gemini',claude:'Claude'};
export const reasonText=(reason,text)=>text(...(REASONS[reason]||REASONS.service));

/** Which copies of a series to look in: one for each season, or only the season that was asked for. */
export function seasonSources(sources,season,seasonOf){
  const by=new Map();for(const s of sources){const n=seasonOf(s);if(!by.has(n))by.set(n,s);}
  if(season&&by.has(season))return [{source:by.get(season),season}];
  if(by.has(null))return [{source:by.get(null),season:null}];
  return [...by].slice(0,8).map(([n,source])=>({source,season:n}));
}
/** What the assistant is told about a title that was found. */
export function brief(row,ref){
  const f=row.facts||{};return {ref,name:row.name||row.sources[0].name,type:row.type,...(f.year||row.year?{year:f.year||row.year}:{}),...(f.rating?{rating:f.rating}:{}),...(f.minutes?{minutes:f.minutes}:{}),...(f.genres?.length?{genres:f.genres.slice(0,4)}:{}),...(f.actor?{with:f.actor}:{}),...(f.story?{about:f.story}:{}),...(f.unknown?.length?{not_known:f.unknown}:{})};
}

/** Words that go through several titles, cut where each one begins. */
export function passages(words,hits){
  const cuts=hits.filter((h,i)=>!i||h.ref!==hits[i-1].ref);if(new Set(cuts.map(h=>h.ref)).size<3)return [];
  // A piece starts with its sentence, not in the middle of it.
  const start=h=>{const before=words.slice(0,h.at),m=/[.!?؟\n…][^.!?؟\n…]*$/.exec(before);return m&&before.length-m.index<=24?m.index+1:h.at;},at=cuts.map(start);at.forEach((v,i)=>{if(i&&v<=at[i-1])at[i]=cuts[i].at;});
  const out=[];if(words.slice(0,at[0]).trim())out.push({ref:0,text:words.slice(0,at[0]).trim()});cuts.forEach((h,i)=>out.push({ref:h.ref,text:words.slice(at[i],at[i+1]??words.length).trim()}));return out;
}
/** The titles that a sentence names, in the order in which it names them. */
export const mentions=(sentence,titles)=>spots(sentence,titles).map(h=>h.ref).filter((r,i,all)=>r!==all[i-1]);
/** Whether what was typed in the search box is said to the assistant rather than a title to look up. */
export const isRequest=q=>/^(عاوز|عايز|عوز|هات|جيب|شغل|رشح|اقترح|دور|وريني|افتح|كمل|كمّل|وقف|ممكن|ايه|إيه|مين|فين|انهي|أنهي|حاجة|find|play|show|suggest|recommend|open|what|which|who|i want|i need|something|can you|continue|resume)(\s|$)/i.test(q.trim().replace(/[\u064b-\u065f]/g,''))||q.trim().split(/\s+/).length>5||/[?؟]$/.test(q.trim());

export function installAssistant({request,escape:e,icon,text,country,number,image,settings,toast,openSettings,openWork,mark,opened,closeWork,play,resume,episodes,seasonOf,ordinary,recent,favorite,player,goTo,enter,leave,control,sports,news=null,accounts=()=>[]}){
  const api=window.novaDesktop,bars='<i></i><i></i><i></i><i></i>',langKey='azure.voiceLanguage.v1';
  const mic='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/><path class="talk-slash" d="M4 4l16 16"/></svg>',loud='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/><path class="talk-slash" d="M4 4l16 16"/></svg>';
  const still=()=>!settings().animations||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene=orbit({icon,still,labels:()=>({play:text('تشغيل','Play'),details:text('التفاصيل','Details')})}),page=scene.el;page.id='talkScene';
  const tools=document.createElement('div');tools.className='orbit-tools';tools.innerHTML=`<button type="button" class="icon-btn" data-talk="mute">${mic}</button><button type="button" class="icon-btn" data-talk="aloud">${loud}</button><button type="button" class="icon-btn" data-talk="settings">${icon('settings')}</button><button type="button" class="btn btn-ghost" data-talk="finish"></button>`;
  const orb=document.createElement('button');orb.type='button';orb.className='orbit-core';orb.dataset.talk='orb';page.querySelector('.orbit-foot').append(orb);page.append(tools);
  // Turning through what was found by hand: the arrows, the keys and the wheel do the same.
  const steps=document.createElement('div');steps.className='orbit-steps';steps.hidden=true;page.append(steps);
  document.querySelector('#globalResults').after(page);
  const poster=row=>settings().images&&row.sources.map(image).find(Boolean)||'',versus=compareView({page,text,escape:e,number,image:poster,genre:g=>GENRES[g]?text(...GENRES[g]):g});
  const mini=document.createElement('div');mini.className='talk-mini';mini.hidden=true;mini.innerHTML=`<button type="button" class="talk-orb" data-talk="orb">${bars}</button><p dir="auto"></p><button type="button" class="talk-end" data-talk="finish">×</button>`;document.body.append(mini);loose(mini.querySelector('.talk-orb'),'infinity.talk.place',mini);
  const launch=document.querySelector('#smartOpen');if(launch)launch.innerHTML=`<span class="talk-orb" aria-hidden="true">${bars}</span>`;
  let called={name:'',wake:false,heard:[]},heardTurn=0,byHand=-1,heardWords='',everything={rows:[],tag:''},waiting=false,byeTimer=null,atWork=false;
  const hands=appHands({accounts,lastWords:()=>({turn:heardTurn,words:heardWords})});
  let messages=[],found=[],busy=null,mine='',answer='',aloud=localStorage.getItem('azure.talk.aloud')!=='off',now='asleep',sleepWhy='',used=false,captionTimer=null,shelf=null,returning='',idleTimer=null,ending=null,tour=[],shelves=[],led={ref:0,at:0},pointed=0,openRef=0,reached=0,openAt=0;
  const language=()=>{const v=localStorage.getItem(langKey)||settings().language;return ['ar','en','fr','it','es'].includes(v)?v:'ar';};
  const $=s=>page.querySelector(s),over=()=>{const f=document.querySelector('#playerModal');return Boolean(f)&&!f.classList.contains('hidden');},inside=()=>!over()&&Boolean(opened());

  // --- what is on screen
  const STATES=()=>({asleep:sleepWhy?reasonText(sleepWhy,text):waiting?text('نادني «'+called.name+'» لأجيبك','Call me '+called.name):used?text('اكتب في خانة البحث، أو اضغط الضوء وتحدث','Type in the search box, or press the light and talk'):'',opening:text('لحظة واحدة…','One second…'),listening:text('أستمع إليك، تفضل','I am listening'),thinking:text('أفكر…','Thinking…'),speaking:text('يمكنك مقاطعتي في أي وقت','You can interrupt me at any time'),muted:text('الميكروفون متوقف، تفضل بالكتابة','Microphone off. Type instead')});
  let hint='';
  function paint(){
    page.setAttribute('aria-label',text('مساعد Infinity','Infinity assistant'));scene.mood(now,hint&&now!=='asleep'?hint:STATES()[now]);mini.dataset.talk=now;if(launch){launch.dataset.talk=now;launch.classList.toggle('is-waiting',waiting);}
    const m=$('[data-talk=mute]'),v=$('[data-talk=aloud]'),c=$('[data-talk=settings]');m.hidden=!talk.on;
    for(const [b,off,yes,no] of [[m,talk.muted,text('إيقاف الميكروفون','Mute the microphone'),text('تشغيل الميكروفون','Unmute the microphone')],[v,!aloud,text('الإجابة كتابة فقط','Answer in writing only'),text('الإجابة بالصوت','Answer aloud')],[c,false,text('إعدادات المساعد','Assistant settings')]]){b.classList.toggle('is-off',off);b.setAttribute('aria-label',off?no:yes);b.title=off?no:yes;}
    $('[data-talk=finish]').textContent=text('إنهاء','Finish');const x=mini.querySelector('.talk-end');x.setAttribute('aria-label',text('إنهاء المحادثة','Finish the conversation'));x.title=text('إنهاء المحادثة','Finish the conversation');
    const act=!talk.on?text('بدء التحدث','Start talking'):now==='muted'?text('تشغيل الميكروفون','Unmute the microphone'):now==='speaking'?text('إيقاف الكلام','Stop speaking'):text('إيقاف الميكروفون','Close the microphone');
    for(const b of [orb,mini.querySelector('.talk-orb')]){b.setAttribute('aria-label',act);b.title=act;}
    if(launch){const n=waiting?text('بانتظار أن تناديني: '+called.name,'Waiting to be called: '+called.name):text('التحدث إلى المساعد','Talk to the assistant');launch.setAttribute('aria-label',n);launch.title=n+' (Ctrl + Space)';}place();
  }
  /** Where the scene is not shown the assistant is a small circle; over a film it sits inside the player, so that full screen shows it too. */
  function place(){
    const film=over(),page=!film&&inside(),host=document.querySelector(film?'#playerModal':page?'#detailsModal':'body');
    if(mini.parentElement!==host)host.append(mini);mini.classList.toggle('is-over',film);mini.hidden=film?!used:scene.isOpen||!(talk.on||used&&atWork);
    if(film&&returning==='starting')returning='playing';
    if(!film&&returning==='playing'){returning='';if(used&&shelf)setTimeout(()=>{if(!over()&&!scene.isOpen&&used){if(origin!==null)scrollTo({top:origin,behavior:'instant'});open();show(shelf.rows,shelf.tag,shelf.found);}},260);}
  }
  function caption(words,me=false,rest=''){scene.say(words,me,rest);const p=mini.querySelector('p');p.textContent=me?'':words.slice(-220);clearTimeout(captionTimer);captionTimer=setTimeout(()=>{p.textContent='';},7000);}
  const IDEAS=()=>sports.isOn()?[text('ما مباريات اليوم؟','What matches are on today?'),text('ما المباريات الجارية الآن؟','Which matches are on now?'),sports.tableName()?text('أرني ترتيب '+sports.tableName(),'Show me the table of '+sports.tableName()):text('مباريات الغد','Matches tomorrow')]:[text('تابع ما كنت أشاهده','Go on with what I was watching'),text('فيلم كوميدي مصري قديم','I want an old Egyptian comedy'),text('شيء مثل Inception لكن أخف','Something like Inception but lighter')];
  const ideas=()=>IDEAS().map(q=>`<button type="button" data-talk-say="${e(q)}">${e(q)}</button>`).join('');
  const about=row=>{if(row.type==='match')return row.about;const f=row.facts||{};return [row.type==='movie'?'':text(...(KIND[row.type]||KIND.movie)),f.year||row.year,f.rating?'★ '+f.rating:'',f.minutes?number(f.minutes)+text(' د',' min'):''].filter(Boolean).join(' ');};
  const nameOf=row=>row.name||row.sources[0].name;
  /** The buttons beside the cards. */
  function handles(){
    const n=shelf?.rows.length||0,works=shelf?.rows.filter(r=>['movie','series'].includes(r.row.type)).length||0,left=everything.rows.length-(everything.at||0);steps.hidden=!n||n<2;if(steps.hidden){steps.textContent='';return;}
    steps.innerHTML=`<button type="button" data-talk-step="previous" aria-label="${e(text('ما قبله','Previous'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" data-talk-step="next" aria-label="${e(text('ما بعده','Next'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>${works>1?`<button type="button" class="is-word" data-talk-step="compare">${e(text('مقارنة','Compare'))}</button>`:''}${shelf.found&&left>0?`<button type="button" class="is-word" data-talk-step="more">${e(text('أخرى','More'))} ${number(left)}</button>`:''}`;
  }
  /** Works the cards, for the person's hand and for the assistant alike. */
  function turnCards(move,refs=[]){
    const rows=shelf?.rows||[],on=rows.findIndex(r=>r.ref===scene.lit),say=r=>({ok:true,title:tell(r.row,r.ref),place:(rows.indexOf(r)+1)+' of '+rows.length});
    if(move==='more'){
      const from=everything.at||0,next=everything.rows.slice(from,from+10);if(!next.length)return {ok:false,error:'There are no more titles in the last find.'};
      everything.at=from+next.length;const kept=keep(next);show(kept,everything.tag,true);return {ok:true,titles:kept.map(({ref,row})=>tell(row,ref)),left:everything.rows.length-everything.at};
    }
    if(move==='all'){const back=shelves.findLast(s=>s.found)||shelves.at(-1);if(!back)return {ok:false,error:'Nothing was found yet.'};show(back.rows,back.tag,back.found);return {ok:true,titles:back.rows.map(({ref,row})=>tell(row,ref))};}
    const asked=[...new Set(refs)].map(ref=>({ref,row:found[ref-1]})).filter(r=>r.row);
    if(move==='keep'){if(!asked.length)return {ok:false,error:'Say in refs which titles to keep.'};show(asked,shelf?.tag||'');return {ok:true,on_screen:asked.map(({ref,row})=>({ref,name:nameOf(row)}))};}
    if(!rows.length&&!asked.length)return {ok:false,error:'There are no titles on the screen. Use find first.'};
    if(move==='compare'){
      const fit=r=>['movie','series'].includes(r.row.type),pool=rows.filter(fit),at=Math.max(0,pool.findIndex(r=>r.ref===scene.lit)),two=(asked.filter(fit).length>1?asked.filter(fit):[...pool.slice(at),...pool.slice(0,at)].slice(0,3)).slice(0,4);
      if(two.length<2)return {ok:false,error:'Two titles are needed to compare.'};if(over())return {ok:true,titles:two.map(({ref,row})=>tell(row,ref))};if(!scene.isOpen)show(shelf?.rows||two,shelf?.tag||'',shelf?.found);tour.forEach(clearTimeout);tour=[];scene.light(0);versus.show(two);return {ok:true,titles:two.map(({ref,row})=>tell(row,ref))};
    }
    versus.hide();tour.forEach(clearTimeout);tour=[];const next=rows[on<0?move==='next'?0:rows.length-1:(on+(move==='next'?1:rows.length-1))%rows.length];led={ref:next.ref,at:reached};bring(next.ref);return say(next);
  }
  let turnedAt=0;
  page.addEventListener('wheel',ev=>{const by=Math.abs(ev.deltaX)>Math.abs(ev.deltaY)?ev.deltaX:ev.deltaY;if(versus.isOpen||!shelf||Math.abs(by)<12||Date.now()-turnedAt<260||ev.target.closest('.orbit-actions'))return;turnedAt=Date.now();alive();byHand=heardTurn;turnCards(by>0?'next':'previous');},{passive:true});
  const placeOf=c=>{const node=c.from?.isConnected?c.from:null,r=node?.getBoundingClientRect();return r&&r.width&&r.bottom>0&&r.top<innerHeight?r:null;};
  // Where the page stood when the conversation began; a film watched meanwhile may have changed its length.
  let origin=null;
  function open(){if(scene.isOpen||over()||inside())return;if(origin===null)origin=scrollY;enter();scene.open([]);handles();paint();}
  /** The scene goes, the conversation stays: for another page or a film. */
  function close(){if(!scene.isOpen)return;scene.close();leave();if(!returning)origin=null;place();}
  function show(rows,tag='',isFind=false){
    versus.hide();shelf={rows,tag,found:isFind};shelves=[...shelves.filter(s=>s.rows!==rows),shelf].slice(-12);pointed=openRef=0;handles();if(over())return;if(inside())closeWork();atWork=false;if(!scene.isOpen)open();scene.actions('');
    scene.set(rows.map(({ref,row})=>({key:row.type+':'+(row.key||nameOf(row)),ref,name:nameOf(row),about:about(row),live:row.type==='live',art:row.type==='match'?row.art:settings().images?row.sources.map(image).find(Boolean)||'':''})),{tag});
  }
  /** Lights the title that is being spoken of. Between two titles the scene goes through the cards by itself. */
  function point(words,all=false){
    tour.forEach(clearTimeout);tour=[];const parts=all&&!still()?passages(words,spots(words,shelfNames())):[];
    if(parts.length>2){
      // Several titles in writing: each card comes forward with the words about it, long enough to read them.
      let at=300;for(const {ref,text:t} of parts){tour.push(setTimeout(()=>{caption(t);if(ref)scene.light(ref);},at));at+=Math.max(2600,t.length*62);}return;
    }
    const refs=mentions(words,shelfNames());if(!refs.length)return;
    if(!all)return scene.light(refs.at(-1));refs.slice(0,4).forEach((r,i)=>tour.push(setTimeout(()=>scene.light(r),350+i*1900)));
  }
  /** Every title that was found in this conversation; those on the screen first. */
  const allNames=()=>{const seen=new Set(),out=[];for(const s of [shelf,...shelves.toReversed()])for(const {ref,row} of s?.rows||[]){for(const name of waysOf(row))if(!seen.has(name)){seen.add(name);out.push({ref,name});}}return out;};
  let read={key:'',hits:[]};
  /** Where the words name titles. The words grow while they are spoken, the answer is worked out once for each piece. */
  function named(words){const key=(shelf?.rows[0]?.ref||0)+'|'+shelves.length+'|'+words;if(read.key!==key)read={key,hits:spots(words,allNames())};return read.hits;}
  /** Puts one title in front, and first the cards that it belongs to when others are on the screen. */
  function bring(ref){
    if(over())return;const has=s=>s?.rows.some(r=>r.ref===ref);
    if(!has(shelf)){const s=shelves.findLast(has)||{rows:[{ref,row:found[ref-1]}],tag:''};show(s.rows,s.tag,s.found);}else if(!scene.isOpen||inside())show(shelf.rows,shelf.tag,shelf.found);
    versus.hide();tour.forEach(clearTimeout);tour=[];scene.light(ref);
  }
  const shelfNames=()=>(shelf?.rows||[]).flatMap(({ref,row})=>waysOf(row).map(name=>({ref,name})));
  /** A match is known by either of its teams. */
  function waysOf(row){return row.type==='match'?row.also:[nameOf(row)];}
  const tell=(row,ref)=>row.type==='match'?{ref,...sports.brief(row.match)}:brief(row,ref);
  /** The voice has come this far: these words are written, and the title that it is at stands in front. */
  function follow(words,at){
    if(mine)heardDone();if(at<reached)openAt=led.at=0;reached=at;answer=words;const {text:part,from}=partAt(words,at,150),done=Math.max(0,at-from),end=part.slice(done).search(/\s/),k=end<0?part.length:done+end;caption(part.slice(0,k),false,part.slice(k));
    const hits=named(words).filter(h=>h.at<=at+2),hit=hits.at(-1);if(!hit)return;
    // It said itself which title it speaks of: another name in passing does not take the card away.
    if(led.ref&&led.ref!==hit.ref&&(hit.at<led.at||hit.at-led.at<90))return;const key=hits.length+':'+hit.ref;
    if(openRef){
      // It opened a page, and has gone on to talk about another title: the cards come back.
      if(hit.at<openAt||hit.ref===openRef||at-hit.at<45||!inside())return;
    }
    if(pointed===key||!openRef&&!scene.isOpen)return;bring(hit.ref);pointed=key;
  }
  /** Everything goes back to its place, and the page is as it was. */
  function finish(){
    typing?.abort();busy=null;atWork=false;pointed=openRef=0;clearTimeout(byeTimer);clearInterval(ending);ending=null;clearTimeout(idleTimer);tour.forEach(clearTimeout);tour=[];talk.end();used=false;returning='';shelf=null;shelves=[];led={ref:0,at:0};byHand=-1;sleepWhy=hint='';now='asleep';mine=answer='';
    if(scene.isOpen){if(origin!==null)scrollTo({top:origin,behavior:'instant'});versus.hide();scene.close(placeOf);leave();}origin=null;handles();paint();wakeup.refresh();
  }
  /** The person is done: the last words are still heard, then the page comes back. */
  function soon(){let spoke=false;const at=Date.now();clearInterval(ending);ending=setInterval(()=>{if(now==='speaking'){spoke=true;return;}const t=Date.now()-at;if(spoke||t>(talk.on?4500:1900))finish();},300);}
  function alive(){used=true;clearTimeout(idleTimer);idleTimer=setTimeout(()=>{if(!talk.on&&!busy&&!over())finish();},120000);}

  // --- what it can do in the app
  const keep=rows=>rows.map(row=>{const ref=found.length+1;found.push(row);return {ref,row};});
  const at=ref=>ref||!inside()?found[(ref||scene.lit)-1]||(ref?undefined:front()):opened();
  /** The match that the sports section shows large. */
  function front(){const m=sports.front();return m&&{type:'match',match:m,name:sports.nameOf(m),also:[],sources:[{}],facts:{}};}
  function planWords(p){
    const y=p.year_from&&p.year_to?(p.year_from===p.year_to?String(p.year_from):p.year_from+' – '+p.year_to):p.year_from?text('من ','From ')+p.year_from:p.year_to?text('حتى ','Up to ')+p.year_to:'';
    return [p.type!=='all'?text(...KIND[p.type]):'',...p.titles.slice(0,1),...p.like.slice(0,1).map(n=>text('مثل ','Like ')+n),...p.genres.map(g=>GENRES[g]&&text(...GENRES[g])),...p.people.slice(0,1),...p.countries.map(country),y,p.minutes_max?text('أقل من ','Under ')+number(p.minutes_max)+text(' دقيقة',' min'):'',p.rating_min?'★ '+p.rating_min+'+':''].filter(Boolean).slice(0,7).join(' ');
  }
  async function playRow(row,season,episode,words=''){
    if(row.type==='match'){const r=await sports.ready(row.match,words);if(!r.ok)return r;await leavePage(row);const {go,...said}=r;await go();return {...said,playing:row.name};}
    const s=row.sources[0];
    if(row.type!=='series'){await leavePage(row);await (row.resume?resume(row):play(s,row));return {ok:true,playing:row.name||s.name};}
    if(!season&&!episode){await leavePage(row);await resume(row);return {ok:true,playing:row.name||s.name};}
    const lists=(await Promise.all(seasonSources(row.sources,season,seasonOf).map(async({source,season:n})=>(await episodes(source).catch(()=>[])).map(ep=>({...ep,season:Number(ep.season)||n||1,part:n}))))).flat();
    const fits=lists.filter(ep=>(!season||ep.season===season||ep.part===season)&&(!episode||Number(ep.episode)===episode)),seen=new Set(),one=fits.filter(ep=>!seen.has(ep.season)&&seen.add(ep.season));
    if(!one.length)return {ok:false,error:'That episode is not in the library.',seasons:[...new Set(lists.map(ep=>ep.season))].slice(0,20)};
    if(one.length>1)return {ok:false,choice_needed:'More than one season has this episode.',seasons:one.map(ep=>ep.season)};
    await leavePage(row);await one[0].play();return {ok:true,playing:row.name||s.name,season:one[0].season,episode:Number(one[0].episode)};
  }
  async function leavePage(row){
    if(!scene.isOpen)return;if(row){await scene.launch(found.indexOf(row)+1);returning='starting';setTimeout(()=>{if(!over())returning='';},9000);}close();
  }
  /** The page itself comes to the front and stays there while the assistant works on it. */
  async function toWork(){if(scene.isOpen)await leavePage();atWork=true;place();}
  const gapWords=g=>({titles:g.total,without_story:g.story,without_rating:g.rating,not_identified:g.unknown,being_looked_up_now:g.waiting});
  /** Completes what is missing: first the free sources by themselves, then, with the person's yes, the model suggests other names. */
  async function fill(confirmed){
    const post=(path,body={})=>request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),g=await post('/api/library/fill'),out={ok:true,...gapWords(g),note:'It goes on by itself in the background, also while the person watches something.'};
    if(g.waiting>200||!g.unknown)return out;const names=await post('/api/ai/names',{action:'count'}).catch(()=>null);if(!names?.total)return out;
    const cost=Number(names.cost)>0?', estimated at $'+Number(names.cost).toFixed(2)+' with a paid key':'',stop=hands.allowed('fill',names.total+' titles that no source knows by the name they have: send these names to the chosen model to suggest better ones'+cost,confirmed);
    if(stop)return {...out,...stop};await post('/api/ai/names',{action:'start',agreed:names.total});return {...out,asking_the_model_about:names.total};
  }
  /** `stage` puts something on the screen when the words said before it have been heard. */
  async function run(step,signal,stage=fn=>fn()){
    const row=['play','details','favorite','show'].includes(step.tool)?at(step.ref):null;
    if(['play','details','favorite'].includes(step.tool)&&!row)return {ok:false,error:'There is no title with that number. Use find first, or matches for sports.'};
    if(step.tool==='matches'){
      const {rows=[],near:_,...r}=await sports.look({when:step.when,text:step.text});const kept=keep(rows);if(kept.length)stage(()=>show(kept,sportsTag(step.when,step.text)));
      return {...r,...(r.ok?{matches:kept.map(({ref,row})=>tell(row,ref)),...(r.busy?{note:'The list is still being gathered; more may come.'}:r.trouble?{note:'The sources do not answer now, so scores may be old.'}:{})}:{})};
    }
    if(step.tool==='standings'){
      const w=step.ref||step.view==='match'&&!step.text?at(step.ref):null;if(step.ref&&w?.type!=='match')return {ok:false,error:'There is no match with that number. Use matches first.'};
      if(step.view!=='read')await toWork();return sports.standings({view:step.view,text:step.text,by:step.by==='place'?'':step.by,match:w?.type==='match'?w.match:null});
    }
    if(step.tool==='find'){
      const r=await request('/api/ai/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q:'-',plan:step.find}),signal});
      if(!r.ok)return {ok:false,error:'The conditions were empty. Say what to look for.'};
      const rows=keep([...r.rows,...r.unsure].slice(0,10));everything={rows:[...r.rows,...r.unsure],tag:planWords(step.find),at:rows.length};if(rows.length)stage(()=>show(rows,planWords(step.find),true));
      return {ok:true,total:r.total,titles:rows.map(({ref,row})=>brief(row,ref)),...(r.indexed<.98?{note:'The library is still being indexed; more may be found later.'}:{})};
    }
    if(step.tool==='cards')return turnCards(step.move,step.refs);
    if(step.tool==='playlist'){
      const works=step.refs.map(r=>found[r-1]).filter(w=>w&&w.type!=='match');if(!step.refs.length&&['create','add','queue_add','queue_next'].includes(step.list)&&!step.title){const w=at(0);if(w&&w.type!=='match')works.push(w);}
      if(['delete','remove'].includes(step.list)){const what=control.playlistLoss(step.list,step.text,works,step.title),stop=what&&hands.allowed('playlist:'+what,what,step.confirmed);if(stop)return stop;}
      if(step.list==='play')await leavePage();const {rows:list,...r}=await control.playlist(step.list,step.text,works,step.title);if(!list?.length)return r;
      const kept=keep(list);stage(()=>show(kept,r.playlist||''));return {...r,titles:kept.slice(0,40).map(({ref,row})=>({ref,name:nameOf(row),type:row.type}))};
    }
    if(step.tool==='news'){
      if(!news)return {ok:false,error:'Not available.'};const r=await news.report();news.read();paint();const kept=keep(r.fresh.titles);if(kept.length)stage(()=>show(kept,text('الجديد في مكتبتك','New in your library')));
      return {ok:true,new_films:r.fresh.count.movies,new_series:r.fresh.count.series,best_of_the_new:kept.map(({ref,row})=>brief(row,ref)),new_episodes_of:r.episodes||[],subscriptions_ending_soon:r.ending||[],subscriptions_not_answering:r.down||[],missing:gapWords(r.gaps)};
    }
    if(step.tool==='fill')return fill(step.confirmed);
    if(step.tool==='show'){
      if(!row)return {ok:false,error:'There is no title with that number. Use find first.'};const ref=found.indexOf(row)+1;
      // What the person turned to by hand stays, until they say something new.
      stage(()=>{if(byHand===heardTurn)return;led={ref,at:reached};bring(ref);});return {ok:true,...tell(row,ref)};
    }
    if(step.tool==='recent'){const rows=keep(recent().slice(0,8));if(rows.length)stage(()=>show(rows,text('أكمل المشاهدة','Continue watching')));return {ok:true,titles:rows.map(({ref,row})=>({...brief(row,ref),...(row.stopped?{stopped:row.stopped}:{})}))};}
    if(step.tool==='play')return playRow(row,step.season,step.episode,step.text);
    if(row?.type==='match'&&step.tool==='favorite')return {ok:false,error:'For a team or a competition use app with follow_sport.'};
    if(row?.type==='match'&&step.tool==='details'){await openMatch(row);return {ok:true};}
    if(step.tool==='details'){if(row.type==='live')return playRow(row);if(inside()&&!step.ref)return {ok:true,note:'This page is already open.'};mark(page.querySelector('.orbit-card.is-lit img')||scene.cards().find(c=>c.ref===step.ref)?.el.querySelector('img'));await scene.dive(step.ref||scene.lit);await leavePage();openAt=reached;openRef=found.indexOf(row)+1;await openWork(row.sources[0],row);return {ok:true};}
    if(step.tool==='favorite')return {ok:true,in_favorites:favorite(row.sources[0],row.type)};
    if(step.tool==='page'){if(player.now()){returning='';player.act('close');}await toWork();if(inside())closeWork();await goTo(step.page);return {ok:true};}
    if(step.tool==='player'){return player.act(step.player,step.value,step.text);}
    if(step.tool==='setting'){const r=control.setting(step.setting,step.text);paint();return r;}
    // From here on it works in the page itself, so the posters of the conversation make room.
    if(['look','press','write'].includes(step.tool)){await toWork();return step.tool==='look'?{ok:true,...hands.look(Math.max(1,Math.trunc(step.value)||1))}:step.tool==='press'?hands.press(step.control,step.confirmed,step.text):hands.write(step.control,step.text);}
    if(step.tool==='app'){
      const a=step.action;if(!a)return {ok:false,error:'Unknown action.'};
      if(['download','follow'].includes(a)){const w=at(step.ref);if(!w)return {ok:false,error:'There is no title with that number. Use find first.'};if(a==='follow')await leavePage();return control[a](w,step.season,step.episode);}
      if(/^(?:vote|next)_/.test(a)){
        const words=String(step.text||'').trim(),numbers=/^[\d\s,،]+$/.test(words),refs=[step.ref,...(numbers?words.match(/\d+/g).map(Number):[])].filter(Boolean);
        return control.party(a,refs.map(n=>found[n-1]).filter(w=>w&&w.type!=='match'),words&&!numbers?words.split('|').map(x=>x.trim()).filter(Boolean).slice(0,5):[]);
      }
      if(a==='minimize'){await api?.talk?.('minimize');return {ok:true};}
      if(a==='remind_match'||a==='forget_match'){const w=at(step.ref)||front();if(w?.type!=='match')return {ok:false,error:'There is no match with that number. Use matches first.'};if(a==='remind_match'&&w.match.state!=='soon')return {ok:false,error:'This match has already begun or is over.'};await sports.remind(w.match,a==='remind_match');return {ok:true,[a==='remind_match'?'will_remind_of':'no_reminder_for']:w.name};}
      if(a==='follow_sport'||a==='unfollow_sport')return sports.follow(step.text,a==='follow_sport');
      if(a==='back'&&scene.isOpen){close();return {ok:true};}
      await toWork();
      if(a==='show_all'){if(!everything.rows.length)return {ok:false,error:'Nothing was found yet. Use find first.'};control.showAll(everything.rows,everything.tag);return {ok:true,shown:everything.rows.length};}
      if(['scroll_down','scroll_up','top','bottom'].includes(a))return hands.scroll(a);
      return control[a](step.text);
    }
    if(step.tool==='end'){soon();return {ok:true};}
    return {ok:true};
  }
  // In the workshop theme the assistant speaks like the computer of the house.
  const context=()=>{const c=seen();const manner={stark:'butler',gate:'guide'}[document.documentElement.dataset.world],more={...(manner?{manner}:{}),...(news?.unread?{news:'today\'s report is waiting'}:{}),...(control.partyNow||{})};return Object.keys(more).length?{...(c||{}),...more}:c;};
  const seen=()=>{const n=player.now(),lit=!over()&&scene.lit;if(inside())return {...(n||{}),open_page:{ref:0,name:opened().name,type:opened().type}};return lit?{...(n||{}),pointed_at:{ref:lit,name:nameOf(found[lit-1])}}:!n&&sports.onTables()?{sports_page:sports.onTables()}:!n&&front()?{sports_page:{match_in_front:{ref:0,name:front().name}}}:n;};

  // --- typed conversation
  function setup(reason,source){
    const plan=!source||source==='chatgpt',login=plan&&['signin','plan-off','denied'].includes(reason),limit=plan&&reason==='limit';
    caption(reasonText(reason,text));
    scene.actions((login?`<button type="button" class="chatgpt-button" data-assistant="connect">${e(text('المتابعة بحساب ChatGPT','Continue with ChatGPT'))}</button>`:'')+(limit?`<a target="_blank" rel="noreferrer" href="https://chatgpt.com/settings/usage">${e(text('إدارة الاستخدام','Manage usage'))}</a>`:'')+(['unclear','offline'].includes(reason)?'':`<button type="button" data-talk="settings">${e(text('الإعدادات','Settings'))}</button>`));
  }
  async function reply(signal,speak=null){
    const current=busy={},state=n=>{if(!talk.on){now=n;paint();}};state('thinking');let said='',told='';const heard=()=>speak&&aloud?talk.heard(signal):true,stage=fn=>{if(!(speak&&aloud))return fn();void heard().then(()=>{if(busy===current||!signal?.aborted)fn();});};
    try{
      for(let i=0;i<16;i++){
        const r=await request('/api/ai/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages,now:context()}),signal});if(signal?.aborted||busy!==current)return;
        if(!r.ok){const words=messages.at(-1)?.content;if(words&&!words.startsWith('[app]')&&await matchesOnly(words,signal))return;setup(r.reason,r.chosen);const q=messages.at(-1)?.content;messages.pop();if(q&&!q.startsWith('[app]'))await plainSearch(q,signal);return;}
        const {step}=r;messages.push({role:'assistant',content:r.wrote});
        if(step.say&&step.say.trim()!==told){
          // Aloud, the words are written and the titles come forward as the voice reaches them.
          told=said=step.say.trim();if(speak&&aloud)void speak(said);else{caption(said);point(said,true);}
        }
        if(step.tool==='none')return;
        let result;try{if(!['find','recent','matches','end','player','favorite','setting','cards','news','fill','playlist'].includes(step.tool)&&!(step.tool==='standings'&&step.view==='read')&&!await heard())return;result=await run(step,signal,stage);}catch(error){if(signal?.aborted)return;result={ok:false,error:String(error.message||error).slice(0,200)};}
        if(busy!==current)return;messages.push({role:'user',content:'[app] '+JSON.stringify(result)});
        // An action that worked and was already announced needs no second answer.
        if(step.tool==='end'||result.ok&&step.say&&!['find','recent','matches','standings','look','press','write','cards','playlist','news','fill'].includes(step.tool)&&!(step.tool==='app'&&step.action==='search')&&!(step.tool==='player'&&step.player==='status'))return;
      }
    }catch(error){if(!signal?.aborted&&busy===current)setup('offline');}
    finally{if(busy===current){busy=null;state('asleep');}}
  }
  const DAYS={live:['جارية الآن','On now'],today:['اليوم','Today'],tomorrow:['غدا','Tomorrow'],week:['الأسبوع','Week'],month:['الشهر','Month'],yesterday:['أمس','Yesterday']};
  function sportsTag(when,words){return [words,text(...(DAYS[when]||DAYS.today))].filter(Boolean).join(' ');}
  async function openMatch(row){await scene.dive(found.indexOf(row)+1);await leavePage();finish();await sports.present(row.match);}
  /** A plain request about matches is answered here, without any model. False when the words are not one. */
  async function matchesOnly(q,signal){
    const board=tableRequest(q);
    if(board){
      const tell=words=>{caption(words);messages.push({role:'assistant',content:words});};caption(text('لحظات وأفتحه لك.','One moment.'));let r=await sports.standings(board).catch(error=>({ok:false,error:error.message}));if(signal?.aborted)return true;
      if(!r.ok&&board.view==='tree')r=await sports.standings({...board,view:'table'}).catch(()=>r);if(signal?.aborted)return true;
      if(r.ok){origin=null;finish();return true;}if(r.choices?.length)tell(text('أي بطولة؟','Which competition?')+' '+r.choices.slice(0,5).join(' '));else tell(text('لم أجد جدولا معلنا بهذا الاسم الآن.','I found no table with that name now.'));return true;
    }
    const want=sportsRequest(q);if(!want)return false;const whens=want.when?[want.when]:want.remind?['month']:want.play&&want.text?['month']:want.result?['live','today','yesterday']:want.text?['month']:['today'];let r=null,when=whens[0];
    const here=(want.play||want.remind)&&!want.text&&!want.when&&(at(0)?.type==='match'?at(0):front());if(here&&want.remind&&here.match.state==='soon'){caption(sports.nameOf(here.match)+': '+await sports.remind(here.match,true));return true;}if(here&&want.play){const done=await playRow(here).catch(error=>({ok:false,error:error.message}));if(done.ok)return true;if(done.ask){finish();sports.choose(here.match);return true;}caption(sports.whyNot(here.match));return true;}
    try{for(when of whens){r=await sports.look({when,text:want.text});if(signal?.aborted)return true;if(!r.ok)break;
      // Who asks for a result does not mean a match that has not begun.
      if(want.result&&!want.when)r.rows=r.rows.filter(x=>['live','over'].includes(x.match.state));if(r.rows.length)break;}
      if(want.result&&r.ok&&!r.rows.length)r=await sports.look({when:when='month',text:want.text});}catch(error){if(!signal?.aborted)caption(error.message);return true;}
    const said=words=>{caption(words);point(words,true);messages.push({role:'assistant',content:words});};
    if(!r.ok){said(text('لم تختر بطولات تتابعها بعد. افتح الرياضة واختر اهتماماتك.','You have not chosen competitions yet. Open Sports and choose your interests.'));return true;}
    if(!r.rows.length){said(text('لم أجد مباريات لهذا الطلب.','I found no matches for that.')+(r.near?' '+text('أقرب مباراة','Next match')+': '+sports.tell(r.near):''));if(want.text&&!r.near)await plainSearch(q,signal);return true;}
    if(want.remind){const first=[...r.rows].filter(x=>x.match.state==='soon').sort((a,b)=>a.match.start-b.match.start)[0];if(first){show(keep([first]),sportsTag(when,want.text));said(first.name+': '+await sports.remind(first.match,true));return true;}}
    if(want.play){
      const first=r.rows.find(x=>['live','soon'].includes(x.match.state))||r.rows[0],kept=keep([first]);show(kept,sportsTag(when,want.text));const done=await playRow(first).catch(error=>({ok:false,error:error.message}));if(done.ok||signal?.aborted)return true;
      said(sports.tell(first.match));if(done.ask){await leavePage();sports.choose(first.match);}return true;
    }
    show(keep(r.rows),sportsTag(when,want.text));said(r.rows.slice(0,4).map(x=>sports.tell(x.match)).join(' '));return true;
  }
  /** Without a model the words still find titles in the ordinary way, and they are shown alike. */
  async function plainSearch(q,signal){
    let rows=[];await ordinary(q,r=>{rows=r;},signal).catch(()=>{});rows=rows.filter(r=>r.kind==='media'&&r.data?.type).slice(0,10);if(!rows.length||signal?.aborted)return;
    const kept=$('.orbit-actions').innerHTML;show(keep(rows.map(r=>({type:r.data.type,name:r.name,sources:[r.data],facts:{year:r.data.year}}))),text('نتائج البحث العادي','Ordinary search results'));scene.actions(kept);
  }
  let typing=null;
  /** `plain`: a request of the app's own buttons, which needs no model when it is about matches. */
  async function ask(words,plain=false){
    const q=String(words||'').trim().slice(0,500);if(!q)return;heardTurn++;heardWords=q;if(used&&isGoodbye(q,called.name,called.heard))return finish();alive();clearInterval(ending);ending=null;sleepWhy='';if(!over()&&!inside()&&!atWork)open();scene.actions('');caption(q,true);messages.push({role:'user',content:q});mine=answer='';if(talk.type(q))return;
    typing?.abort();typing=new AbortController();talk.hush();if(plain&&await matchesOnly(q,typing.signal))return;await reply(typing.signal,talk.on?line=>aloud?talk.say(line):null:null);
  }

  // --- spoken conversation
  /** «سلام», «اقفل» or «اسكت»: it is quiet at once, and stays so until it is called. */
  function farewell(){clearTimeout(byeTimer);const said=mine;if(isGoodbye(said,called.name,called.heard))byeTimer=setTimeout(()=>{if(mine===said||!mine)finish();},700);}
  function heardDone(){const w=mine.trim();mine='';if(w){messages.push({role:'user',content:w});clearInterval(ending);ending=null;}}
  function saidDone(){const w=answer.trim();if(w)messages.push({role:'assistant',content:w});answer='';}
  const talk=talker({api,language,history:()=>messages.filter(m=>!m.content.startsWith('[app]')).map(m=>{if(m.role==='assistant'&&m.content[0]==='{')try{return {...m,content:JSON.parse(m.content).say||''};}catch{}return m;}),now:context,run,
    answer:async(signal,speak)=>{if(isGoodbye(heardWords,called.name,called.heard))return finish();return reply(signal,speak);},
    on:{aloud:()=>aloud,goodbye(w){if(!isGoodbye(w,called.name,called.heard))return false;finish();return true;},level(v){const n=Math.min(1,v*9);scene.level(n);mini.style.setProperty('--talk-level',n.toFixed(2));launch?.style.setProperty('--talk-level',n.toFixed(2));},duck:v=>player.duck(v),
      film:()=>Boolean(player.now()),
      /** What the ears should expect: the language of the app, what is on the screen, and what the person watched last. */
      hints:()=>({tongue:language(),names:[...new Set([called.name,...(shelf?.rows||[]).map(r=>nameOf(r.row)),...recent().map(r=>r.name)].filter(Boolean).map(String))].slice(0,80)}),
      heard(w,late){if(late){const m=messages.findLast(x=>x.role==='user');if(m)m.content+=w;heardWords+=w;return;}if(answer)saidDone();pointed=0;led={ref:0,at:0};alive();if(!mine)heardTurn++;mine+=w;heardWords=mine;scene.actions('');caption(mine,true);farewell();},heardAll:heardDone,
      spoken:follow,
      /** Cut short: only what was really heard is remembered. */
      cut(words){typing?.abort();if(words)answer=words;saidDone();},turn(){heardDone();saidDone();},failed(){setup('service','voice');},
      state(name,{reason='',detail='',mode=''}={}){
        now=name;sleepWhy=name==='asleep'?reason:'';if(name==='asleep')hint='';
        else if(name==='listening'&&mode==='local'&&reason)hint=reason==='no-key'?text('أستمع إليك بصوت ويندوز. للصوت الطبيعي أضف مفتاح Gemini من الإعدادات','Listening, with a Windows voice. For a natural voice add a Gemini key in settings'):reason==='limit'?text('انتهى حد Gemini الآن، لذا أتابع بصوت ويندوز','The Gemini limit is used up for now, so I go on with a Windows voice'):reasonText(reason,text)+' '+text('أتابع بصوت ويندوز.','I go on with a Windows voice.')+(detail?' ('+detail+')':'');
        else if(mode==='gemini')hint=reason==='cap-near'?text('اقتربت من حد الإنفاق الشهري. إذا كان مفتاحك مجانيا فحدد ذلك في الإعدادات','You are close to the monthly limit. If your key is free, say so in settings'):'';
        // The voice does not change without a word about it, and the way to change it back is beside it.
        if(name==='listening'&&reason.startsWith('cap')){toast(reason==='cap'?text('بلغ المساعد حد الإنفاق الشهري، فأصبح الصوت صوت ويندوز. يمكنك تغييره من إعدادات المساعد','The assistant reached the monthly limit, so it now uses a Windows voice. Change this in its settings'):hint);scene.actions(`<button type="button" data-talk="settings">${e(text('إعدادات الحد','Limit settings'))}</button>`);}
        if(name==='asleep'&&reason==='quiet'){finish();if(!called.wake)toast(reasonText('quiet',text));return;}
        paint();if(['asleep','opening'].includes(name))wakeup.refresh();}}});

  // --- called by name
  const wakeup=wakeListener({api,language,options:()=>called,free:()=>!talk.on,onWake:(rest,lead)=>void byName(rest,lead),onMaybe:()=>{launch?.classList.add('is-called');setTimeout(()=>launch?.classList.remove('is-called'),1600);if(player.now()){player.duck(true);setTimeout(()=>{if(!talk.on)player.duck(false);},2600);}},onState:on=>{waiting=on&&!wakeup.learning;if(on)void greetings();paint();}});
  // Short answers in the assistant's own voice, ready before it is called.
  let hellos=[],hellosFor='',lastHello=-1;
  async function greetings(){const key=language();if(hellos.length&&hellosFor===key)return;const got=await api.talk('hello',{lang:key}).catch(()=>[]);hellos=Array.isArray(got)?got:[];hellosFor=key;if(!hellos.length)setTimeout(()=>{if(waiting)void greetings();},90000);}
  /** Plays one of them now. Says no when there is none yet. */
  async function hello(){
    if(!aloud||!hellos.length)return false;let i=Math.floor(Math.random()*hellos.length);if(i===lastHello)i=(i+1)%hellos.length;lastHello=i;const h=hellos[i];
    try{const c=new AudioContext(),bytes=h.pcm,v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let b;
      if(h.wav)b=await c.decodeAudioData(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));else{const n=bytes.byteLength>>1;b=c.createBuffer(1,n,24000);const out=b.getChannelData(0);let from=0;for(let k=0;k<n;k++)out[k]=v.getInt16(k*2,true)/32768;while(from<n&&Math.abs(out[from])<.01)from++;b=(()=>{const cut=c.createBuffer(1,Math.max(1,n-from),24000);cut.copyToChannel(out.subarray(from),0);return cut;})();}
      const s=c.createBufferSource();s.buffer=b;s.connect(c.destination);s.start();s.onended=()=>c.close();caption(h.text);messages.push({role:'assistant',content:h.text});return true;}catch{return false;}
  }
  function chime(){try{const c=new AudioContext(),g=c.createGain();g.connect(c.destination);g.gain.setValueAtTime(0,c.currentTime);g.gain.linearRampToValueAtTime(.12,c.currentTime+.02);g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+.55);for(const [f,t] of [[660,0],[990,.12]]){const o=c.createOscillator();o.frequency.value=f;o.connect(g);o.start(c.currentTime+t);o.stop(c.currentTime+.6);}setTimeout(()=>c.close(),900);}catch{}}
  async function byName(rest,lead){
    if(isGoodbye(rest)){lead();return wakeup.refresh();}
    void api.talk('front').catch(()=>{});
    // Seen first, heard next.
    const show=!talk.on&&!over()&&!inside();if(!talk.on){alive();sleepWhy='';}if(show)open();if(rest)chime();else if(!await hello())chime();
    if(!talk.on){if(show){if(messages.at(-1)?.role==='assistant'&&!rest)caption(messages.at(-1).content);else caption(text('نعم، أستمع إليك','Yes, I am listening'));if(!rest){scene.actions(ideas());void matchesFirst();}}await talk.start(lead);}else lead();
  }
  function setCalled(v){called={name:v.name||'',wake:Boolean(v.wake),heard:v.heard||[]};wakeup.refresh();if(!called.wake)waiting=false;paint();}
  if(api?.talk)setTimeout(()=>request('/api/ai/wake').then(setCalled).catch(()=>{}),2500);

  function wake(){
    if(!talk.on){alive();sleepWhy='';const fresh=!scene.isOpen;if(!over()&&!inside()){open();if(fresh){caption(sports.isOn()?text('اسألني عن أي مباراة','Ask me about any match'):text('أخبرني بما تود أن تشاهد','Tell me what you feel like watching'));void matchesFirst();scene.actions(ideas());}}void talk.start();}
    else if(talk.muted)talk.mute(false);else if(now==='speaking')talk.hush();else{talk.end();if(!scene.isOpen&&!over()&&!shelf)finish();}
  }
  /** Called in the sports section: its matches are the first thing in its hands. */
  async function matchesFirst(){if(!sports.isOn()||shelf)return;const rows=await sports.fronts().catch(()=>[]);if(rows.length&&scene.isOpen&&!shelf&&!busy)show(keep(rows),text('أهم المباريات','Top matches'));}
  function forget(){finish();messages=[];found=[];}
  document.addEventListener('click',async ev=>{
    const b=ev.target.closest?.('[data-talk],[data-talk-say],[data-talk-open],[data-talk-play],[data-talk-card],[data-talk-step]');if(!b||b.tagName!=='BUTTON')return;const d=b.dataset;
    try{
      if(d.talkSay)await ask(d.talkSay,true);
      else if(d.talkCard){alive();tour.forEach(clearTimeout);tour=[];scene.light(Number(d.talkCard));}
      else if(d.talkStep){alive();byHand=heardTurn;turnCards(d.talkStep);}
      else if(d.talk==='compare-close')versus.hide();
      else if(d.talkOpen){const row=at(Number(d.talkOpen));if(row.type==='match')return void await openMatch(row);await scene.dive(Number(d.talkOpen));await leavePage();await openWork(row.sources[0],row);}
      else if(d.talkPlay){b.disabled=true;const row=at(Number(d.talkPlay)),r=await playRow(row);if(r.ask){finish();sports.choose(row.match);}else if(!r.ok)toast(row.type==='match'?sports.whyNot(row.match):r.error||r.choice_needed,true);b.disabled=false;}
      else if(d.talk==='orb'){ev.stopPropagation();wake();}
      else if(d.talk==='mute')talk.mute(!talk.muted);
      else if(d.talk==='aloud'){aloud=!aloud;localStorage.setItem('azure.talk.aloud',aloud?'on':'off');if(!aloud)talk.hush();paint();}
      else if(d.talk==='finish')finish();
      else if(d.talk==='settings'){finish();await openSettings();}
    }catch(error){toast(error.message,true);}
  });
  document.addEventListener('keydown',ev=>{
    // Ctrl + Space talks from anywhere, over a film too.
    if(ev.ctrlKey&&ev.code==='Space'&&!ev.repeat){ev.preventDefault();ev.stopPropagation();wake();}
    else if(ev.key==='Escape'&&scene.isOpen&&!document.querySelector('dialog[open]')){ev.preventDefault();ev.stopPropagation();if(versus.isOpen)versus.hide();else finish();}
    else if(['ArrowLeft','ArrowRight'].includes(ev.key)&&scene.isOpen&&shelf&&!versus.isOpen&&!document.querySelector('dialog[open]')&&!ev.target.value){ev.preventDefault();alive();byHand=heardTurn;turnCards(ev.key==='ArrowRight'?'next':'previous');}
  },true);
  for(const id of ['#playerModal','#detailsModal'])new MutationObserver(place).observe(document.querySelector(id),{attributes:true,attributeFilter:['class']});
  window.addEventListener('pagehide',()=>{wakeup.stop();talk.end();});
  paint();
  /** The report of the day, told aloud and shown. */
  async function tellNews(){if(aloud&&api?.talk&&!talk.on){alive();if(!over()&&!inside())open();await talk.start();}await ask(text('أخبرني بالجديد اليوم وبما ينقصني','Tell me what is new today and what is missing'));}
  return {tellNews,setCalled,learnName:(name,on)=>wakeup.learn(name,on),stopLearning:()=>wakeup.cancel(),ask,close,finish,forget,wake,isOpen:()=>scene.isOpen,setLanguage:v=>localStorage.setItem(langKey,v),language,settings:openSettings,state:()=>now};
}
