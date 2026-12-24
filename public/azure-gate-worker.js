// The Stargate theme's scene. One picture of the temple, taken apart into layers, is put together again on every frame: the
// band of signs turns, the fires burn, the gate throws its light on the floor, and the film the person chose comes up from
// under the water and out of the gate. It works away from the page's own thread, at the full sharpness of the screen.
const ROOT='/assets/gate/',TAU=6.28318531;
// Where the gate stands on the window (x, y), how large it is, how far aside one stands, and the warmth and cold of the light.
const PLACES={
  home:{x:.345,y:.535,s:.345,look:0,warm:1.,cold:1.},film:{x:.335,y:.52,s:.350,look:.25,warm:1.1,cold:.85},hall:{x:.5,y:.5,s:.372,look:0,warm:.75,cold:1.25,bare:1},
  live:{x:.33,y:.56,s:.44,look:-.7,warm:1.35,cold:.75},movie:{x:.36,y:.56,s:.43,look:.35,warm:1.,cold:1.},series:{x:.39,y:.56,s:.43,look:-.35,warm:.8,cold:1.3},library:{x:.34,y:.57,s:.47,look:.7,warm:1.15,cold:.9},
  favorites:{x:.37,y:.56,s:.44,look:-.5,warm:1.4,cold:.65},recent:{x:.35,y:.56,s:.43,look:.55,warm:.7,cold:1.4},downloads:{x:.33,y:.57,s:.46,look:-.2,warm:.9,cold:1.15},settings:{x:.36,y:.56,s:.43,look:.45,warm:1.2,cold:.8}
};
// The eight lights of the gate in the order they answer: stones left and right, the lower one, the beetle last.
const LOCKS=[[1143,165],[1278,430],[1168,712],[503,712],[395,430],[535,165],[835,800],[838,66]];
const FULL=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const SCENE=`#version 300 es
precision highp float;out vec4 o;
uniform sampler2D temple,mask,ring,ringlight,grain,flame,pic0,pic1,poster;
uniform vec2 res,lean;uniform vec3 view,spot;uniform vec4 as;uniform float t,spin,speed,on,open,rise,swap,show,voice,lamp,dolly,tunnel,warm,cold,bare,flick,bloom,ahead;uniform vec3 gateC;uniform vec2 hits;uniform vec3 locks[8];
const vec2 C=vec2(834.,449.3),Z=vec2(1672.,941.);const float R=313.;
float S(float a,float b,float x){return smoothstep(a,b,x);}
vec3 lin(vec3 c){return c*c*(c*.25+.75);}
float N(vec2 p){return texture(grain,p).z;}
float F(vec2 p){return N(p)*.62+N(p*2.3+.31)*.28+N(p*5.1+.7)*.14;}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
// ---- the water: its slope, from one tile of noise read several times
vec3 slope(vec2 p,float r){
  vec2 q=p*2.52;float e=r*r;vec3 a=texture(grain,q*.055+vec2(t*.0085,-t*.006)).xyz,b=texture(grain,q*.12+vec2(-t*.015,t*.011)).xyz,c=texture(grain,q*.33+vec2(t*.028,t*.022)).xyz;
  float w=max(0.,1.-open*.45);vec2 g=a.xy*(.30+.34*e+w*.6)+b.xy*(.17+.22*e+w*.6)+c.xy*(.05+.10*e+w*.4);
  vec2 n=p/max(r,1e-3);for(int i=0;i<2;i++){float h=i==0?hits.x:hits.y;if(h<0.||h>3.)continue;float k=(r-h*.95)/.10;g+=n*-2.0*exp(-h*1.3)*exp(-k*k)*sin(k*2.6+.6);}
  g+=n*.075*sin(r*25.-t*3.2)*S(.0,.35,r);g+=n*voice*(.6*sin(r*26.-t*10.)+.35*sin(r*43.-t*15.))*S(0.,.2,r);
  return vec3(g,a.z*.6+b.z*.5+c.z*.12);}
vec3 wide(sampler2D s,vec2 u,float k){vec2 q=k>1.?vec2(.5+u.x*.5/k,.5+u.y*.5):vec2(.5+u.x*.5,.40+u.y*.5*k);return lin(texture(s,clamp(q,.002,.998)).rgb);}
// ---- the poster: where it stands, and what is on it
vec2 frame(vec2 p,float k){
  float w=1.+p.x*(lean.x*.13+.03*sin(t*.55))/max(as.z,1.)+p.y*(-lean.y*.10+.022*cos(t*.43));p.y-=.012*sin(t*.8);
  vec2 h=as.z<1.?vec2(as.z,1.)*.93:vec2(.98,.98/as.z);return p*w/(h*k);}
vec3 art(vec2 v){return lin(texture(poster,clamp(v*.5+.5,.002,.998)).rgb);}
void water(vec2 p,float r,inout vec3 col){
  vec3 g=slope(p,r);vec3 n=normalize(vec3(-g.xy*.85,1.));
  vec3 deep=vec3(.0006,.006,.020),mid=vec3(.003,.066,.150),high=vec3(.025,.29,.47);float h=g.z*1.05+.34+.10*r;vec3 c=mix(deep,mid,S(.05,.62,h));c=mix(c,high,S(.55,1.15,h)*.75);c=mix(c,c*gateC*1.7,.3);
  // the film's own world far down
  if(show>.001){vec2 u=p*.94+n.xy*-(bare>.5?.045:.030);float w=S(0.,.30,swap*1.5-r-N(p*.4+t*.02)*.14);vec3 k=mix(wide(pic0,u,as.x),wide(pic1,u,as.y),w);k=min(k,vec3(.8));k=mix(k*vec3(.16,.48,.72),k*.75,bare>.5?.55:.12);c=mix(c,k+c*.40,show*(bare>.5?.82:.34)*(1.-S(.50,.98,r)));}
  // light gathered in threads
  float k1=1.-abs(N(p*.33+vec2(t*.012,t*.008)+g.xy*.02))*2.2,k2=1.-abs(N(p*.68+vec2(-t*.016,t*.012)))*2.2;float th=pow(max(k1,0.),6.)+pow(max(k2,0.),7.)*.5;c*=1.+th*.55;c+=vec3(.07,.38,.62)*th*(.030+.13*r*r);
  // the poster under it
  float sink=S(0.,.45,rise)*(1.-S(2.5,2.9,rise));
  if(sink>.001&&bare<.5){float k=.44+.20*S(0.,1.5,rise)+.36*S(1.35,2.6,rise);vec2 v=frame(p+n.xy*-(.082-.050*S(1.2,2.4,rise)),k);float e=max(abs(v.x),abs(v.y));vec3 a=art(v)*mix(vec3(.30,.72,1.),vec3(.75,.95,1.),S(0.,1.8,rise));c=mix(c,a*(.75+.8*th*.4),(1.-S(.95,1.06,e))*sink*.93);c+=vec3(.12,.55,.85)*exp(-abs(e-1.)*16.)*.10*sink;}
  // fire and moonlight on its skin
  float s1=pow(max(dot(n,normalize(vec3(-.40,.24,1.))),0.),110.)+pow(max(dot(n,normalize(vec3(.42,.22,1.))),0.),110.),s2=pow(max(dot(n,normalize(vec3(-.18,-.52,1.))),0.),60.);
  c+=vec3(1.,.50,.18)*s1*.045*flick+vec3(.30,.75,1.)*s2*s2*.16;c+=vec3(.10,.50,.85)*pow(1.-n.z,1.7)*.42;
  c+=gateC*(pow(r,14.)*.85+pow(r,4.)*.06)+gateC*voice*exp(-r*2.2)*.9;
  float in_=(1.-S(.985,1.004,r))*S(0.,.16,min(open*3.2,2.)-r-.08*N(p+t*.1))*on;col=mix(col,c,in_);}
vec3 fires(vec2 I,vec3 c){
  I.x=I.x>C.x?C.x*2.+2.-I.x:I.x;float side=1.;
  for(int i=0;i<2;i++){vec2 b=i==0?vec2(204.,619.):vec2(360.,691.);float h=i==0?118.:52.;vec2 q=vec2((I.x-b.x)/(h*.43),(b.y-I.y)/h+.05);if(abs(q.x)>.5||q.y<0.||q.y>1.)continue;
    // the fire of the picture stands still, so it goes out here and the living one takes its place
    float old=S(.05,.35,c.r-c.b)*S(.03,.12,q.y)*(1.-S(.55,.85,q.y))*(1.-S(.28,.5,abs(q.x)));c*=1.-.93*old;
    float n=mod(t*24.+float(i)*21.,48.),n0=floor(n),n1=mod(n0+1.,48.);vec2 z=clamp(vec2(q.x+.5,1.-q.y),.01,.99);vec3 A=texture(flame,(vec2(mod(n0,8.),floor(n0/8.))+z)/vec2(8.,6.)).rgb,B=texture(flame,(vec2(mod(n1,8.),floor(n1/8.))+z)/vec2(8.,6.)).rgb;c+=lin(mix(A,B,fract(n)))*vec3(3.4,2.5,1.5);}
  return c;}
void main(){
  vec2 f=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);vec2 p=(f-view.xy*res)/(res.y*view.z);vec3 col=vec3(0.);
  if(tunnel<.999){
  vec2 I0=C+p*R,I=I0;for(int i=0;i<3;i++){float d=texture(mask,I/Z).r*1.25-.85;I=I0+d*(lean*vec2(46.,20.)+(I0-C)*dolly);}
  vec2 u=I/Z;vec3 m=texture(mask,u).rgb;vec2 P=(I-C)/R;float r=length(P),a=atan(P.x,-P.y);
  col=lin(texture(temple,u).rgb);bool main_=I.x>0.&&I.x<Z.x;float floor_=S(748.,775.,I.y)*(1.-S(1.42,1.5,r)*0.);
  if(floor_>0.){float j=(N(vec2(I.x*.004,I.y*.05)+vec2(0.,t*.03))+N(vec2(I.x*.012,I.y*.11)-vec2(0.,t*.05))*.6);vec2 d=vec2(j*3.6,j*1.2)*S(775.,900.,I.y);if(r>1.52||I.y>842.)col=lin(texture(temple,(I+d)/Z).rgb);}
  // the band of signs
  if(m.g>.004&&main_){
    float b=spin,k=fract((a-b)/6.2831853+.5),w=clamp(abs(speed)*.010,0.,.05);float ro=(383.+7.*cos(2.*(a-1.5708)))/R,v=clamp((r-1.035)/(ro-1.035),.01,.99);vec3 q=vec3(0.);
    if(w<.0006)q=lin(textureLod(ring,vec2(k,1.-v),0.).rgb);else{for(int i=0;i<7;i++)q+=lin(textureLod(ring,vec2(k+w*(float(i)/6.-.5),1.-v),0.).rgb);q/=7.;}
    vec3 l0=lin(texture(ringlight,vec2(k,.5)).rgb),l1=lin(texture(ringlight,vec2(a/6.2831853+.5,.5)).rgb);q*=clamp(l1/max(l0,vec3(.002)),.4,2.5);
    float sign_=S(.04,.22,q.r-q.b*.6);float run=0.;q+=sign_*gateC*(S(.02,.5,abs(speed))*.5+on*.10+voice*.7);col=mix(col,q,m.g);}
  // gold answers to the fire and to where one stands
  float gold=S(.015,.12,col.r-col.b);col*=1.+gold*(.30*sin(a*3.+t*.35+lean.x*5.)*S(1.5,1.4,r)+.42*N(P*.21+vec2(t*.012+lean.x*.12,lean.y*.1)));
  // light that came from the gate in the picture now comes from the gate itself
  float cy=max(0.,min(col.g,col.b)-col.r*1.1),near=max(floor_,1.-S(1.18,1.5,r));vec3 was=cy*vec3(.12,.95,1.);col-=was*near;col+=cy*near*gateC*lamp*1.35;
  float amb=max(0.,col.b-col.r)*(1.-near);float ray=.65+.9*S(-.5,.7,N(vec2((I.x-C.x)/(I.y+420.)*.55+t*.006,t*.010))+.5*N(vec2((I.x-C.x)/(I.y+420.)*1.4-t*.009,.3)));col+=col*amb*0.+vec3(.02,.10,.16)*0.;col*=mix(1.,ray*cold,S(.0,.03,amb));
  // stones that light up
  if(main_)for(int i=0;i<8;i++){vec2 d=(I-locks[i].xy)/R;float q=dot(d,d),l=locks[i].z;if(l<=0.)continue;if(i<7){float bl=S(.01,.08,col.b-max(col.r,col.g)*1.25)*S(.05,.02,q);col+=col*bl*l*16.+bl*l*vec3(.02,.16,.55);col+=vec3(.05,.38,1.)*l*exp(-q*70.)*.28;}else{float gl=S(.02,.15,col.r-col.b)*S(.42,.2,abs(d.x)*.65)*S(.32,.2,abs(d.y));col+=col*gl*l*1.5;col+=vec3(1.,.62,.20)*l*exp(-q*26.)*.16;}}
  // firelight on stone
  {vec2 J=I;J.x=J.x>C.x?C.x*2.+2.-J.x:J.x;float d1=length((J-vec2(204.,590.))*vec2(1.,.8))/240.,d2=length(J-vec2(360.,680.))/110.;float w=exp(-d1*d1*2.)+exp(-d2*d2*2.)*.6,hot=S(.0,.05,col.r-col.b);col*=1.+hot*w*(flick*warm*1.55-1.)+hot*(warm-1.)*.35;col+=vec3(.9,.36,.09)*w*flick*warm*.018;}
  col=fires(I,col);
  // the gate lights the air and the stone round it
  float glow=exp(-max(r-1.,0.)*3.2);if(r>1.)col+=(col*2.2+.010)*gateC*glow*lamp*.62;
  col*=mix(1.,0.,S(120.,420.,max(-I.x,I.x-Z.x)));col*=1.-S(941.,1010.,I.y)*.8;
  if(main_&&on>.0&&r<1.01)water(P,r,col);else if(r<1.&&main_){float s=hash(floor(P*90.+vec2(t*.3,0.)));col=vec3(.0004,.0014,.003)+vec3(.006,.020,.036)*pow(S(.1,.95,F(P*.12+t*.004)+.4),2.)*.6+vec3(.5,.7,1.)*S(.994,1.,s)*.35;col+=gateC*pow(r,14.)*.05;}
  // the wave thrown out as the gate opens
  if(open>=0.&&open<1.9&&on>.5){
    float R1=1.62*S(0.,.36,open)*(1.-S(.50,1.75,open)*.97),near=1./(1.+R1*.75);vec2 w0=P*.30*near+vec2(0.,open*.05);vec2 wa=vec2(F(w0+.17),F(w0*1.1+.63))*.16;float n=F(w0*1.3+wa-P*open*.10),n2=F(w0*3.1-wa*1.7-P*open*.22+.4),n3=N(w0*9.+wa*3.-P*open*.5),e=.0035;
    float h0=n+n2*.42;vec2 gr=vec2(F((P+vec2(.02,0.))*.30*near*1.3+vec2(0.,open*.05)*1.3+wa-P*open*.10)-n,F((P+vec2(0.,.02))*.30*near*1.3+vec2(0.,open*.05)*1.3+wa-P*open*.10)-n)*26.;vec3 nn=normalize(vec3(-gr-P*.55,.9));float li=S(-.25,1.,dot(nn,normalize(vec3(-.35,-.75,.55)))),rim=pow(1.-max(nn.z,0.),2.);
    float q=R1-r+h0*.34*S(.1,.7,R1)+n3*.05,al=S(0.,.10,q)*(1.-S(1.2,1.8,open));float foam=S(.05,.62,n2*.9+n3*.55+.25*li+.35*exp(-q*5.));vec3 w=mix(vec3(.002,.035,.095),vec3(.02,.27,.52),li);w=mix(w,vec3(.50,.86,1.05),foam*.72);w+=vec3(.10,.55,.95)*rim*.55+vec3(.35,.85,1.1)*S(.75,.0,r/max(R1,.1))*S(.0,.3,open)*.35*(1.-S(.5,1.2,open));
    col=mix(col,w,al*.96);col+=vec3(.08,.45,.85)*exp(-abs(q)*10.)*.32*(1.-S(1.1,1.7,open));}
  // the poster in front of the water
  if(rise>1.3&&bare<.5){
    float lift=S(1.35,2.6,rise),k=.44+.20*S(0.,1.5,rise)+.36*lift;vec2 v=frame(P,k);float e=max(abs(v.x),abs(v.y)),h=N(P*.5+vec2(t*.05,-t*.03));
    float line=v.y+.14*v.x+1.45-2.9*S(1.45,2.45,rise)+.34*h,front=1.-S(-.03,.03,line);
    vec2 sh=frame(P-vec2(.045,.075)*lift,k);float se=max(abs(sh.x),abs(sh.y));col*=1.-.72*front*lift*(1.-S(.80,1.30,se));
    if(e<1.002){vec3 A=art(v+vec2(0.,.05*exp(-abs(line)*9.)*h));float shee=exp(-pow((v.x+v.y*.35-2.6+mod(t*.55,5.2))*3.2,2.));A=A*(1.02+.10*shee)+vec3(.8,.9,1.)*shee*.035;A+=A*gateC*.10+vec3(1.,.5,.2)*.02*S(.6,1.,abs(v.x))*flick;A*=1.-.30*pow(e,10.);float cut=front*(1.-S(.996,1.002,e));col=mix(col,A,cut);}
    col+=vec3(.45,.90,1.)*(1.5*exp(-abs(line)*26.)+.35*exp(-abs(line)*7.))*(1.-S(1.,1.12,e))*S(1.3,1.5,rise)*(1.-S(2.35,2.6,rise));col+=gateC*front*(exp(-abs(e-1.004)*170.)*1.1+exp(-max(e-1.,0.)*13.)*step(1.,e)*.22);}
  }
  // the way through: light streaming past
  if(tunnel>.001){vec2 q=(f-.5*res)/res.y;q+=vec2(sin(t*1.7),cos(t*1.3))*.06;float r=length(q),z=.30/max(r,.02),a=atan(q.y,q.x)/6.2831853+z*.055+t*.10;q=vec2(a*2.,z*.16+t*1.05);
    float h=F(q)+N(q*3.+vec2(0.,t*.4))*.22,hx=F(q+vec2(.006,0.))+N(q*3.+vec2(.018,t*.4))*.22,hy=F(q+vec2(0.,.006))+N(q*3.+vec2(0.,t*.4+.018))*.22;vec3 n=normalize(vec3((h-hx)*16.,(h-hy)*16.,1.));
    float li=S(-.2,1.,dot(n,normalize(vec3(-.4,-.8,.45)))),th=pow(max(1.-abs(h)*2.4,0.),5.),fog=exp(-z*.34);vec3 c=mix(vec3(.0006,.007,.022),vec3(.008,.13,.27),li);c+=vec3(.10,.50,.78)*th*.20+vec3(.45,.85,1.)*pow(max(n.x*.5-n.y*.75,0.),4.)*1.3;c=mix(vec3(.10,.46,.68),c,fog);c+=vec3(.55,1.05,1.25)*exp(-r*8.)*.9;c=mix(c,c*gateC*1.9,.3);
    // the film goes on in front
    if(ahead>0.){vec2 P=(f-mix(vec2(.5),spot.xy,S(.35,1.,ahead))*res)/(res.y*spot.z*mix(.07,1.,ahead*ahead)),v=frame(P+n.xy*.03*(1.-ahead),1.);float e=max(abs(v.x),abs(v.y)),in_=1.-S(.985,1.005,e);c=mix(c,art(v)*mix(vec3(.55,.9,1.15),vec3(1.),ahead),in_*S(0.,.12,ahead));c+=vec3(.35,.80,1.)*exp(-abs(e-1.)*14.)*.5*S(0.,.2,ahead);}
    col=mix(col,c,tunnel);}
  col+=gateC*bloom;
  o=vec4(sqrt(col/(1.+col*.32)),1.);
}`;
const FINAL=`#version 300 es
precision highp float;out vec4 o;uniform sampler2D img,small;uniform vec2 res;uniform float t,shake;
float rnd(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 u=gl_FragCoord.xy/res,d=u-.5;vec3 c=shake>.002?vec3(texture(img,u+d*shake*.012).r,texture(img,u).g,texture(img,u-d*shake*.012).b):texture(img,u).rgb;
  vec3 b=textureLod(small,u,1.).rgb*.34+textureLod(small,u,2.6).rgb*.36+textureLod(small,u,4.3).rgb*.30;b=max(b*b-.16,0.);c=c*c;c=c/max(1.-.32*c,vec3(.08));c+=b*.42;c=mix(c,.72+.28*(1.-exp(-(c-.72)/.28)),step(.72,c));
  c=pow(clamp(c,0.,1.),vec3(.458))*(1.-dot(d,d)*.30);o=vec4(c+(rnd(gl_FragCoord.xy+fract(t)*61.)-.5)/110.,1.);}`;
// Drops thrown out of the water, sparks over the fires, dust in the light.
const DROPS=`#version 300 es
precision highp float;uniform vec2 res,lean;uniform vec3 view;uniform float t,u0,amount;uniform int kind;out vec3 v;out vec2 dir;
float h(float n){return fract(sin(n*127.1)*43758.5453);}
void main(){
  float i=float(gl_VertexID);vec2 p,q;float z=1.,size=.004,br=1.;
  if(kind==0){float s=u0-h(i)*.22,a=h(i+.3)*6.2832,r=amount>.9?.25+.7*sqrt(h(i+.5)):.90+.12*h(i+.5),vr=.35+h(i+.7)*1.5,k=pow(h(i+.9),2.);vec2 n=vec2(cos(a),sin(a));p=n*(r+vr*s)*(1.+k*s*.9)+vec2(0.,1.35*s*s-.25*s);float e=s+.02;q=n*(r+vr*e)*(1.+k*e*.9)+vec2(0.,1.35*e*e-.25*e);size=(.0011+.0024*pow(h(i+.2),2.)*(1.+k*s*2.))*(mod(i,23.)<1.?1.8:1.);br=step(0.,s)*(1.-smoothstep(.7,1.35,s))*step(h(i+.61),amount);v=vec3(.45,.85,1.1)*1.5;}
  else if(kind==1){float f=mod(i,4.),l=1.3+h(i)*2.2,T=t+h(i+.4)*9.,s=mod(T,l),k=s/l,j=h(i+floor(T/l)*3.1);vec2 b=f<2.?vec2(2.013,.44):vec2(1.51,.72);b.x*=mod(f,2.)<1.?-1.:1.;b.x+=mod(f,2.)<1.?0.:.07;float g=f<2.?1.:.5;p=b+vec2((j-.5)*.13*g+sin(s*3.+i)*.05*k+.10*k*(j-.4),-.05-s*(.26+.3*j)*g);q=p+vec2(sin(s*5.+i)*.012,-.022);size=.0016*g+.0007;br=(1.-k)*(1.-k)*(.45+.55*h(i+floor(t*11.)))*1.3;v=vec3(1.9,.62,.14);}
  else{z=.4+h(i+.2)*1.5;p=vec2(-3.2+6.4*fract(h(i)+t*.006*(h(i+.2)-.35)),-1.5+3.*fract(h(i+.7)+t*.009*(h(i+.9)-.3)))+vec2(sin(t*.4+i),cos(t*.33+i))*.05;p+=lean*z*-.16;q=p+vec2(0.,.0001);size=.0012*z*z+.0008;br=(.10+.35*h(i+.1))*(.55+.45*sin(t*.8+i))*(z>1.6?.35:1.);v=mix(vec3(.35,.75,1.),vec3(1.,.7,.35),step(.62,h(i+.33)))*.55;}
  vec2 c=p*view.z*vec2(res.y/res.x,1.)+view.xy,d=(q-p)*view.z*res.y;if(br<=0.){gl_Position=vec4(9);gl_PointSize=0.;return;}
  float l=min(length(d),80.),w=max(1.5,size*view.z*res.y*3.);gl_PointSize=min(120.,w*2.+l+1.);v*=br;gl_Position=vec4(c.x*2.-1.,1.-c.y*2.,0,1);vec2 n=l>.01?normalize(d):vec2(0,1);dir=vec2(atan(n.y,n.x),w/gl_PointSize);
}`;
const DROP=`#version 300 es
precision highp float;in vec3 v;in vec2 dir;out vec4 o;void main(){vec2 p=gl_PointCoord-.5;float c=cos(dir.x),s=sin(dir.x);p=vec2(c*p.x+s*p.y,-s*p.x+c*p.y);float L=.5-dir.y,x=max(abs(p.x)-L*.8,0.);float d=length(vec2(x,p.y))/dir.y,a=exp(-d*d*3.2)*(1.-smoothstep(.75,1.,d))*(1.-smoothstep(.36,.5,abs(p.x)));vec3 k=v*a;o=vec4(sqrt(k/(1.+k*.32)),1.);}`;
let g,canvas,size={w:1600,h:900},still=false,run=true,ready=false,scale=1,skip=0,turn=0,frames=0,t=0,then=0,asked=0;
let scene,drops,final_,blank,big=null,small=null,place='',next='',mode='open',want='',flip=1,lean=[0,0],aim=[0,0],voice=0,voiceTo=0;const base={};
let film=[null,null],ratio=[1.6,1.6],colour=[[.10,.62,1],[.10,.62,1]],poster=null,shape=.667,waiting=null,known=false;
const s={spin:0,from:0,to:0,spinAt:-9,spinFor:1,speed:0,on:0,openAt:-9,dialAt:-9,dial:.27,locks:8,lit:Array(8).fill(-9),rise:0,out:0,surfaced:-9,show:0,swapAt:-9,hit:[-9,-9],splash:-9,splashAmount:1,trip:-1,closed:false,arrived:-9,dive:false};
const ss=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x);},mix=(a,b,x)=>a+(b-a)*x,go_=(a,b,x)=>a.map((v,i)=>v+(b[i]-v)*x);
function program(vs,fs){const p=g.createProgram();for(const [k,x] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){const h=g.createShader(k);g.shaderSource(h,x);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(h));g.attachShader(p,h);}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(p));const m=new Map();return {p,u:n=>{if(!m.has(n))m.set(n,g.getUniformLocation(p,n));return m.get(n);}};}
function texture(bitmap,{wrap=g.CLAMP_TO_EDGE,mips=false,into=null}={}){const x=into||g.createTexture();g.activeTexture(g.TEXTURE15);g.bindTexture(g.TEXTURE_2D,x);g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,bitmap);if(mips)g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,mips?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);if(mips&&base.aniso)g.texParameterf(g.TEXTURE_2D,base.aniso.TEXTURE_MAX_ANISOTROPY_EXT,4);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,wrap);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);return x;}
async function picture(url){const r=await fetch(ROOT+url);if(!r.ok)throw new Error(url);return createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});}
// One tile of soft noise: its slope in two directions, and its height.
function noise(){
  const n=256,h=new Float32Array(n*n);let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(const [cells,amp] of [[4,1],[8,.52],[16,.25],[32,.11]]){const v=Array.from({length:cells*cells},()=>rnd()*TAU),q=x=>x*x*x*(x*(x*6-15)+10),d=(i,j,x,y)=>{const a=v[(j%cells)*cells+i%cells];return Math.cos(a)*x+Math.sin(a)*y;};
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const X=x/n*cells,Y=y/n*cells,i=X|0,j=Y|0,a=X-i,b=Y-j,u=q(a),w=q(b),k=d(i,j,a,b)*(1-u)+d(i+1,j,a-1,b)*u,l=d(i,j+1,a,b-1)*(1-u)+d(i+1,j+1,a-1,b-1)*u;h[y*n+x]+=(k*(1-w)+l*w)*amp*1.5;}}
  const o=new Float32Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,e=(a,b)=>h[((b+n)%n)*n+(a+n)%n];o[i]=(e(x+1,y)-e(x-1,y))*n/14;o[i+1]=(e(x,y+1)-e(x,y-1))*n/14;o[i+2]=e(x,y);}
  const x=g.createTexture();g.activeTexture(g.TEXTURE15);g.bindTexture(g.TEXTURE_2D,x);g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,n,n,0,g.RGBA,g.FLOAT,o);for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.LINEAR);return x;
}
function sheet(old,w,h,mips){if(old){g.deleteTexture(old.x);g.deleteFramebuffer(old.f);}const x=g.createTexture();g.activeTexture(g.TEXTURE15);g.bindTexture(g.TEXTURE_2D,x);g.texStorage2D(g.TEXTURE_2D,mips?6:1,g.RGBA8,w,h);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,mips?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,x,0);return {x,f,w,h};}
function resize(){const w=Math.max(64,Math.round(size.w*scale)),h=Math.max(64,Math.round(size.h*scale));if(canvas.width!==w||canvas.height!==h||!big){canvas.width=w;canvas.height=h;big=sheet(big,w,h,false);small=sheet(small,Math.max(32,w>>2),Math.max(32,h>>2),true);}}
const strike=()=>{s.hit[1]=s.hit[0];s.hit[0]=t;};
/** Dials the gate: light after light, then the wave. */
function dial(step=.27,first=.3){if(still)return settle();s.locks=0;s.on=0;s.rise=0;s.show=0;s.dial=step;s.dialAt=t+first;s.openAt=t+first+step*8+.32;s.closed=false;s.turns=0;}
function settle(){s.locks=8;s.on=1;s.openAt=-9;s.dialAt=-9;s.closed=false;if(still){s.rise=known?4:0;s.show=known?1:0;}if(waiting&&still)take();}
function shut(){s.closed=true;s.on=0;s.locks=0;s.openAt=-9;s.dialAt=-9;s.rise=0;s.show=0;}
function spinBy(turnBy,ms){s.from=s.spin;s.to=s.spin+turnBy;s.spinAt=t;s.spinFor=ms;}
/** Puts the picture that waits under the water. */
function take(){
  const w=waiting,rise=s.rise,out=s.surfaced;waiting=null;if(!w)return;
  film.reverse();ratio.reverse();colour.reverse();film[1]=texture(w.bitmap,{into:film[1],mips:true});ratio[1]=w.bitmap.width/w.bitmap.height;colour[1]=w.colour;const p=w.poster||w.bitmap;poster=texture(p,{into:poster,mips:true});shape=Math.max(.5,Math.min(2.2,p.width/p.height));w.bitmap.close();w.poster?.close();
  const first=!known;known=true;s.out=0;s.surfaced=-9;if(still){s.rise=4;s.show=1;s.swapAt=-9;return;}
  // A better copy of the same film only takes the place of the one that is there.
  if(w.quiet&&!first){s.rise=rise;s.surfaced=out;s.swapAt=t;return;}
  if(w.now&&s.trip>=0){s.dive=true;s.rise=s.trip<.55?rise:4;s.surfaced=s.trip<.55?out:t;s.show=1;s.swapAt=t;return;}
  s.rise=0;s.swapAt=first?-9:t;strike();if(!first&&s.on)spinBy((frames%2?1:-1)*TAU*(.18+.1*(frames%3)),1.5);if(!first)s.lit=s.lit.map((_,i)=>t+i*.05);
}
function step(dt){
  lean=go_(lean,[aim[0]+.05*Math.sin(t*.21),aim[1]+.04*Math.cos(t*.17)],1-Math.exp(-dt*2.4));voice+=(voiceTo-voice)*(1-Math.exp(-dt*12));
  if(s.dialAt>0){
    const n=Math.min(8,Math.floor((t-s.dialAt)/s.dial+1e-4));while(s.locks<n){s.lit[s.locks]=t;s.locks++;if(s.locks<8)spinBy((s.locks%2?-1:1)*TAU*(.16+(s.locks%3)*.05),s.dial*.92);}
    if(t>=s.dialAt&&!s.turns){s.turns=1;spinBy(TAU*.22,s.dial*.9);}
    if(t>=s.openAt&&!s.on){s.on=1;self.postMessage({opened:true});s.dialAt=-9;s.splash=t+.08;s.splashAmount=1;s.hit=[t+1.05,-9];}
  }
  const u=t-s.openAt,calm=s.on&&u>1.35&&s.trip<0;
  if(waiting&&known&&(waiting.quiet&&s.on||waiting.now&&s.trip>=0)||waiting?.now&&s.trip>=0)take();
  if(waiting){if(!known||!s.on){if(calm||!s.on)take();}else if(s.trip<0){if(s.rise>.12){s.out=1;}else if(t-s.swapAt>.35)take();}}
  if(s.out&&!waiting)s.out=0;
  if(!known){s.show=Math.max(0,s.show-dt/.6);s.rise=Math.max(0,s.rise-dt*4);}else if(calm){s.show=Math.min(1,s.show+dt/1.1);s.rise=s.out?Math.max(0,Math.min(s.rise,2.6)-dt*5.2):Math.min(9,s.rise+dt*1.25);if(!s.out&&s.rise>1.75&&s.surfaced<0&&!PLACES[place]?.bare){s.surfaced=t;s.splash=t;s.splashAmount=.34;strike();}}
  const before=s.spin,x=(t-s.spinAt)/s.spinFor;if(x<=1.05)s.spin=s.from+(s.to-s.from)*ss(0,1,x);else s.spin+=dt*.018;s.speed=dt?(s.spin-before)/dt:0;
  // the way through the gate to another place
  if(s.trip>=0){s.trip+=dt;if(s.trip>=.55&&place!==next){place=next;arrive();}if(s.trip>=1.02){s.trip=-1;s.dive=false;s.arrived=t;}}
}
function arrive(){if(mode==='shut')shut();else if(mode==='dial')dial(.12,s.trip>=0?.35:.05);else if(mode==='first')dial();else{if(s.closed||!s.on)settle();s.rise=0;s.surfaced=-9;s.splash=t+.4;s.splashAmount=.25;s.hit=[t+.45,-9];if(s.dive){s.rise=4;s.show=1;s.surfaced=t+.3;s.splashAmount=.3;}}}
function paint(){
  if(!place)return;resize();const W=canvas.width,H=canvas.height,p=PLACES[place],u=t-s.openAt,q=scene;
  const swap=s.swapAt>0?ss(0,1.1,t-s.swapAt):1,tint=go_(colour[0],colour[1],swap),gateC=go_([.10,.62,1],tint,s.show*.38);
  const go=s.trip>=0?s.trip:-1,inn=go>=0?ss(0,.42,go)**2:0,tunnel=go>=0?ss(.26,.44,go)*(1-ss(.74,1.02,go)):0,past=go>=.55,land=s.arrived>0||past?1-ss(0,1,past?(go-.70)/1.1:(t-s.arrived+.32)/1.1):0;
  const push=u>0?ss(0,.25,u)*(1-ss(.5,1.5,u)):0,shake=still?0:.0035*push+.0014*Math.max(0,...s.lit.map(f=>t>=f?Math.exp(-(t-f)*10):0))*(s.on?.25:1);
  const zoom=(past?1:1+inn*3.6)*(1+land*.42)*(1+.012*Math.sin(t*.23));let vx=flip<0?1-p.x:p.x,vy=p.y;const wide=W/H;if(wide<1.25)vx=.5;const k=past?0:inn;vx=mix(vx,.5,k);vy=mix(vy,.5,k);
  vx+=shake*Math.sin(t*71);vy+=shake*1.6*Math.sin(t*83+1);const view=[vx,vy,Math.max(p.s,wide>2.6?p.s*1.06:0)*zoom],dolly=.05*Math.sin(t*.19)+land*-.13+(past?0:inn*.5)+push*.05,stand=[lean[0]*1.5+p.look*.42*flip,lean[1]*1.3];
  const flick=still?1:1+.12*Math.sin(t*9.1)+.10*Math.sin(t*13.7+1.3)+.08*Math.sin(t*23.1+.4),lamp=s.on?ss(0,.1,u)*(1+3.4*push+(still?0:.05*Math.sin(t*1.9)+.03*Math.sin(t*4.3))+voice*.8+.9*(s.surfaced>0?Math.exp(-(t-s.surfaced)*2.6):0)):.03+.05*s.locks/8;
  const bind=(o,n,x,unit)=>{g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,x);g.uniform1i(o.u(n),unit);};
  g.bindFramebuffer(g.FRAMEBUFFER,big.f);g.viewport(0,0,W,H);g.disable(g.BLEND);g.useProgram(q.p);g.bindVertexArray(blank);
  ['temple','mask','ring','ringlight','grain','flame'].forEach((n,i)=>bind(q,n,base[n],i));bind(q,'pic0',film[0]||base.none,6);bind(q,'pic1',film[1]||base.none,7);bind(q,'poster',poster||base.none,8);
  const f1=(n,v)=>g.uniform1f(q.u(n),v);g.uniform2f(q.u('res'),W,H);g.uniform2f(q.u('lean'),...stand);g.uniform3f(q.u('view'),...view);g.uniform4f(q.u('as'),ratio[0],ratio[1],shape,0);g.uniform3f(q.u('gateC'),...gateC);
  f1('t',t);f1('spin',s.spin);f1('speed',still?0:s.speed);f1('on',s.on);f1('open',s.on?Math.min(still?9:u,99):-1);f1('rise',s.rise);f1('swap',swap);f1('show',s.show);f1('voice',voice*(s.on?1:0));f1('lamp',lamp);f1('dolly',still?0:dolly);f1('tunnel',tunnel);f1('warm',p.warm);f1('cold',p.cold);f1('bare',p.bare?1:0);f1('flick',flick);f1('bloom',inn*(past?0:.10));{const e=PLACES[next]||p;g.uniform3f(q.u('spot'),wide<1.25?.5:flip<0?1-e.x:e.x,e.y,e.s*(1+(past?land:1)*.42)*(1+.012*Math.sin(t*.23)));}f1('ahead',s.dive&&go>=0?ss(.24,1.0,go):0);
  g.uniform2f(q.u('hits'),...s.hit.map(h=>h>0&&t>=h&&!still?t-h:-1));g.uniform3fv(q.u('locks[0]'),LOCKS.flatMap(([x,y],i)=>[x,y,(i<s.locks?.30+.08*Math.sin(t*1.4+i):.0)+(t>=s.lit[i]&&s.lit[i]>0?1.5*Math.exp(-(t-s.lit[i])*3.2):0)+voice*.9]));
  g.drawArrays(g.TRIANGLES,0,3);
  if(!still&&tunnel<.6){const d=drops;g.useProgram(d.p);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_COLOR);g.uniform2f(d.u('res'),W,H);g.uniform2f(d.u('lean'),...stand);g.uniform3f(d.u('view'),...view);g.uniform1f(d.u('t'),t);const splash=t-s.splash;if(s.splash>0&&splash>0&&splash<1.6&&s.on){g.uniform1i(d.u('kind'),0);g.uniform1f(d.u('u0'),splash);g.uniform1f(d.u('amount'),s.splashAmount);g.drawArrays(g.POINTS,0,1400);}g.uniform1i(d.u('kind'),1);g.drawArrays(g.POINTS,0,110);g.uniform1i(d.u('kind'),2);g.drawArrays(g.POINTS,0,150);g.disable(g.BLEND);}
  g.bindFramebuffer(g.READ_FRAMEBUFFER,big.f);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,small.f);g.blitFramebuffer(0,0,W,H,0,0,small.w,small.h,g.COLOR_BUFFER_BIT,g.LINEAR);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,small.x);g.generateMipmap(g.TEXTURE_2D);
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,W,H);g.useProgram(final_.p);bind(final_,'img',big.x,0);bind(final_,'small',small.x,1);g.uniform2f(final_.u('res'),W,H);g.uniform1f(final_.u('t'),still?0:t);g.uniform1f(final_.u('shake'),still?0:push+tunnel*1.6);g.drawArrays(g.TRIANGLES,0,3);
}
const pixel=new Uint8Array(4);function time(){paint();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);const a=performance.now();paint();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);return performance.now()-a;}
function fit(cost){if(cost>15&&scale>.7){scale=Math.max(.7,scale*Math.sqrt(13/cost));resize();cost=time();}else if(scale<1&&cost<9){scale=Math.min(1,scale*Math.sqrt(12/cost));resize();cost=time();}skip=cost>17?1:0;return cost;}
/** Something is happening, so every picture counts. */
const busy=()=>s.dialAt>0||t-s.openAt<2.5||s.rise<4&&known||s.trip>=0||voice>.05||t-s.arrived<1.2;
function loop(){
  asked=0;if(!run||still||!ready)return;asked=requestAnimationFrame(loop);if(++turn%(skip+1))return;
  const at=performance.now(),dt=Math.min(.1,(at-then)/1000);then=at;t+=dt;step(dt);frames++;
  if(frames%240===0&&!busy()){const cost=fit(time());self.postMessage({cost,share:scale,skip});}else paint();
}
function go(){if(!ready||!place)return;if(still){t+=2;s.trip=-1;s.arrived=-9;if(next)place=next;mode==='shut'?shut():settle();paint();}else if(run&&!asked){then=performance.now();asked=requestAnimationFrame(loop);}}
function visit(name,how,first){
  if(!PLACES[name])name='library';if(name===want&&how===mode)return;const same=name===want;want=name;mode=how;next=name;
  if(first||!place){place=name;t=Math.max(t,20);if(still)settle();const c=fit(time());arrive();self.postMessage({ready:true,cost:c,share:scale,skip});}else if(same)arrive();else if(!still)s.trip=s.trip>=0&&s.trip<.55?s.trip:s.on&&!s.closed?0:.42;go();
}
async function start(){
  try{
    g=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});if(!g)throw new Error('no webgl2');canvas.addEventListener('webglcontextlost',()=>{run=false;self.postMessage({failed:true});});
    base.aniso=g.getExtension('EXT_texture_filter_anisotropic');scene=program(FULL,SCENE);final_=program(FULL,FINAL);drops=program(DROPS,DROP);blank=g.createVertexArray();base.grain=noise();const none=new OffscreenCanvas(2,2);none.getContext('2d').fillRect(0,0,2,2);base.none=texture(none);
    const [temple,mask,ring,light,flame]=await Promise.all(['temple.webp','mask.webp','ring.webp','ringlight.png','flame.webp'].map(picture));
    base.temple=texture(temple,{wrap:g.MIRRORED_REPEAT,mips:true});base.mask=texture(mask,{wrap:g.MIRRORED_REPEAT});base.ring=texture(ring,{wrap:g.REPEAT});base.ringlight=texture(light,{wrap:g.REPEAT});base.flame=texture(flame);for(const b of [temple,mask,ring,light,flame])b.close();
    ready=true;const f=first;first=null;if(f)visit(f.place,f.mode,true);
  }catch(error){self.postMessage({failed:true,why:String(error.message)});}
}
let first=null;
self.onmessage=({data:d})=>{
  if(d.size)size=d.size;if('still' in d)still=d.still;if('run' in d)run=d.run;if(d.aim)aim=d.aim;if('amp' in d)voiceTo=d.amp;if('flip' in d)flip=d.flip;
  if(d.splash&&s.on&&!still){strike();if(t-s.openAt>1.3){s.splash=t;s.splashAmount=.13;}}
  if(d.film===null){waiting?.bitmap.close();waiting?.poster?.close();waiting=null;known=false;}
  if(d.film){waiting?.bitmap.close();waiting?.poster?.close();waiting=d.film;if(still&&ready)take();}
  if(d.canvas){canvas=d.canvas;first=d.goal;start();return;}
  if(d.goal){if(!ready)first=d.goal;else visit(d.goal.place,d.goal.mode);}
  if(d.test&&ready){const n=Math.round(d.test*60);for(let i=0;i<n;i++){t+=1/60;frames++;step(1/60);}if(d.draw){paint();g.finish();}self.postMessage({drawn:t});return;}
  go();
};
