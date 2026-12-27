/* The dial of the remote: a ring of metal that turns with the finger. Its lamps say how far the film is. In the look of the gate it is the gate's own ring. */
const TAU=Math.PI*2,METAL={stark:['#2b3942','#101a21','#4c626e','#152128','#33444e','#0d161c','#3d515c','#121d24'],pale:['#fffdf8','#d8cbb4','#fbf6ec','#cbbb9f','#fffaf0','#d3c5ac','#f6eedf','#cfc0a6'],grid:['#17343f','#06151b','#3a6f80','#0b222b','#20485a','#071a21','#2f6172','#0a2029'],brass:['#7b5a31','#2c1e11','#c69a5c','#3a2817','#8b6839','#241910','#a98049','#332314']};
export const TICKS=120,O=142,N=92;
/** What a turn of the ring is worth: one lamp is ten seconds, and a short film moves slower. */
export const worth=d=>Math.max(2,Math.min(10,d/360));
export function dial(canvas,look,css){
 const x=canvas.getContext('2d'),R=Math.min(3,devicePixelRatio||1),pale=look==='gallery'||look==='day',size=340,metal=METAL[look]||(pale?METAL.pale:METAL.brass);canvas.width=canvas.height=size*R;canvas.style.width=canvas.style.height=size+'px';let strip=null;
 // The metal does not change while the ring turns, so it is drawn once and only turned.
 const ring=document.createElement('canvas');ring.width=ring.height=2*O*R;
 const both=(c)=>{c.beginPath();c.arc(0,0,O,0,TAU);c.closePath();c.moveTo(N,0);c.arc(0,0,N,0,TAU,true);c.closePath();};
 function forge(){
  const c=ring.getContext('2d');c.setTransform(R,0,0,R,O*R,O*R);c.clearRect(-O,-O,2*O,2*O);
  if(look==='gate'&&strip){const n=360,w=strip.width/2/n;for(let k=0;k<n;k++){c.save();c.rotate(k/n*TAU);const s=TAU*O/n+1;c.drawImage(strip,k*w,0,w+1,strip.height,-s/2,-O,s,O-N);c.restore();}both(c);c.fillStyle='rgba(255,205,130,.10)';c.fill();return;}
  const g=c.createConicGradient(0,0,0);[...metal,metal[0]].forEach((m,k)=>g.addColorStop(k/8,m));both(c);c.fillStyle=g;c.fill();c.save();both(c);c.clip('evenodd');
  for(let r=N;r<O;r+=.9){c.strokeStyle=`rgba(${pale?'110,80,40':'255,235,205'},${.02+.045*Math.abs(Math.sin(r*12.9898)*43758.5%1)})`;c.lineWidth=.5;c.beginPath();c.arc(0,0,r,0,7);c.stroke();}c.restore();
 }
 forge();if(look==='gate'){const i=new Image();i.onload=()=>{strip=i;forge();draw.last&&draw(...draw.last);};i.src='gate-ring.webp';}
 function draw(part,turn,touch){
  draw.last=[part,turn,touch];x.setTransform(R,0,0,R,size/2*R,size/2*R);x.clearRect(-size/2,-size/2,size,size);const acc=css('--accent'),text=css('--text');
  for(let k=0;k<TICKS;k++){const a=-Math.PI/2+k/TICKS*TAU,on=k/TICKS<=part,near=Math.exp(-(((k/TICKS-part)*TICKS)**2)/5),e=O+10+(k%10?7:11)+near*6;x.strokeStyle=on?acc:text;x.globalAlpha=on?.75+.25*near:pale?.3:.2;x.lineWidth=on?2.2:1.4;x.beginPath();x.moveTo(Math.cos(a)*(O+10),Math.sin(a)*(O+10));x.lineTo(Math.cos(a)*e,Math.sin(a)*e);x.stroke();}
  x.globalAlpha=1;x.save();x.shadowColor=pale?'rgba(90,60,25,.35)':'rgba(0,0,0,.75)';x.shadowBlur=22*R;x.shadowOffsetY=8*R;x.fillStyle=pale?'#d9cdb8':'#15110d';x.beginPath();x.arc(0,0,O-1,0,7);x.fill();x.restore();
  // A machined face keeps its shine where the light is; only the ring of the gate turns with its signs.
  x.save();x.rotate(look==='gate'?turn:turn*.12);x.drawImage(ring,-O,-O,2*O,2*O);x.restore();
  if(look==='stark'){x.lineWidth=1.4;for(let k=0;k<10;k++){const a=turn+k*Math.PI/5;x.strokeStyle=k%5?'rgba(170,220,245,.35)':acc;x.beginPath();x.arc(0,0,117,a,a+.38);x.stroke();}}
  if(look!=='gate'){const a=turn-Math.PI/2,px=Math.cos(a)*117,py=Math.sin(a)*117,d=x.createRadialGradient(px,py-3,2,px,py,15);d.addColorStop(0,pale?'rgba(80,55,25,.45)':'rgba(0,0,0,.72)');d.addColorStop(.82,pale?'rgba(80,55,25,.12)':'rgba(0,0,0,.3)');d.addColorStop(1,'rgba(255,255,255,.16)');x.fillStyle=d;x.beginPath();x.arc(px,py,15,0,7);x.fill();}
  for(const [r,a,b,w] of [[O-.5,pale?'#fff':'rgba(255,238,210,.5)','rgba(0,0,0,.3)',1],[N+1,pale?'rgba(90,60,25,.35)':'rgba(0,0,0,.65)','rgba(255,235,205,.35)',2.4]]){const g=x.createLinearGradient(0,-r,0,r);g.addColorStop(0,a);g.addColorStop(1,b);x.strokeStyle=g;x.lineWidth=w;x.beginPath();x.arc(0,0,r,0,7);x.stroke();}
  const g=x.createRadialGradient(0,-60,10,0,0,N);g.addColorStop(0,pale?'#fffdf8':css('--lift'));g.addColorStop(1,pale?'#eadfcb':css('--night'));x.fillStyle=g;x.beginPath();x.arc(0,0,N-1,0,7);x.fill();
  if(touch){const [tx,ty]=touch,h=x.createRadialGradient(tx,ty,0,tx,ty,40);h.addColorStop(0,'rgba(255,245,225,.42)');h.addColorStop(1,'rgba(255,245,225,0)');x.fillStyle=h;x.beginPath();x.arc(tx,ty,40,0,7);x.fill();}
 }
 return draw;
}
