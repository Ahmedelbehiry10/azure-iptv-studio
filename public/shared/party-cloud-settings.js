// The room on the internet, set by hand: the address of the user's own server at Cloudflare, and its host key. The key is never shown again.
const STEPS='https://github.com/Ahmedelbehiry10/azure-iptv-studio/blob/design/royal-gold/cloud/README.md';
export function partyCloudSettings({request,escape:e,icon,label,text}){
  let state=null,said=null,busy=false,typed='';
  const box=()=>document.querySelector('#partyCloudBody'),ask=(action,data={})=>request('/api/party',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data})});
  const giga=b=>(b/1e9).toLocaleString(document.documentElement.lang==='ar'?'ar-EG':'en',{maximumFractionDigits:b<1e10?1:0});
  const section=()=>`<section class="studio-section" id="partyCloudSettings"><div class="studio-section-head"><span class="studio-section-icon">${icon('cloud')}</span><div><h2>${e(text('المشاهدة عبر الإنترنت','Watching over the internet'))}</h2><p>${e(text('خادم المشاهدة على حسابك في Cloudflare. اكتب بياناته يدويا، وغيرها أو امسحها متى شئت.','The watch-party server on your own Cloudflare account. Type its details yourself, and change or remove them at any time.'))}</p></div></div><div id="partyCloudBody"></div></section>`;
  function paint(){
    const host=box();if(!host)return;const s=state;
    const now=!s?text('جار التحقق من الاتصال','Checking the connection'):!s.ready?text('لم تسجل بيانات بعد. المشاهدة على الشبكة نفسها تعمل بدونها.','No details yet. Watching on the same network works without them.'):s.error?label(s.error):text(`متصل. استهلكت ${giga(s.used)} من ${giga(s.limit)} ج.ب مجانية هذا الشهر`,`Connected. ${giga(s.used)} of ${giga(s.limit)} free GB used this month`);
    host.innerHTML=`<div class="assist-row"><div><strong>${e(text('الحالة','Status'))}</strong><p>${e(now)}</p></div><div class="assist-tools">${s?.ready?`<button type="button" class="btn btn-secondary" data-party-cloud="test">${e(text('اختبار الاتصال','Test the connection'))}</button><button type="button" class="btn btn-ghost" data-party-cloud="forget">${e(text('مسح البيانات','Remove the details'))}</button>`:''}</div></div>
      <form class="assist-row cloud-form" id="partyCloudForm" novalidate><div><label for="partyCloudAddress"><strong>${e(text('عنوان الخادم','Server address'))}</strong></label><input id="partyCloudAddress" type="url" dir="ltr" autocomplete="off" spellcheck="false" placeholder="https://party.example.workers.dev" value="${e(typed||s?.address||'')}">
      <label for="partyCloudKey"><strong>${e(text('مفتاح الخادم','Server key'))}</strong></label><input id="partyCloudKey" type="password" dir="ltr" autocomplete="new-password" placeholder="${e(s?.ready?text('محفوظ. اتركه فارغا إذا لم ترد تغييره','Saved. Leave it empty to keep it'):text('٦٤ حرفا ورقما','64 letters and digits'))}">
      <p>${e(text('نتحقق من البيانات أولا، ولا تحفظ إلا إذا نجح الاتصال. يبقى المفتاح على جهازك.','The details are tried first, and kept only if they work. The key stays on this computer.'))} <a class="metadata-link" target="_blank" rel="noreferrer" href="${STEPS}">${e(text('خطوات تجهيز الخادم','How to set up the server'))}</a></p><p class="assist-result ${said?said.good?'is-good':'is-bad':''}" role="status">${e(said?.message||'')}</p></div>
      <div class="assist-tools"><button class="btn btn-primary" ${busy?'disabled':''}>${e(busy?text('جار الاختبار…','Testing…'):text('تحقق واحفظ','Test and save'))}</button></div></form>`;
  }
  async function refresh(){try{state=await ask('cloud');}catch(error){state={ready:false};said={message:error.message};}paint();}
  document.addEventListener('submit',async ev=>{
    if(ev.target.id!=='partyCloudForm')return;ev.preventDefault();if(busy)return;const address=ev.target.querySelector('#partyCloudAddress').value.trim(),key=ev.target.querySelector('#partyCloudKey').value.trim();
    typed=address;busy=true;said=null;paint();
    try{state=await ask('cloudSave',{address,key});typed='';said={message:text('نجح الاتصال، وحفظت البيانات.','It works, and the details are saved.'),good:true};}catch(error){said={message:label(error.message)};}
    busy=false;paint();
  });
  document.addEventListener('click',async ev=>{
    const b=ev.target.closest?.('[data-party-cloud]');if(!b||busy)return;said=null;b.disabled=true;
    if(b.dataset.partyCloud==='test')return refresh();
    // Asks once more in place: the key cannot be read back from the app.
    if(!b.dataset.sure){b.dataset.sure='1';b.disabled=false;b.textContent=text('تأكيد؟ اضغط مجددا','Sure? Press again');return;}
    try{state=await ask('cloudForget');typed='';said={message:text('مسحت البيانات من هذا الجهاز.','The details were removed from this computer.'),good:true};}catch(error){said={message:label(error.message)};}
    paint();
  });
  return {section,mount(){state=said=null;typed='';paint();void refresh();}};
}
