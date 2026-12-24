import {EYE,FOV,FLOOR,stand,seat} from './shared/jarvis-seats.js';
// JARVIS. He is the one who runs the screen: a mind of light in the dark that hears, thinks and speaks, and whose threads
// bring the films, set them in order, hold one up, and take them away again.
let g,canvas,size={w:1,h:1},ready=false,run=true,still=false,flip=1,share=1,place='home',aim=[0,0],eye=[0,0],t=0,last=0,raf=0,frames=0;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,k)=>a+(b-a)*k,TAU=Math.PI*2,HIST=48,ITEMS=20;
let seed=7;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647;},R=(a,b)=>a+(b-a)*rnd();
// --- shaders
const HEAD=`#version 300 es
precision highp float;precision highp int;
uniform vec2 uRes,uEye;uniform float uT,uMir,uFoc,uPx;
const float FL=${FLOOR.toFixed(3)},EYE=${EYE.toFixed(2)},F=${(1/Math.tan(FOV/2)).toFixed(5)};
vec4 view(vec3 p){if(uMir>.5)p.y=2.*FL-p.y;float d=EYE-p.z;p.xy-=uEye*vec2(1.,uMir>.5?-1.:1.)*(1.-d/EYE);return vec4(p.x*F*uRes.y/uRes.x,p.y*F,d*.98-.1,d);}
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
`;
const LINE=`
// a stroke between two points: soft at its edges, and wider and fainter the further it stands from the lens's focus
out float vS,vA,vW;out vec3 vC;
void stroke(vec3 a,vec3 b,vec2 q,float w,float lit,vec3 c){
  vec4 A=view(a),B=view(b);vec2 h=uRes*.5,sa=A.xy/A.w*h,sb=B.xy/B.w*h,d=sb-sa;float L=length(d);d=L>1e-3?d/L:vec2(1,0);vec2 n=vec2(-d.y,d.x);
  float dep=mix(A.w,B.w,q.x),blur=abs(dep-uFoc)*uFoc/dep*uPx*2.1,W=w*uPx*uFoc/dep,half_=(W+blur)*.5+1.;
  vec2 s=mix(sa,sb,q.x)+d*(q.x*2.-1.)*half_+n*q.y*half_;vS=q.y*half_;vW=max(W,.8);vA=lit*min(1.,W)*vW/(vW+blur);vW+=blur;vC=c;
  float z=mix(A.z/A.w,B.z/B.w,q.x);gl_Position=vec4(s/h,0.,1.);if(A.w<.3||B.w<.3||lit<.002)gl_Position=vec4(9,9,9,1);
}`;
const MIND_V=HEAD+LINE+`
layout(location=0) in vec2 q;layout(location=1) in vec3 a;layout(location=2) in vec3 b;layout(location=3) in vec4 m;/* layer, along the path, seed, width */layout(location=4) in float bright;
uniform mat3 uR[8];uniform float uBand[10],uH[${HIST}],uRad,uListen,uThink,uSpeak,uBorn,uReach;uniform vec3 uP;
float hist(float s){s=clamp(s,0.,${(HIST-1.01).toFixed(2)});int i=int(s);return mix(uH[i],uH[i+1],fract(s));}
vec3 hot;float glow;
vec3 place(vec3 p,int L){
  float r=length(p);vec3 d=p/max(r,1e-4);
  if(L<2){int k=int(clamp((d.y*.5+.5)*10.,0.,9.));float s=sin(uBand[k]),c=cos(uBand[k]);d.xz=mat2(c,s,-s,c)*d.xz;}
  d=uR[L]*d;
  float ang=acos(clamp(d.z,-1.,1.)),v=hist(ang*11.),out_=hist((1.-r)*18.);
  // The voice runs over him from the side that faces the person; hearing runs the other way, inwards.
  float hear=hist((3.14-ang)*9.);
  float fold=sin(d.x*5.+uT*.9)*sin(d.y*4.-uT*.7)*sin(d.z*4.+uT*.5);
  r*=1.+fold*(.028+.05*uThink)+uSpeak*v*(.17*smoothstep(.2,1.,r))*(.6+.4*sin(d.y*13.+d.x*9.+uT*3.))-uListen*(.10-hear*.20);
  r*=1.-.10*uThink*(.5+.5*sin(uT*2.6+float(L)*1.7));
  glow=uSpeak*mix(out_,v,step(.6,r))*1.5+uListen*hear*1.1;
  float e=1.-smoothstep(0.,1.,uBorn*1.9-h1(m.z*3.1+float(L))*.9);vec3 far=normalize(vec3(h1(m.z)-.5,h1(m.z+7.)-.5,h1(m.z+3.)-.5))*(2.4+h1(m.z+1.)*2.);
  return uP+mix(d*r,far,e*e)*uRad;
}
void main(){
  int L=int(m.x);vec3 A=place(a,L);float ga=glow;vec3 B=place(b,L);float gl=mix(ga,glow,q.x);
  vec3 mid=(A+B)*.5-uP;float front=mid.z/uRad;
  float run=fract(m.y*.5-uT*(.10+.16*h1(m.z+2.))*(1.+uThink*4.)+h1(m.z));float pulse=pow(smoothstep(.80,1.,run),3.);
  float shade=L==5?1.:mix(.10,1.,smoothstep(-.7,.8,front));
  float flick=mix(1.,.35+1.3*step(.45,h1(floor(uT*9.+m.z*31.)+m.z)),uThink*.6);
  float lit=bright*shade*flick*(.34+pulse*2.6+gl*1.0)*smoothstep(0.,.35,uBorn)*(uMir>.5?.8:1.);
  vec3 gold=mix(vec3(1.,.31,.045),vec3(1.,.53,.15),clamp(bright*.55+pulse*.7+gl*.5,0.,1.)),ice=mix(vec3(.10,.50,1.),vec3(.62,.88,1.),clamp(bright*.5+pulse+gl*.6,0.,1.));
  stroke(A,B,q,m.w,lit,mix(gold,ice,clamp(uListen*.92+(L==3?.55:0.),0.,1.)));
}`;
const LINE_F=HEAD+`in float vS,vA,vW;in vec3 vC;out vec4 o;void main(){float k=clamp(vW*.5+.5-abs(vS),0.,1.);k*=smoothstep(vW*.5+.8,0.,abs(vS))*.6+.4;o=vec4(vC*vA*k,0.);}`;
// the threads he works with
const THREAD_V=HEAD+LINE+`
layout(location=0) in vec2 q;layout(location=1) in vec4 f;/* strand, from, to, seed */
uniform vec3 uA,uB,uCa,uCb;uniform float uGrip,uLoad,uIce;
vec3 at(float u){float v=1.-u;vec3 p=uA*v*v*v+uCa*3.*v*v*u+uCb*3.*v*u*u+uB*u*u*u;float w=sin(u*3.14159);float an=f.w*6.283+u*(4.+f.w*5.)-uT*1.7,r=(.016+.05*h1(f.x+3.))*w;return p+vec3(cos(an),sin(an),sin(an+1.))*r+vec3(0,sin(u*9.-uT*3.+f.w*9.),0)*.010*w;}
void main(){
  float reach=clamp(uGrip*1.35-.35*h1(f.x+9.),0.,1.);float a=min(f.y,reach),b=min(f.z,reach);
  float u=mix(a,b,q.x),head=exp(-(reach-u)*16.)*step(uGrip,.985),pulse=pow(smoothstep(.72,1.,fract(u*1.2-uT*(1.+f.w*.5)+f.w*5.)),2.);
  float lit=(a>=b?0.:1.)*(.16+pulse*(.5+uLoad*2.)+head*4.)*(.45+.55*h1(f.x+1.))*smoothstep(0.,.08,uGrip);
  stroke(at(a),at(b),q,1.15,lit,mix(mix(vec3(1.,.42,.09),vec3(1.,.78,.46),pulse+head),vec3(.35,.75,1.),uIce));
}`;
// his work, all through the air: graphs, readings and models that he draws, turns and lets go; belts round him; traces on the floor
const AIR_V=HEAD+LINE+`
layout(location=0) in vec2 q;layout(location=1) in vec3 a;layout(location=2) in vec3 b;layout(location=3) in vec4 m;/* item, order, seed, width */layout(location=4) in vec2 k;/* light, how it moves */
uniform vec4 uI[${ITEMS}],uK[${ITEMS}];uniform float uH[${HIST}],uIce,uThink,uRad,uMix,uBelt;uniform vec3 uP;
float hist(float s){s=clamp(s,0.,${(HIST-1.01).toFixed(2)});int i=int(s);return mix(uH[i],uH[i+1],fract(s));}
vec3 go(vec3 p,vec4 I,vec4 K,int way){
  if(way==1)p.y+=(hist((p.x+.5)*34.)*(.6+.4*sin(p.x*70.-uT*8.))*.34+.05*sin(p.x*21.+uT*2.2)+.025*sin(p.x*47.-uT*3.7))*sign(p.z);
  else if(way==2){float col=floor((p.x+.5)*24.);p.y=-.24+(p.y+.24)*(.10+.42*(.5+.5*sin(col*1.7+uT*1.9))*(.5+.5*sin(col*.63-uT*1.3))+hist(abs(col-12.)*1.6)*1.1);}
  else if(way==3){float y=fract((p.y+.5)-uT*(.05+.18*uThink)*(1.+I.w));p.y=y-.5;}
  else if(way==4||way==7){float s=(way==7?-1.:1.)*uT*(.35+uThink*1.6)+K.w*6.;p.xz=mat2(cos(s),sin(s),-sin(s),cos(s))*p.xz;}
  else if(way==5||way==8){float s=(way==8?-1.6:1.)*uT*(.5+uThink*2.4)+K.w*6.;p.xy=mat2(cos(s),sin(s),-sin(s),cos(s))*p.xy;}
  if(way==1)p.z=0.;
  float d=1.-smoothstep(0.,1.,K.y);p+=d*d*.5*(vec3(h1(m.z),h1(m.z+5.),h1(m.z+11.))-.5)*1.6;
  float c=cos(K.x),s=sin(K.x);p*=I.w;p.xz=mat2(c,-s,s,c)*p.xz;return I.xyz+p;
}
void main(){
  int way=int(k.y);vec3 A,B;float lit,w=m.w;vec3 warm=vec3(1.,.44,.10),cold=vec3(.22,.62,1.);float cool=uIce*.9;
  if(way>=9){// belts (9) and floor (10), both about him
    float s=way==9?uT*(.05+.07*h1(m.z))*(h1(m.z+1.)<.5?-1.:1.)*(1.+uThink*5.):0.;mat2 R=mat2(cos(s),sin(s),-sin(s),cos(s));A=a;B=b;A.xz=R*A.xz;B.xz=R*B.xz;
    float dist=mix(length(a.xz),length(b.xz),q.x),v=hist(dist*7.);
    if(way==9){A.y+=v*.05*sin(m.y*40.+uT*4.);B.y+=v*.05*sin(m.y*40.+uT*4.);A=uP+A;B=uP+B;lit=k.x*(.35+v*1.6)*uBelt;float z=(A.z-uP.z);lit*=mix(.35,1.,smoothstep(-2.5,.6,z))*smoothstep(1.9,.9,z);}
    else{A=vec3(uP.x,FL,uP.z)+A;B=vec3(uP.x,FL,uP.z)+B;float pulse=pow(smoothstep(.86,1.,fract(dist*.22-uT*(.22+uThink*.5)+h1(m.z))),2.);lit=k.x*(.07+pulse*1.5+v*1.1)*mix(1.,.45,smoothstep(1.4,3.2,(A.z+B.z)*.5))*uBelt*exp(-dist*.22);}
  }else{int i=int(m.x);vec4 I=uI[i],K=uK[i];A=go(a,I,K,way);B=go(b,I,K,way);float t=K.y*1.25;float on=smoothstep(m.y-.02,m.y+.01,t),tip=exp(-abs(t-m.y)*14.)*step(.01,K.y)*step(K.y,.97);
    if(way==3){float y=mix(a.y,b.y,.5);float f=fract(y+.5-uT*(.05+.18*uThink)*(1.+I.w));on*=smoothstep(0.,.12,f)*smoothstep(1.,.86,f);w*=1.;}
    lit=k.x*on*(K.z)*(.75+.25*sin(uT*2.+m.z*9.))+tip*1.6*K.z;cool=mix(cool,1.,step(.5,fract(K.w*7.3))*.8);}
  stroke(A,B,q,w,lit*uMix,mix(warm,cold,cool));
}`;
// the light inside him
const CORE_V=HEAD+`layout(location=0) in vec2 q;uniform vec3 uP;uniform float uRad;out vec2 vQ;void main(){vec2 c=vec2(q.x*2.-1.,q.y);vQ=c;vec4 p=view(uP);gl_Position=vec4(p.xy+c*uRad*vec2(F*uRes.y/uRes.x,F),0.,p.w);}`;
const CORE_F=HEAD+`in vec2 vQ;out vec4 o;uniform float uAmp,uListen,uThink,uBorn;
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float n=dot(i,vec3(1,57,113));return mix(mix(mix(h1(n),h1(n+1.),f.x),mix(h1(n+57.),h1(n+58.),f.x),f.y),mix(mix(h1(n+113.),h1(n+114.),f.x),mix(h1(n+170.),h1(n+171.),f.x),f.y),f.z);}
void main(){float r=length(vQ);if(r>1.)discard;vec2 u=vQ/(.62+.2*uAmp);float R=length(u),l=0.,d=0.;
  if(R<1.){float z=sqrt(1.-R*R);for(int i=0;i<7;i++){float s=mix(z,-z,(float(i)+.5)/7.);vec3 p=vec3(u,s)*3.2;p.xz=mat2(cos(uT*.5),sin(uT*.5),-sin(uT*.5),cos(uT*.5))*p.xz;p+=vec3(0,uT*.25,0);float a=n3(p+n3(p*1.7+uT*.4)*1.8),w=1.-length(vec3(u,s));l+=pow(max(0.,1.-abs(a-.5)*7.),2.)*w*w;d+=w*w*a;}}
  float core=exp(-r*r*(210.-90.*uAmp))*(1.5+uAmp*3.2+uThink*.8),halo=exp(-r*5.)*.06*(1.+uAmp*2.);halo*=smoothstep(1.,.6,r);
  vec3 c=mix(vec3(1.,.42,.10),vec3(.16,.55,1.),uListen);o=vec4((c*(l*.16*(1.+uAmp*1.8)+d*.020+halo)+mix(vec3(1.,.80,.52),vec3(.7,.9,1.),uListen)*core)*uBorn*uBorn,0.);}`;
// a film on its sheet of glass
const PANE_V=HEAD+`layout(location=0) in vec2 q;uniform vec3 uC;uniform vec2 uS;uniform float uYaw,uPit,uRol,uBend,uPad;out vec2 vP;out vec3 vN,vX;
void main(){vec2 h=uS*.5+uPad;vec2 p=vec2((q.x*2.-1.)*h.x,q.y*h.y);vP=p;float cr=cos(uRol),sr=sin(uRol);p=mat2(cr,sr,-sr,cr)*p;float k=uBend;vec3 l=vec3(sin(p.x*k)/k,p.y,(1.-cos(p.x*k))/k),n=vec3(-sin(p.x*k),0.,cos(p.x*k));
  float cy=cos(uYaw),sy=sin(uYaw),cp=cos(uPit),sp=sin(uPit);mat3 Y=mat3(cy,0,-sy,0,1,0,sy,0,cy),X=mat3(1,0,0,0,cp,sp,0,-sp,cp);mat3 M=Y*X;vN=M*n;vX=uC+M*l;gl_Position=view(vX);gl_Position.z=0.;}`;
const PANE_F=HEAD+`in vec2 vP;in vec3 vN,vX;out vec4 o;uniform sampler2D uI;uniform vec2 uS;uniform float uMake,uDim,uGlow,uHold,uFold;uniform vec3 uJ,uJc;
float box(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
float edge(float d,float w,float a){return clamp((w-abs(d))/a+.5,0.,1.);}
void main(){
  vec2 b=uS*.5;float r=.022*uS.y,a=fwidth(vP.x)+fwidth(vP.y);a=max(a*.6,1e-5);float d=box(vP,b,r),in_=clamp(.5-d/a,0.,1.);
  vec3 n=normalize(vN),e=normalize(vec3(0,uMir>.5?2.*FL:0.,EYE)-vX);float fr=pow(1.-clamp(abs(dot(n,e)),0.,1.),4.);
  // first its outline runs round, then a line of light goes down it and leaves the picture behind
  float round_=fract(atan(vP.x/b.x,vP.y/b.y)/6.28318*2.),trace=clamp(uMake*3.2,0.,1.);float drawn=step(round_,trace),tip=exp(-abs(round_-trace)*26.)*step(uMake,.33);
  float y=.5-vP.y/uS.y,scan=clamp((uMake-.26)/.6,0.,1.)*1.15-.05,have=smoothstep(scan+.004,scan-.004,y),fresh=exp(-max(0.,scan-y)*9.)*have*step(uMake,.999);
  vec2 uv=clamp(vP/uS+.5,0.,1.);uv.y=1.-uv.y;vec3 im=pow(texture(uI,uv).rgb,vec3(2.2));float L=dot(im,vec3(.25,.6,.15));
  vec2 cell=vP/uS.y*90.;float grid=max(smoothstep(.9,1.,fract(cell.x)),smoothstep(.9,1.,fract(cell.y)));vec3 ho=uJc*(L*2.2+.06+grid*.5);
  vec3 pic=mix(im*1.08,ho,fresh*.85)*have;
  float sl=exp(-abs(y-scan)*uS.y/.006)+exp(-abs(y-scan)*uS.y/.05)*.18;sl*=step(uMake,.96)*step(.27,uMake);
  // what the glass gives back: two long lamps above, and him
  vec3 f=reflect(-e,n);float lamp=smoothstep(.05,.0,abs(f.x*.9+f.y*.35-.42))*.05+smoothstep(.02,.0,abs(f.x*.9+f.y*.35-.55))*.05;vec3 j=uJ-vX;float jl=length(j);float him=pow(max(0.,dot(f,j/jl)),26.)*.55+.05/(1.+jl*jl*1.4)*max(0.,.4+.6*dot(n,j/jl));
  vec3 glass=vec3(.004,.006,.009)+uJc*him*(.35+fr*2.)+vec3(.75,.88,1.)*lamp*(1.+fr*8.);
  float rim=edge(d+.004*uS.y,.0016*uS.y+a*.35,a),inner=edge(d+.0125*uS.y,.0006*uS.y+a*.2,a)*.25;
  vec2 k=b-abs(vP);float corner=step(max(k.x,k.y),.13*uS.y)*edge(box(vP,b+.030*uS.y,r*1.5),.0028*uS.y+a*.3,a);
  float gp=exp(-max(d,0.)/.05)*step(0.,d)*.10;
  vec3 c=(pic*mix(1.,.16,uDim)+glass*have+glass*(1.-have)*.6*drawn)*in_;
  c+=mix(uJc,vec3(.75,.9,1.),.35)*(rim*drawn*(.5+uGlow*1.6)*mix(1.,.3,uDim)+tip*edge(d,.012,.012)*3.+inner*drawn*in_)+uJc*sl*in_*3.2+uJc*corner*uHold*1.7+uJc*gp*(uGlow+uHold*.4)*drawn;
  float al=in_*mix(.55*drawn,1.,have);float gone=1.-uFold;o=vec4(c*gone,al*gone);
}`;
const FULL_V=`#version 300 es
precision highp float;layout(location=0) in vec2 q;out vec2 uv;void main(){uv=vec2(q.x,q.y*.5+.5);gl_Position=vec4(q.x*2.-1.,q.y,0,1);}`;
// the dark that he stands in: a polished floor that gives everything back, and a wall that only just takes his light
const ROOM_F=HEAD+`in vec2 uv;out vec4 o;uniform sampler2D uM;uniform vec3 uJ,uJc;uniform float uAmp,uBorn;
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float n=dot(i,vec2(1,57));return mix(mix(h1(n),h1(n+1.),f.x),mix(h1(n+57.),h1(n+58.),f.x),f.y);}
void main(){vec2 s=uv*2.-1.;vec3 d=normalize(vec3(s.x*uRes.x/uRes.y/F,s.y/F,-1.));vec3 c;float pw=(.8+uAmp*1.4)*uBorn;
  float tf=(FL)/min(d.y,-1e-4),tw=(-6.5-EYE)/d.z;
  if(d.y<0.&&tf<tw){vec3 p=vec3(0,0,EYE)+d*tf;vec3 j=uJ-p;float q2=dot(j,j),wear=n2(p.xz*1.6)*.5+n2(p.xz*5.3)*.3+n2(p.xz*23.)*.2,fr=.05+.95*pow(1.-clamp(-d.y,0.,1.),5.);
    float seam=min(abs(fract(p.x/1.6+.5)-.5)*1.6,abs(fract(p.z/1.6)-.5)*1.6);seam=smoothstep(.004+tf*.0010,.001,seam);
    vec2 wob=(vec2(n2(p.xz*9.),n2(p.xz*9.+40.))-.5)*.006;vec3 m=vec3(0);float lod=1.1+wear*2.2;float j0=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));for(int i=0;i<10;i++){float a=(float(i)+j0)*2.4,k=sqrt((float(i)+.5)/10.);m+=textureLod(uM,uv+wob+vec2(cos(a)*.006,sin(a)*.021)*k*(.7+wear),lod*.8).rgb*.4;}
    c=(.010+.010*wear)*vec3(.55,.75,1.)*(.5+.5*exp(-tf*.12))*.5+uJc*pw*.055*(.4+wear)/q2*j.y/sqrt(q2)*1.2+m*.25*(fr*1.8+.13)*(1.1-.6*wear);c*=1.-seam*.6;c=mix(vec3(.0028,.0045,.008),c,exp(-max(0.,tf-4.)*.42));}
  else{vec3 p=vec3(0,0,EYE)+d*tw,j=uJ-p;float q2=dot(j,j);float rib=smoothstep(.02,.0,abs(fract(p.x/1.15)-.5)*1.15)*.5;c=vec3(.0035,.0055,.0095)*(1.+.8*smoothstep(4.,-2.,p.y))+uJc*pw*.16/q2*(1.-rib);c=mix(vec3(.0028,.0045,.008),c,smoothstep(-1.0,1.6,p.y));}
  o=vec4(c,1);}`;
const DOWN_F=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uI;uniform vec2 uD;uniform float uFirst;void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){vec2 k=vec2(i&1,i>>1)*2.-1.;vec3 s=texture(uI,uv+k*uD).rgb;if(uFirst>.5){float l=max(s.r,max(s.g,s.b));s*=clamp((l-.85)/.9,0.,1.);s=min(s,vec3(7.));}c+=s*.25;}o=vec4(c,1);}`;
const UP_F=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uI;uniform vec2 uD;uniform float uK;void main(){vec3 c=texture(uI,uv).rgb*.25;for(int i=0;i<4;i++){float a=float(i)*1.5708;c+=texture(uI,uv+vec2(cos(a),sin(a))*uD*1.6).rgb*.125+texture(uI,uv+vec2(cos(a+.785),sin(a+.785))*uD*1.9).rgb*.0625;}o=vec4(c*uK,1);}`;
const LAST_F=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uI,uB;uniform float uT,uDive;uniform vec2 uRes;void main(){vec3 c=texture(uI,uv).rgb+texture(uB,uv).rgb*.42;vec2 v=uv-.5;c*=1.-dot(v,v)*.45*(1.-uDive);float m=max(c.r,max(c.g,c.b)),x=max(m-.72,0.),n0=min(m,.72)+.28*(1.-exp(-x/.42));c*=n0/max(m,1e-4);c=mix(c,vec3(n0),smoothstep(.9,5.,m)*.75);c=pow(c,vec3(1./2.2));float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));o=vec4(c+(n-.5)/255.,1);}`;
const P={};function program(name,v,f){const p=g.createProgram();for(const [k,s] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const x=g.createShader(k);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS))throw Error(name+' '+g.getShaderInfoLog(x));g.attachShader(p,x);}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(name+' '+g.getProgramInfoLog(p));const u={};for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){const n=g.getActiveUniform(p,i).name;u[n.replace('[0]','')]=g.getUniformLocation(p,n);}P[name]={p,u};}
// --- what he is made of: strokes, in layers that turn on their own
function mind(){
  const out=[],put=(a,b,L,along,id,w,br)=>out.push(...a,...b,L,along,id,w,br),sph=(la,lo,r)=>[Math.cos(la)*Math.sin(lo)*r,Math.sin(la)*r,Math.cos(la)*Math.cos(lo)*r];let id=1;
  // two shells of traces that run along and turn square corners, as on a circuit
  for(const [L,n,r0,r1,step] of [[0,520,.94,1.0,.055],[1,330,.70,.80,.075]])for(let i=0;i<n;i++,id++){
    let la=Math.round(Math.asin(R(-.97,.97))/step)*step,lo=Math.round(R(0,TAU)/step)*step,r=R(r0,r1),u=0,br=rnd()<.13?1.5:R(.22,.75),w=br>1?2.1:R(.8,1.5);const mass=Math.sin(lo*2.+la*3.1+L*2)*Math.cos(la*3.7-lo)+.55*Math.sin(lo*5.-la*4.3);if(mass<R(-.55,.45)){i-=rnd()<.8?1:0;continue;}const legs=2+Math.floor(rnd()*5);let across=rnd()<.7;
    for(let k=0;k<legs;k++){const m=(1+Math.floor(rnd()*(across?7:3)))*(rnd()<.5?-1:1);for(let j=0;j<Math.abs(m);j++){const la2=across?la:clamp(la+Math.sign(m)*step,-1.45,1.45),lo2=across?lo+Math.sign(m)*step/Math.max(.3,Math.cos(la)):lo;put(sph(la,lo,r),sph(la2,lo2,r),L,u,id,w,br);u+=.06;la=la2;lo=lo2;}across=!across;if(rnd()<.2){const r2=clamp(r+R(-.07,.07),r0-.05,r1+.05);put(sph(la,lo,r),sph(la,lo,r2),L,u,id,w,br);r=r2;}}
    put(sph(la,lo,r),sph(la+.002,lo,r),L,u,id,4.2,br*1.5);
  }
  // belts: broken arcs, some thick, some ticked
  for(let k=0;k<20;k++,id++){const L=2+k%3,la=R(-.75,.75),r=[.88,.62,.50][k%3]*R(.96,1.05),from=R(0,TAU),len=R(.7,3.3),n=Math.ceil(len/.045),kind=rnd(),thick=kind<.34?R(4,7):kind<.7?1.2:1.6;for(let i=0;i<n;i++){const a=from+i*len/n,b=a+len/n*(kind<.34?.62:kind<.7?1.02:.2);if(kind<.34&&i%9==8)continue;if(kind>=.7){const e=i%5==0?.05:.022;put(sph(la,a,r),sph(la,a,r+e),L,i*.02,id,1.4,.7);}else put(sph(la,a,r),sph(la,b,r),L,i*.02,id,thick,kind<.34?.42:.85);}}
  for(let k=0;k<9;k++,id++){const L=6+k%2,la=R(-.5,.5),r=R(1.10,1.30),from=R(0,TAU),len=R(.5,1.7),n=Math.ceil(len/.03),w=k%3?1.3:R(5,8);for(let i=0;i<n;i++){const a=from+i*len/n,b=a+len/n*(k%3?1.02:.55);if(!(k%3)&&i%14>10)continue;put(sph(la,a,r),sph(la,b,r),L,i*.02,id,w,k%3?.7:.30);if(k%3==1&&i%3==0)put(sph(la,a,r),sph(la+.035,a,r),L,i*.02,id,1.2,.5);}}
  // fibres from the middle out to the shells
  for(let i=0;i<460;i++,id++){let la=Math.asin(R(-1,1)),lo=R(0,TAU),r=R(.08,.16);const end=R(.36,.72),n=7,br=R(.10,.42);for(let j=0;j<n;j++){const la2=la+R(-.13,.13),lo2=lo+R(-.16,.16),r2=r+(end-r)/(n-j);put(sph(la,lo,r),sph(la2,lo2,r2),5,1-r,id,R(.8,1.2),br);la=la2;lo=lo2;r=r2;}if(rnd()<.35)put(sph(la,lo,r),sph(la+.003,lo,r),5,1-r,id,3.4,.9);}
  // splinters that stand off the shell
  for(let i=0;i<240;i++,id++){const la=Math.asin(R(-1,1)),lo=R(0,TAU),r=R(1.04,1.16),l=R(.02,.09);put(sph(la,lo,r),rnd()<.6?sph(la,lo+l/Math.max(.3,Math.cos(la)),r):sph(la,lo,r+l),6,0,id,R(.8,1.8),R(.15,.6));}
  return new Float32Array(out);
}
// the models and the readings, each about one unit wide
function works(){
  const out=[];let sd=1,it=0;const put=(a,b,o,w,l,way)=>out.push(...a,...b,it,o,sd,w,l,way);
  const line=(pts,way,w=1.2,l=.6,o0=0,o1=1)=>{sd++;const n=pts.length-1;for(let i=0;i<n;i++)put(pts[i],pts[i+1],o0+(o1-o0)*i/n,w,l,way);};
  const ring=(c,r0,ax,way,w,l,o0=0,o1=1,from=0,len=TAU,n=40)=>{const p=[];for(let i=0;i<=n;i++){const a=from+len*i/n,u=Math.cos(a)*r0,v=Math.sin(a)*r0;p.push(ax==='z'?[c[0]+u,c[1]+v,c[2]]:ax==='x'?[c[0],c[1]+u,c[2]+v]:[c[0]+u,c[1],c[2]+v]);}line(p,way,w,l,o0,o1);};
  const box=(c,s,way,w,l,o0,o1)=>{const [x,y,z]=c,[a,b,d]=s.map(v=>v/2),P=(i,j,k)=>[x+i*a,y+j*b,z+k*d];for(const k of [-1,1])line([P(-1,-1,k),P(1,-1,k),P(1,1,k),P(-1,1,k),P(-1,-1,k)],way,w,l,o0,o1);for(const i of [-1,1])for(const j of [-1,1])line([P(i,j,-1),P(i,j,1)],way,w,l,o0,o1);};
  const frame=(w,h)=>{const k=.06;for(const x of [-1,1])for(const y of [-1,1])line([[x*(w/2-k),y*h/2,0],[x*w/2,y*h/2,0],[x*w/2,y*(h/2-k),0]],0,1.6,.8,0,.15);};
  const kinds={
    wave(){frame(1.1,.62);for(const z of [1,-1]){const p=[];for(let i=0;i<=80;i++)p.push([-.5+i/80,0,z]);line(p,1,1.3,z>0?.95:.45,.1,.9);}for(let i=0;i<=20;i++)line([[-.5+i/20,-.27,0],[-.5+i/20,-.27+(i%5?.015:.035),0]],0,1,.5,i/20,i/20);line([[-.5,-.27,0],[.5,-.27,0]],0,1,.35,0,1);},
    bars(){frame(1.1,.66);for(let i=0;i<24;i++){sd++;const x=-.5+(i+.5)/24;for(let j=0;j<9;j++)put([x-.012,-.24+j*.06,0],[x+.012,-.24+j*.06,0],i/24,5.5,.42,2);}},
    code(){for(let i=0;i<34;i++){let x=-.4+Math.floor(rnd()*3)*.06;const y=-.5+i/34;sd++;while(x<.36&&rnd()<.86){const l=R(.02,.15);put([x,y,0],[x+l,y,0],R(0,.9),3.2,rnd()<.15?.95:.32,3);x+=l+.03;}}line([[-.47,-.5,0],[-.47,.5,0]],0,1,.4);},
    reel(){for(const z of [-.06,.06]){ring([0,0,z],.44,'z',4,1.7,.85,0,.7);ring([0,0,z],.40,'z',4,1,.4,.1,.8);ring([0,0,z],.07,'z',4,1.4,.8,.2,.6,0,TAU,16);for(let i=0;i<5;i++){const a=i*TAU/5;ring([Math.cos(a)*.245,Math.sin(a)*.245,z],.105,'z',4,1.2,.7,.2+i*.1,.5+i*.1,0,TAU,22);}}for(let i=0;i<28;i++){const a=i*TAU/28;line([[Math.cos(a)*.44,Math.sin(a)*.44,-.06],[Math.cos(a)*.44,Math.sin(a)*.44,.06]],4,1,.45,i/28,i/28);}for(let k=0;k<4;k++)ring([0,0,0],.36-k*.012,'z',4,.9,.22,.5,1);},
    camera(){box([0,-.1,0],[.52,.34,.22],7,1.4,.75,0,.5);box([0,-.1,0],[.48,.30,.23],7,.9,.25,.2,.6);for(const [x,q0] of [[-.36,.085],[-.31,.07],[-.27,.05]])ring([x,-.1,0],q0,'x',7,1.4,.8,.4,.8,0,TAU,24);for(const x of [-.14,.15]){for(const z of [-.03,.03])ring([x,.22,z],.145,'z',7,1.4,.8,.3,.9,0,TAU,30);ring([x,.22,0],.03,'z',7,1.2,.6,.6,.9,0,TAU,12);for(let i=0;i<6;i++){const a=i*TAU/6;line([[x+Math.cos(a)*.03,.22+Math.sin(a)*.03,0],[x+Math.cos(a)*.14,.22+Math.sin(a)*.14,0]],7,1,.4,.7,.9);}}for(let i=0;i<3;i++){const a=i*TAU/3+.4;line([[0,-.27,0],[Math.cos(a)*.24,-.58,Math.sin(a)*.24]],7,1.4,.6,.7,1);}},
    globe(){for(let i=-4;i<=4;i++){const a=i*.34;ring([0,Math.sin(a)*.42,0],Math.cos(a)*.42,'y',4,.9,.30,.1,.7);}for(let i=0;i<9;i++){const b=i*Math.PI/9,p=[];for(let j=0;j<=36;j++){const a=j*TAU/36;p.push([Math.cos(a)*Math.cos(b)*.42,Math.sin(a)*.42,Math.cos(a)*Math.sin(b)*.42]);}line(p,4,.9,.26,0,.8);}for(let i=0;i<22;i++){const P=()=>{const l=Math.asin(R(-.8,.8)),o=R(0,TAU);return [Math.cos(l)*Math.cos(o),Math.sin(l),Math.cos(l)*Math.sin(o)];},a=P(),b=P(),p=[];for(let j=0;j<=16;j++){const u=j/16,v=[0,1,2].map(n=>a[n]*(1-u)+b[n]*u),n=Math.hypot(...v)||1,h=.42*(1+.32*Math.sin(u*Math.PI));p.push(v.map(x=>x/n*h));}line(p,4,1.3,.75,.4+i*.02,.6+i*.018);}},
    blocks(){for(let i=0;i<5;i++)for(let j=0;j<5;j++){const h=R(.06,.52)*(1-.12*Math.hypot(i-2,j-2));box([-.36+i*.18,-.35+h/2,-.36+j*.18],[.11,h,.11],7,1,.42,(i+j)/12,(i+j)/12+.3);if(rnd()<.3)line([[-.36+i*.18,-.35+h,-.36+j*.18],[-.36+i*.18,-.25+h,-.36+j*.18]],7,2,1,.9,1);}for(let i=0;i<=5;i++){const x=-.45+i*.18;line([[x,-.35,-.45],[x,-.35,.45]],7,.8,.25);line([[-.45,-.35,x],[.45,-.35,x]],7,.8,.25);}},
    net(){const p=[...Array(26)].map(()=>[R(-.52,.52),R(-.32,.32),R(-.2,.2)]);p.forEach((a,i)=>{line([a,[a[0]+.004,a[1],a[2]]],7,5,.95,i/26,i/26);const near=p.map((b,j)=>[Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),j]).sort((x,y)=>x[0]-y[0]).slice(1,4);for(const [,j] of near)if(j>i||rnd()<.3)line([a,p[j]],7,1,.38,i/26,i/26);});},
    dial(){ring([0,0,0],.40,'z',5,3.6,.32,0,.5,.3,2.1,30);ring([0,0,0],.40,'z',5,1.2,.7,.2,.7,2.8,2.6,34);ring([0,0,0],.32,'z',8,1.2,.8,.2,.8,0,4.1,36);ring([0,0,0],.24,'z',5,5,.26,.4,.9,1,1.5,18);ring([0,0,0],.24,'z',8,1,.6,.4,.9,3,2.2,22);for(let i=0;i<48;i++){const a=i*TAU/48,l=i%6?.02:.045;line([[Math.cos(a)*.46,Math.sin(a)*.46,0],[Math.cos(a)*(.46+l),Math.sin(a)*(.46+l),0]],8,1.1,.55,i/48,i/48);}line([[-.06,0,0],[.06,0,0]],0,1.4,.8);line([[0,-.06,0],[0,.06,0]],0,1.4,.8);},
  };
  const names=['wave','reel','code','globe','bars','net','camera','dial','blocks','code','wave','dial','net','bars','code','dial'];names.forEach((n,i)=>{it=i;kinds[n]();});shapes=names;
  // belts of readings that lie round him like shelves, never whole
  it=0;for(let k=0;k<26;k++){sd++;const q0=R(1.35,4.3),y=R(-.75,1.25)*(q0>2?1:.6),from=R(0,TAU),len=R(.35,1.6),kind=k%4,n=Math.ceil(len*q0/(kind?.05:.11));for(let i=0;i<n;i++){const a=from+len*i/n,b=a+len/n*(kind===0?.6:kind===1?1.02:kind===2?.18:1.02),P=(x,h=0)=>[Math.sin(x)*q0,y+h,Math.cos(x)*q0];if(kind===2)put(P(a),P(a,i%6?.03:.075),i/n,1.2,.55,9);else put(P(a),P(b),i/n,kind===0?2.4:1.2,kind===0?.34:.55,9);}}
  // traces that run out from under him over the floor
  for(let k=0;k<64;k++){sd++;let a=k*TAU/64+R(-.03,.03),d=R(.35,.9);const end=R(2.4,7),P=()=>[Math.sin(a)*d,0,Math.cos(a)*d];while(d<end){const p=P();if(rnd()<.62)d+=R(.12,.5);else a+=R(.03,.12)*(rnd()<.5?-1:1)/Math.max(.6,d*.5);put(p,P(),0,1.4,.8,10);}const p=P();put(p,[p[0]+.004,0,p[2]],0,5,1.1,10);}
  return new Float32Array(out);
}
let shapes=[],vAir,nAir,blank;
let quad,vMind,nMind,vThread,nThread,T0,rt=[],bloom=[],mirror,sampler;
function vao(data,stride,attrs){const v=g.createVertexArray();g.bindVertexArray(v);g.bindBuffer(g.ARRAY_BUFFER,quad);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);if(data){g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);let o=0;attrs.forEach((n,i)=>{g.enableVertexAttribArray(i+1);g.vertexAttribPointer(i+1,n,g.FLOAT,false,stride*4,o*4);g.vertexAttribDivisor(i+1,1);o+=n;});}g.bindVertexArray(null);return v;}
let vQuad,vPane,nPane;
function target(w,h,mips){const tx=g.createTexture();g.bindTexture(g.TEXTURE_2D,tx);const l=mips?Math.floor(Math.log2(Math.max(w,h)))+1:1;g.texStorage2D(g.TEXTURE_2D,l,g.RGBA16F,w,h);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,mips?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tx,0);return {tx,f,w,h};}
let fitted='';function fit(){const w=Math.max(2,Math.round(size.w*share)),h=Math.max(2,Math.round(size.h*share));if(fitted===w+'x'+h)return;fitted=w+'x'+h;canvas.width=w;canvas.height=h;for(const x of [rt[0],mirror,...bloom])if(x){g.deleteTexture(x.tx);g.deleteFramebuffer(x.f);}rt=[target(w,h)];mirror=target(w>>1,h>>1,true);bloom=[];let a=w>>1,b=h>>1;for(let i=0;i<6;i++){bloom.push(target(Math.max(2,a),Math.max(2,b)));a>>=1;b>>=1;}}
function start(){
  try{
    g=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance',desynchronized:false});if(!g||!g.getExtension('EXT_color_buffer_float')&&!g.getExtension('EXT_color_buffer_half_float'))throw Error('no float targets');
    program('mind',MIND_V,LINE_F);program('thread',THREAD_V,LINE_F);program('air',AIR_V.replaceAll('${ITEMS}',ITEMS),LINE_F);program('core',CORE_V,CORE_F);program('pane',PANE_V,PANE_F);program('room',FULL_V,ROOM_F);program('down',FULL_V,DOWN_F);program('up',FULL_V,UP_F);program('last',FULL_V,LAST_F);
    quad=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,quad);g.bufferData(g.ARRAY_BUFFER,new Float32Array([0,-1,1,-1,0,1,1,1]),g.STATIC_DRAW);vQuad=vao();
    const m=mind();nMind=m.length/11;vMind=vao(m,11,[3,3,4,1]);const ar=works();nAir=ar.length/12;vAir=vao(ar,12,[3,3,4,2]);const th=[];for(let s=0;s<11;s++){const r=rnd();for(let i=0;i<28;i++)th.push(s,i/28,(i+1)/28,r);}nThread=th.length/4;vThread=vao(new Float32Array(th),4,[4]);
    const st=[];nPane=34;for(let i=0;i<nPane/2;i++)st.push(i/(nPane/2-1),-1,i/(nPane/2-1),1);vPane=g.createVertexArray();g.bindVertexArray(vPane);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array(st),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);g.bindVertexArray(null);
    blank=dark();canvas.addEventListener('webglcontextlost',()=>{ready=false;self.postMessage({failed:true,why:'context lost'});});ready=true;
  }catch(x){self.postMessage({failed:true,why:String(x.message||x)});return;}
  self.postMessage({ready:true});go();if(still)settle();
}
function texture(bitmap,mips=true){const x=g.createTexture();g.bindTexture(g.TEXTURE_2D,x);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,bitmap);g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);const a=g.getExtension('EXT_texture_filter_anisotropic');if(a)g.texParameterf(g.TEXTURE_2D,a.TEXTURE_MAX_ANISOTROPY_EXT,8);return x;}
// --- how he behaves
const spring=(o,k,to,dt,f=5.2,z=.86)=>{const v=k+'V';o[v]=(o[v]||0)+((to-o[k])*f*f-2*z*f*(o[v]||0))*dt;o[k]+=o[v]*dt;};
const J={x:0,y:.02,z:0,r:.98,listen:0,think:0,speak:0,born:0,amp:0,heat:0};let mood='rest',films=[],focus=-1,voice=0,heard=0,dive=0,diving=false,diver=null,touched='',busy_=0;const H=new Float32Array(HIST),band=new Float32Array(10),spin=[...Array(8)].map((_,i)=>({a:R(0,6),tilt:R(-.7,.7),lean:R(-.5,.5)})),bandV=[...Array(10)].map((_,i)=>(i%2?1:-1)*R(.6,1.5));
const shape=()=>size.w/size.h,F1=1/Math.tan(FOV/2),kept=()=>films.filter(f=>!f.leaving);
function aimOf(f){
  if(f.leaving)return {x:J.x,y:J.y,z:J.z,h:.02,yaw:f.yaw+1.2,rol:.6,dim:0};
  const all=kept(),i=all.indexOf(f),a=seat({place,n:all.length,i,focus,shape:shape(),flip,diving:diving&&(f===diver||all.length===1)});if(diving&&f!==diver)a.dim=1;
  if(!diving){a.y+=Math.sin(t*.6+i*1.7)*.016;if(f.id===touched&&focus<0&&place==='hall'){a.z+=.30;a.h*=1.05;}}a.rol=0;return a;
}
function step(dt){
  const w0=stand({place,films:kept().length,focus,shape:shape(),flip}),want=[w0.x,w0.y,w0.z,w0.r];eye[0]+=(aim[0]*.5-eye[0])*(1-Math.exp(-dt*3));eye[1]+=(-aim[1]*.22-eye[1])*(1-Math.exp(-dt*3));busy_=Math.max(0,busy_-dt);
  // His own voice: syllables of uneven strength. What he hears comes from the microphone.
  if(mood==='speak'){const s=t*5.3,i=Math.floor(s),h=x=>{const v=Math.sin(x*91.7)*4375.5;return v-Math.floor(v);};voice=(h(i)>.18?.35+.65*h(i+9):.05)*Math.sin((s-i)*Math.PI)**.7;}else voice=mood==='listen'?heard:0;
  spring(J,'x',want[0],dt,3.2,.8);spring(J,'y',want[1]+Math.sin(t*.7)*.025,dt,3.2,.8);spring(J,'z',want[2],dt,3.2,.8);spring(J,'r',want[3],dt,3.6,.75);
  for(const k of ['listen','think','speak'])J[k]+=((mood===k||k==='think'&&busy_>0?1:0)-J[k])*(1-Math.exp(-dt*7));J.born=Math.min(1,J.born+dt/1.9);J.amp+=(voice-J.amp)*(1-Math.exp(-dt*(voice>J.amp?34:13)));J.heat*=Math.exp(-dt*3);
  step.h=(step.h||0)+dt*42;while(step.h>=1){step.h--;H.copyWithin(1,0);H[0]=J.amp;}
  spin.forEach((s,i)=>{s.v=(s.v||0)+(((i%2?-1:1)*(.10+.05*i)*(1+J.think*13+J.speak*1.3+J.heat*5))-(s.v||0))*(1-Math.exp(-dt*2.6));s.a+=s.v*dt;});band.forEach((_,i)=>{const go=J.think*bandV[i]*2.1;band[i]+=go*dt;if(J.think<.5){const h=Math.round(band[i]/TAU)*TAU;band[i]+=(h-band[i])*(1-Math.exp(-dt*3.2*(1-J.think)));}});
  films.forEach((f,i)=>{f.age+=dt;const w=f.age-f.wait;if(f.leaving)f.left+=dt;const a=aimOf(f);
    f.grip+=((w>0&&(f.age-f.wait<1.5||f.held>0||f.leaving)?1:0)-f.grip)*(1-Math.exp(-dt*(w>0?7:9)));f.held=Math.max(0,(f.held||0)-dt);
    if(w>.30||f.leaving){f.make=Math.min(f.tx?1:.262,f.make+dt/1.05);const go=f.moveAt&&t<f.moveAt?0:1;if(go){for(const k of ['x','y','z','yaw','rol'])spring(f,k,a[k],dt,f.leaving?4.6:diving&&f===diver?7:4.3,diving?1:.80);spring(f,'h',a.h,dt,f.leaving?5:4.4,.92);f.h=Math.max(.01,f.h);}f.dim+=(a.dim-f.dim)*(1-Math.exp(-dt*5));}
    else if(!f.make){f.x=J.x+(a.x-J.x)*.42;f.y=J.y+(a.y-J.y)*.4+.12;f.z=J.z+.75;f.h=.36;f.yaw=a.yaw*2.2;f.rol=(i%2?-1:1)*.22;}
    f.glow=(f.glow||0)*Math.exp(-dt*2.4);const near=Math.hypot(f.x-J.x,f.y-J.y,f.z-J.z);f.fold=f.leaving?clamp(1-near/(J.r*.75)):0;
  });
  if(J.born>.5)tend(dt);
  films=films.filter(f=>{const gone=f.leaving&&(f.fold>.96||f.left>1.7||f.make<=0);if(gone){if(f.tx)g.deleteTexture(f.tx);J.heat=Math.min(1.2,J.heat+.5);}return !gone;});
  if(diving)dive=Math.min(1,dive+dt/1.1);else dive=Math.max(0,dive-dt*3);
}
const SPOTS=[[-.80,.66,-2.6,1.15],[-.36,.74,-3.6,1.2],[.36,.74,-3.4,1.2],[.80,.66,-2.4,1.15],[-.90,.14,-4.6,1.7],[.90,.12,-4.8,1.7],[-.60,.40,-5.4,1.6],[.60,.42,-5.2,1.6],[-.72,-.30,-3.2,1.1],[.72,-.30,-3.4,1.1],[0,.80,-4.8,1.5],[-1.02,-.62,1.7,.62],[1.02,.80,1.8,.62],[-.24,.44,-5.8,1.5],[.22,.42,-5.9,1.5],[1.0,-.60,1.5,.55],[-1.0,.86,1.5,.5]];
const air=[...Array(16)].map((_,i)=>({x:0,y:0,z:-3,w:1,yaw:0,on:0,lit:.5,spot:-1,due:.9+i*.17,off:false,age:9,seed:rnd()}));
function tend(dt){
  const busy=J.think>.5,A=shape();for(let i=0;i<air.length;i++){const o=air[i];o.due-=dt*(busy?3.4:1);o.age+=dt;
    if(o.due<0){if(o.spot>=0&&!o.off){o.off=true;o.due=.75;}else{const free=SPOTS.map((_,k)=>k).filter(k=>!air.some(p=>p.spot===k));if(free.length){const k=free[Math.floor(rnd()*free.length)],p=SPOTS[k],d=EYE-p[2];o.spot=k;o.off=false;o.on=0;o.age=0;o.w=p[3]*(p[2]>0?1:R(.85,1.1));o.x=p[0]*d*A/F1;o.y=p[1]*d/F1;o.z=p[2];o.yaw=-p[0]*.55;o.due=R(5,11);o.seed=rnd();}else{o.spot=-1;o.due=.5;}}}
    o.on=clamp(o.on+dt*(o.off?-1.5:.95)*(busy?1.6:1));const p=SPOTS[o.spot];if(!p)continue;
    // he keeps the air clear behind what is to be read
    const read=place==='hall'?focus>=0&&p[0]*flip>.05&&p[1]<.62&&p[1]>-.7:p[0]*flip<.12;const want=(p[2]>0?.42:.62)*(read?(place==='hall'?.12:.45):1)*(1+J.amp*(J.speak*.7+J.listen*.5)+J.heat*.35);o.lit+=(want-o.lit)*(1-Math.exp(-dt*6));}
}
let belts=0;const cue=(f,at=0)=>{f.moveAt=t+at;f.held=at+1.1;f.glow=1;};
/** The films he should hold from now on, by name and in order. One that stays goes to its new place, one that is not named goes back into him. */
function hold(ids){
  const old=new Map(kept().map(f=>[f.id,f])),had=kept().map(f=>f.id).join();if(had===ids.join())return;const next=[];let k=0,born=0;
  for(const id of ids){const was=old.get(id);if(was){old.delete(id);next.push(was);cue(was,.05*k++);was.zV=(was.zV||0)+(k%3-1)*2.6;was.yV=(was.yV||0)+(k%2?1:-1)*1.6;}else next.push({id,tx:null,ratio:.667,age:0,wait:.10+(born++)*(ids.length>7?.11:.17),make:0,grip:0,dim:0,x:0,y:0,z:0,h:.3,yaw:0,rol:0,moveAt:0});}
  let g0=0;for(const f of old.values()){f.leaving=true;f.left=0;f.held=2;f.moveAt=t+.05*g0++;f.rolV=2;}
  films=[...films.filter(f=>f.leaving),...next];J.heat=1;if(diver&&!next.includes(diver)){diver=null;diving=false;}
}
function look(id){const all=kept(),i=id?all.findIndex(f=>f.id===id):-1;if(i===focus)return;focus=i;J.heat=.8;all.forEach((f,k)=>{cue(f,k===i?0:.04*k);if(k===i){f.zV=2.6;f.glow=1.4;}});}
function face({id,bitmap,ratio}){const f=films.find(x=>x.id===id&&!x.leaving);if(!f||f.tx){bitmap?.close();return;}f.tx=bitmap?texture(bitmap):dark();f.ratio=bitmap?clamp(bitmap.width/bitmap.height,.5,1.78):ratio||.667;if(f.ratio>1)f.wideBy=.72;bitmap?.close();}
/** A sheet without a picture: the page shows its own there. */
const dark=()=>texture(new ImageData(new Uint8ClampedArray([6,12,18,255]),1,1));
/** Another section: he lets go of his drawings and makes new ones. */
function visit(next){if(next===place)return;const page=next!=='hall'&&place!=='hall';place=next;if(next!=='hall')focus=-1;touched='';J.heat=1;if(page)busy_=.8;air.forEach((o,i)=>{if(o.spot>=0&&!o.off&&(page||i%2)){o.off=true;o.due=.45+i*.05;}});}
// --- painting
const rot=(s)=>{const a=s.a,ca=Math.cos(a),sa=Math.sin(a),cx=Math.cos(s.tilt),sx=Math.sin(s.tilt),cz=Math.cos(s.lean),sz=Math.sin(s.lean);/* Z*X*Y, by columns */const Y=[[ca,0,sa],[0,1,0],[-sa,0,ca]],X=[[1,0,0],[0,cx,-sx],[0,sx,cx]],Z=[[cz,-sz,0],[sz,cz,0],[0,0,1]],mul=(A,B)=>A.map(r=>[0,1,2].map(j=>r[0]*B[0][j]+r[1]*B[1][j]+r[2]*B[2][j])),M=mul(Z,mul(X,Y));return [M[0][0],M[1][0],M[2][0],M[0][1],M[1][1],M[2][1],M[0][2],M[1][2],M[2][2]];};
const use=(n,w,h,mir)=>{const {p,u}=P[n];g.useProgram(p);if(u.uRes)g.uniform2f(u.uRes,w,h);if(u.uT)g.uniform1f(u.uT,t%1000);if(u.uEye)g.uniform2f(u.uEye,eye[0],eye[1]);if(u.uMir)g.uniform1f(u.uMir,mir?1:0);if(u.uFoc)g.uniform1f(u.uFoc,EYE-(focus>=0?.55:.25));if(u.uPx)g.uniform1f(u.uPx,h/1080);return u;};
const colour=()=>{const k=J.listen*.92;return [mix(1,.16,k),mix(.42,.58,k),mix(.09,1,k)];};
function world(w,h,mir){
  const jc=colour(),W=[];if(!mir){g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);const u=use('air',w,h,mir),I=new Float32Array(ITEMS*4),K=new Float32Array(ITEMS*4);air.forEach((o,i)=>{I.set([o.x+Math.sin(t*.23+i)*.05,o.y+Math.sin(t*.4+i*2.1)*.04,o.z,o.w],i*4);K.set([o.yaw+Math.sin(t*.3+i)*.10,o.spot<0?0:o.on,o.lit,o.seed],i*4);});belts+=((clamp(J.born*2-1)*(1-dive))-belts)*.05;
    // the first item's build also belongs to its own strokes, so the belts and the floor use a slot of their own
    g.uniform4fv(u.uI,I);g.uniform4fv(u.uK,K);g.uniform1f(u.uBelt,belts);g.uniform1fv(u.uH,H);g.uniform1f(u.uIce,J.listen);g.uniform1f(u.uThink,J.think);g.uniform1f(u.uRad,J.r);g.uniform3f(u.uP,J.x,J.y,J.z);g.uniform1f(u.uMix,(1-dive)*.95);g.bindVertexArray(vAir);g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,nAir);
    for(const o of air)if(o.spot>=0&&o.age<1.5&&!o.off){const v=use('thread',w,h,mir),dx=o.x-J.x,dy=o.y-J.y,dz=o.z-J.z,l=Math.hypot(dx,dy,dz)||1,q=J.r*.7,A=[J.x+dx/l*q,J.y+dy/l*q,J.z+dz/l*q];g.uniform3f(v.uA,...A);g.uniform3f(v.uB,o.x,o.y,o.z);g.uniform3f(v.uCa,A[0]+dx*.25,A[1]+dy*.1+.3,A[2]+dz*.3);g.uniform3f(v.uCb,o.x-dx*.2,o.y-dy*.25,o.z-dz*.2);g.uniform1f(v.uGrip,Math.sin(clamp(o.age/1.5)*Math.PI)**.6);g.uniform1f(v.uLoad,.3);g.uniform1f(v.uIce,J.listen);g.bindVertexArray(vThread);g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,nThread);}
    g.disable(g.BLEND);}W.push([J.z,()=>{
    let u=use('core',w,h,mir);g.uniform3f(u.uP,J.x,J.y,J.z);g.uniform1f(u.uRad,J.r*1.15);g.uniform1f(u.uAmp,J.speak*J.amp+J.listen*J.amp*.5+J.heat*.25);g.uniform1f(u.uListen,J.listen);g.uniform1f(u.uThink,J.think);g.uniform1f(u.uBorn,J.born);g.bindVertexArray(vQuad);g.drawArrays(g.TRIANGLE_STRIP,0,4);
    u=use('mind',w,h,mir);g.uniformMatrix3fv(u.uR,false,spin.flatMap(rot));g.uniform1fv(u.uBand,band);g.uniform1fv(u.uH,H);g.uniform1f(u.uRad,J.r);g.uniform1f(u.uListen,J.listen);g.uniform1f(u.uThink,J.think);g.uniform1f(u.uSpeak,Math.max(J.speak,.12)+J.heat*.0);g.uniform1f(u.uBorn,J.born);g.uniform3f(u.uP,J.x,J.y,J.z);g.bindVertexArray(vMind);g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,nMind);}]);
  for(const f of films){if(f.make<=0&&f.grip<.01)continue;
    const fh=f.h*(f.wideBy||1),wd=fh*f.ratio;if(f.grip>.02&&!mir)W.push([Math.min(J.z,f.z)+.02,()=>{const u=use('thread',w,h,mir),dx=f.x-J.x,dy=f.y-J.y,dz=f.z-J.z,l=Math.hypot(dx,dy,dz)||1,q=J.r*.62,side=dx<0?1:-1,bx=f.x+side*Math.cos(f.yaw)*wd*.5,bz=f.z-side*Math.sin(f.yaw)*wd*.5;const A=[J.x+dx/l*q,J.y+dy/l*q,J.z+dz/l*q],B=[bx,f.y,bz],up=.35*Math.min(1,l);
      g.uniform3f(u.uA,...A);g.uniform3f(u.uB,...B);g.uniform3f(u.uCa,A[0]+dx*.3,A[1]+up,A[2]+.3);g.uniform3f(u.uCb,B[0]-dx*.22,B[1]-up*.5,B[2]+.12);g.uniform1f(u.uGrip,f.grip);g.uniform1f(u.uLoad,Math.min(1,Math.hypot(f.xV||0,f.yV||0,f.zV||0)*.5));g.uniform1f(u.uIce,J.listen);g.bindVertexArray(vThread);g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,nThread);}]);
    if(f.make>0)W.push([f.z,()=>{const u=use('pane',w,h,mir);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,f.tx||blank);g.uniform1i(u.uI,0);g.uniform3f(u.uC,f.x,f.y,f.z);g.uniform2f(u.uS,wd,fh);g.uniform1f(u.uYaw,f.yaw);g.uniform1f(u.uPit,0);g.uniform1f(u.uRol,f.rol);g.uniform1f(u.uBend,diving?.02:.42);g.uniform1f(u.uPad,.09*fh);g.uniform1f(u.uMake,f.make);g.uniform1f(u.uDim,f.dim);g.uniform1f(u.uGlow,f.glow||0);g.uniform1f(u.uHold,f.grip);g.uniform1f(u.uFold,f.fold);g.uniform3f(u.uJ,J.x,J.y,J.z);g.uniform3f(u.uJc,...jc);g.bindVertexArray(vPane);g.drawArrays(g.TRIANGLE_STRIP,0,nPane);}]);
  }
  g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);W.sort((a,b)=>a[0]-b[0]);for(const x of W)x[1]();g.disable(g.BLEND);
}
const onto=x=>{g.bindFramebuffer(g.FRAMEBUFFER,x?.f||null);g.viewport(0,0,x?x.w:canvas.width,x?x.h:canvas.height);},full=()=>{g.bindVertexArray(vQuad);g.drawArrays(g.TRIANGLE_STRIP,0,4);},bind=(i,x)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,x);};
function paint(){
  fit();const [m]=rt,w=m.w,h=m.h;g.disable(g.BLEND);
  onto(mirror);g.clearColor(0,0,0,1);g.clear(g.COLOR_BUFFER_BIT);world(mirror.w,mirror.h,true);bind(0,mirror.tx);g.generateMipmap(g.TEXTURE_2D);
  onto(m);let u=use('room',w,h);bind(0,mirror.tx);g.uniform1i(u.uM,0);g.uniform3f(u.uJ,J.x,J.y,J.z);g.uniform3f(u.uJc,...colour());g.uniform1f(u.uAmp,J.amp*(J.speak+J.listen*.4)+J.heat*.4);g.uniform1f(u.uBorn,J.born);full();world(w,h,false);
  let from=m;bloom.forEach((b,i)=>{onto(b);u=use('down',b.w,b.h);bind(0,from.tx);g.uniform1i(u.uI,0);g.uniform2f(u.uD,.5/from.w*(i?1:1),.5/from.h);g.uniform1f(u.uFirst,i?0:1);full();from=b;});
  g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);for(let i=bloom.length-1;i>0;i--){const b=bloom[i-1],s=bloom[i];onto(b);u=use('up',b.w,b.h);bind(0,s.tx);g.uniform1i(u.uI,0);g.uniform2f(u.uD,1/s.w,1/s.h);g.uniform1f(u.uK,.62);full();}g.disable(g.BLEND);
  onto(null);u=use('last',w,h);bind(0,m.tx);bind(1,bloom[0].tx);g.uniform1i(u.uI,0);g.uniform1i(u.uB,1);g.uniform1f(u.uDive,dive);full();
}
/** Watches the time between pictures; only a computer that cannot keep up gets fewer dots. */
let gaps=0,count=0,skipped=0;
function tick(now){
  raf=0;if(!run||!ready||still)return;const gap=last?now-last:16,dt=Math.min(.05,gap/1000);last=now;t+=dt;frames++;step(dt);paint();
  if(gap<200){gaps+=gap;count++;if(gap>25)skipped++;}if(count>=120){const mean=gaps/count;if(mean>24&&share>.6&&frames>300){share=Math.max(.6,share*.88);}self.postMessage({cost:mean,share,skip:skipped});gaps=count=skipped=0;}go();
}
/** Without motion: everything stands at its place at once. */
function settle(){if(!ready)return;J.born=1;for(let i=0;i<260;i++){t+=1/60;step(1/60);}paint();}
const go=()=>{if(!raf&&run&&ready&&!still)raf=requestAnimationFrame(tick);else if(!run||still)last=0;};
self.onmessage=({data:d})=>{
  if(d.size)size=d.size;if('flip' in d)flip=d.flip;if('still' in d)still=d.still;if('run' in d)run=d.run;if('aim' in d)aim=d.aim;if('mood' in d)mood=d.mood;
  if('amp' in d)heard=d.amp;if('touch' in d&&touched!==d.touch){touched=d.touch;const f=kept().find(x=>x.id===touched);if(f){f.glow=1;f.held=.8;}}
  if(d.place)visit(d.place);if(d.canvas){canvas=d.canvas;start();return;}if(!ready)return;
  if(d.hold)hold(d.hold);if('look' in d)look(d.look);if(d.face)face(d.face);
  if('dive' in d){diver=d.dive?kept().find(f=>f.id===d.dive)||null:null;diving=Boolean(diver);if(diver){cue(diver);J.heat=1.4;}}
  if(d.test){const px=new Uint8Array(4);let a=0;for(let i=0;i<d.test;i++){t+=1/60;step(1/60);const s=performance.now();if(d.each||i===d.test-1){paint();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);}a=performance.now()-s;}self.postMessage({drawn:t,took:a,error:g.getError()});return;}
  // The hand and the voice move nothing in a picture that stands still.
  if(!still)go();else if(Object.keys(d).some(k=>k!=='aim'&&k!=='amp'))settle();
};
