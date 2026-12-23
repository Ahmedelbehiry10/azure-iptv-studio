// The workshop theme's instrument: engineered things drawn only with points of light, away from the page's own thread.
// Each section of the app has one of them; the page says where it stands, how large it is and what it does.
let V=[],part=0,PARTS=[];const T=6.28318,step_=.0052;const P=(x,y,z,b,c=0)=>V.push(x,y,z,b,c,part,Math.random(),Math.random());
const seg=(a,b,br,c)=>{const l=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),n=Math.max(2,l/step_|0);for(let i=0;i<n;i++){const t=(i+Math.random())/n;P(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,br,c);}};
const po=(r,a,y=0)=>[r*Math.cos(a),y,r*Math.sin(a)];
const arc=(r,y,b,c=0,a0=0,a1=T)=>{const n=Math.max(6,r*(a1-a0)/step_|0);for(let i=0;i<n;i++){const a=a0+(a1-a0)*(i+Math.random())/n;P(r*Math.cos(a),y,r*Math.sin(a),b,c);}};
const tube=(r0,r1,h,b,n,c=0)=>{for(const y of [0,h]){arc(r0,y,b,c);arc(r1,y,b*1.2,c);}for(let i=0;i<n;i++){const a=T*i/n;seg(po(r1,a),po(r1,a,h),b*.5,c);seg(po(r0,a),po(r0,a,h),b*.35,c);}};
const teeth=(r,d,h,n,b,c=0)=>{for(let i=0;i<n;i++){const a=T*i/n,e=T/n;for(const y of [0,h]){arc(r+d,y,b,c,a,a+e*.5);arc(r,y,b,c,a+e*.5,a+e);seg(po(r,a,y),po(r+d,a,y),b,c);seg(po(r+d,a+e*.5,y),po(r,a+e*.5,y),b,c);}seg(po(r+d,a),po(r+d,a,h),b*.6,c);seg(po(r+d,a+e*.5),po(r+d,a+e*.5,h),b*.6,c);}};
const bolts=(r,n,s,b,y=0,c=0)=>{for(let i=0;i<n;i++){const a=T*(i+.5)/n,[x,,z]=po(r,a);for(const k of [s,s*.55]){const m=Math.max(8,k*T/step_*1.6|0);for(let j=0;j<m;j++){const q=T*Math.random();P(x+k*Math.cos(q),y,z+k*Math.sin(q),b,c);}}}};
const ticks=(r,l,n,b,y=0,c=0)=>{for(let i=0;i<n;i++)seg(po(r,T*i/n,y),po(r+l*(i%5?.5:1),T*i/n,y),b,c);};
const MODELS={},grp=(n,f)=>{MODELS[n]=f;};const at=(y,spin,f)=>{part=PARTS.length;PARTS.push([y,spin]);f();};
grp('reactor',()=>{at(-.66,.02,()=>{tube(.94,1.16,.05,.55,72);bolts(1.05,24,.026,.6,.05);teeth(1.16,.035,.05,96,.42);arc(1.03,.05,.3);arc(1.08,.05,.3);});
at(-.44,-.05,()=>{for(let i=0;i<12;i++){const a=T*i/12;for(const y of [0,.035]){const w=.10;seg(po(.32,a-w*1.5,y),po(.98,a-w*.55,y),.55);seg(po(.32,a+w*1.5,y),po(.98,a+w*.55,y),.55);arc(.98,y,.55,0,a-w*.55,a+w*.55);arc(.72,y,.3,0,a-w*.75,a+w*.75);}}tube(.26,.32,.06,.8,36);bolts(.86,12,.03,.8,.035);});
at(-.17,.09,()=>{
// ten coils of copper on a torus
for(let i=0;i<10;i++){const a0=T*i/10;for(let k=0;k<26;k++){const a=a0+(k-12.5)*.0163,rc=.74,wr=.15,hr=.082;const n=170;for(let j=0;j<n;j++){const q=T*(j+Math.random())/n,s=Math.sign,co=Math.cos(q),si=Math.sin(q),e=.45;const r=rc+wr*s(co)*Math.abs(co)**e,y=hr*s(si)*Math.abs(si)**e;P(r*Math.cos(a+q*.0025),y,r*Math.sin(a+q*.0025),.42,1);}}for(const o of [-.235,.235])for(const y of [-.1,.1]){seg(po(.56,a0+o,y),po(.92,a0+o,y),.85);}for(const o of [-.235,.235])for(const r of [.56,.92])seg(po(r,a0+o,-.1),po(r,a0+o,.1),.7);}arc(.92,0,.45);arc(.56,0,.45);});
at(.10,-.12,()=>{tube(.5,.60,.045,.8,60);teeth(.5,-.03,.045,60,.55);ticks(.63,.05,180,.6,.02);arc(.70,.02,.35);for(let i=0;i<3;i++)arc(.75,.02,1.0,1,T*i/3,T*i/3+.7);});
at(.29,.16,()=>{for(const r of [.40,.385,.30,.29,.2])arc(r,0,.75);for(let i=0;i<6;i++){const a=T*i/6;for(const s of [-1,1]){seg(po(.2,a+s*.16),po(.385,a+s*.05),.8);}}bolts(.345,6,.02,.9);ticks(.41,.03,90,.6);});
at(.44,-.2,()=>{for(let i=0;i<9;i++)arc(.05+.022*i,.012*Math.sqrt(Math.max(0,1-(i/9)**2))*6,.8);for(let i=0;i<24;i++)seg(po(.05,T*i/24,.07),po(.23,T*i/24,.0),.3);arc(.26,0,1.2);arc(.265,0,1.2);});
});grp('base',()=>{at(0,0,()=>{for(let i=0;i<6;i++){const a=T*i/6+.26;for(let y=-.62;y<.2;y+=.03)seg(po(1.0,a,y),po(1.0,a,y+.012),.42);}
 for(const r of [1.42,1.45,1.86,2.5])arc(r,-.62,r===1.42?.6:.3);ticks(1.45,.06,360,.36,-.62);for(let i=0;i<4;i++)arc(1.62,-.62,.9,i%2,T*i/4+.2,T*i/4+.85);for(let i=0;i<48;i++)seg(po(1.95,T*i/48,-.62),po(2.4,T*i/48,-.62),.1);
});});// The light it throws up to the picture, and the edge of the picture that comes apart. Their places are parts of the picture itself.
grp('beam',()=>{part=6;for(let i=0;i<26000;i++){const t=Math.random(),e=Math.random()*4,m=e%1,k=e|0;P(k<2?m:k-2,k<2?k:m,t,.34*(1-t*.75),0);}});
grp('cells',()=>{part=7;for(let i=0;i<520;i++){const s=Math.random()<.5?0:1,o=Math.pow(Math.random(),2.6)*.12,x=s?.985+o:.015-o,y=.02+Math.random()*.96,k=.0014+.002*Math.random();for(let j=0;j<16;j++){const e=Math.random()*4,m=e%1*2-1,q=e|0;P(x+(q<2?m*k:(q===2?-k:k)),y+(q<2?(q?k:-k):m*k)*1.78,0,.62*(1-o*6),Math.random()<.1?1:0);}}});
grp('dust',()=>{for(let i=0;i<5000;i++)P((Math.random()-.5)*7,(Math.random()-.2)*3.4,-Math.random()*4-.3,.35*Math.random(),Math.random()<.12?1:0);
 });const line=(pts,b,c)=>{for(let i=1;i<pts.length;i++)seg(pts[i-1],pts[i],b,c);};
const sph=(R,la,lo,y=0)=>[R*Math.cos(la)*Math.cos(lo),y+R*Math.sin(la),R*Math.cos(la)*Math.sin(lo)];
const ringAt=(R,tilt,turn,b,c,y=0,n=1400)=>{for(let i=0;i<n*R;i++){const a=T*Math.random(),x=R*Math.cos(a),z=R*Math.sin(a),Y=z*Math.sin(tilt),Z=z*Math.cos(tilt);P(x*Math.cos(turn)-Z*Math.sin(turn),y+Y,x*Math.sin(turn)+Z*Math.cos(turn),b,c);}};

// channels: the earth as points of light, with the satellites that carry them

const lump=(x,y,z)=>Math.sin(x*3.1+1.3*Math.sin(y*2.7+z))+Math.sin(y*3.7+1.7*Math.sin(z*2.3+x*1.4))+Math.sin(z*4.1+Math.sin(x*3.3-y*2.));
grp('globe',()=>{at(.55,.13,()=>{const R=.95;for(let i=0;i<52000;i++){const u=Math.random()*2-1,a=T*Math.random(),q=Math.sqrt(1-u*u),x=q*Math.cos(a),z=q*Math.sin(a),l=lump(x,u,z);if(l>.55)P(x*R,u*R,z*R,.62);else if(l>.43)P(x*R,u*R,z*R,1.1);}for(let k=-5;k<6;k++)ringAt(R*Math.cos(k*.26),0,0,.2,0,R*Math.sin(k*.26));for(let k=0;k<12;k++)ringAt(R,1.5708,k*Math.PI/12,.13,0);
 for(let i=0;i<70;i++){const a=sph(R,(Math.random()-.4)*1.7,T*Math.random()),n=a.map(v=>v/R);for(let j=0;j<26;j++)P(...a.map((v,k)=>v+n[k]*.12*Math.random()),1.2,1);}});
 at(.55,-.22,()=>{for(const [R,t,w,b] of [[1.22,.5,.4,.5],[1.36,-.75,1.7,.42],[1.5,.22,2.6,.36]]){ringAt(R,t,w,b,0);for(let m=0;m<3;m++){const a0=m*2.1+R*9;for(let i=0;i<420;i++){const a=a0-Math.random()**2*.55,x=R*Math.cos(a),z=R*Math.sin(a),Y=z*Math.sin(t),Z=z*Math.cos(t);P(x*Math.cos(w)-Z*Math.sin(w),Y,x*Math.sin(w)+Z*Math.cos(w),1.5*(1-(a0-a)*1.7),1);}}}});});

// films: a reel taken apart

grp('reel',()=>{for(const [y,sp] of [[-.16,.1],[.12,.1]])at(y,sp,()=>{tube(.93,1.0,.03,.7,60);tube(.16,.25,.03,.9,24);for(let i=0;i<5;i++){const a=T*i/5,[x,,z]=po(.58,a);for(const k of [.25,.235])for(let j=0;j<900;j++){const q=T*Math.random();P(x+k*Math.cos(q),.015,z+k*Math.sin(q),.8);}}ticks(.93,-.03,120,.5);});
 at(-.02,.1,()=>{for(let i=0;i<34;i++)arc(.34+i*.0165,(i%2)*.004,.36,1);for(let i=0;i<200;i++){const a=T*i/200;seg(po(.9,a,-.06),po(.9,a,.06),.45,1);}});
 at(-.02,0,()=>{const w=a=>[.9*Math.cos(a)+Math.max(0,a-1.2)*.0,0,0];for(let k=0;k<2;k++){const y=k?.07:-.07;line(Array.from({length:60},(_,i)=>{const u=i/59;return[.35+u*2.6,y+Math.sin(u*3)*.12,.84+Math.sin(u*4.2)*.32-u*.1];}),.9,1);}for(let i=0;i<48;i++){const u=i/48,x=.35+u*2.6,Y=Math.sin(u*3)*.12,z=.84+Math.sin(u*4.2)*.32-u*.1;seg([x,Y-.07,z],[x,Y+.07,z],.7,1);}});});

// settings: a gyroscope

grp('gyro',()=>{[[1.15,.25,.1],[.95,1.1,-.16],[.75,-.8,.24],[.55,1.45,-.34]].forEach(([R,t,sp],k)=>at(.5,sp,()=>{for(const [d,b] of [[0,.8],[-.018,.5],[-.05,.5],[-.068,.8]])ringAt(R+d,t,k,b,k==2?1:0);for(let i=0;i<120;i++){const a=T*i/120,f=q=>{const x=q*Math.cos(a),z=q*Math.sin(a),Y=z*Math.sin(t),Z=z*Math.cos(t);return[x*Math.cos(k)-Z*Math.sin(k),Y,x*Math.sin(k)+Z*Math.cos(k)];};seg(f(R-.018),f(R-(i%5?.034:.05)),.75,k==2?1:0);}}));
 at(.5,.5,()=>{for(let i=0;i<9000;i++){const u=Math.random()*2-1,a=T*Math.random(),q=Math.sqrt(1-u*u),R=.27+.012*Math.sin(a*8+u*9);P(R*q*Math.cos(a),R*u,R*q*Math.sin(a),.55);}for(let k=0;k<6;k++)ringAt(.3,1.57,k*.52,.7,0);});});

// series: episodes strung on a double thread
grp('helix',()=>{at(0,.16,()=>{const f=(u,k)=>[.55*Math.cos(u*9+k),(u-.5)*2.1,.55*Math.sin(u*9+k)];for(const k of [0,Math.PI])for(const d of [0,.02])line(Array.from({length:220},(_,i)=>{const p=f(i/219,k);return[p[0],p[1]+d,p[2]];}),.85,k?1:0);
 for(let i=0;i<30;i++){const u=(i+.5)/30,a=f(u,0),b=f(u,Math.PI);seg(a,b,.3);for(const [w,h,c] of [[.17,.05,.8],[.14,.035,.4]]){const x=[(a[0]-b[0])*w,(a[2]-b[2])*w],y=a[1],q=[[-x[0],y-h,-x[1]],[x[0],y-h,x[1]],[x[0],y+h,x[1]],[-x[0],y+h,-x[1]]];line([...q,q[0]],c,i%6?0:1);}}});});
// favourites: a heart of light
grp('heart',()=>{at(0,.22,()=>{for(let i=0;i<60000;i++){const a=T*Math.random(),u=Math.sqrt(1-Math.random()**1.6),s=Math.random()<.5?-1:1,x=.82*Math.sin(a)**3,y=(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/19.5;P(x*u,y*u+.05,s*.5*Math.sqrt(1-u*u),u>.96?.8:.34,Math.random()<.05?1:0);}for(let k=1;k<9;k++){const u=k/9;line(Array.from({length:120},(_,i)=>{const a=T*i/119;return[.82*Math.sin(a)**3*u,(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/19.5*u+.05,.3*Math.sqrt(1-u*u)];}),.5,k===5?1:0);}});});
// downloads: what comes down through narrowing gates
grp('funnel',()=>{[[.95,.62,.1],[.74,.36,-.14],[.55,.1,.2],[.38,-.16,-.28],[.24,-.4,.4]].forEach(([r,y,sp],k)=>at(y,sp,()=>{tube(r-.05,r,.03,.8,48,0);ticks(r-.07,-.03,90,.5,.015);for(let i=0;i<3;i++)arc(r+.05,.015,.9,1,T*i/3,T*i/3+.8);}));at(0,.5,()=>{for(let i=0;i<26000;i++){const u=Math.random(),r=.1+.78*u*u,a=(i%7)*.8976+u*5.2+Math.random()*.12;P(r*Math.cos(a),-.6+1.4*u,r*Math.sin(a),.3+.5*(1-u),i%7===2?1:0);}});});
// the library: a core of cells inside each other
grp('core',()=>{[[.62,.1],[.42,-.18],[.22,.34]].forEach(([k,sp],n)=>at(0,sp,()=>{const c=[-k,k];for(const x of c)for(const y of c){seg([x,y,-k],[x,y,k],.95,n===1?1:0);seg([x,-k,y],[x,k,y],.95,n===1?1:0);seg([-k,x,y],[k,x,y],.95,n===1?1:0);}if(!n)for(let i=1;i<8;i++){const q=-k+2*k*i/8;for(const s of c){seg([q,-k,s],[q,k,s],.22);seg([-k,q,s],[k,q,s],.22);seg([s,-k,q],[s,k,q],.22);seg([s,q,-k],[s,q,k],.22);}}}));at(0,.1,()=>{for(let i=0;i<150;i++){const c=()=>((Math.random()*8|0)-3.5)*.155,x=c(),y=c(),z=c(),k=.03+.03*Math.random();for(let j=0;j<130;j++){const p=[x,y,z],e=Math.random()*3|0;p[e]+=(Math.random()-.5)*2*k;p[(e+1)%3]+=Math.random()<.5?-k:k;p[(e+2)%3]+=Math.random()<.5?-k:k;P(...p,.55,i%9?0:1);}}});});
// watched: time itself
grp('clock',()=>{at(-.05,0,()=>{tube(.92,1,.05,.8,60);ticks(.9,-.06,60,.9);ticks(.9,-.14,12,1.1,0,1);arc(.62,0,.4);bolts(.76,12,.02,.6);});at(.12,.05,()=>{teeth(.5,.05,.04,36,.8);for(let i=0;i<5;i++)seg(po(.14,T*i/5),po(.48,T*i/5),.7);tube(.1,.15,.04,.9,18);});at(.3,-.09,()=>{teeth(.3,.045,.04,22,.8,1);for(let i=0;i<4;i++)seg(po(.07,T*i/4),po(.28,T*i/4),.7,1);});at(.44,.5,()=>{for(const d of [-.012,.012])seg([0,0,d],[.8,0,d*.2],1.2,1);});at(.44,.06,()=>{for(const d of [-.02,.02])seg([0,0,d],[0,0,.5],1.1);});});

const FULL='out vec2 u;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);u=p;gl_Position=vec4(p*2.-1.,0,1);}';
const POINTS=`layout(location=0)in vec3 p;layout(location=1)in vec4 a;layout(location=2)in float s2;uniform vec3 cam;uniform vec2 res,off;uniform vec4 rect;uniform float t,open,F,Z,px,gone,amp,dim;uniform vec2 pt[12];out vec3 col;
vec3 view(vec3 w){vec3 f=normalize(-cam),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);w-=cam;return vec3(dot(w,r),dot(w,u),dot(w,f));}
void main(){int k=int(a.z);vec2 n;float z=Z,co=0.;
if(k==6){vec3 v=view(vec3(0,.52,0));vec2 o=v.xy/v.z*F*vec2(res.y/res.x,1.)+off,g=mix(rect.xy,rect.zw,p.xy);n=mix(o,g,p.z);if(n.y>rect.y)n=vec2(9.);}
else if(k==7)n=mix(rect.xy,rect.zw,p.xy);
else{vec2 q=pt[k];float an=q.y*t,c=cos(an),s=sin(an);vec3 w=vec3(p.x*c-p.z*s,p.y+mix(-.2+q.x*.2,q.x,open),p.x*s+p.z*c);if(amp>0.)w.xz*=1.+amp*.05*sin(length(p.xz)*9.-t*7.);
float d=gone*gone*(.5+a.w);w+=d*1.6*vec3(sin(s2*41.),a.w-.35,cos(s2*57.));vec3 v=view(w);z=v.z;co=max(0.,min(abs(z-Z+.35)*2.3,16.)-.8)*px;n=v.xy/z*F*vec2(res.y/res.x,1.)+off;}
float A=s2*6.2832;n+=vec2(cos(A),sin(A))*sqrt(a.w)*co*2./res;gl_Position=vec4(n,0,1);gl_PointSize=max(1.,px*1.05);
col=mix(vec3(.30,.66,1.),vec3(1.,.55,.2),a.y)*a.x*dim*(1.-smoothstep(0.,1.,gone))*(1.+amp*.7*sin(length(p.xz)*7.-t*9.))*(.5+.5*smoothstep(Z+1.5,Z-.9,z))*(.34+.66/(1.+co*.12));}`;
const DOT='in vec3 col;out vec4 o;uniform float g;void main(){o=vec4(col*g,1.);}';
const SOFT='in vec2 u;out vec4 o;uniform sampler2D s;uniform vec2 d;uniform float th;void main(){vec3 c=vec3(0);float w=0.;for(int i=-4;i<=4;i++){float k=exp(-float(i*i)/8.);c+=k*max(texture(s,u+d*float(i)).rgb-th,0.);w+=k;}o=vec4(c/w,1.);}';
const LAST='in vec2 u;out vec4 o;uniform sampler2D s,b1,b2,b3;uniform float foot;void main(){vec3 c=texture(s,u).rgb+texture(b1,u).rgb*.42+texture(b2,u).rgb*.36+texture(b3,u).rgb*.34;c=c*(1.+c*.12)/(1.+c*.72);c=pow(c,vec3(.93))*mix(1.,smoothstep(0.,.14,u.y),foot);o=vec4(c,clamp(max(c.r,max(c.g,c.b)),0.,1.));}';
let g=null,canvas,points,soft,last_,blank,frame=null,blur=[],size={w:1280,h:720},ready=false,run=false,still=false,scale=1,share=1,skip=0,cost=0,frames=0,t=9,then=0,asked=0,turn=0;
const built=new Map(),Z=5.4;
// x, y: where the middle stands, in parts of the window; s: how many parts of its height one measure takes.
let goal={x:.3,y:.7,s:.14,tilt:.3,open:1,dim:1,amp:0,rect:[0,0,0,0],show:[]},now={...goal},lean=[0,0],aim=[0,0];const gone={};
const make=(v,f)=>{const p=g.createProgram();for(const [k,s] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const o=g.createShader(k);g.shaderSource(o,'#version 300 es\nprecision highp float;precision highp int;\n'+s);g.compileShader(o);g.attachShader(p,o);}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p)||'link');const at={};return {p,u:n=>at[n]??=g.getUniformLocation(p,n)};};
const plate=(w,h)=>{const x=g.createTexture();g.bindTexture(g.TEXTURE_2D,x);g.texImage2D(g.TEXTURE_2D,0,g.R11F_G11F_B10F,w,h,0,g.RGB,g.HALF_FLOAT,null);for(const [k,v] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);const b=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,b);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,x,0);return {x,b,w,h};};
const drop=p=>{if(p){g.deleteTexture(p.x);g.deleteFramebuffer(p.b);}};
/** A thing is made when it is first needed. Its points are mixed, so that any part of them is a thinner whole. */
function model(name){
  let m=built.get(name);if(m)return m;V=[];PARTS=[];part=6;MODELS[name]();const n=V.length/8,data=new Float32Array(V.length);
  const order=new Uint32Array(n);for(let i=0;i<n;i++)order[i]=i;for(let i=n-1;i>0;i--){const j=Math.random()*(i+1)|0,x=order[i];order[i]=order[j];order[j]=x;}
  for(let i=0;i<n;i++)for(let k=0;k<8;k++)data[i*8+k]=V[order[i]*8+k];V=[];
  const vao=g.createVertexArray();g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);for(const [i,c,o] of [[0,3,0],[1,4,12],[2,1,28]]){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,c,g.FLOAT,false,32,o);}
  const parts=new Float32Array(24);PARTS.flat().forEach((v,i)=>{parts[i]=v;});m={vao,n,parts};built.set(name,m);return m;
}
function fit(){
  const w=Math.max(64,Math.round(size.w*scale)),h=Math.max(64,Math.round(size.h*scale));if(frame&&frame.w===w&&frame.h===h)return;canvas.width=w;canvas.height=h;
  drop(frame);blur.flat().forEach(drop);frame=plate(w,h);blur=[3,9,27].map(k=>[0,1].map(()=>plate(Math.max(2,w/k|0),Math.max(2,h/k|0))));
}
function start(){
  try{
    g=canvas.getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:true,powerPreference:'low-power'});if(!g||!g.getExtension('EXT_color_buffer_float'))throw Error('no');
    points=make(POINTS,DOT);soft=make(FULL,SOFT);last_=make(FULL,LAST);blank=g.createVertexArray();canvas.addEventListener('webglcontextlost',()=>{run=false;self.postMessage({failed:true});});
    ready=true;for(const n of goal.show)gone[n]=0;now={...goal};
    // How strong the graphics are is measured once before the first picture is shown.
    const c=time();if(c>14)share=.75;if(c>26){share=.55;scale=.8;}paint();self.postMessage({ready:true,cost:c});then=performance.now();go();
  }catch(error){self.postMessage({failed:true,why:String(error.message)});}
}
const pixel=new Uint8Array(4);function time(){paint();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);const a=performance.now();paint();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);return performance.now()-a;}
function step(dt){
  const k=still?1:1-Math.exp(-dt*3.8);for(const n of ['x','y','s','tilt','open','dim'])now[n]+=(goal[n]-now[n])*k;now.amp+=(goal.amp-now.amp)*(still?1:1-Math.exp(-dt*14));now.rect=goal.rect;
  for(const n of new Set([...goal.show,...Object.keys(gone)])){const w=goal.show.includes(n)?0:1;gone[n]??=still?w:1;gone[n]+=(w-gone[n])*(still?1:1-Math.exp(-dt*(w?6:3.4)));if(w&&gone[n]>.985)delete gone[n];}
  lean[0]+=(aim[0]-lean[0])*(1-Math.exp(-dt*3));lean[1]+=(aim[1]-lean[1])*(1-Math.exp(-dt*3));
}
function paint(){
  fit();const {w:W,h:H}=frame,px=H/900,e=now.tilt-lean[1]*.12,a=lean[0]*.22,cam=[Z*Math.sin(a)*Math.cos(e),Z*Math.sin(e),Z*Math.cos(a)*Math.cos(e)];
  g.bindFramebuffer(g.FRAMEBUFFER,frame.b);g.viewport(0,0,W,H);g.clearColor(0,0,0,1);g.clear(g.COLOR_BUFFER_BIT);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);g.useProgram(points.p);const u=points.u;
  g.uniform3f(u('cam'),...cam);g.uniform2f(u('res'),W,H);g.uniform2f(u('off'),now.x*2-1,1-now.y*2);g.uniform1f(u('F'),now.s*2*Z);g.uniform1f(u('Z'),Z);g.uniform1f(u('t'),t);g.uniform1f(u('px'),px);g.uniform1f(u('open'),now.open+(still?0:.02*Math.sin(t*.5)));g.uniform4f(u('rect'),now.rect[0]*2-1,1-now.rect[3]*2,now.rect[2]*2-1,1-now.rect[1]*2);
  const small=Math.min(1,Math.max(.3,now.s*7.4))*share;
  for(const n of Object.keys(gone)){if(gone[n]>.985)continue;const m=model(n),flat=n==='beam'||n==='cells',part_=flat?share:small;g.bindVertexArray(m.vao);g.uniform2fv(u('pt'),m.parts);g.uniform1f(u('gone'),gone[n]);g.uniform1f(u('amp'),n==='reactor'?now.amp:0);g.uniform1f(u('dim'),now.dim);g.uniform1f(u('g'),(flat?1.05/share:1.05*Math.min(2,(now.s*7.4)**.9/part_))*Math.min(1,(px*1.05)**2));g.drawArrays(g.POINTS,0,Math.floor(m.n*part_));}
  g.disable(g.BLEND);g.bindVertexArray(blank);g.useProgram(soft.p);let from=frame;g.activeTexture(g.TEXTURE0);
  blur.forEach((b,i)=>{for(let k=0;k<2;k++){g.bindFramebuffer(g.FRAMEBUFFER,b[k].b);g.viewport(0,0,b[k].w,b[k].h);g.bindTexture(g.TEXTURE_2D,(k?b[0]:from).x);g.uniform2f(soft.u('d'),k?0:1/b[0].w,k?1/b[0].h:0);g.uniform1f(soft.u('th'),!i&&!k?.32:0);g.drawArrays(g.TRIANGLES,0,3);}from=b[1];});
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,W,H);g.useProgram(last_.p);g.uniform1f(last_.u('foot'),goal.show.includes('beam')?1:0);[frame,blur[0][1],blur[1][1],blur[2][1]].forEach((x,i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,x.x);g.uniform1i(last_.u(['s','b1','b2','b3'][i]),i);});g.drawArrays(g.TRIANGLES,0,3);g.activeTexture(g.TEXTURE0);
}
function loop(){
  asked=0;if(!run||still||!ready)return;asked=requestAnimationFrame(loop);
  // A slower machine draws every second or third picture, so the page itself always goes first.
  if(++turn%(skip+1))return;const at=performance.now(),dt=Math.min(.1,(at-then)/1000);then=at;t+=dt;step(dt);
  if(++frames%90===0){cost=time();skip=cost>18?2:cost>8?1:0;if(cost>13&&share>.65)share*=.85;else if(cost>13&&scale>.7)scale*=.88;self.postMessage({cost,share,scale,skip});}else paint();
}
function go(){if(!ready)return;if(still){step(1);paint();}else if(run&&!asked){then=performance.now();asked=requestAnimationFrame(loop);}}
self.onmessage=({data:d})=>{
  if(d.size)size=d.size;if('still' in d)still=d.still;if('run' in d)run=d.run;if(d.goal){const cut=d.cut;goal={...goal,...d.goal};if(cut)for(const n of ['x','y','s','tilt','open','dim'])now[n]=goal[n];}if('amp' in d)goal.amp=d.amp;if(d.aim)aim=d.aim;
  if(d.canvas){canvas=d.canvas;start();}else go();
};
