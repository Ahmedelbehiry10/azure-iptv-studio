// Takes the sound that this computer is playing out of what the microphone hears. The browser removes the exact echo;
// what a room and small speakers leave of it is followed here in bands: how strongly each band of the film comes back is
// learned all the time, and only what is clearly stronger than that is a person. Nothing is recorded and nothing is sent.
const HOP=160,WIN=320,SIZE=512,BANDS=26,KEEP=128;
const COS=new Float64Array(SIZE/2),SIN=new Float64Array(SIZE/2),SHAPE=new Float64Array(WIN),ORDER=new Uint16Array(SIZE);
for(let i=0;i<SIZE/2;i++){COS[i]=Math.cos(2*Math.PI*i/SIZE);SIN[i]=Math.sin(2*Math.PI*i/SIZE);}for(let i=0;i<WIN;i++)SHAPE[i]=Math.sin(Math.PI*(i+.5)/WIN);
for(let i=0;i<SIZE;i++){let r=0;for(let b=0;b<9;b++)r|=(i>>b&1)<<(8-b);ORDER[i]=r;}
function fft(re,im){
  for(let i=0;i<SIZE;i++){const j=ORDER[i];if(j>i){let v=re[i];re[i]=re[j];re[j]=v;v=im[i];im[i]=im[j];im[j]=v;}}
  for(let n=2;n<=SIZE;n<<=1){const half=n>>1,step=SIZE/n;for(let i=0;i<SIZE;i+=n)for(let k=0;k<half;k++){const c=COS[k*step],s=SIN[k*step],a=i+k,b=a+half,x=re[b]*c+im[b]*s,y=im[b]*c-re[b]*s;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;}}
}
// Narrow bands where a voice has its body, wider ones above.
const EDGE=Array.from({length:BANDS+1},(_,i)=>Math.round(3+(Math.pow(1.105,i)-1)/(Math.pow(1.105,BANDS)-1)*221));for(let i=1;i<EDGE.length;i++)EDGE[i]=Math.max(EDGE[i],EDGE[i-1]+1);
const BAND=new Uint8Array(SIZE/2+1);for(let k=0;k<=SIZE/2;k++){let b=0;while(b<BANDS-1&&k>=EDGE[b+1])b++;BAND[k]=b;}

/** One window of sound every 10 ms, as the power in each band. */
function analyser(){
  const past=new Float64Array(WIN),re=new Float64Array(SIZE),im=new Float64Array(SIZE),power=new Float64Array(BANDS);
  return {re,im,power,push(pcm,from){
    past.copyWithin(0,HOP);for(let i=0;i<HOP;i++)past[WIN-HOP+i]=pcm[from+i]/32768;re.fill(0);im.fill(0);for(let i=0;i<WIN;i++)re[i]=past[i]*SHAPE[i];fft(re,im);
    power.fill(0);for(let k=EDGE[0];k<EDGE[BANDS];k++)power[BAND[k]]+=re[k]*re[k]+im[k]*im[k];return power;
  }};
}
/** `known` is what an earlier filter had learned of the same room, so that a new one need not begin again. */
export function echoFilter(known=null){
  const mic=analyser(),film=analyser(),ring=Array.from({length:KEEP},()=>new Float64Array(BANDS)),loud=new Float64Array(KEEP),heard=new Float64Array(KEEP);
  const back=new Float64Array(BANDS).fill(.02),tail=new Float64Array(BANDS),quiet=new Float64Array(BANDS).fill(1e-5),gain=new Float64Array(BANDS).fill(1),near=new Float64Array(BANDS),overlap=new Float64Array(WIN);
  let filmAt=-1,micAt=-1,lag=known?.lag??8,sure=known?6:0,score=0,hang=0,played=0,learned=known?.learned||0,base=known?.base??1.5,runs=0;if(known)back.set(known.back);const line=[];
  const slot=n=>((n%KEEP)+KEEP)%KEEP;
  // The two sounds arrive separately. Both are laid on the same clock, and a jump of it is followed.
  const clock=(at,now)=>{const due=Math.round(now/10);return at<0||Math.abs(due-at)>18?due-10:at;};
  /** 100 ms of what the computer plays, heard at `now` milliseconds. */
  function playing(pcm,now){
    const start=clock(filmAt,now);if(filmAt>=0&&start>filmAt)for(let n=filmAt+1;n<=start&&n<=filmAt+KEEP;n++){ring[slot(n)].fill(0);loud[slot(n)]=0;}filmAt=start;
    for(let i=0;i+HOP<=pcm.length;i+=HOP){filmAt++;const p=film.push(pcm,i),r=ring[slot(filmAt)];let sum=0;for(let b=0;b<BANDS;b++){r[b]=p[b];sum+=p[b];}loud[slot(filmAt)]=sum;if(sum>1e-4)played=filmAt;}
  }
  /** How far the room is behind the film: the shift at which the loudness of both goes up and down together. */
  function align(){
    const n=60,m=[];for(let i=0;i<n;i++)m.push(Math.log(heard[slot(micAt-i)]+1e-6));const am=m.reduce((a,b)=>a+b)/n;let best=.45,at=-1;
    for(let d=-6;d<60;d++){let s=0,sm=0,sf=0,af=0;for(let i=0;i<n;i++)af+=Math.log(loud[slot(micAt-i-d)]+1e-6);af/=n;for(let i=0;i<n;i++){const x=m[i]-am,y=Math.log(loud[slot(micAt-i-d)]+1e-6)-af;s+=x*y;sm+=x*x;sf+=y*y;}const c=s/Math.sqrt(sm*sf+1e-9);if(c>best){best=c;at=d;}}
    if(at<0)return;if(Math.abs(at-lag)<=2){sure=Math.min(8,sure+1);lag=at;}else if(--sure<=0){lag=at;sure=1;}
  }
  /** Gives the frames that are ready, without the film: 200 ms later while something plays, at once when nothing does. Each says whether a person was heard in it. */
  function clean(pcm,now){
    micAt=clock(micAt,now);const out=new Int16Array(pcm.length),active=played>0&&micAt-played<60;let voice=0,energy=0;
    for(let i=0;i+HOP<=pcm.length;i+=HOP){
      micAt++;const p=mic.push(pcm,i);let sum=0;for(let b=0;b<BANDS;b++)sum+=p[b];heard[slot(micAt)]=sum;if(++runs%25===0&&active)align();
      let over=0,count=0;
      for(let b=0;b<BANDS;b++){
        let r=0;for(let d=-3;d<=4;d++){const v=ring[slot(micAt-lag+d)][b];if(v>r)r=v;}
        tail[b]=Math.max(r,tail[b]*.8);near[b]=near[b]*.45+p[b]*.55;const x=tail[b];
        if(p[b]<quiet[b])quiet[b]=quiet[b]*.9+p[b]*.1;else quiet[b]*=1.0015;
        if(!active||x<1e-6){gain[b]+=(1-gain[b])*.3;continue;}
        const ratio=near[b]/x,echo=back[b]*x+quiet[b];
        // Learned quickly from the film alone, slowly while a person speaks over it.
        const pace=learned<150?.09:hang>0?.004:.022;back[b]*=ratio>back[b]?1+pace*1.3:1-pace;back[b]=Math.min(30,Math.max(1e-7,back[b]));
        const db=10*Math.log10((near[b]+1e-9)/(echo+1e-9));if(near[b]>quiet[b]*3){over+=Math.max(-3,Math.min(14,db));count++;}
        const g=Math.max(hang>0?.16:.05,1-(hang>0?1.15:2)*echo/(near[b]+1e-9));gain[b]+=(g-gain[b])*(g>gain[b]?.7:.4);
      }
      if(active){learned++;const s=count>5?over/count:0;score=score*.7+s*.3;if(hang<=0)base+=(Math.max(.2,score)-base)*.01;if(learned>60&&score>base+(hang>0?1.6:3)){hang=70;voice++;}else if(hang>0){hang--;voice++;}}
      else{hang=0;voice+=10;}
      // Back to sound.
      const {re,im}=mic;for(let k=0;k<=SIZE/2;k++){const g=active?gain[BAND[k]]:1;re[k]*=g;im[k]*=g;if(k&&k<SIZE/2){re[SIZE-k]*=g;im[SIZE-k]*=g;}}
      for(let k=0;k<SIZE;k++)im[k]=-im[k];fft(re,im);for(let k=0;k<WIN;k++)overlap[k]+=re[k]/SIZE*SHAPE[k];
      for(let k=0;k<HOP;k++){const v=Math.max(-1,Math.min(1,overlap[k]));out[i+k]=Math.round(v*32767);energy+=v*v;}overlap.copyWithin(0,HOP);overlap.fill(0,WIN-HOP);
    }
    line.push({pcm:active?out:pcm,level:Math.sqrt(energy/pcm.length),voice:voice>0,film:active});if(!active)return line.splice(0).map(x=>x.voice?x:hush(x));if(line.length<3)return [];const give=line.shift();
    // The start of a word lies before the moment in which it was noticed.
    return [give.voice||line.some(x=>x.voice)?{...give,voice:true}:hush(give)];
  }
  const hush=f=>({pcm:new Int16Array(f.pcm.length),level:0,voice:false,film:f.film});
  return {playing,clean,learned:()=>learned>150?{lag,learned,base,back:Float64Array.from(back)}:null,state:()=>({lag:lag*10,score,base,active:played>0&&micAt-played<60})};
}
