// Draws the two rooms of the cinema and the gallery themes. The rooms were rendered once, light by light; here the film that is chosen
// lights them again: by night it falls through the dark on the screen and on the curtain, by day the sun of the hour falls through the roof on the wall it hangs on.
const ROOT='/assets/room/',GRID_W=1920,GRID_H=1080,PW=1920,PH=1080;
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x);},mix=(a,b,k)=>a+(b-a)*k,io=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2,mix3=(a,b,k)=>a.map((x,i)=>mix(x,b[i],k));
const NOISE=`float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}float fbm(vec3 p){return vn(p)*.5+vn(p*2.03+3.1)*.28+vn(p*4.1+7.7)*.22;}\n`;
// uv counts from the top of the picture, as the plates do.
const FULL=`out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);}`;
const CAM=`uniform vec3 eye;uniform vec2 lens;uniform vec4 crop;vec4 clip(vec3 p){vec3 d=p-eye;vec4 q=vec4(d.x*lens.x,(d.z-lens.y*d.y)*lens.x*16./9.,d.y*1.0002-.1,d.y);q.xy=q.xy*crop.xy+crop.zw*q.w;return q;}
vec3 ray(vec2 uv){vec2 n=(vec2(uv.x*2.-1.,1.-uv.y*2.)-crop.zw)/crop.xy;return vec3(n.x/lens.x,1.,n.y/(lens.x*16./9.)+lens.y);}\n`;
const MESH=CAM+`layout(location=0) in vec3 at;uniform ivec2 cells;out vec2 uv;out vec3 P;void main(){int n=cells.x+1;uv=vec2(gl_VertexID%n,gl_VertexID/n)/vec2(cells);P=at;gl_Position=clip(at);}`;
// The film that is on the wall, or on its way there. A tall picture hangs whole on a soft copy of itself.
const FILM=NOISE+`in vec2 uv;out vec4 o;uniform sampler2D a,b;uniform float k,za,zb,t,flip;uniform vec2 as,has;uniform int day;
vec3 one(sampler2D s,vec2 u,float z,float l,float r,float h){float e=h;if(h<.05)return day==0?vec3(0.):vec3(.66,.56,.43);u=(u-.5)/z;if(flip<0.)u.x=-u.x;const float R=16./9.;if(r>1.25){vec2 w=r>R?vec2(R/r,1.):vec2(1.,r/R);vec2 q=u*w+.5;if(r<R)q.y=u.y*w.y+mix(.5,w.y*.5,.55);return textureLod(s,q,l).rgb*e;}
  vec3 back=textureLod(s,u*vec2(1.,r/R)+vec2(.5,.35),6.).rgb*.30;vec2 q=vec2(u.x*R/r,u.y)+.5;vec2 m=smoothstep(vec2(-.004),vec2(.004),q)*(1.-smoothstep(vec2(.996),vec2(1.004),q));return mix(back,textureLod(s,clamp(q,0.,1.),l).rgb,m.x*m.y)*e;}
void main(){vec2 v=vec2(uv.x,1.-uv.y);if(k>=1.){o=vec4(one(b,v,zb,0.,as.y,has.y),1);return;}
if(day==0){float n=fbm(vec3(v*vec2(5.,3.),t*.4)),e=k*1.7-.35-(v.x*.75+n*.45-.1),m=smoothstep(-.10,.10,e),hot=exp(-e*e*70.)*step(.001,k);float la=smoothstep(0.,.5,k)*4.,lb=(1.-smoothstep(.45,1.,k))*4.;o=vec4(mix(one(a,v,za,la,as.x,has.x),one(b,v,zb,lb,as.y,has.y),m)+hot*vec3(1.6,.75,.28)*(.4+n),1);}
else{float N=18.,i=floor(v.x*N),l=fract(v.x*N)-.5,q=clamp(k*1.75-i/N*.75,0.,1.);q=q*q*(3.-2.*q);float c=cos(q*3.14159265),w=max(abs(c),.0001);vec2 u=vec2((i+.5+l/w)/N,v.y);bool on=abs(l)<w*.5;vec3 f=c>0.?one(a,u,za,0.,as.x,has.x):one(b,u,zb,0.,as.y,has.y);float s=mix(.35,1.,pow(w,.7))*(1.+.35*sin(q*3.14159)*(c>0.?-1.:1.)*l*2.);o=vec4(on?f*s:vec3(.012,.009,.007),1);}}`;
const CELLS=`in vec2 uv;out vec4 o;uniform sampler2D film;uniform float l;void main(){o=vec4(textureLod(film,vec2(uv.x,1.-uv.y),l).rgb,1);}`;
const POST=NOISE+`in vec2 uv;out vec4 o;uniform sampler2D a,soft_,air;uniform vec2 res;uniform float gain,t,bloom,vig,fade,flip;vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 v=vec2(flip<0.?1.-uv.x:uv.x,1.-uv.y),d=v-.5;float r=dot(d,d);vec3 c=vec3(texture(a,v+d*r*.0022).r,texture(a,v).g,texture(a,v-d*r*.0022).b);vec3 b=(textureLod(soft_,v,1.).rgb+textureLod(soft_,v,2.).rgb+textureLod(soft_,v,3.).rgb*1.2+textureLod(soft_,v,4.).rgb*1.2)/4.4;vec2 e=.8/vec2(textureSize(air,0));c+=(texture(air,v+e).rgb+texture(air,v-e).rgb+texture(air,v+vec2(e.x,-e.y)).rgb+texture(air,v-vec2(e.x,-e.y)).rgb)*.25;c+=b*bloom;c*=1.-vig*r*1.6;c=pow(aces(c*gain),vec3(1./2.2));c+=(h1(vec3(gl_FragCoord.xy,fract(t*7.13)*91.))-.5)*.014;o=vec4(c*fade,1);}`;

const EDGE=`in vec2 uv;out vec4 o;uniform sampler2D a;float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){vec2 v=vec2(uv.x,1.-uv.y),e=1./vec2(textureSize(a,0));vec3 m=textureLod(a,v,0.).rgb;float n=L(textureLod(a,v+vec2(0,e.y),0.).rgb),s=L(textureLod(a,v-vec2(0,e.y),0.).rgb),w=L(textureLod(a,v-vec2(e.x,0),0.).rgb),q=L(textureLod(a,v+vec2(e.x,0),0.).rgb),c=L(m),lo=min(c,min(min(n,s),min(w,q))),hi=max(c,max(max(n,s),max(w,q))),g=hi-lo;o=vec4(m,1);if(g<max(.035,hi*.10))return;
float nw=L(textureLod(a,v+vec2(-e.x,e.y),0.).rgb),ne=L(textureLod(a,v+e,0.).rgb),sw=L(textureLod(a,v-e,0.).rgb),se=L(textureLod(a,v+vec2(e.x,-e.y),0.).rgb);vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));float k=max((nw+ne+sw+se)*.03125,.0078);d=clamp(d/(min(abs(d.x),abs(d.y))+k),-6.,6.)*e;
vec3 A=.5*(textureLod(a,v+d*(1./3.-.5),0.).rgb+textureLod(a,v+d*(2./3.-.5),0.).rgb),B=A*.5+.25*(textureLod(a,v-d*.5,0.).rgb+textureLod(a,v+d*.5,0.).rgb);float l=L(B);o=vec4(l<lo||l>hi?A:B,1);}`;

// ---- night
const N_LIT=`in vec2 uv;out vec4 o;uniform sampler2D house,led,tint,cells6;uniform sampler2DArray tiles;uniform float kh,kl,kf;uniform vec2 gap;vec3 d(vec3 x){return pow(x,vec3(2.6))*.6;}
void main(){vec2 v=vec2(uv.x,1.-uv.y);vec3 c=d(texture(house,v).rgb)*kh+d(texture(led,v).rgb)*kl,tn=texture(tint,v).rgb;for(int i=0;i<6;i++){vec3 q=d(texture(tiles,vec3(v,float(i))).rgb);for(int j=0;j<3;j++){int n=i*3+j;float x=(float(n%6)+.5)/6.;c+=tn*q[j]*texelFetch(cells6,ivec2(n%6,n/6),0).rgb*kf*smoothstep(gap.x-.08,gap.x+.08,x)*(1.-smoothstep(gap.y-.08,gap.y+.08,x));}}o=vec4(c,1);}`;
const N_ROOM=`in vec2 uv;in vec3 P;out vec4 o;uniform sampler2D lit,film;uniform float kf,zoom;uniform vec4 S;void main(){vec3 c=texture(lit,uv).rgb;vec2 s=vec2((P.x-S.x)/S.y,(S.z+S.w-P.z)/S.w),gx=dFdx(s)*.8,gy=dFdy(s)*.8;if(P.y>.02&&P.y<.12&&s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.)c=textureGrad(film,(s-.5)/zoom+.5,gx,gy).rgb*.44*kf+c*.15;o=vec4(c,1);}`;
// The curtain hangs on one plane before the screen. The film can be thrown on its folds.
const N_CLOTH_V=CAM+`uniform vec3 eye0;uniform vec2 lens0;uniform vec4 S;out vec2 uv;out vec2 s;void main(){vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);uv=q;float d=-.42-eye0.y;vec3 p=vec3(eye0.x+(q.x*2.-1.)/lens0.x*d,-.42,eye0.z+((1.-q.y*2.)/(lens0.x*16./9.)+lens0.y)*d);s=vec2((p.x-S.x)/S.y,(S.z+S.w-p.z)/S.w);vec4 g=clip(p);gl_Position=vec4(g.xy,-.9*g.w,g.w);}`;
const N_CLOTH=`in vec2 uv,s;out vec4 o;uniform sampler2DArray shape,alpha;uniform sampler2D film,rc,ra;uniform float f,kl,kf,kp;uniform int rest;
void main(){vec4 q=rest==1?vec4(texture(rc,uv).rgb,texture(ra,uv).r):vec4(texture(shape,vec3(uv,floor(f+.5))).rgb,texture(alpha,vec3(uv,floor(f+.5))).r);if(q.a<.01)discard;vec3 l=pow(q.rgb,vec3(2.2))*.8,v=vec3(1.,.36,.24),c=v*l.r*vec3(1.,.55,.28)*1.25*kl;vec2 e=smoothstep(vec2(-.03),vec2(.05),s)*(1.-smoothstep(vec2(.95),vec2(1.03),s));c+=mix(vec3(.55),v,.45)*l.g*textureLod(film,s,1.).rgb*e.x*e.y*kp*1.5;c+=v*l.b*textureLod(film,vec2(.5),8.5).rgb*kf*.35;o=vec4(c*q.a,q.a);}`;
const N_AIR=NOISE+CAM+`in vec2 uv;out vec4 o;uniform sampler2D film;uniform vec3 J;uniform vec4 S;uniform float t,k,stop;
void main(){vec3 r=ray(uv);float d1=stop-eye.y,j=h1(vec3(gl_FragCoord.xy,fract(t*3.7)*57.));vec3 a=vec3(0),far=textureLod(film,vec2(.5),9.).rgb*.15;const int N=26;for(int i=0;i<N;i++){float s=(float(i)+j)/float(N);s=s*s*.88+.12*s;float d=.25+s*(d1-.25);vec3 X=eye+r*d;float m=(X.y-J.y)/(0.-J.y);vec3 q=J+(X-J)/m;vec2 u=vec2((q.x-S.x)/S.y,(S.z+S.w-q.z)/S.w),e=smoothstep(vec2(0.),vec2(.03),u)*(1.-smoothstep(vec2(.97),vec2(1.),u));if(e.x*e.y<=0.)continue;float w=smoothstep(.30,.72,fbm(vec3(X.x*.55+t*.05,X.y*.35-t*.10,X.z*.8-t*.03)))*1.35+.22;a+=(textureLod(film,u,3.2).rgb*.85+far)*e.x*e.y*w/(m*m*2.2+.05)*(2.*s*.88+.12)*(d1/float(N));}o=vec4(a*k*.0135,1);}`;
const DOT=`in vec4 c;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;o=vec4(c.rgb*smoothstep(1.,.25,r),1);}`;
const N_DUST=NOISE+CAM+`uniform vec3 J;uniform vec4 S;uniform float t,k,px;uniform sampler2D film;out vec4 c;void main(){float i=float(gl_VertexID);vec3 q=vec3(h1(vec3(i,1.3,7.1)),h1(vec3(i,5.7,2.9)),h1(vec3(i,9.1,4.3))),v=vec3(sin(t*.21+i)*.16+sin(t*.6+i*2.)*.03,-t*.05,cos(t*.17+i*1.7)*.14+t*.018),X=vec3(-6.5,-10.6,.6)+vec3(8.5,10.,4.9)*fract(q+v/vec3(8.5,10.,4.9));float dy=X.y-eye.y;gl_Position=dy<.2?vec4(9):vec4(clip(X).xy,0,dy);float m=(X.y-J.y)/(0.-J.y);vec3 p=J+(X-J)/m;vec2 u=vec2((p.x-S.x)/S.y,(S.z+S.w-p.z)/S.w),e=smoothstep(vec2(0.),vec2(.05),u)*(1.-smoothstep(vec2(.95),vec2(1.),u));float z=mix(1.4,3.6,h1(vec3(i,3.3,8.8)))*4.2/max(dy,.8);gl_PointSize=clamp(z*px,1.3,20.);float fl=.35+.65*pow(.5+.5*sin(t*(1.+h1(vec3(i))*2.)+i*3.),3.);c=vec4((textureLod(film,u,5.).rgb+.05)*e.x*e.y*fl*k/(m*1.6+.1)*min(1.,18./(z*z+3.)),1);}`;

// ---- day
const SUN=NOISE+`uniform vec3 D;uniform sampler2D shade;uniform vec4 S;uniform float t,wind;const float RX=4.9,HH=6.4;const vec3 T=vec3(3.75,-1.45,.42);const float TS=.74;
float band(float x,float a,float s){return smoothstep(-s,s,a-abs(x));}
float open_(vec3 p){float sr=(RX+.25-p.x)/max(D.x,.0001),wy=p.y+D.y*sr,wz=p.z+D.z*sr,b=.012+min(sr,30.)*.0075;if(D.x>.001&&wz<HH){float v=0.;for(int i=0;i<4;i++){float y=-1.75-2.6*float(i);v=max(v,band(wy-y,1.,b)*smoothstep(-b,b,wz-.32)*smoothstep(-b,b,5.2-wz)*(1.-.85*band(wz-2.9,.03,b*.5)));}return v;}
  float s=(HH+.3-p.z)/D.z,x=p.x+D.x*s,c=.012+s*.0075,f=abs(fract((x+7.6)/.95+.5)-.5)*.95;return smoothstep(-c,c,f-.24-.16*D.x)*step(x,RX+3.);}
float leaves(vec3 p){vec2 h=normalize(D.xy);float k=dot(D.xy,h),s=dot(T.xy-p.xy,h)/k;if(s<=.02)return 1.;vec3 X=p+D*s;float hh=(X.z-T.z)/TS;vec2 u=vec2(dot(X.xy-T.xy,vec2(-h.y,h.x))/TS/4.6+.5,(2.4-(hh+.42))/4.6+.5);float w=clamp(hh*.45,0.,1.4);u+=vec2(sin(t*1.1+hh*1.3)*.006+sin(t*2.7+X.x*4.+hh*5.)*.0022,cos(t*2.1+X.x*5.)*.0016)*w*wind;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return 1.;float l=clamp(log2(1.+s*6.5),0.,6.);vec2 e=exp2(l)*.8/vec2(textureSize(shade,0));float a=textureLod(shade,u+e,l).r+textureLod(shade,u-e,l).r+textureLod(shade,u+vec2(e.x,-e.y),l).r+textureLod(shade,u-vec2(e.x,-e.y),l).r;return 1.-.93*a*.25;}
float niche(vec3 p){if(p.y<.02)return 1.;float s=-p.y/D.y;vec3 X=p+D*s;float b=.01+s*.01;return smoothstep(-b,b,X.x-S.x+.35)*smoothstep(-b,b,S.x+S.y+.35-X.x)*smoothstep(-b,b,X.z-S.z+.35)*smoothstep(-b,b,S.z+S.w+.35-X.z);}
float sun(vec3 p){float o=open_(p);return o<=0.?0.:o*leaves(p)*niche(p);}
float net(vec2 p,float tm){float c=0.;vec2 q=p;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<3;i++){vec2 w=q+.35*vec2(sin(q.y*1.7+tm*1.1+float(i)),cos(q.x*1.5-tm*.9));float a=abs(sin(w.x*1.3+tm*.4)+sin(w.y*1.6-tm*.35))*.5;c+=pow(1.-a,9.)*(1.-.22*float(i));q=m*q*.72+3.1;}return c;}\n`;
const D_LIT=`in vec2 uv;out vec4 o;uniform sampler2D sky,garden,warm,a0,a1,cells6;uniform float ka,kw,kf;uniform vec3 sunc,skyc;vec3 d(vec3 x,float m){return pow(x,vec3(2.4))*m;}
void main(){vec2 v=vec2(uv.x,1.-uv.y);vec3 g_=d(texture(garden,v).rgb,1.6),c=(d(texture(sky,v).rgb,.7)*skyc*1.05+g_*(skyc*.5+sunc*.35))*ka+d(texture(warm,v).rgb,.7)*sunc*kw,q=d(texture(a0,v).rgb,.7),r=d(texture(a1,v).rgb,.7);for(int j=0;j<3;j++){int x=j*2;c+=(q[j]*(texelFetch(cells6,ivec2(x,0),0).rgb+texelFetch(cells6,ivec2(x+1,0),0).rgb)*.5+r[j]*(texelFetch(cells6,ivec2(x,2),0).rgb+texelFetch(cells6,ivec2(x+1,2),0).rgb)*.5)*kf;}o=vec4(c,1);}`;
const D_ROOM=SUN+`in vec2 uv;in vec3 P;layout(location=0) out vec4 o;layout(location=1) out vec4 op;uniform sampler2D lit,garden,alb,nor,film;uniform float ka,ks,zoom;uniform vec3 sunc,skyc;
void main(){op=vec4(P,1);vec2 s=vec2((P.x-S.x)/S.y,(S.z+S.w-P.z)/S.w),gx=dFdx(s)*.8,gy=dFdy(s)*.8;if(P.x>8.){o=vec4(pow(texture(garden,uv).rgb,vec3(2.4))*1.6*(skyc*.55+sunc*.42)*ka*1.5,1);return;}
vec3 A=pow(texture(alb,uv).rgb,vec3(2.2)),N=normalize(texture(nor,uv).rgb*2.-1.),c=texture(lit,uv).rgb;float nd=max(dot(N,D),0.),v=nd>0.?sun(P)*nd:0.;
if(P.y>.40&&P.y<.46&&s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.){vec3 f=textureGrad(film,(s-.5)/zoom+.5,gx,gy).rgb;o=vec4(f*(1.02+.5*v*sunc*ks)+v*sunc*ks*.030+c*.02,1);return;}
c+=A*v*sunc*ks;
// light that the water throws up on the stone
if(P.y>-.02&&P.z<4.6){float w=exp(-P.z*.62)*smoothstep(-.02,.1,P.z);c+=A*net(vec2(P.x*1.25+P.z*.35,P.z*2.0),t*1.15)*w*sunc*ks*.30*smoothstep(.05,.3,D.z);}
if(P.z<-.03&&P.z>-.08&&P.y>-2.4&&P.y<-.5){c=vec3(.20,.33,.31)*(ka*.20*skyc+sunc*ks*open_(P)*leaves(P)*(.10+.42*net(P.xy*2.1,t*1.3)));op.w=2.;}else if(P.z<.02&&P.z>-.03&&P.y<.1)op.w=3.;o=vec4(c,1);}`;
const D_TREE_V=CAM+`uniform vec3 eye0;uniform vec2 lens0;out vec2 uv;out float hh;void main(){vec2 q=mix(vec2(.52,.10),vec2(1.),vec2(gl_VertexID&1,(gl_VertexID>>1)&1));uv=q;float d=-1.45-eye0.y;vec3 p=vec3(eye0.x+(q.x*2.-1.)/lens0.x*d,-1.45,eye0.z+((1.-q.y*2.)/(lens0.x*16./9.)+lens0.y)*d),b=vec3(3.75,-1.45,.42);p=b+(p-b)*.74;hh=(p.z-.42)/.74;vec4 g=clip(p);gl_Position=vec4(g.xy,-.9*g.w,g.w);}`;
const D_TREE=`in vec2 uv;in float hh;layout(location=0) out vec4 o;layout(location=1) out vec4 op;uniform sampler2D ta,ts,al;uniform float t,wind,ka,ks;uniform vec3 sunc,skyc;void main(){float w=clamp(hh*.45,0.,1.4);vec2 u=uv+vec2(sin(t*1.1+hh*1.3)*.0032+sin(t*2.7+uv.x*17.+hh*5.)*.0011,cos(t*2.1+uv.x*21.)*.0011)*w*wind;float a=texture(al,u).r;if(a<.02)discard;o=vec4(pow(texture(ta,u).rgb,vec3(2.2))*skyc*ka*1.1+pow(texture(ts,u).rgb,vec3(2.2))*sunc*ks*1.1,a);op=vec4(0);}`;
// The pool and the wet floor give the room back.
const D_WET=SUN+CAM+`in vec2 uv;out vec4 o;uniform sampler2D a,soft_,p;uniform vec3 sunc;uniform float ks;vec2 pr(vec3 X){vec4 q=clip(X);return q.xy/q.w*.5+.5;}
float hgt(vec2 q){return vn(vec3(q*2.2+vec2(t*.25,t*.1),t*.45))*.6+vn(vec3(q*5.1-vec2(t*.2,t*.3),t*.7))*.28+vn(vec3(q*11.,t*1.1))*.12;}
void main(){ivec2 ip=ivec2(gl_FragCoord.xy);vec4 q=texelFetch(p,ip,0);vec3 c=texelFetch(a,ip,0).rgb;if(q.w>1.5){vec3 V=normalize(ray(uv));bool w=q.w<2.5;vec3 N=vec3(0,0,1);if(w){float e=.02,h=hgt(q.xy);N=normalize(vec3(-(hgt(q.xy+vec2(e,0))-h)/e*.020,-(hgt(q.xy+vec2(0,e))-h)/e*.020,1.));}vec3 R=reflect(V,N);R.z=max(R.z,.01);float s=(0.-q.y)/max(R.y,.001),s2=(4.9-q.x)/max(R.x,.0001),m=min(s,s2);vec3 X=q.xyz+R*m;vec2 u=clamp(pr(X),.001,.999);float F=.03+.97*pow(1.-max(dot(-V,N),0.),5.);F=w?clamp(F+.10,0.,1.):clamp(F*.62+.03,0.,.5);
  vec3 f=w?textureLod(a,u,0.).rgb:textureLod(soft_,u,clamp(m*.55-.4,0.,3.)).rgb;if(X.z>6.4)f=vec3(1.,1.05,1.1)*.9;c=mix(c,f,F);if(w)c+=sunc*pow(max(dot(R,D),0.),900.)*open_(q.xyz)*9.*ks;}o=vec4(c,1);}`;
const D_AIR=SUN+CAM+`in vec2 uv;out vec4 o;uniform sampler2D p;uniform vec3 sunc;uniform float ks,air;void main(){vec4 q=textureLod(p,vec2(uv.x,1.-uv.y),0.);vec3 r=ray(uv),V=normalize(r);float dist=min(q.w>.5?q.y-eye.y:9.,11.4),j=h1(vec3(gl_FragCoord.xy,fract(t*3.7)*57.)),ac=0.;for(int i=0;i<16;i++){float d=.4+(float(i)+j)/16.*(dist-.4);vec3 X=eye+r*d;ac+=open_(X)*(.55+.9*vn(vec3(X.xy*.8+t*.06,X.z*1.1-t*.04)));}float ph=.55+.45*pow(max(dot(V,normalize(vec3(D.x,abs(D.y),D.z))),0.),2.);o=vec4(sunc*ks*ac/16.*dist*air*.0105*ph,1);}`;
const D_MOTE=SUN+CAM+`uniform float ks,px;uniform vec3 sunc;out vec4 c;void main(){float i=float(gl_VertexID);vec3 q=vec3(h1(vec3(i,1.3,7.1)),h1(vec3(i,5.7,2.9)),h1(vec3(i,9.1,4.3))),b=vec3(11.5,9.6,5.4),v=vec3(sin(t*.21+i)*.2,-t*.03,cos(t*.17+i*1.7)*.15+t*.03),X=vec3(-7.,-10.2,.3)+b*fract(q+v/b);float dy=X.y-eye.y;gl_Position=dy<.2?vec4(9):vec4(clip(X).xy,0,dy);float z=mix(1.4,3.2,h1(vec3(i,3.3,8.8)))*4./max(dy,.8);gl_PointSize=clamp(z*px,1.4,18.);float fl=pow(.5+.5*sin(t*(1.+h1(vec3(i))*2.)+i*3.),3.);c=vec4(sunc*open_(X)*fl*ks*.35*min(1.,14./(z*z+3.)),1);}`;

let g,canvas,kind='night',size={w:1600,h:900},still=false,run=true,ready=false,failed=false,scale=1,skip=0,turn=0,frames=0,t=20,then=0,asked=0,flip=1,aim=[0,0],lean=[0,0],voice=0,voiceTo=0,hour=9.4,first=null,seed=0;
const P={},T={},R={};let mesh=null,plain=null,none=null;
let film=[null,null],ratio=[1.6,1.6],has=[0,0],swapAt=-99,shownAt=[0,0],waiting=null,wantNone=false,empty=true;
const goal={place:'',push:0,open:1,house:.42,led:1,lean:0,hour:0,sun:1,film:1},now={push:0,open:0,house:0,led:0,lean:0,hour:5.75,film:0,fade:0,sun:1};let bornAt=0,pushFrom=0,pushAt=-99,hourFrom=5.75,hourAt=-99,hourFor=4.6,filmId=0,filmKey='',openFrom=0,openAt=-99,openFor=2.6,litKey='';
/** What each place does with the room. `push` 1 stands before the picture alone. */
const NIGHT={home:[0,1,.42,1,0],movie:[.05,1,.30,1,-.3],series:[.05,1,.30,1,.6],library:[.03,1,.55,1,.3],live:[0,0,1,1,.2],film:[1,1,0,.1,0],settings:[0,0,1,1,0],talk:[0,0,.16,.7,0]};
const DAY={home:[0,0],movie:[.05,-.3],series:[.05,.6],library:[.03,.3],live:[0,.2],film:[1,0],settings:[0,0],talk:[.04,0]};
function program(vs,fs){const p=g.createProgram();for(const [k,x] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){const h=g.createShader(k);g.shaderSource(h,'#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;\n'+x);g.compileShader(h);g.attachShader(p,h);}g.linkProgram(p);return {p,vs,fs};}
function check(q){if(!g.getProgramParameter(q.p,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(q.p)||g.getAttachedShaders(q.p).map(s=>g.getShaderInfoLog(s)).join(' '));q.u={};const n=g.getProgramParameter(q.p,g.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=g.getActiveUniform(q.p,i);q.u[a.name.replace('[0]','')]=[g.getUniformLocation(q.p,a.name),a.type];}}
let marks=null;
function use(q,v){if(marks)marks(q);g.useProgram(q.p);let unit=0;for(const [k,[l,type]] of Object.entries(q.u)){const x=v[k];if(x===undefined)throw new Error('no '+k);
  if(type===g.SAMPLER_2D||type===g.SAMPLER_2D_ARRAY){g.activeTexture(g.TEXTURE0+unit);g.bindTexture(type===g.SAMPLER_2D?g.TEXTURE_2D:g.TEXTURE_2D_ARRAY,x);g.uniform1i(l,unit++);}
  else if(type===g.FLOAT)g.uniform1f(l,x);else if(type===g.INT)g.uniform1i(l,x);else if(type===g.INT_VEC2)g.uniform2i(l,...x);else if(type===g.FLOAT_VEC2)g.uniform2f(l,...x);else if(type===g.FLOAT_VEC3)g.uniform3f(l,...x);else g.uniform4f(l,...x);}}
const params=(target,mips)=>{g.texParameteri(target,g.TEXTURE_MIN_FILTER,mips?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);g.texParameteri(target,g.TEXTURE_MAG_FILTER,g.LINEAR);for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(target,k,g.CLAMP_TO_EDGE);};
function texture(b,{mips=false,srgb=false,into=null,red=false}={}){const x=into||g.createTexture();g.activeTexture(g.TEXTURE15);g.bindTexture(g.TEXTURE_2D,x);g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);if(red)g.texImage2D(g.TEXTURE_2D,0,g.R8,g.RED,g.UNSIGNED_BYTE,b);else g.texImage2D(g.TEXTURE_2D,0,srgb?g.SRGB8_ALPHA8:g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,b);if(mips)g.generateMipmap(g.TEXTURE_2D);params(g.TEXTURE_2D,mips);return x;}
function target(old,w,h,{mips=0,two=false,depth=false}={}){
  if(old){old.T.forEach(x=>g.deleteTexture(x));g.deleteFramebuffer(old.f);old.d&&g.deleteRenderbuffer(old.d);}
  const f=g.createFramebuffer(),T=[];g.bindFramebuffer(g.FRAMEBUFFER,f);for(let i=0;i<(two?2:1);i++){const x=g.createTexture();g.activeTexture(g.TEXTURE15);g.bindTexture(g.TEXTURE_2D,x);g.texStorage2D(g.TEXTURE_2D,i?1:mips||1,g.RGBA16F,w,h);params(g.TEXTURE_2D,!i&&mips>1);if(i){g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);}g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0+i,g.TEXTURE_2D,x,0);T.push(x);}
  let d=null;if(depth){d=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,d);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,h);g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,d);}
  if(two)g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]);return {f,T,d,w,h,mips};
}
const to=r=>{g.bindFramebuffer(g.FRAMEBUFFER,r?r.f:null);g.viewport(0,0,r?r.w:canvas.width,r?r.h:canvas.height);},mips=r=>{g.activeTexture(g.TEXTURE15);g.bindTexture(g.TEXTURE_2D,r.T[0]);g.generateMipmap(g.TEXTURE_2D);},full=()=>{g.bindVertexArray(plain);g.drawArrays(g.TRIANGLES,0,3);};
function resize(){
  const w=Math.max(64,Math.round(size.w*scale)),h=Math.max(64,Math.round(size.h*scale));if(canvas.width===w&&canvas.height===h&&R.main)return;canvas.width=w;canvas.height=h;const sw=Math.max(32,w>>2),sh=Math.max(32,h>>2);
  R.main=target(R.main,w,h,{depth:true,two:kind==='day'});if(kind==='day')R.wet=target(R.wet,w,h);R.soft=target(R.soft,sw,sh,{mips:5});R.soft2=kind==='day'?target(R.soft2,sw,sh,{mips:5}):R.soft2;R.air=target(R.air,sw,sh);R.flat=target(R.flat,w,h);
}
async function blob(name){const r=await fetch(ROOT+kind+'/'+name);if(!r.ok)throw new Error(name);return createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});}
async function stack(names,w,h,red){const pics=await Promise.all(names.map(blob)),x=g.createTexture();g.activeTexture(g.TEXTURE15);g.bindTexture(g.TEXTURE_2D_ARRAY,x);g.texStorage3D(g.TEXTURE_2D_ARRAY,1,red?g.R8:g.RGBA8,w,h,names.length);g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);pics.forEach((b,i)=>{g.texSubImage3D(g.TEXTURE_2D_ARRAY,0,0,0,i,w,h,1,red?g.RED:g.RGBA,g.UNSIGNED_BYTE,b);b.close();});params(g.TEXTURE_2D_ARRAY,false);return x;}
/** The places of the points of the room come as two pictures: the high and the low half of each number. */
async function build(lo,hi,E){const t0=performance.now();
  const read=b=>{const c=new OffscreenCanvas(PW,PH),d=c.getContext('2d',{willReadFrequently:true});d.drawImage(b,0,0);b.close();return d.getImageData(0,0,PW,PH).data;},[h,l]=(await Promise.all([blob('posh.webp'),blob('posl.webp')])).map(read);
  const n=GRID_W+1,m=GRID_H+1,at=new Float32Array(n*m*3),off=new Uint8Array(n*m);for(let j=0,o=0;j<m;j++)for(let i=0;i<n;i++,o++){const p=(Math.min(PH-1,j*PH/GRID_H|0)*PW+Math.min(PW-1,i*PW/GRID_W|0))*4;let s=0;for(let k=0;k<3;k++){const v=lo[k]+(h[p+k]*256+l[p+k])/65535*(hi[k]-lo[k]);at[o*3+k]=v;s+=v*v;}off[o]=s<4e-6?1:0;}
  // A flat piece of wall is drawn as one piece, up to 32 dots wide.
  const ix=new Uint32Array(GRID_W*GRID_H*6),err=(i,j,z)=>{const a=j*n+i,b=a+z,c=a+z*n,d=c+z;if(off[a]||off[b]||off[c]||off[d])return false;const far=.00022*(at[a*3+1]-E[1]);for(let y=0;y<=z;y+=z>4?2:1)for(let x=0;x<=z;x+=z>4?2:1){const o=a+y*n+x;if(off[o])return false;const N=nrm;if(Math.abs((at[o*3]-at[a*3])*N[0]+(at[o*3+1]-at[a*3+1])*N[1]+(at[o*3+2]-at[a*3+2])*N[2])>far)return false;}return true;},nrm=[0,0,0];
  const plane=(i,j,z)=>{const a=(j*n+i)*3,b=a+z*3,c=a+z*n*3,u=[0,1,2].map(k=>at[b+k]-at[a+k]),w=[0,1,2].map(k=>at[c+k]-at[a+k]);nrm[0]=u[1]*w[2]-u[2]*w[1];nrm[1]=u[2]*w[0]-u[0]*w[2];nrm[2]=u[0]*w[1]-u[1]*w[0];const l=Math.hypot(...nrm);if(l<1e-9)return false;for(let k=0;k<3;k++)nrm[k]/=l;return true;};
  let q=0;const lay=(i,j,z)=>{if(z>1&&i+z<=GRID_W&&j+z<=GRID_H&&plane(i,j,z)&&err(i,j,z)||z===1){const a=j*n+i,b=a+z,c=a+z*n,d=c+z;if(z===1&&(off[a]||off[b]||off[c]||off[d]))return;ix[q++]=a;ix[q++]=b;ix[q++]=c;ix[q++]=b;ix[q++]=d;ix[q++]=c;return;}const h=z>>1;for(const [x,y] of [[0,0],[h,0],[0,h],[h,h]])if(i+x<GRID_W&&j+y<GRID_H)lay(i+x,j+y,h);};
  for(let j=0;j<GRID_H;j+=32)for(let i=0;i<GRID_W;i+=32)lay(i,j,32);
  self.postMessage({pieces:q/6,took:Math.round(performance.now()-t0)});const v=g.createVertexArray();g.bindVertexArray(v);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,at,g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.FLOAT,false,0,0);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ELEMENT_ARRAY_BUFFER,ix.subarray(0,q),g.STATIC_DRAW);g.bindVertexArray(null);return {v,n:q};
}
const cover=()=>{const r=canvas.width/canvas.height,R_=16/9;return r<R_?[R_/r,1]:[1,r/R_];};
/** How the picture of the room lies on a page of another shape: the side with the screen stays, and nothing is left empty. */
function crop(p){const [x,y]=cover();return [x,y,(x-1)*(1-p),-(y-1)*(1-p)*.35];}
const S_N=[-6.15,7.3,1,7.3*9/16],S_D=[-6,7,1.15,7*9/16];
const sunAt=h=>{const e=Math.sin(cl((h-5.6)/13)*Math.PI),el=mix(.10,1.12,e),az=mix(1.05,-.18,cl((h-6)/12)),D=[Math.sin(az)*Math.cos(el),-Math.cos(az)*Math.cos(el)*.92,Math.sin(el)],l=Math.hypot(...D),w=ss(.05,.75,e);return {D:D.map(x=>x/l),sunc:mix3([1.25,.56,.24],[1.08,.96,.80],w),skyc:mix3([.72,.62,.70],[.95,1,1.06],w),k:ss(0,.22,e)};};
function paint(){
  resize();const night=kind==='night',S=night?S_N:S_D,far=night?[13.5,11]:[13.6,11.4],E0=night?[0,-11,2.75]:[-.2,-11.4,2.45],cz=night?2.55:2.72,p=now.push,dr=1-p,tt=still?20:t;
  // the film itself
  const k=swapAt<0?1:cl((t-swapAt)/1.35);g.disable(g.BLEND);g.disable(g.DEPTH_TEST);const fresh=k<1||filmKey!==filmId+' '+flip;if(fresh){filmKey=k<1?'':filmId+' '+flip;to(R.film);use(P.film,{a:film[0]||none,b:film[1]||none,k:k<1?io(k):1,za:1,zb:1,t:tt,flip,as:ratio,has,day:night?0:1});full();mips(R.film);to(R.cells);use(P.cells,{film:R.film.T[0],l:8});full();}
  const f=R.film.T[0];
  const ctr=[S[0]+S[1]/2,-S[1]*far[1]/far[0]+(night?0:.44),S[2]+S[3]/2],lens0=[2*far[1]/far[0],(cz-E0[2])/far[1]],L=still?0:(lean[0]*flip*(night?.55:.3)+now.lean*(night?.16:.09))*dr,sway=still?0:1;
  const eye=[mix(E0[0]+Math.sin(t*.33)*(night?.13:.09)*sway+L,ctr[0],p),mix(E0[1]+(night?.24:.16)+Math.sin(t*.21)*.10*sway,ctr[1],p),mix(E0[2]-(night?.05:0)+Math.sin(t*.27+1)*.05*sway-lean[1]*.12*dr*sway,ctr[2],p)];
  const v={eye,lens:[lens0[0],lens0[1]*dr],crop:crop(p),eye0:E0,lens0,S,film:f,cells6:R.cells.T[0],cells:[GRID_W,GRID_H],lit:R.lit.T[0],t:tt,px:canvas.height/1080,zoom:still?1:1+.06*ss(0,16,t-shownAt[1])};
  if(night){
    const o=now.open,beat=1+voice*1.6,kf=now.film*2.1,kl=now.led*beat;Object.assign(v,T,{J:[S[0]+S[1]/2+1.1,-13.2,5.35],kh:now.house*1.15,kl,kf,f:o*31});
    const ez=o*o*(3-2*o),w=(S[1]/2+.72)*(1-ez)+.98*ez;v.gap=o<.02?[2,-1]:[(w-.62)/S[1],1-(w-.62)/S[1]];
    const key=[now.house,kl,kf,o].map(x=>x.toFixed(3)).join()+(fresh?frames:'');if(key!==litKey){litKey=key;to(R.lit);use(P.lit,v);full();}
    to(R.main);g.clearColor(0,0,0,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.enable(g.DEPTH_TEST);use(P.room,v);g.bindVertexArray(mesh.v);g.drawElements(g.TRIANGLES,mesh.n,g.UNSIGNED_INT,0);g.disable(g.DEPTH_TEST);g.bindVertexArray(plain);
    if(eye[1]<-.6){const end=o<.004?0:o>.996?1:-1;g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);use(P.cloth,{...v,rc:end===1?T.rc1:T.rc0,ra:end===1?T.ra1:T.ra0,rest:end<0?0:1,kl:kl+now.house*.25,kp:now.film*(1-ss(.5,1,o)*.8)});g.drawArrays(g.TRIANGLE_STRIP,0,4);}
    g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);if(!still&&now.film>.01){use(P.dust,{...v,k:now.film*.62*(1-p*.75)});g.drawArrays(g.POINTS,0,1200);}g.disable(g.BLEND);
    to(R.air);use(P.air,{...v,k:now.film*(1-p*.96),stop:-.05});full();
  }else{
    const q=sunAt(now.hour);Object.assign(v,T,{D:q.D,sunc:q.sunc,skyc:q.skyc,ka:mix(.35,.95,q.k),ks:2.25*q.k*now.sun*(1-p*.55)*(1+voice*.5),kw:.75*q.k,kf:.55,wind:still?0:1+.8*Math.sin(t*.45)**2,air:1-p*.8});
    const key=[now.hour].map(x=>x.toFixed(2)).join()+(fresh?frames:'');if(key!==litKey){litKey=key;to(R.lit);use(P.lit,v);full();}
    to(R.main);g.clearBufferfv(g.COLOR,0,[.9,.95,1,1]);g.clearBufferfv(g.COLOR,1,[0,0,0,0]);g.clear(g.DEPTH_BUFFER_BIT);g.enable(g.DEPTH_TEST);use(P.room,v);g.bindVertexArray(mesh.v);g.drawElements(g.TRIANGLES,mesh.n,g.UNSIGNED_INT,0);g.disable(g.DEPTH_TEST);g.bindVertexArray(plain);
    if(eye[1]<-1.7){g.enable(g.BLEND);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);g.drawBuffers([g.COLOR_ATTACHMENT0,g.NONE]);use(P.tree,v);g.drawArrays(g.TRIANGLE_STRIP,0,4);g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]);g.disable(g.BLEND);}
    shrink(R.main,R.soft2);to(R.wet);use(P.wet,{...v,a:R.main.T[0],soft_:R.soft2.T[0],p:R.main.T[1]});full();
    if(!still){g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);use(P.mote,{...v,ks:v.ks*(1-p)});g.drawArrays(g.POINTS,0,700);g.disable(g.BLEND);}
    to(R.air);use(P.air,{...v,p:R.main.T[1]});full();
  }
  const last=night?R.main:R.wet;shrink(last,R.soft);to(R.flat);use(P.post,{a:last.T[0],soft_:R.soft.T[0],air:R.air.T[0],res:[canvas.width,canvas.height],gain:night?2.6:mix(.94,1.0,p),t:still?0:t,bloom:night?.16:.10,vig:(night?.55:.18)*dr,fade:now.fade,flip});full();to(null);use(P.edge,{a:R.flat.T[0]});full();
}
function shrink(a,b){to(b);use(P.copy,{film:a.T[0],l:0});full();mips(b);}

// ---- what moves
function aimAt(place){
  const n=kind==='night'?NIGHT:DAY;if(!n[place])place='library';const q=n[place];goal.place=place;
  if(kind==='night'){const [push,open,house,led,ln]=q,bare=empty;Object.assign(goal,{push,open:bare&&place!=='talk'?0:open,house:bare?1:house,led,lean:ln,film:bare?0:1});}
  else{Object.assign(goal,{push:q[0],lean:q[1],hour:place==='talk'?Math.min(17.1,Math.max(hour,16.6)):place==='film'?hour:cl(hour+({movie:.5,series:-.6,library:.9,live:-.9}[place]||0),7.6,16.9),film:1});}
}
let pushGoal=0,hourGoal=0,openGoal=0;
function step(dt){
  lean=lean.map((x,i)=>x+(aim[i]-x)*(1-Math.exp(-dt*2.4)));voice+=(voiceTo-voice)*(1-Math.exp(-dt*12));
  const ease=(name,rate)=>{now[name]+=(goal[name]-now[name])*(1-Math.exp(-dt*rate));};ease('house',1.9);ease('led',2.2);ease('film',2.4);ease('lean',1.3);now.fade=Math.min(1,now.fade+dt/.7);
  if(goal.push!==pushGoal){pushGoal=goal.push;pushFrom=now.push;pushAt=t;}const big=Math.abs(pushGoal-pushFrom)>.4;now.push=mix(pushFrom,pushGoal,io(cl((t-pushAt)/(big?1.9:1.6))));
  if(kind==='night'){const wait=bornAt&&t-bornAt<1.1;if(!wait){if(goal.open!==openGoal){openGoal=goal.open;openFrom=now.open;openAt=t;}now.open=mix(openFrom,openGoal,cl((t-openAt)/2.5));}}
  else{if(goal.hour!==hourGoal){hourFrom=hourGoal?now.hour:5.75;hourFor=hourGoal?2.4:4.4;hourGoal=goal.hour;hourAt=t;}const x=cl((t-hourAt)/hourFor);now.hour=mix(hourFrom,hourGoal,hourFrom===5.75?1-Math.pow(1-x,2.2):io(x));}
  if(waiting&&(swapAt<0||t-swapAt>1.4||waiting.now))take();if(wantNone&&!waiting&&!empty&&t-swapAt>1.4)drop();
}
function settle(){now.push=pushGoal=pushFrom=goal.push;now.open=openGoal=openFrom=goal.open;now.house=goal.house;now.led=goal.led;now.film=goal.film;now.lean=goal.lean;now.hour=hourGoal=hourFrom=goal.hour||hour;now.fade=1;swapAt=-99;litKey='';}
/** A bright picture is shown with less light, as a projectionist would. */
function even(b){if(kind==='day')return 1;const c=new OffscreenCanvas(16,9),d=c.getContext('2d',{willReadFrequently:true});d.drawImage(b,0,0,16,9);const a=d.getImageData(0,0,16,9).data;let n=0;for(let i=0;i<a.length;i+=4){const y=(a[i]*.25+a[i+1]*.62+a[i+2]*.13)/255;n+=y**4.4;}return cl(.26/Math.max(.05,Math.sqrt(n/144)),.42,.92);}
function next(){filmId++;film.reverse();ratio=[ratio[1],ratio[0]];has=[has[1],has[0]];shownAt=[shownAt[1],t];swapAt=still?-99:t;}
function take(){const w=waiting;waiting=null;empty=false;next();film[1]=texture(w.bitmap,{into:film[1],mips:true,srgb:true});ratio[1]=w.bitmap.width/w.bitmap.height;has[1]=even(w.bitmap);w.bitmap.close();litKey='';aimAt(goal.place);
  // A better copy of the same film only takes the place of the one that is there, and the first film was there when the light came.
  if(w.quiet||!has[0]&&kind==='night'){swapAt=-99;if(w.quiet)shownAt[1]=shownAt[0];}else if(!still)now.lean+=(++seed%2?1:-1)*2.2;if(still)settle();}
/** Without a film the curtain closes before the screen; by day the wall shows its own plaster. */
function drop(){empty=true;wantNone=false;if(kind==='day'){next();has[1]=0;litKey='';}aimAt(goal.place);if(still)settle();}
const pixel=new Uint8Array(4);function time(){paint();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);const a=performance.now();paint();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);return performance.now()-a;}
/** The room always has every dot of the screen. A slow computer gets fewer pictures a second instead. */
function fit(cost){skip=cost>17?cost>34?2:1:0;return cost;}
/** Something is happening, so every picture counts. */
const busy=()=>t-swapAt<1.6||t-pushAt<2||t-openAt<2.6||t-hourAt<hourFor||voice>.05||now.fade<1;
function loop(){asked=0;if(!run||still||!ready)return;asked=requestAnimationFrame(loop);if(++turn%(skip+1))return;const at=performance.now(),dt=Math.min(.1,(at-then)/1000);then=at;t+=dt;step(dt);frames++;try{if(frames%240===0&&!busy()){const cost=fit(time());self.postMessage({cost,share:scale,skip});}else paint();}catch(e){lost(e);}}
function go(){if(!ready)return;if(still){settle();if(waiting)take();paint();}else if(run&&!asked){then=performance.now();asked=requestAnimationFrame(loop);}}
function lost(e){if(failed)return;failed=true;run=false;self.postMessage({failed:true,why:String(e?.message||e).slice(0,600)});}
async function start(){
  try{
    g=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'});if(!g||!g.getExtension('EXT_color_buffer_float'))throw new Error('no webgl2');canvas.addEventListener('webglcontextlost',()=>lost('lost'));plain=g.createVertexArray();const night=kind==='night';
    Object.assign(P,{film:program(FULL,FILM),cells:program(FULL,CELLS),copy:program(FULL,CELLS),post:program(FULL,POST),edge:program(FULL,EDGE)},night?{lit:program(FULL,N_LIT),room:program(MESH,N_ROOM),cloth:program(N_CLOTH_V,N_CLOTH),air:program(FULL,N_AIR),dust:program(N_DUST,DOT)}:{lit:program(FULL,D_LIT),room:program(MESH,D_ROOM),tree:program(D_TREE_V,D_TREE),wet:program(FULL,D_WET),air:program(FULL,D_AIR),mote:program(D_MOTE,DOT)});
    const c=new OffscreenCanvas(2,2);c.getContext('2d').fillRect(0,0,2,2);none=texture(c);const pad=i=>String(i).padStart(2,'0'),each=(n,f)=>Array.from({length:n},(_,i)=>f(i)),load=async(names,o)=>Promise.all(names.map(async([k,file])=>{const b=await blob(file);T[k]=texture(b,typeof o==='function'?o(k):o);b.close();}));
    if(night)await Promise.all([build([-8,-12,0],[6,1,6],[0,-11,2.75]).then(m=>{mesh=m;}),load([['house','house.avif'],['led','led.avif'],['tint','tint.avif'],['rc0','rest_c00.avif'],['rc1','rest_c31.avif'],['ra0','rest_a00.avif'],['ra1','rest_a31.avif']]),stack(each(6,i=>`t${i}.avif`),PW,PH).then(x=>{T.tiles=x;}),stack(each(32,i=>`c${pad(i)}.avif`),1024,576).then(x=>{T.shape=x;}),stack(each(32,i=>`a${pad(i)}.avif`),1024,576,true).then(x=>{T.alpha=x;})]);
    else await Promise.all([build([-9,-13,-1],[17,2,8],[-.2,-11.4,2.45]).then(m=>{mesh=m;}),load([...['sky','garden','warm','a0','a1','alb','nor'].map(k=>[k,k+'.avif']),['ta','tree_amb.avif'],['ts','tree_sun.avif'],['al','tree_a.avif'],['shade','shade.avif']],k=>({mips:k==='shade'}))]);
    for(const q of Object.values(P))check(q);R.film=target(null,PW,PH,{mips:11});R.cells=target(null,6,3);R.lit=target(null,PW,PH);
    if(waiting)take();ready=true;aimAt(first||'home');t=20;bornAt=t;if(still)settle();else if(kind==='day'){now.hour=5.75;}now.fade=still?1:.0;
    time();time();const c1=fit(Math.min(time(),time()));self.postMessage({ready:true,cost:c1,share:scale,skip});then=performance.now();go();
  }catch(e){lost(e);}
}
self.onmessage=({data:d})=>{
  if(d.kind)kind=d.kind;if(d.size)size=d.size;if('still' in d)still=d.still;if('run' in d)run=d.run;if(d.aim)aim=d.aim;if('amp' in d)voiceTo=d.amp;if('flip' in d&&d.flip!==flip){flip=d.flip;litKey='';}if(d.hour)hour=d.hour;
  if(d.film===null){waiting?.bitmap.close();waiting=null;wantNone=true;}if(d.film){waiting?.bitmap.close();waiting=d.film;wantNone=false;}
  if(d.canvas){canvas=d.canvas;first=d.place;start();return;}
  if(d.place){first=d.place;if(ready)aimAt(d.place);}
  if(d.passes&&ready){const out={},real=use;const names=new Map(Object.entries(P).map(([k,v])=>[v,k]));let last='',a=0;const sync=()=>g.readPixels(0,0,1,1,g.RGBA,g.HALF_FLOAT,new Uint16Array(4));marks=(q)=>{sync();const n=performance.now();if(last)out[last]=(out[last]||0)+n-a;last=names.get(q);a=performance.now();};for(let i=0;i<4;i++){last='';litKey='';paint();marks(P.film);}marks=null;self.postMessage({passes:out});return;}
  if(d.test&&ready){const n=Math.round(d.test*60);for(let i=0;i<n;i++){t+=1/60;frames++;step(1/60);}paint();g.finish();self.postMessage({drawn:t});return;}
  go();
};
