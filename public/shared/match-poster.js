// The picture of a match: the two crests under the floodlights, each in the light of its own colours. The tall one is held by the
// assistant like the poster of a film; the wide one lies in the water of the gate. Both are painted once and kept while in use.
const FONT='"Noto Sans Arabic","Segoe UI",sans-serif',kept=new Map(),crests=new Map(),MOST=36;
const via=u=>/^https:\/\/(?:semedia\.filgoal\.com|a\.espncdn\.com)\//.test(u)?'/api/sports/crest?u='+encodeURIComponent(u):'';
function crest(url){
  const src=via(url||'');if(!src)return Promise.resolve(null);
  if(!crests.has(url)){if(crests.size>200)crests.delete(crests.keys().next().value);crests.set(url,new Promise(ok=>{const i=new Image();i.decoding='async';i.onload=()=>ok(i);i.onerror=()=>{crests.delete(url);ok(null);};i.src=src;}));}
  return crests.get(url);
}
/** The colour that a crest is remembered by: its strong colours count, its white, black and grey hardly. */
export function toneOf(data){
  const sum=[0,0,0];let n=0;for(let i=0;i<data.length;i+=4){if(data[i+3]<128)continue;const v=[data[i],data[i+1],data[i+2]],max=Math.max(...v),min=Math.min(...v),w=max?((max-min)/max)**2*max/255+.002:.0005;v.forEach((x,k)=>{sum[k]+=x*w;});n+=w;}
  if(!n)return [120,150,190];const c=sum.map(x=>x/n),max=Math.max(...c,1),up=Math.max(1,170/max);return c.map(x=>Math.round(Math.min(255,x*up)));
}
function tone(img){if(!img)return [120,150,190];const c=document.createElement('canvas');c.width=c.height=36;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,36,36);return toneOf(g.getImageData(0,0,36,36).data);}
const rgba=(c,a)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`;
/** The same match has the same crowd each time. */
const dice=text=>{let h=2166136261;for(const ch of text)h=Math.imul(h^ch.codePointAt(0),16777619);return ()=>{h^=h<<13;h^=h>>>17;h^=h<<5;return (h>>>0)/4294967296;};};
function glow(g,x,y,r,c,a){const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,rgba(c,a));f.addColorStop(.35,rgba(c,a*.45));f.addColorStop(1,rgba(c,0));g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r);}
function ground(g,W,H,a,b,right,rnd){
  g.fillStyle='#04060b';g.fillRect(0,0,W,H);g.globalCompositeOperation='screen';const S=Math.max(W,H),ax=right?W*.80:W*.20,bx=right?W*.20:W*.80,tall=H>W;
  glow(g,ax,tall?H*.24:H*.46,S*.52,a,.62);glow(g,bx,tall?H*.60:H*.46,S*.52,b,.62);
  // The stands: hundreds of small lights, sharp far away and soft near by.
  const line=H*.70;for(let i=0;i<900;i++){const y=line-Math.abs(rnd()+rnd()-1)*H*.34,x=rnd()*W,r=.5+rnd()*1.5;g.fillStyle=rgba(rnd()<.5?[255,240,214]:x>W/2===right?a:b,.05+rnd()*.32);g.beginPath();g.arc(x,y,r,0,7);g.fill();}
  for(let i=0;i<26;i++){const x=rnd()*W,y=H*(.12+rnd()*.6),r=S*(.006+rnd()*.022),c=x>W/2===right?a:b;g.fillStyle=rgba(c,.05+rnd()*.07);g.strokeStyle=rgba(c,.13);g.lineWidth=1;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke();}
  // Two floodlights with their shafts.
  for(const [x,to] of [[W*.10,W*.62],[W*.90,W*.38]]){
    const y=H*.035;g.save();g.filter=`blur(${S*.014}px)`;const f=g.createLinearGradient(x,y,to,H*.8);f.addColorStop(0,'rgba(226,238,255,.34)');f.addColorStop(1,'rgba(226,238,255,0)');g.fillStyle=f;g.beginPath();g.moveTo(x-S*.012,y);g.lineTo(x+S*.012,y);g.lineTo(to+S*.17,H*.86);g.lineTo(to-S*.17,H*.86);g.fill();g.restore();
    glow(g,x,y,S*.13,[226,238,255],.85);for(let r=0;r<2;r++)for(let i=-2;i<=2;i++){glow(g,x+i*S*.017,y+r*S*.014,S*.013,[255,255,255],1);}
  }
  g.globalCompositeOperation='source-over';
  // The pitch, seen from the corner, with the mist over it.
  const p=g.createLinearGradient(0,line,0,H);p.addColorStop(0,'rgba(8,30,22,0)');p.addColorStop(.25,'rgba(10,44,30,.72)');p.addColorStop(1,'rgba(3,14,11,.95)');g.fillStyle=p;g.fillRect(0,line,W,H-line);
  g.save();g.beginPath();g.rect(0,line+H*.03,W,H);g.clip();for(let i=-9;i<9;i+=2){g.fillStyle='rgba(120,220,150,.045)';g.beginPath();g.moveTo(W/2+i*W*.07,line);g.lineTo(W/2+(i+1)*W*.07,line);g.lineTo(W/2+(i+1)*W*.30,H);g.lineTo(W/2+i*W*.30,H);g.fill();}
  g.strokeStyle='rgba(235,255,244,.24)';g.lineWidth=Math.max(1.5,S*.002);g.beginPath();g.ellipse(W/2,H*.94,W*.34,H*.085,0,0,7);g.stroke();g.beginPath();g.moveTo(0,H*.94);g.lineTo(W,H*.94);g.stroke();g.restore();
}
function put(g,img,x,y,size,c,name){
  g.save();g.globalCompositeOperation='screen';glow(g,x,y,size*1.05,c,.5);glow(g,x,y,size*.55,[255,255,255],.16);g.restore();
  if(!img){g.save();g.fillStyle=rgba(c,.28);g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=size*.014;g.beginPath();g.arc(x,y,size*.42,0,7);g.fill();g.stroke();g.fillStyle='#fff';g.font=`800 ${size*.42}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText((name||'?').replace(/^ال/,'').trim()[0]||'?',x,y+size*.03);g.restore();return;}
  const k=size/Math.max(img.naturalWidth,img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k;g.save();g.imageSmoothingQuality='high';g.shadowColor='rgba(0,0,0,.65)';g.shadowBlur=size*.12;g.shadowOffsetY=size*.06;g.drawImage(img,x-w/2,y-h/2,w,h);g.restore();
}
function words(g,text,x,y,size,most,{weight=800,color='#fff',rtl}){
  g.save();g.direction=rtl?'rtl':'ltr';g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;let s=size;do g.font=`${weight} ${s}px ${FONT}`;while(g.measureText(text).width>most&&(s*=.94)>size*.4);g.shadowColor='rgba(0,0,0,.8)';g.shadowBlur=size*.4;g.fillText(text,x,y);g.restore();
}
/** Between the two: a thin line of light. */
function seam(g,x1,y1,x2,y2,S){g.save();g.globalCompositeOperation='screen';for(const [w,a,blur] of [[S*.02,.16,S*.016],[S*.005,.5,S*.004],[S*.0016,1,0]]){const f=g.createLinearGradient(x1,y1,x2,y2);f.addColorStop(0,'rgba(255,255,255,0)');f.addColorStop(.5,`rgba(255,250,240,${a})`);f.addColorStop(1,'rgba(255,255,255,0)');g.strokeStyle=f;g.lineWidth=w;g.filter=blur?`blur(${blur}px)`:'none';g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();}g.restore();}
/** `say` is {home, away, top, bottom} in the person's language; `rtl` puts the home side on the right. */
export async function matchPoster(match,say,{wide=false,rtl=true}={}){
  const key=[match.id,wide,rtl,say.home,say.away,wide?'':say.top+say.bottom].join('|');if(kept.has(key)){const v=kept.get(key);kept.delete(key);kept.set(key,v);return v;}
  const job=(async()=>{
    const [hi,ai]=await Promise.all([crest(match.home?.art||match.home?.logo),crest(match.away?.art||match.away?.logo),document.fonts?.load?.(`800 40px "Noto Sans Arabic"`,'ا').catch(()=>{})]),a=tone(hi),b=tone(ai),W=wide?1920:800,H=wide?1080:1200,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),side=rtl?1:-1;
    ground(g,W,H,a,b,rtl,dice(match.id));
    if(wide){seam(g,W*.5+side*W*.05,H*.08,W*.5-side*W*.05,H*.84,H);put(g,hi,W*(.5+side*.21),H*.44,H*.42,a,say.home);put(g,ai,W*(.5-side*.21),H*.44,H*.42,b,say.away);}
    else{
      seam(g,W*.5-side*W*.44,H*.335,W*.5+side*W*.44,H*.505,H);put(g,hi,W*(.5+side*.21),H*.235,W*.36,a,say.home);put(g,ai,W*(.5-side*.21),H*.575,W*.36,b,say.away);
      words(g,say.home,W*(.5-side*.20),H*.235,W*.062,W*.42,{rtl});words(g,say.away,W*(.5+side*.20),H*.575,W*.062,W*.42,{rtl});
      const f=g.createLinearGradient(0,H*.72,0,H);f.addColorStop(0,'rgba(2,4,8,0)');f.addColorStop(.5,'rgba(2,4,8,.7)');g.fillStyle=f;g.fillRect(0,H*.72,W,H*.28);words(g,say.top,W/2,H*.845,W*.092,W*.88,{rtl,weight:900});words(g,say.bottom,W/2,H*.925,W*.046,W*.88,{rtl,weight:600,color:'rgba(255,255,255,.82)'});
    }
    const blob=await new Promise(ok=>c.toBlob(ok,'image/webp',.93));if(!blob)throw Error('no picture');return URL.createObjectURL(blob);
  })();
  kept.set(key,job);job.catch(()=>kept.delete(key));
  // Pictures are let go long after they left the screen.
  while(kept.size>MOST){const [k,old]=kept.entries().next().value;kept.delete(k);old.then(u=>setTimeout(()=>URL.revokeObjectURL(u),60000)).catch(()=>{});}
  return job;
}
