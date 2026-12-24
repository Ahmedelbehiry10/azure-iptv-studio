// The assistant's body in the themes that have no scene of their own: a sphere of fine threads of light that turns, breathes with
// the voice, and sends light along threads to the picture it is holding. Drawn at the true dots of the screen.
const TAU=Math.PI*2;
export function lightCore(canvas,{still=()=>false,goal=()=>null}={}){
  const g=canvas.getContext('2d');let frame=0,last=0,time=0,level=0,want=0,burst=0,colors=null,cost=0,share=1;
  const N=1500,pts=new Float32Array(N*4);for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),t=i*2.399963;pts.set([Math.cos(t)*r,y,Math.sin(t)*r,Math.random()],i*4);}
  // Threads lie on circles through the sphere, each with its own tilt, length and pace.
  const threads=Array.from({length:46},(_,i)=>{const u=Math.acos(2*((i*.618)%1)-1),v=i*2.4;return {n:[Math.sin(u)*Math.cos(v),Math.cos(u),Math.sin(u)*Math.sin(v)],from:Math.random()*TAU,len:.7+Math.random()*2.6,pace:(Math.random()-.5)*.55,r:.80+Math.random()*.24,w:.5+Math.random()*1.3};});
  const parse=s=>{const c=document.createElement('canvas').getContext('2d');c.fillStyle='#ddb56c';c.fillStyle=s;c.fillRect(0,0,1,1);return [...c.getImageData(0,0,1,1).data].slice(0,3);};
  function look(){const s=getComputedStyle(canvas);colors={main:parse(s.getPropertyValue('--core').trim()||s.color),hot:parse(s.getPropertyValue('--core-hot').trim()||'#fff'),day:s.getPropertyValue('--core-day').trim()==='1'};}
  const c=(v,a)=>`rgba(${v[0]},${v[1]},${v[2]},${a})`;
  // Colours are written once for every 40th of their strength, not for each of thousands of strokes.
  const inks=v=>v.inks||(v.inks=Array.from({length:41},(_,i)=>c(v,i/40))),ink=(v,a)=>inks(v)[Math.max(0,Math.min(40,Math.round(a*40)))];
  function draw(){
    const box=canvas.getBoundingClientRect(),k=Math.min(devicePixelRatio||1,3)*share,W=Math.round(box.width*k),H=Math.round(box.height*k);if(!W||!H)return;if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
    if(!colors)look();const {main,hot,day}=colors,at=goal()||{x:.3,y:.5,r:.3},cx=at.x*W,cy=at.y*H,R=at.r*H*(1+Math.sin(time*.9)*.012+level*.10+burst*.12),ry=time*.22,rx=.32+Math.sin(time*.13)*.12,sy=Math.sin(ry),cyw=Math.cos(ry),sx=Math.sin(rx),cxw=Math.cos(rx);
    const turn=(x,y,z)=>{const a=x*cyw+z*sy,b=-x*sy+z*cyw;return [a,y*cxw-b*sx,y*sx+b*cxw];};
    g.clearRect(0,0,W,H);g.globalCompositeOperation=day?'multiply':'lighter';
    const halo=g.createRadialGradient(cx,cy,R*.1,cx,cy,R*2.1);halo.addColorStop(0,c(main,day?.20:.30+level*.2));halo.addColorStop(.42,c(main,day?.08:.10));halo.addColorStop(1,c(main,0));g.fillStyle=halo;g.fillRect(cx-R*2.2,cy-R*2.2,R*4.4,R*4.4);
    g.lineCap='round';
    for(const t of threads){
      const [a,b,d]=t.n,ux=-b,uy=a,ul=Math.hypot(ux,uy)||1,e=[ux/ul,uy/ul,0],f=[b*e[2]-d*e[1],d*e[0]-a*e[2],a*e[1]-b*e[0]],start=t.from+time*t.pace,steps=16,r=R*t.r*(1+level*.12*Math.sin(time*5+t.from*3));let px=0,py=0;
      for(let i=0;i<=steps;i++){const q=start+t.len*i/steps,[x,y,z]=turn(e[0]*Math.cos(q)+f[0]*Math.sin(q),e[1]*Math.cos(q)+f[1]*Math.sin(q),e[2]*Math.cos(q)+f[2]*Math.sin(q)),p=1+z*.18,X=cx+x*r*p,Y=cy+y*r*p;
        if(i){const edge=Math.sin(Math.PI*i/steps),alpha=edge*(.10+.45*(z+1)/2);g.strokeStyle=ink(z>.55&&!day?hot:main,alpha);g.lineWidth=t.w*k*(.6+.7*(z+1)/2);g.beginPath();g.moveTo(px,py);g.lineTo(X,Y);g.stroke();}px=X;py=Y;}
    }
    for(let i=0;i<N;i++){const o=i*4,s=pts[o+3],wave=1+Math.sin(time*2.1+s*20+pts[o+1]*4)*(.012+level*.06)+burst*s*.7,[x,y,z]=turn(pts[o],pts[o+1],pts[o+2]),p=(1+z*.18)*wave,a=(.10+.62*((z+1)/2)**2)*(.45+.55*Math.sin(time*1.7+s*40)**2),d=(.7+s*1.1)*k*(.7+.6*(z+1)/2);if(a<.05)continue;g.fillStyle=ink(s>.86&&!day?hot:main,a);g.fillRect(cx+x*R*p-d/2,cy+y*R*p-d/2,d,d);}
    const heart=g.createRadialGradient(cx,cy,0,cx,cy,R*(.42+level*.3));heart.addColorStop(0,c(day?main:hot,day?.5:.95));heart.addColorStop(.18,c(main,.5));heart.addColorStop(1,c(main,0));g.fillStyle=heart;g.fillRect(cx-R,cy-R,R*2,R*2);
    // Threads to what it holds, with light running along them.
    if(at.to)for(let i=0;i<6;i++){
      const [x1,y1,x2,y2]=at.to,f=i/5,tx=(x1+(x2-x1)*(i%2))*W,ty=(y1+(y2-y1)*f)*H,a0=Math.atan2(ty-cy,tx-cx),sx0=cx+Math.cos(a0+(f-.5)*.9)*R*.92,sy0=cy+Math.sin(a0+(f-.5)*.9)*R*.92,mx=(sx0+tx)/2,my=(sy0+ty)/2-(f-.5)*H*.16+Math.sin(time*.8+i)*H*.012,point=q=>{const u=1-q;return [u*u*sx0+2*u*q*mx+q*q*tx,u*u*sy0+2*u*q*my+q*q*ty];};
      const line=g.createLinearGradient(sx0,sy0,tx,ty);line.addColorStop(0,c(main,.55));line.addColorStop(1,c(main,.06));g.strokeStyle=line;g.lineWidth=.9*k;g.beginPath();g.moveTo(sx0,sy0);g.quadraticCurveTo(mx,my,tx,ty);g.stroke();
      const q=(time*(.32+i*.05)+i*.37)%1,tail=10;for(let j=0;j<tail;j++){const qq=q-j*.012;if(qq<0)break;const [X,Y]=point(qq),d=(2.6-j*.2)*k;g.fillStyle=c(j<2&&!day?hot:main,(1-j/tail)*.9*Math.sin(Math.PI*Math.min(1,qq*1.02)));g.beginPath();g.arc(X,Y,d/2,0,TAU);g.fill();}
    }
    g.globalCompositeOperation='source-over';
  }
  function tick(now){
    frame=requestAnimationFrame(tick);const gap=now-last;if(gap<15)return;last=now;const dt=Math.min(.05,gap/1000);time+=dt;level+=(want-level)*Math.min(1,dt*10);burst*=Math.exp(-dt*2.2);
    const t=performance.now();draw();cost=cost*.94+(performance.now()-t)*.06;if(cost>9&&share>.6){share-=.1;cost=5;}
  }
  return {run(on){if(on&&still()){this.run(false);draw();return;}if(on&&!frame){last=performance.now();frame=requestAnimationFrame(tick);}else if(!on&&frame){cancelAnimationFrame(frame);frame=0;}},level(v){want=Math.max(0,Math.min(1,v));},burst(){burst=1;},recolor(){colors=null;if(!frame)draw();},stop(){cancelAnimationFrame(frame);frame=0;}};
}
