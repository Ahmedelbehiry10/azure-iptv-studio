// The Stargate theme's scene. The temple was drawn beforehand from one place for every section, each light by itself;
// here the lights are put together again while the app runs, so the fire moves, the ring turns, and the water in the gate
// carries the person's own film and colours the stone with it. It works away from the page's own thread.
const ROOT='/assets/gate/',TAU=6.28318531,TILE=TAU/39;
const FULL=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const SCENE=`#version 300 es
precision highp float;precision highp sampler3D;out vec4 o;
uniform sampler2D day,fire,gate,gems,mask,ring,shut,flame,grain,pic0,pic1,burst;uniform sampler3D lut;
uniform vec4 sc;uniform vec4 rs;uniform float shutS,burstS,hasShut,burstOn;
uniform vec2 res,off,span,lean;uniform float flip,t,spin,speed,on,show,swap,marks,eGate,eDay,eFire,bloom,ev,grow,voice,wild,twist;uniform vec3 gateC;uniform vec2 hits;uniform vec3 as;
uniform mat3 ringI,waterI,gemI;uniform vec4 fires[2];uniform float lock[9];uniform float flash[9];uniform float still;
vec3 dec(sampler2D s,vec2 u,float k){return pow(texture(s,u).rgb,vec3(2.2))*k;}
vec2 on2(mat3 m,vec2 u){vec3 q=m*vec3(u,1);return q.xy/q.z;}
float S(float a,float b,float x){return smoothstep(a,b,x);}
// ---- the ring, unrolled: four lights over each other, then the same four without their detail
vec3 strip(float a,float v,float row,float k){return pow(textureLod(ring,vec2(a/6.2831853,(row*64.+clamp(v,.01,.99)*64.)/320.),0.).rgb,vec3(2.2))*k;}
vec3 soft(float a,float row,float k){return pow(textureLod(ring,vec2(a/6.2831853,(256.+row*16.+8.)/320.),0.).rgb,vec3(2.2))*k;}
vec3 turned(float a,float v,float row,float k){
  float b=a-spin;vec3 c=vec3(0);float w=clamp(abs(speed)*.02,0.,.16);
  if(w<.002)c=strip(b,v,row,k);else{for(int i=0;i<6;i++)c+=strip(b+w*(float(i)/5.-.5),v,row,k);c/=6.;}
  return row>2.5?c:c*clamp(soft(a,row,k)/max(soft(b,row,k),vec3(.0004)),vec3(.15),vec3(6.));}
// ---- the water. Its slope comes from one tile of noise read several times.
vec3 slope(vec2 p,float r){
  float e=r*r;vec3 a=texture(grain,p*.055+vec2(t*.0065,-t*.004)).xyz,b=texture(grain,p*.11+vec2(-t*.011,t*.008)).xyz,c=texture(grain,p*.31+vec2(t*.021,t*.017)).xyz;
  vec2 g=a.xy*(.20+.34*e+wild*.5)+b.xy*(.10+.26*e+wild*.6)+c.xy*(.035+.12*e+wild*.4);
  float d=length(p-vec2(.35,-.25));g+=normalize(p-vec2(.35,-.25)+1e-4)*.10*cos(d*7.5-t*3.2)*exp(-d*.55);
  float l=length(p);vec2 n=p/max(l,1e-3);
  for(int i=0;i<2;i++){float h=i==0?hits.x:hits.y;if(h<0.||h>2.6)continue;float q=(l-h*3.4)/.34;g+=n*-1.5*exp(-h*1.7)*exp(-q*q)*sin(q*2.6+.6);}
  g+=n*voice*(.55*sin(l*10.-t*9.)+.3*sin(l*17.-t*14.))*S(0.,.5,l);
  return vec3(g,a.z*.6+b.z*.5);}
vec3 film(sampler2D s,vec2 u,float ratio){
  // A wide picture fills the height of the gate; a poster fills its width and keeps the faces.
  vec2 q=ratio>1.?vec2(.5+u.x*.5*1.02/ratio,.5-u.y*.5*1.02):vec2(.5+u.x*.5*1.02,.42*(1./ratio-1.)*ratio+(.5-u.y*.5*1.02)*ratio);
  return pow(texture(s,clamp(q,.002,.998)).rgb,vec3(2.2));}
vec3 water(vec2 p){
  float r=length(p)/2.52,e=r*r;vec3 g=slope(p,r);vec2 u=p/2.52;float tw=twist*(1.-S(0.,1.,r))*3.;u=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*u;u+=g.xy*(.034+.045*e+wild*.2);u.x*=flip;
  vec3 raw=mix(vec3(.010,.075,.16),vec3(.16,.52,.80),S(-.55,.75,g.z*1.5+texture(grain,p*.09-t*.012).z*.7));
  float ed=texture(grain,p*.2+t*.02).z*.12,sw=S(0.,.30,swap*1.45-r-ed);
  vec3 pic=mix(film(pic0,u,as.x),film(pic1,u,as.y),sw);
  vec3 c=mix(raw,pic,S(0.,.5,show*1.6-r-ed));
  c=mix(c,c*vec3(.42,.78,1.),.26);c=mix(c,vec3(.010,.075,.125),S(.70,1.,r)*.88);
  // where the change of film runs outward the water glows
  float edge=exp(-pow((swap*1.45-r-.12)/.10,2.))*step(.002,swap)*step(swap,.998);c+=vec3(.10,.42,.75)*edge*.9;
  // light gathered in threads
  float k=1.-abs(texture(grain,p*.13+vec2(t*.010,t*.006)+g.xy*.012).z)*2.1,k2=1.-abs(texture(grain,p*.27+vec2(-t*.013,t*.009)).z)*2.1;
  float th=pow(max(k,0.),5.)*.9+pow(max(k2,0.),6.)*.4;c*=1.+th*(.04+1.0*e*r);c+=vec3(.14,.42,.70)*th*(.012+.62*e*e+wild*.35);
  // the fire and the hall on its skin
  vec3 n=normalize(vec3(-g.xy*.42,1.));float gl=pow(max(dot(n,normalize(vec3(-.42,.10,1.))),0.),90.)+pow(max(dot(n,normalize(vec3(.40,.05,1.))),0.),90.);c+=vec3(1.,.52,.20)*gl*.05*eFire;c+=vec3(.30,.60,.9)*pow(1.-n.z,1.5)*.9;
  c+=vec3(.10,.40,.75)*voice*exp(-r*2.)*.5;
  return c*.92;}
vec3 tone(vec3 c){c=clamp((log2(max(c*ev,1e-6))+10.)/15.,0.,1.);return texture(lut,c*(31./32.)+.5/32.).rgb;}
float rnd(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 f=gl_FragCoord.xy/res;f.y=1.-f.y;vec2 u=off+(f-.5)*span;if(flip<0.)u.x=1.-u.x;
  float z=texture(mask,u).b-.35;u+=lean*z*vec2(flip,1.);
  vec3 m=texture(mask,u).rgb;
  vec2 gp=on2(gemI,u);float ga=atan(gp.x,gp.y),gr=length(gp),w=6.2831853/9.;int k=int(mod(floor(ga/w+.5)+9.,9.));
  float fl=eFire*mix(1.+.13*(texture(grain,vec2(t*.13,.2)).z),1.+.13*(texture(grain,vec2(t*.13,.7)).z),S(.3,.7,u.x));
  vec3 D=dec(day,u,sc.x),F=dec(fire,u,sc.y),G=dec(gate,u,sc.z);
  vec3 c=D*eDay+F*fl;
  // a clamp that is not drawn in yet
  if(hasShut>.5&&gr>2.88&&gr<4.4){vec3 s=dec(shut,u,shutS);c=mix(s,c,lock[k]);}
  vec3 lit=gateC*eGate;
  if(m.r>.004){
    vec2 rp=on2(ringI,u);float a=atan(rp.x,rp.y),v=(length(rp)-2.655)/.33;
    vec3 q=turned(a,v,0.,rs.x)*eDay+turned(a,v,1.,rs.y)*fl+turned(a,v,2.,rs.z)*lit;q+=turned(a,v,3.,rs.w).r*vec3(.12,.55,1.)*marks;
    c=mix(c+G*lit,q,m.r);
  }else c+=G*lit;
  c+=dec(gems,u,sc.w)*(.05+1.5*lock[k]*(1.+.10*texture(grain,vec2(t*.08,float(k)*.11)).z)+flash[k]*4.);
  if(on>.5&&m.g>.004){vec2 p=on2(waterI,u);float in_=S(0.,.12,grow*1.12-length(p)/2.52);c=mix(c,water(p),m.g*in_);}
  // air lit by the gate
  {vec2 p=on2(waterI,u);float d=length(p)/2.52;c+=gateC*eGate*(.016*exp(-max(d-.9,0.)*2.2)+bloom*.5*exp(-d*.9));}
  for(int i=0;i<2;i++){
    vec4 b=fires[i];vec2 ax=b.xy-b.zw;float h=length(ax);vec2 q=vec2((u.x-mix(b.x,b.z,.5))/(h*1.283*.375),(b.y-u.y)/(h*1.283)+.083);if(q.x<-.5||q.x>.5||q.y<0.||q.y>1.)continue;
    float n=mod(t*24.+float(i)*21.,48.),n0=floor(n),n1=mod(n0+1.,48.);vec2 cell=vec2(q.x+.5,1.-q.y);if(i==1)cell.x=1.-cell.x;cell=clamp(cell,.01,.99);
    vec3 A=texture(flame,(vec2(mod(n0,8.),floor(n0/8.))+cell)/vec2(8.,6.)).rgb,B=texture(flame,(vec2(mod(n1,8.),floor(n1/8.))+cell)/vec2(8.,6.)).rgb;c+=pow(mix(A,B,fract(n)),vec3(2.2))*6.*eFire;}
  if(burstOn>0.){vec4 b=texture(burst,off+(vec2(flip<0.?1.-f.x:f.x,f.y)-.5)*span);b.a*=burstOn;c=c*(1.-b.a)+pow(b.rgb,vec3(2.2))*burstS*burstOn*smoothstep(0.,.12,b.a);}
  c=tone(c);c+=(rnd(gl_FragCoord.xy+fract(t)*61.)-.5)/200.;o=vec4(c,1);
}`;
// Drops thrown out of the gate, sparks over the fires and dust in the light.
const DROPS=`#version 300 es
precision highp float;uniform mat4 cam;uniform vec2 off,span,res;uniform float flip,t,u0,amount,px;uniform vec2 heat[2];uniform int kind;out vec3 v;out vec2 dir;
float h(float n){return fract(sin(n*127.1)*43758.5453);}
vec4 at(vec3 p){vec4 q=cam*vec4(p,1);return q;}
void main(){
  float i=float(gl_VertexID);vec3 p,q;float size=.012,br=1.;
  if(kind==0){
    float s=u0-h(i)*.37-.05,a=h(i+.3)*6.2832,r=.6+h(i+.5)*.9,vr=.4+h(i+.7)*2.9,vy=4.5+h(i+.9)*6.;float e=s;
    p=vec3((r+vr*s)*sin(a),-vy*s*(1.-.32*s),3.12+(r+vr*s)*cos(a)-3.6*s*s);e=s+.022;q=vec3((r+vr*e)*sin(a),-vy*e*(1.-.32*e),3.12+(r+vr*e)*cos(a)-3.6*e*e);
    size=(.006+.012*h(i+.2))*(mod(i,11.)<1.?1.9:1.);br=step(0.,s)*(1.-smoothstep(1.,1.5,s))*step(-.4,p.z)*step(h(i+.61),amount);v=vec3(.42,.78,1.)*.9;
  }else if(kind==1){
    float f=mod(i,2.),life=1.6+h(i)*1.8,s=mod(t+h(i+.4)*9.,life),k=s/life;p=vec3((f<1.?-4.75:4.75)+(h(i+floor((t+h(i+.4)*9.)/life))-.5)*.5+sin(s*3.+i)*.16*k,-2.1+(h(i+.8)-.5)*.4,1.9+s*.78);q=p+vec3(sin(s*5.+i)*.012,0.,.03);
    size=.0075;br=(1.-k)*(1.-k)*(.5+.5*h(i+floor(t*9.)));v=vec3(1.,.34,.07)*2.6;
  }else{
    p=vec3(-8.+16.*fract(h(i)+t*.004*(h(i+.2)-.3)),-7.+9.*h(i+.5),.3+6.*fract(h(i+.7)+t*.006*(h(i+.9)-.2)));q=p;size=.006;br=.10+.22*h(i+.1)*(.6+.4*sin(t*.7+i));v=vec3(1.,.74,.45)*.35;
  }
  vec4 a=at(p),b=at(q);vec2 A=a.xy/a.w,B=b.xy/b.w;if(a.w<.5||br<=0.){gl_Position=vec4(9);gl_PointSize=0.;return;}
  A=vec2(A.x,A.y);vec2 c=(vec2(flip<0.?1.-A.x:A.x,A.y)-off)/span,d=(vec2(flip<0.?1.-B.x:B.x,B.y)-off)/span-c;d*=res;float l=length(d),w=max(1.1,size/a.w*px);
  gl_PointSize=min(90.,w*2.+l+1.);dir=vec2(l,w)/gl_PointSize;v*=br;gl_Position=vec4(c.x*2.,-c.y*2.,0,1);
  // the way it moves, carried with the light
  vec2 n=l>.01?d/l:vec2(0,1);v=v;dir=vec2(atan(n.y,n.x),w/gl_PointSize);
}`;
const DROP=`#version 300 es
precision highp float;in vec3 v;in vec2 dir;out vec4 o;void main(){vec2 p=gl_PointCoord-.5;float c=cos(dir.x),s=sin(dir.x);p=vec2(c*p.x+s*p.y,-s*p.x+c*p.y);float a=(1.-smoothstep(dir.y*.35,dir.y,abs(p.y)))*(1.-smoothstep(.32,.5,abs(p.x)));vec3 k=v*a;o=vec4(k/(k+.55),0);}`;
let g,canvas,size={w:1600,h:900},still=false,run=true,ready=false,scale=1,skip=1,turn=0,frames=0,t=0,then=0,asked=0;
let scene,drops,blank,place=null,next=null,want='',flip=1,lean=[0,0],aim=[0,0],voice=0,voiceTo=0;const places=new Map();
const base={};let film=[null,null],ratio=[1.6,1.6],colour=[[.18,.55,1],[.18,.55,1]],waiting=null,known=false;
const s={spin:0,from:0,to:0,spinAt:-9,on:0,show:0,showAt:1e9,swapAt:-9,hit:[-1,-1],splash:-9,splashAmount:1,openAt:-9,dialAt:-9,dial:.27,locks:9,flash:Array(9).fill(-9),zoom:0,bloom:0,trip:-9,closed:false,wild:0};
const ORDER=[1,2,3,6,7,8,4,5,0],ss=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x);};
function program(vs,fs){const p=g.createProgram();for(const [k,x] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){const h=g.createShader(k);g.shaderSource(h,x);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(h));g.attachShader(p,h);}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(p));const u=new Map();return {p,u:n=>{if(!u.has(n))u.set(n,g.getUniformLocation(p,n));return u.get(n);}};}
function texture(bitmap,{repeat=false,into=null}={}){const x=into||g.createTexture();g.activeTexture(g.TEXTURE15);g.bindTexture(g.TEXTURE_2D,x);g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,bitmap);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,repeat?g.REPEAT:g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);return x;}
async function picture(url){const r=await fetch(ROOT+url);if(!r.ok)throw new Error(url);return createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});}
const invert=([a,b,c,d,e,f,g_,h,i])=>{const A=e*i-f*h,B=c*h-b*i,C=b*f-c*e,D=f*g_-d*i,E=a*i-c*g_,F=c*d-a*f,G=d*h-e*g_,H=b*g_-a*h,I=a*e-b*d;return [A,D,G,B,E,H,C,F,I];};
async function load(name){
  if(places.has(name))return places.get(name);
  const job=(async()=>{
    const info=await (await fetch(ROOT+name+'/info.json')).json(),names=['day','fire','gate','gems','mask','ring',...(info.scale.shut?['shut']:[])];
    const maps=await Promise.all(names.map(n=>picture(name+'/'+n+'.webp'))),x={};names.forEach((n,i)=>{x[n]=texture(maps[i],{repeat:n==='ring'});maps[i].close();});
    return {name,info,x,ringI:invert(info.ring),waterI:invert(info.water),gemI:invert(info.gems)};
  })();
  places.set(name,job);job.catch(()=>places.delete(name));const made=await job;
  // Only the places used last stay in the memory of the graphics.
  if(places.size>3)for(const [k,v] of places){if(places.size<=3)break;if(k===name||k===want||k===place?.name)continue;places.delete(k);v.then(q=>Object.values(q.x).forEach(i=>g.deleteTexture(i))).catch(()=>{});}
  return made;
}
// One tile of soft noise: its slope in two directions, and its height.
function noise(){
  const n=256,h=new Float32Array(n*n);let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(const [cells,amp] of [[4,1],[8,.52],[16,.25],[32,.11]]){const v=Array.from({length:cells*cells},()=>rnd()*TAU),q=x=>x*x*x*(x*(x*6-15)+10),d=(i,j,x,y)=>{const a=v[(j%cells)*cells+i%cells];return Math.cos(a)*x+Math.sin(a)*y;};
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const X=x/n*cells,Y=y/n*cells,i=X|0,j=Y|0,a=X-i,b=Y-j,u=q(a),w=q(b),k=d(i,j,a,b)*(1-u)+d(i+1,j,a-1,b)*u,l=d(i,j+1,a,b-1)*(1-u)+d(i+1,j+1,a-1,b-1)*u;h[y*n+x]+=(k*(1-w)+l*w)*amp*1.5;}}
  const o=new Float32Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,e=(a,b)=>h[((b+n)%n)*n+(a+n)%n];o[i]=(e(x+1,y)-e(x-1,y))*n/14;o[i+1]=(e(x,y+1)-e(x,y-1))*n/14;o[i+2]=e(x,y);}
  const x=g.createTexture();g.activeTexture(g.TEXTURE15);g.bindTexture(g.TEXTURE_2D,x);g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,n,n,0,g.RGBA,g.FLOAT,o);for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.LINEAR);return x;
}
async function table(){
  const bmp=await picture('lut.png'),c=new OffscreenCanvas(1024,32),d=c.getContext('2d',{willReadFrequently:true});d.drawImage(bmp,0,0);const a=d.getImageData(0,0,1024,32).data,o=new Uint8Array(32*32*32*4);
  for(let b=0;b<32;b++)for(let y=0;y<32;y++)for(let r=0;r<32;r++){const i=(y*1024+b*32+r)*4,k=(b*1024+y*32+r)*4;o[k]=a[i];o[k+1]=a[i+1];o[k+2]=a[i+2];o[k+3]=255;}
  const x=g.createTexture();g.activeTexture(g.TEXTURE15);g.bindTexture(g.TEXTURE_3D,x);g.pixelStorei(g.UNPACK_ALIGNMENT,1);g.texImage3D(g.TEXTURE_3D,0,g.RGBA8,32,32,32,0,g.RGBA,g.UNSIGNED_BYTE,o);for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_3D,k,g.LINEAR);for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T,g.TEXTURE_WRAP_R])g.texParameteri(g.TEXTURE_3D,k,g.CLAMP_TO_EDGE);return x;
}
// ---- the wave that leaves the gate when it opens: pictures drawn beforehand, unpacked only while they are shown
const wave={name:'',list:[],n:0,x:null,shown:-1};
function prepare(p){if(!p.info.burst||wave.name===p.name)return;wave.list.forEach(b=>b?.close());wave.name=p.name;wave.n=p.info.burst;wave.list=[];wave.shown=-1;for(let i=0;i<wave.n;i++)picture(p.name+'/b'+String(i).padStart(2,'0')+'.webp').then(b=>{if(wave.name===p.name)wave.list[i]=b;else b.close();}).catch(()=>{});}
function free(){wave.list.forEach(b=>b?.close());wave.name='';wave.list=[];wave.shown=-1;}
const now_=()=>t;
/** Dials the gate: lock after lock, then the wave. */
function dial(step=.27,first=.3){if(still){settle();return;}s.locks=0;s.on=0;s.show=0;s.dial=step;s.dialAt=t+first;s.openAt=t+first+step*9+.42*Math.min(1,step/.2);s.showAt=s.openAt+1.2;s.closed=false;s.turns=0;s.from=s.to=s.spin;}
function settle(){s.locks=9;s.on=1;s.openAt=-9;s.dialAt=-9;s.show=known?1:0;s.showAt=-9;s.closed=false;s.hit=[-1,-1];s.swapAt=-9;if(waiting)take(1);}
function shut(){s.closed=true;s.on=0;s.locks=0;s.openAt=-9;s.dialAt=-9;s.showAt=1e9;}
function spinBy(tiles,ms){s.from=s.spin;s.to=Math.round(s.spin/TILE+tiles)*TILE;s.spinAt=t;s.spinFor=ms;}
/** Puts the picture that waits into the gate; the old one gives way from the middle. */
function take(cut){
  const w=waiting;waiting=null;if(!w)return;
  if(s.swapAt>0&&t-s.swapAt<1.2||known===false||cut){}
  film.reverse();ratio.reverse();colour.reverse();film[1]=texture(w.bitmap,{into:film[1]});ratio[1]=w.bitmap.width/w.bitmap.height;colour[1]=w.colour;w.bitmap.close();
  if(!known||cut||still){known=true;s.swapAt=-9;if(s.on&&s.openAt<t-1){s.show=still||cut?1:0;s.showAt=t;}return;}
  s.swapAt=t;s.hit[1]=s.hit[0];s.hit[0]=t;s.splash=t;s.splashAmount=.16;spinBy((frames%2?1:-1)*13,1);ORDER.forEach((k,i)=>{s.flash[k]=t+i*.07;});
}
const go_=(a,b,x)=>a.map((v,i)=>v+(b[i]-v)*x);
function resize(){const w=Math.max(2,Math.round(size.w*scale)),h=Math.max(2,Math.round(size.h*scale));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}}
function step(dt){
  lean=go_(lean,aim,1-Math.exp(-dt*2.6));voice+=(voiceTo-voice)*(1-Math.exp(-dt*12));
  const u=t-s.openAt;
  if(s.dialAt>0){
    const n=Math.min(9,Math.floor((t-s.dialAt)/s.dial+1e-4));while(s.locks<n){const k=ORDER[s.locks++];s.flash[k]=t;if(s.locks<9)spinBy((s.locks%2?-1:1)*(5+s.locks%3*2),s.dial*.9);}
    if(t>=s.dialAt&&!s.turns){s.turns=1;spinBy(7,s.dial*.9);}
    if(t>=s.openAt&&!s.on){s.on=1;s.dialAt=-9;s.splash=t;s.splashAmount=1;s.hit=[t+1.02,-9];}
  }
  if(s.on&&known&&t>s.showAt)s.show=Math.min(1,s.show+dt/1.1);else if(!s.on)s.show=0;else if(!known&&s.show>0)s.show=Math.max(0,s.show-dt/.8);
  if(waiting&&!known)take();
  if(waiting&&s.on&&u>2.3&&(s.swapAt<0||t-s.swapAt>.95)&&s.trip<0)take();
  const before=s.spin;if(t-s.spinAt<=s.spinFor+.1)s.spin=s.from+(s.to-s.from)*ss(0,1,(t-s.spinAt)/s.spinFor);s.speed=dt?(s.spin-before)/dt:0;
  // the way through the gate to another place
  if(s.trip>=0){s.trip+=dt;const half=.42;if(s.trip<half||!next){s.zoom=ss(0,half,s.trip);s.bloom=ss(half*.45,half,s.trip)*2.4;if(s.trip>half&&!next)s.trip=half;}
    else{if(place!==next){place=next;arrive();}const q=(s.trip-half)/.75;s.zoom=0;s.back=1-ss(0,1,q);s.bloom=(1-ss(0,1,q))*2.4;if(q>=1){s.trip=-1;s.bloom=0;s.back=0;}}}
}
let mode='open';
function arrive(){
  prepareIf();if(mode==='shut')shut();else if(mode==='dial'){dial(.13,.05);}else if(mode==='first'){dial();}else if(s.closed||!s.on){settle();}
  s.hit=[t,-9];if(mode==='open'){s.splash=t;s.splashAmount=.3;}
}
const prepareIf=()=>{if(mode==='dial'||mode==='first')prepare(place);};
function paint(){
  if(!place)return;resize();const W=canvas.width,H=canvas.height,p=place,i=p.info,S_=i.scale,u=t-s.openAt,q=scene;
  // The drawing covers the window; what matters in it is kept in sight.
  const A=16/9,a=W/H;let sx=1,sy=1;if(a>A)sy=A/a;else sx=a/A;const w=i.water,gc=[w[2],w[5]],gx=flip<0?1-gc[0]:gc[0];
  const zoom=1/(1+(s.zoom||0)*2.6+(s.back||0)*.22),push=u>0?ss(0,.3,u)*(1-ss(.36,1.1,u)):0,quake=still?0:.0022*push+.0009*Math.max(0,...s.flash.map(f=>t>=f?Math.exp(-(t-f)*9):0))*(s.on?.3:1);
  let ox=Math.min(1-sx/2,Math.max(sx/2,a>A?.5:gx+(.5-gx)*(1-(1-sx)*.6))),oy=sy/2+(1-sy)*.45;const k=1-zoom;ox+=(gx-ox)*k;oy+=(gc[1]-oy)*k;sx*=zoom*.985;sy*=zoom*.985;ox+=quake*Math.sin(t*71);oy+=quake*Math.sin(t*83+1);
  const swap=s.swapAt>0?Math.min(1,ss(0,.95,t-s.swapAt)+.0):1,on=s.on?1:0,sh=s.show;
  const tint=go_(colour[0],colour[1],swap),gateC=go_([.18,.55,1],tint,sh*.62);
  const lamp=on?1.6*ss(0,.12,u)*(1+4.2*push+(1-ss(.9,2.2,u)))*(1+.7*(s.swapAt>0?Math.exp(-(t-s.swapAt)*3):0)+(still?0:.035*Math.sin(t*1.7)+.02*Math.sin(t*4.1))+voice*.7):0;
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,W,H);g.disable(g.BLEND);g.useProgram(q.p);g.bindVertexArray(blank);
  const bind=(n,x,unit,kind=g.TEXTURE_2D)=>{g.activeTexture(g.TEXTURE0+unit);g.bindTexture(kind,x);g.uniform1i(q.u(n),unit);};
  ['day','fire','gate','gems','mask','ring'].forEach((n,j)=>bind(n,p.x[n],j));bind('shut',p.x.shut||p.x.gems,6);bind('flame',base.flame,7);bind('grain',base.grain,8);bind('pic0',film[0]||base.none,9);bind('pic1',film[1]||base.none,10);bind('lut',base.lut,12,g.TEXTURE_3D);
  let wv=0;if(on&&wave.name===p.name&&u<wave.n/24&&!still){const f=Math.min(wave.n-1,Math.floor(u*24));if(f!==wave.shown&&wave.list[f]){wave.x=texture(wave.list[f],{into:wave.x});wave.shown=f;}if(wave.shown>=0)wv=1-ss(.72,wave.n/24,u);}else if(wave.name&&s.on&&u>4&&mode!=='dial')free();
  bind('burst',wave.x||base.none,11);
  const f1=(n,v)=>g.uniform1f(q.u(n),v);g.uniform4f(q.u('sc'),S_.day,S_.fire,S_.gate,S_.gems);g.uniform4f(q.u('rs'),S_.rday,S_.rfire,S_.rgate,S_.rmarks);f1('shutS',S_.shut||1);f1('hasShut',S_.shut?1:0);f1('burstS',S_.burst||1);f1('burstOn',wv);
  g.uniform2f(q.u('res'),W,H);g.uniform2f(q.u('off'),ox,oy);g.uniform2f(q.u('span'),sx,sy);g.uniform2f(q.u('lean'),lean[0]*.030,lean[1]*.018);f1('flip',flip);f1('t',t);
  f1('spin',s.spin);f1('speed',still?0:s.speed||0);f1('on',on);f1('show',sh);f1('swap',swap);f1('twist',s.swapAt>0&&swap<1?Math.sin(swap*3.1416)*.35:0);f1('grow',still?1:ss(0,wv?.10:.5,u));f1('wild',on?Math.max(0,1-ss(.7,2.4,u)):0);
  f1('voice',voice*(on?1:0));f1('bloom',s.bloom||0);f1('ev',i.ev||1);f1('eDay',i.day||1);f1('eFire',(1-.45*push)*(i.fire||1));f1('eGate',lamp);g.uniform3f(q.u('gateC'),...gateC);
  const fl=s.flash.map(x=>t>=x?Math.exp(-(t-x)*6):0),mk=Math.max(...fl);f1('marks',(on?.34*ss(0,.3,u):0)+1.5*mk*(s.locks<9||s.swapAt>0&&t-s.swapAt<1.6?1:0)+(s.swapAt>0?.9*(1-ss(.8,1.2,t-s.swapAt)):0)+voice*.8);
  g.uniform1fv(q.u('lock[0]'),ORDER.map((_,k)=>{const n=ORDER.indexOf(k);return n<s.locks?(t>=s.flash[k]?Math.min(1,(t-s.flash[k])*14+.2):1):0;}));g.uniform1fv(q.u('flash[0]'),fl);
  g.uniform2f(q.u('hits'),...s.hit.map(h=>h>0&&t>=h&&!still?t-h:-1));g.uniform3f(q.u('as'),ratio[0],ratio[1],0);f1('still',still?1:0);
  g.uniformMatrix3fv(q.u('ringI'),false,p.ringI);g.uniformMatrix3fv(q.u('waterI'),false,p.waterI);g.uniformMatrix3fv(q.u('gemI'),false,p.gemI);g.uniform4fv(q.u('fires[0]'),i.fires.flatMap(b=>b.slice(0,4)));
  g.drawArrays(g.TRIANGLES,0,3);if(still)return;
  g.useProgram(drops.p);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_COLOR);const d=drops;g.uniformMatrix4fv(d.u('cam'),false,i.cam);g.uniform2f(d.u('off'),ox,oy);g.uniform2f(d.u('span'),sx,sy);g.uniform2f(d.u('res'),W,H);g.uniform1f(d.u('flip'),flip);g.uniform1f(d.u('t'),t);g.uniform1f(d.u('px'),i.px*W/sx);
  const splash=t-s.splash;if(s.splash>0&&splash<1.95&&on){g.uniform1i(d.u('kind'),0);g.uniform1f(d.u('u0'),splash);g.uniform1f(d.u('amount'),s.splashAmount);g.drawArrays(g.POINTS,0,1100);}
  g.uniform1i(d.u('kind'),1);g.drawArrays(g.POINTS,0,56);g.uniform1i(d.u('kind'),2);g.drawArrays(g.POINTS,0,110);g.disable(g.BLEND);
}
const pixel=new Uint8Array(4);function time(){paint();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);const a=performance.now();paint();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);return performance.now()-a;}
/** Something is happening in the gate, so every picture counts; otherwise half of them are enough for water and fire. */
const busy=()=>s.dialAt>0||t-s.openAt<3||t-s.swapAt<1.4||s.trip>=0||voice>.05;
function loop(){
  asked=0;if(!run||still||!ready)return;asked=requestAnimationFrame(loop);const n=busy()?Math.max(0,skip-1):skip;if(++turn%(n+1))return;
  const at=performance.now(),dt=Math.min(.1,(at-then)/1000);then=at;t+=dt;step(dt);frames++;
  if(frames%90===0&&!busy()){const cost=time();skip=cost>15?2:1;if(cost>12&&scale>.55)scale*=.86;self.postMessage({cost,share:scale,skip});}else paint();
}
function go(){if(!ready||!place)return;if(still){t+=2;s.trip=-1;s.bloom=s.zoom=s.back=0;if(next&&next!==place)place=next;mode==='shut'?shut():settle();paint();}else if(run&&!asked){then=performance.now();asked=requestAnimationFrame(loop);}}
async function visit(name,how,first){
  if(name===want&&how===mode)return;const same=name===want;want=name;mode=how;if(same){arrive();return go();}
  next=null;if(place&&!first&&!still&&!s.closed&&s.on&&s.openAt<t-1)s.trip=Math.max(0,s.trip);else if(place)s.trip=.42;
  try{const p=await load(name);if(want!==name)return;next=p;if(!place){place=p;t=Math.max(t,20);arrive();const c=time();if(c>14)scale=.8;if(c>26)scale=.6;skip=c>15?2:1;if(mode==='first')dial();self.postMessage({ready:true,cost:c,share:scale,skip});}go();}
  catch(error){if(!place)self.postMessage({failed:true,why:String(error.message)});}
}
async function start(){
  try{
    g=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});if(!g)throw new Error('no webgl2');canvas.addEventListener('webglcontextlost',()=>{run=false;self.postMessage({failed:true});});
    scene=program(FULL,SCENE);drops=program(DROPS,DROP);blank=g.createVertexArray();base.grain=noise();const none=new OffscreenCanvas(2,2);none.getContext('2d').fillRect(0,0,2,2);base.none=texture(none);
    const [lut,flame]=await Promise.all([table(),picture('flame.webp')]);base.lut=lut;base.flame=texture(flame);flame.close();ready=true;const f=first;first=null;if(f)await visit(f.place,f.mode,true);
  }catch(error){self.postMessage({failed:true,why:String(error.message)});}
}
let first=null;
self.onmessage=({data:d})=>{
  if(d.size)size=d.size;if('still' in d)still=d.still;if('run' in d)run=d.run;if(d.aim)aim=d.aim;if('amp' in d)voiceTo=d.amp;if('flip' in d)flip=d.flip;
  if(d.film===null){waiting?.bitmap.close();waiting=null;known=false;}
  if(d.film){waiting?.bitmap.close();waiting=d.film;if(still&&ready)take(1);}
  if(d.canvas){canvas=d.canvas;first=d.goal;start();return;}
  if(d.goal){if(!ready)first=d.goal;else visit(d.goal.place,d.goal.mode);}go();
};
