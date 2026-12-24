// The assistant: one conversation, typed in the search box or spoken, that knows the library and works the app.
// While it lasts the page's posters follow what is said; afterwards everything is as it was.
import {talker} from './talk.js';
import {spots} from './speech-script.js';
import {orbit} from './orbit.js';
import {appHands} from './app-hands.js';
import {wakeListener,isGoodbye} from './wake-name.js';
import {sportsRequest} from './sports-ask.js';
const GENRES={comedy:['كوميدي','Comedy'],action:['أكشن','Action'],drama:['دراما','Drama'],crime:['جريمة','Crime'],horror:['رعب','Horror'],romance:['رومانسي','Romance'],thriller:['إثارة','Thriller'],scifi:['خيال علمي','Sci-fi'],fantasy:['فانتازيا','Fantasy'],adventure:['مغامرات','Adventure'],
  animation:['رسوم متحركة','Animation'],family:['عائلي','Family'],documentary:['وثائقي','Documentary'],war:['حرب','War'],history:['تاريخي','History'],mystery:['غموض','Mystery'],music:['موسيقى','Music'],western:['ويسترن','Western'],sport:['رياضة','Sport'],religious:['ديني','Religious']};
const KIND={movie:['فيلم','Film'],series:['مسلسل','Series'],live:['قناة','Channel']};
export const REASONS={signin:['سجّل دخولك بحساب ChatGPT عشان أقدر أرد عليك.','Sign in with ChatGPT so that I can answer you.'],'plan-off':['الدخول تم، بس من غير السماح باستخدام باقتك. ادخل تاني ووافق عليه.','You are signed in, but without permission to use your plan. Sign in again and allow it.'],
  'not-eligible':['OpenAI مش سامحة للحساب ده باستخدام الباقة من التطبيق.','OpenAI does not let this account use its plan from this app.'],limit:['وصلت لحد الاستخدام دلوقتي. جرّب بعد شوية.','You reached the usage limit for now. Try again later.'],'none-listed':['المفتاح مش متاح له موديل مناسب.','This key has no suitable model.'],credit:['رصيد المفتاح خلص.','The key has no credit left.'],cap:['وصلت لحد الإنفاق الشهري اللي حددته.','You reached the monthly limit that you set.'],
  'no-key':['مفيش مفتاح محفوظ للخدمة اللي اخترتها.','No key is saved for the service that you chose.'],denied:['الخدمة رفضت الدخول. راجع المفتاح أو سجّل دخولك تاني.','The service refused. Check the key, or sign in again.'],off:['الاتصال الخارجي مقفول من الإعدادات.','Outside connections are switched off in settings.'],none:['مفيش موديل شغال على الجهاز.','No model is running on this computer.'],
  offline:['مفيش اتصال بالخدمة.','The service cannot be reached.'],unclear:['ما فهمتش. قولها بطريقة تانية.','I did not get that. Try other words.'],service:['الخدمة ما ردتش بشكل سليم.','The service did not answer properly.'],timeout:['وقت الدخول خلص. جرّب تاني.','Signing in took too long. Try again.'],
  declined:['الدخول اتلغى من صفحة OpenAI.','Signing in was declined on the OpenAI page.'],cancelled:['الدخول اتلغى.','Signing in was cancelled.'],account:['ده حساب ChatGPT مختلف. اختار «حساب تاني».','That is a different ChatGPT account. Choose "Another account".'],identity:['ما قدرناش نتأكد من هوية الحساب.','The account could not be verified.'],
  permission:['اسمح للتطبيق باستخدام الميكروفون من إعدادات ويندوز.','Allow this app to use the microphone in Windows settings.'],microphone:['الميكروفون مش شغال أو اتفصل.','The microphone is not working or was unplugged.'],desktop:['الكلام متاح من تطبيق ويندوز.','Talking is available in the Windows app.'],quiet:['سكتنا شوية فقفلت المايك. دوس على زرار الكلام ونكمّل.','It was quiet, so I closed the microphone. Press the talk button to go on.']};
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

export function installAssistant({request,escape:e,icon,text,country,number,image,settings,toast,openSettings,openWork,mark,opened,closeWork,play,resume,episodes,seasonOf,ordinary,recent,favorite,player,goTo,enter,leave,control,sports,accounts=()=>[]}){
  const api=window.novaDesktop,bars='<i></i><i></i><i></i><i></i>',langKey='azure.voiceLanguage.v1';
  const mic='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/><path class="talk-slash" d="M4 4l16 16"/></svg>',loud='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/><path class="talk-slash" d="M4 4l16 16"/></svg>';
  const still=()=>!settings().animations||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene=orbit({icon,still,labels:()=>({play:text('تشغيل','Play'),details:text('التفاصيل','Details')})}),page=scene.el;page.id='talkScene';
  const tools=document.createElement('div');tools.className='orbit-tools';tools.innerHTML=`<button type="button" class="icon-btn" data-talk="mute">${mic}</button><button type="button" class="icon-btn" data-talk="aloud">${loud}</button><button type="button" class="icon-btn" data-talk="settings">${icon('settings')}</button><button type="button" class="btn btn-ghost" data-talk="finish"></button>`;
  const orb=document.createElement('button');orb.type='button';orb.className='orbit-core';orb.dataset.talk='orb';page.querySelector('.orbit-foot').append(orb);page.append(tools);
  document.querySelector('#globalResults').after(page);
  const mini=document.createElement('div');mini.className='talk-mini';mini.hidden=true;mini.innerHTML=`<button type="button" class="talk-orb" data-talk="orb">${bars}</button><p dir="auto"></p><button type="button" class="talk-end" data-talk="finish">×</button>`;document.body.append(mini);
  const launch=document.querySelector('#smartOpen');if(launch)launch.innerHTML=`<span class="talk-orb" aria-hidden="true">${bars}</span>`;
  let called={name:'',wake:false,heard:[]},heardTurn=0,heardWords='',everything={rows:[],tag:''},waiting=false,byeTimer=null,atWork=false;
  const hands=appHands({accounts,lastWords:()=>({turn:heardTurn,words:heardWords})});
  let messages=[],found=[],busy=null,mine='',answer='',aloud=localStorage.getItem('azure.talk.aloud')!=='off',now='asleep',sleepWhy='',used=false,captionTimer=null,shelf=null,returning='',idleTimer=null,ending=null,tour=[],shelves=[],led={ref:0,at:0},pointed=0,openRef=0,reached=0,openAt=0;
  const language=()=>{const v=localStorage.getItem(langKey)||settings().language;return ['ar','en','fr','it','es'].includes(v)?v:'ar';};
  const $=s=>page.querySelector(s),over=()=>{const f=document.querySelector('#playerModal');return Boolean(f)&&!f.classList.contains('hidden');},inside=()=>!over()&&Boolean(opened());

  // --- what is on screen
  const STATES=()=>({asleep:sleepWhy?reasonText(sleepWhy,text):waiting?text('ناديني «'+called.name+'» وأنا أرد','Call me '+called.name):used?text('اكتب في خانة البحث، أو دوس على الضوء واتكلم','Type in the search box, or press the light and talk'):'',opening:text('ثانية واحدة…','One second…'),listening:talk.mode==='gemini'?text('سامعك · صوتك بيروح لـ Google طول ما المايك مفتوح','Listening · your voice goes to Google while the microphone is open'):text('سامعك، اتكلم عادي','I am listening'),thinking:text('بفكر…','Thinking…'),speaking:text('تقدر تقاطعني في أي وقت','You can interrupt me at any time'),muted:text('المايك مقفول، اكتب براحتك','Microphone off. Type instead')});
  let hint='';
  function paint(){
    page.setAttribute('aria-label',text('مساعد Infinity','Infinity assistant'));scene.mood(now,hint&&now!=='asleep'?hint:STATES()[now]);mini.dataset.talk=now;if(launch){launch.dataset.talk=now;launch.classList.toggle('is-waiting',waiting);}
    const m=$('[data-talk=mute]'),v=$('[data-talk=aloud]'),c=$('[data-talk=settings]');m.hidden=!talk.on;
    for(const [b,off,yes,no] of [[m,talk.muted,text('اقفل المايك','Mute the microphone'),text('افتح المايك','Unmute the microphone')],[v,!aloud,text('خليه يرد كتابة بس','Answer in writing only'),text('خليه يرد بصوت','Answer aloud')],[c,false,text('إعدادات المساعد','Assistant settings')]]){b.classList.toggle('is-off',off);b.setAttribute('aria-label',off?no:yes);b.title=off?no:yes;}
    $('[data-talk=finish]').textContent=text('إنهاء','Finish');const x=mini.querySelector('.talk-end');x.setAttribute('aria-label',text('إنهاء المحادثة','Finish the conversation'));x.title=text('إنهاء المحادثة','Finish the conversation');
    const act=!talk.on?text('ابدأ الكلام','Start talking'):now==='muted'?text('افتح المايك','Unmute the microphone'):now==='speaking'?text('اسكت','Stop speaking'):text('اقفل المايك','Close the microphone');
    for(const b of [orb,mini.querySelector('.talk-orb')]){b.setAttribute('aria-label',act);b.title=act;}
    if(launch){const n=waiting?text('مستني تناديني: '+called.name,'Waiting to be called: '+called.name):text('كلّم المساعد','Talk to the assistant');launch.setAttribute('aria-label',n);launch.title=n+' (Ctrl + Space)';}place();
  }
  /** Where the scene is not shown the assistant is a small circle; over a film it sits inside the player, so that full screen shows it too. */
  function place(){
    const film=over(),page=!film&&inside(),host=document.querySelector(film?'#playerModal':page?'#detailsModal':'body');
    if(mini.parentElement!==host)host.append(mini);mini.classList.toggle('is-over',film);mini.hidden=film?!used:scene.isOpen||!(talk.on||used&&atWork);
    if(film&&returning==='starting')returning='playing';
    if(!film&&returning==='playing'){returning='';if(used&&shelf)setTimeout(()=>{if(!over()&&!scene.isOpen&&used){if(origin!==null)scrollTo({top:origin,behavior:'instant'});open();show(shelf.rows,shelf.tag);}},260);}
  }
  function caption(words,me=false){scene.say(words,me);const p=mini.querySelector('p');p.textContent=me?'':words.slice(-220);clearTimeout(captionTimer);captionTimer=setTimeout(()=>{p.textContent='';},7000);}
  const IDEAS=()=>sports.isOn()?[text('ماتشات النهارده إيه؟','What matches are on today?'),text('إيه الماتشات الشغالة دلوقتي؟','Which matches are on now?'),text('ماتشات بكرة','Matches tomorrow')]:[text('كمّل اللي كنت بتفرج عليه','Go on with what I was watching'),text('عاوز فيلم كوميدي مصري قديم','I want an old Egyptian comedy'),text('حاجة زي Inception بس أخف','Something like Inception but lighter')];
  const ideas=()=>IDEAS().map(q=>`<button type="button" data-talk-say="${e(q)}">${e(q)}</button>`).join('');
  const about=row=>{if(row.type==='match')return row.about;const f=row.facts||{};return [row.type==='movie'?'':text(...(KIND[row.type]||KIND.movie)),f.year||row.year,f.rating?'★ '+f.rating:'',f.minutes?number(f.minutes)+text(' د',' min'):''].filter(Boolean).join(' · ');};
  const nameOf=row=>row.name||row.sources[0].name;
  /** The posters that can be seen on the page now, with the place of each. */
  function posters(){
    const out=[],seen=new Set();for(const img of document.querySelectorAll('#mainView img')){
      const r=img.getBoundingClientRect();if(img.closest('.sp-view')||r.width<44||r.height<56||r.width>420||r.bottom<90||r.top>innerHeight-40||r.right<0||r.left>innerWidth||!img.src||img.getAttribute('aria-hidden')||/logo/.test(img.className)||seen.has(img.src))continue;seen.add(img.src);
      const owner=img.closest('[data-id],[aria-label],button,article'),name=(owner?.querySelector('h1,strong')?.textContent||owner?.getAttribute('aria-label')||'').trim().slice(0,90);if(name&&out.some(o=>o.name===name))continue;out.push({key:'home:'+out.length,name,art:img.src,rect:{left:r.left,top:r.top,width:r.width,height:r.height},from:img});if(out.length===10)break;}
    return out;
  }
  const placeOf=c=>{const node=c.from?.isConnected?c.from:null,r=node?.getBoundingClientRect();return r&&r.width&&r.bottom>0&&r.top<innerHeight?r:null;};
  // Where the page stood when the conversation began; a film watched meanwhile may have changed its length.
  let homes=[],origin=null;
  function open(){if(scene.isOpen||over()||inside())return;if(origin===null)origin=scrollY;homes=posters();enter();scene.open(homes);paint();}
  /** The scene goes, the conversation stays: for another page or a film. */
  function close(){if(!scene.isOpen)return;scene.close();leave();if(!returning)origin=null;place();}
  function show(rows,tag=''){
    shelf={rows,tag};shelves=[...shelves.filter(s=>s.rows!==rows),shelf].slice(-12);pointed=openRef=0;if(over())return;if(inside())closeWork();atWork=false;if(!scene.isOpen)open();scene.actions('');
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
    if(!has(shelf)){const s=shelves.findLast(has)||{rows:[{ref,row:found[ref-1]}],tag:''};show(s.rows,s.tag);}else if(!scene.isOpen||inside())show(shelf.rows,shelf.tag);
    tour.forEach(clearTimeout);tour=[];scene.light(ref);
  }
  const shelfNames=()=>(shelf?.rows||[]).flatMap(({ref,row})=>waysOf(row).map(name=>({ref,name})));
  /** A match is known by either of its teams. */
  function waysOf(row){return row.type==='match'?row.also:[nameOf(row)];}
  const tell=(row,ref)=>row.type==='match'?{ref,...sports.brief(row.match)}:brief(row,ref);
  /** The voice has come this far: these words are written, and the title that it is at stands in front. */
  function follow(words,at){
    if(mine)heardDone();if(at<reached)openAt=led.at=0;reached=at;answer=words;const end=words.slice(at).search(/\s/);caption(end<0?words:words.slice(0,at+end));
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
    typing?.abort();busy=null;atWork=false;pointed=openRef=0;clearTimeout(byeTimer);clearInterval(ending);ending=null;clearTimeout(idleTimer);tour.forEach(clearTimeout);tour=[];talk.end();used=false;returning='';shelf=null;shelves=[];led={ref:0,at:0};sleepWhy=hint='';now='asleep';mine=answer='';
    if(scene.isOpen){if(origin!==null)scrollTo({top:origin,behavior:'instant'});if(!still())scene.set(homes.map(({rect,...c})=>c),{around:true});scene.close(placeOf);leave();}origin=null;paint();wakeup.refresh();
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
    const y=p.year_from&&p.year_to?(p.year_from===p.year_to?String(p.year_from):p.year_from+' – '+p.year_to):p.year_from?text('من ','From ')+p.year_from:p.year_to?text('لحد ','Up to ')+p.year_to:'';
    return [p.type!=='all'?text(...KIND[p.type]):'',...p.titles.slice(0,1),...p.like.slice(0,1).map(n=>text('زي ','Like ')+n),...p.genres.map(g=>GENRES[g]&&text(...GENRES[g])),...p.people.slice(0,1),...p.countries.map(country),y,p.minutes_max?text('أقل من ','Under ')+number(p.minutes_max)+text(' دقيقة',' min'):'',p.rating_min?'★ '+p.rating_min+'+':''].filter(Boolean).slice(0,7).join(' · ');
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
  /** `stage` puts something on the screen when the words said before it have been heard. */
  async function run(step,signal,stage=fn=>fn()){
    const row=['play','details','favorite','show'].includes(step.tool)?at(step.ref):null;
    if(['play','details','favorite'].includes(step.tool)&&!row)return {ok:false,error:'There is no title with that number. Use find first, or matches for sports.'};
    if(step.tool==='matches'){
      const {rows=[],near:_,...r}=await sports.look({when:step.when,text:step.text});const kept=keep(rows);if(kept.length)stage(()=>show(kept,sportsTag(step.when,step.text)));
      return {...r,...(r.ok?{matches:kept.map(({ref,row})=>tell(row,ref)),...(r.busy?{note:'The list is still being gathered; more may come.'}:r.trouble?{note:'The sources do not answer now, so scores may be old.'}:{})}:{})};
    }
    if(step.tool==='find'){
      const r=await request('/api/ai/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q:'-',plan:step.find}),signal});
      if(!r.ok)return {ok:false,error:'The conditions were empty. Say what to look for.'};
      const rows=keep([...r.rows,...r.unsure].slice(0,10));everything={rows:[...r.rows,...r.unsure],tag:planWords(step.find)};if(rows.length)stage(()=>show(rows,planWords(step.find)));
      return {ok:true,total:r.total,titles:rows.map(({ref,row})=>brief(row,ref)),...(r.indexed<.98?{note:'The library is still being indexed; more may be found later.'}:{})};
    }
    if(step.tool==='show'){
      if(!row)return {ok:false,error:'There is no title with that number. Use find first.'};const ref=found.indexOf(row)+1;
      stage(()=>{led={ref,at:reached};bring(ref);});return {ok:true,...tell(row,ref)};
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
  const context=()=>{const c=seen();const manner={stark:'butler',gate:'guide'}[document.documentElement.dataset.world];return manner?{...(c||{}),manner}:c;};
  const seen=()=>{const n=player.now(),lit=!over()&&scene.lit;if(inside())return {...(n||{}),open_page:{ref:0,name:opened().name,type:opened().type}};return lit?{...(n||{}),pointed_at:{ref:lit,name:nameOf(found[lit-1])}}:!n&&front()?{sports_page:{match_in_front:{ref:0,name:front().name}}}:n;};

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
        let result;try{if(!['find','recent','matches','end','player','favorite','setting'].includes(step.tool)&&!await heard())return;result=await run(step,signal,stage);}catch(error){if(signal?.aborted)return;result={ok:false,error:String(error.message||error).slice(0,200)};}
        if(busy!==current)return;messages.push({role:'user',content:'[app] '+JSON.stringify(result)});
        // An action that worked and was already announced needs no second answer.
        if(step.tool==='end'||result.ok&&step.say&&!['find','recent','matches','look','press','write'].includes(step.tool)&&!(step.tool==='app'&&step.action==='search')&&!(step.tool==='player'&&step.player==='status'))return;
      }
    }catch(error){if(!signal?.aborted&&busy===current)setup('offline');}
    finally{if(busy===current){busy=null;state('asleep');}}
  }
  const DAYS={live:['شغالة دلوقتي','On now'],today:['النهارده','Today'],tomorrow:['بكرة','Tomorrow'],week:['الأسبوع','Week'],month:['الشهر','Month'],yesterday:['امبارح','Yesterday']};
  function sportsTag(when,words){return [words,text(...(DAYS[when]||DAYS.today))].filter(Boolean).join(' · ');}
  async function openMatch(row){await scene.dive(found.indexOf(row)+1);await leavePage();finish();await sports.present(row.match);}
  /** A plain request about matches is answered here, without any model. False when the words are not one. */
  async function matchesOnly(q,signal){
    const want=sportsRequest(q);if(!want)return false;const whens=want.when?[want.when]:want.remind?['month']:want.play&&want.text?['month']:want.result?['live','today','yesterday']:want.text?['month']:['today'];let r=null,when=whens[0];
    const here=(want.play||want.remind)&&!want.text&&!want.when&&(at(0)?.type==='match'?at(0):front());if(here&&want.remind&&here.match.state==='soon'){caption(sports.nameOf(here.match)+': '+await sports.remind(here.match,true));return true;}if(here&&want.play){const done=await playRow(here).catch(error=>({ok:false,error:error.message}));if(done.ok)return true;if(done.ask){finish();sports.choose(here.match);return true;}caption(sports.whyNot(here.match));return true;}
    try{for(when of whens){r=await sports.look({when,text:want.text});if(signal?.aborted)return true;if(!r.ok)break;
      // Who asks for a result does not mean a match that has not begun.
      if(want.result&&!want.when)r.rows=r.rows.filter(x=>['live','over'].includes(x.match.state));if(r.rows.length)break;}
      if(want.result&&r.ok&&!r.rows.length)r=await sports.look({when:when='month',text:want.text});}catch(error){if(!signal?.aborted)caption(error.message);return true;}
    const said=words=>{caption(words);point(words,true);messages.push({role:'assistant',content:words});};
    if(!r.ok){said(text('لسه ماختارتش بطولات تتابعها. افتح الرياضة واختار اهتماماتك.','You have not chosen competitions yet. Open Sports and choose your interests.'));return true;}
    if(!r.rows.length){said(text('مالقيتش مباريات للطلب ده.','I found no matches for that.')+(r.near?' '+text('أقرب مباراة','Next match')+': '+sports.tell(r.near):''));if(want.text&&!r.near)await plainSearch(q,signal);return true;}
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
    const kept=$('.orbit-actions').innerHTML;show(keep(rows.map(r=>({type:r.data.type,name:r.name,sources:[r.data],facts:{year:r.data.year}}))),text('نتايج البحث العادي','Ordinary search results'));scene.actions(kept);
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
      heard(w,late){if(late){const m=messages.findLast(x=>x.role==='user');if(m)m.content+=w;heardWords+=w;return;}if(answer)saidDone();pointed=0;led={ref:0,at:0};alive();if(!mine)heardTurn++;mine+=w;heardWords=mine;scene.actions('');caption(mine,true);farewell();},heardAll:heardDone,
      spoken:follow,
      /** Cut short: only what was really heard is remembered. */
      cut(words){typing?.abort();if(words)answer=words;saidDone();},turn(){heardDone();saidDone();},failed(){setup('service','voice');},
      state(name,{reason='',detail='',mode=''}={}){
        now=name;sleepWhy=name==='asleep'?reason:'';if(name==='asleep')hint='';
        else if(name==='listening'&&mode==='local'&&reason)hint=reason==='no-key'?text('سامعك بصوت ويندوز. للصوت الطبيعي حط مفتاح Gemini من الإعدادات','Listening, with a Windows voice. For a natural voice add a Gemini key in settings'):reason==='limit'?text('حد Gemini خلص دلوقتي، فبكمّل بصوت ويندوز','The Gemini limit is used up for now, so I go on with a Windows voice'):reasonText(reason,text)+' '+text('بكمّل بصوت ويندوز.','I go on with a Windows voice.')+(detail?' ('+detail+')':'');
        else if(mode==='gemini')hint='';
        if(name==='asleep'&&reason==='quiet'){finish();if(!called.wake)toast(reasonText('quiet',text));return;}
        paint();if(['asleep','opening'].includes(name))wakeup.refresh();}}});

  // --- called by name
  const wakeup=wakeListener({api,language,options:()=>called,free:()=>!talk.on,onWake:(rest,lead)=>void byName(rest,lead),onState:on=>{waiting=on&&!wakeup.learning;paint();}});
  function chime(){try{const c=new AudioContext(),g=c.createGain();g.connect(c.destination);g.gain.setValueAtTime(0,c.currentTime);g.gain.linearRampToValueAtTime(.12,c.currentTime+.02);g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+.55);for(const [f,t] of [[660,0],[990,.12]]){const o=c.createOscillator();o.frequency.value=f;o.connect(g);o.start(c.currentTime+t);o.stop(c.currentTime+.6);}setTimeout(()=>c.close(),900);}catch{}}
  async function byName(rest,lead){
    chime();void api.talk('front').catch(()=>{});if(isGoodbye(rest)){lead();return wakeup.refresh();}
    if(!talk.on){alive();sleepWhy='';if(!over()&&!inside()){open();caption(text('أيوه، سامعك','Yes, I am listening'));if(!rest){scene.actions(ideas());void matchesFirst();}}await talk.start(lead);}else lead();
  }
  function setCalled(v){called={name:v.name||'',wake:Boolean(v.wake),heard:v.heard||[]};wakeup.refresh();if(!called.wake)waiting=false;paint();}
  if(api?.talk)setTimeout(()=>request('/api/ai/wake').then(setCalled).catch(()=>{}),2500);

  function wake(){
    if(!talk.on){alive();sleepWhy='';const fresh=!scene.isOpen;if(!over()&&!inside()){open();if(fresh){caption(sports.isOn()?text('اسألني عن أي ماتش','Ask me about any match'):text('قولّي نفسك تتفرج على إيه','Tell me what you feel like watching'));void matchesFirst();scene.actions(ideas());}}void talk.start();}
    else if(talk.muted)talk.mute(false);else if(now==='speaking')talk.hush();else{talk.end();if(!scene.isOpen&&!over()&&!shelf)finish();}
  }
  /** Called in the sports section: its matches are the first thing in its hands. */
  async function matchesFirst(){if(!sports.isOn()||shelf)return;const rows=await sports.fronts().catch(()=>[]);if(rows.length&&scene.isOpen&&!shelf&&!busy)show(keep(rows),text('أهم المباريات','Top matches'));}
  function forget(){finish();messages=[];found=[];}
  document.addEventListener('click',async ev=>{
    const b=ev.target.closest?.('[data-talk],[data-talk-say],[data-talk-open],[data-talk-play],[data-talk-card],[data-talk-home]');if(!b||b.tagName!=='BUTTON')return;const d=b.dataset;
    try{
      if(d.talkSay)await ask(d.talkSay,true);
      else if(d.talkCard){alive();tour.forEach(clearTimeout);tour=[];scene.light(Number(d.talkCard));}
      else if('talkHome' in d){const c=scene.cards().find(x=>x.el.contains(b)),node=c?.from;await scene.dive(c);finish();if(node?.isConnected)node.click();}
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
    else if(ev.key==='Escape'&&scene.isOpen&&!document.querySelector('dialog[open]')){ev.preventDefault();ev.stopPropagation();finish();}
  },true);
  for(const id of ['#playerModal','#detailsModal'])new MutationObserver(place).observe(document.querySelector(id),{attributes:true,attributeFilter:['class']});
  window.addEventListener('pagehide',()=>{wakeup.stop();talk.end();});
  paint();
  return {setCalled,learnName:(name,on)=>wakeup.learn(name,on),stopLearning:()=>wakeup.cancel(),ask,close,finish,forget,wake,isOpen:()=>scene.isOpen,setLanguage:v=>localStorage.setItem(langKey,v),language,settings:openSettings,state:()=>now};
}
