/* The body of the assistant: a ball of moving light behind glass, drawn anew each frame. It swells with a voice and turns while it thinks. */
const FRAG=`precision highp float;varying vec2 v;uniform float t,lvl,think,pale;uniform vec3 a,b,kind;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,w=.5;for(int i=0;i<4;i++){s+=w*n(p);p=p*2.03+1.7;w*=.5;}return s;}
void main(){
 vec2 p=v*1.55;float r=length(p),an=atan(p.y,p.x),wob=(n(vec3(cos(an)*1.6,sin(an)*1.6,t*.7))-.5)*(.05+.2*lvl),R=.62+.05*lvl+wob;vec3 c=vec3(0.);float al=0.;
 if(r<R+.01){
  float z=sqrt(max(0.,1.-r*r/(R*R)));vec3 q=vec3(p/R,z);float s=t*(.16+.5*think),cs=cos(s),sn=sin(s);q.xz=mat2(cs,-sn,sn,cs)*q.xz;
  // Thin veils of light, one behind the other, that fold as smoke does. Nothing solid is inside.
  vec3 w=vec3(fbm(q*1.1+t*.13),fbm(q*1.1+4.+t*.1),fbm(q*1.1+9.-t*.12)),e=q*1.25+w*(1.9+lvl*.8);float m=fbm(e),m2=fbm(e*1.7+3.-t*.08),f1=pow(1.-abs(m*2.-.95),14.),f2=pow(1.-abs(m2*2.-.95),20.),rim=pow(1.-z,3.);
  c=mix(b*.1,mix(b,a,.35)*.42,smoothstep(.25,.75,m))+mix(a,vec3(1.),.35)*f1*(.42+kind.x*.5+1.1*lvl)+mix(a,vec3(1.),.7)*f2*(.3+.8*lvl)+a*exp(-dot(p/R,p/R)*5.)*(.1+.75*lvl)+mix(b,a,.6)*rim*1.15;
  // In a bright room it is clear water that holds the light, not a dark glass.
  if(pale>.5)c=mix(vec3(.97,.965,.95),mix(b,a,.3),clamp(.16+smoothstep(.2,.8,m)*(.5+.25*lvl)+rim*.75+f1*.3,0.,.92))+vec3(1.)*f2*(.12+.3*lvl);
  vec2 g=abs(fract(vec2(atan(q.x,q.z)*1.9099,asin(clamp(q.y,-1.,1.))*3.8197))-.5);c+=a*kind.y*smoothstep(.06,.0,min(g.x,g.y))*(.35+z*.5);
  c+=vec3(1.)*pow(max(0.,dot(normalize(vec3(-.45,.62,.64)),vec3(p/R,z))),60.)*.6;c+=mix(b,vec3(1.),.3)*pow(max(0.,dot(normalize(vec3(.5,-.7,.42)),vec3(p/R,z))),9.)*.3;
  float edge=smoothstep(R+.008,R-.012,r);al=edge*mix(.93,.9,pale);c*=edge;}
 float glow=exp(-max(0.,r-R)*(6.5-2.5*lvl))*(.34+.75*lvl)*(1.-smoothstep(1.2,1.52,r))*step(R-.01,r);c+=mix(b,a,.6)*glow;al=max(al,glow*.7);
 for(int i=0;i<3;i++){float f=float(i),rr=R+.13+f*.13+(n(vec3(cos(an)*2.4,sin(an)*2.4,t*1.1+f*5.))-.5)*.24*lvl,li=smoothstep(.011,.0,abs(r-rr))*(.1+lvl*(1.-f*.22)+kind.z*.5),arc=mix(1.,smoothstep(.35,1.,cos(an-t*(1.4+f*.7)*(mod(f,2.)*2.-1.))),max(think,kind.z*.8));c+=mix(a,vec3(1.),.25)*li*arc;al=max(al,li*arc);}
 if(kind.z>.5){float tick=step(.6,fract(an*19.0986))*smoothstep(.022,.014,abs(r-R-.075));c+=a*tick*.5;al=max(al,tick*.5);}
 gl_FragColor=vec4(min(c,vec3(1.)),clamp(al,0.,1.));}`;
/** Filaments, lines of a globe, rings: which of them a look has. */
const KIND={cinema:[.35,0,0],gold:[.5,0,0],stark:[.25,.0,1],gate:[.15,0,.35],grid:[.2,.55,.3],gallery:[.1,0,0],day:[.2,0,0]};
const COLOR={cinema:[[1,.8,.5],[.85,.32,.1]],gold:[[1,.86,.56],[.62,.36,.12]],stark:[[.6,.92,1],[1,.55,.16]],gate:[[.45,.85,1],[.05,.28,.75]],grid:[[.6,.95,1],[.42,.3,1]],gallery:[[.62,.86,.92],[.2,.45,.6]],day:[[1,.84,.55],[.75,.42,.14]]};
export function orb(canvas){
 const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'low-power'}),still=matchMedia('(prefers-reduced-motion:reduce)');let on=false,want=0,lvl=0,think=0,thinking=false,at=0,last=0,asked=0,look='cinema';
 if(!gl){canvas.classList.add('is-plain');return {on(){},off(){},level(){},think(){},look(){}};}
 const make=(k,s)=>{const x=gl.createShader(k);gl.shaderSource(x,s);gl.compileShader(x);return x;},p=gl.createProgram();gl.attachShader(p,make(gl.VERTEX_SHADER,'attribute vec2 q;varying vec2 v;void main(){v=q;gl_Position=vec4(q,0.,1.);}'));gl.attachShader(p,make(gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS)){canvas.classList.add('is-plain');return {on(){},off(){},level(){},think(){},look(){}};}
 gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(p,0,'q');gl.vertexAttribPointer(gl.getAttribLocation(p,'q'),2,gl.FLOAT,false,0,0);
 const U=Object.fromEntries(['t','lvl','think','pale','a','b','kind'].map(k=>[k,gl.getUniformLocation(p,k)]));
 function draw(now){
  if(!on)return;requestAnimationFrame(draw);if(now-last<(still.matches?200:30))return;const d=Math.min(.1,(now-last)/1000);last=now;at+=d*(1+lvl*1.4);lvl+=(want-lvl)*(want>lvl?.14:.07);want*=.95;think+=((thinking?1:0)-think)*.08;
  const size=Math.min(620,Math.round(canvas.clientWidth*Math.min(2,devicePixelRatio||1)));if(size&&canvas.width!==size&&(size===asked||!canvas.dataset.set)){canvas.dataset.set=1;canvas.width=canvas.height=size;gl.viewport(0,0,size,size);}asked=size;
  const [a,b]=COLOR[look]||COLOR.cinema;gl.uniform1f(U.t,at);gl.uniform1f(U.lvl,lvl);gl.uniform1f(U.think,think);gl.uniform1f(U.pale,['day','gallery'].includes(look)?1:0);gl.uniform3fv(U.a,a);gl.uniform3fv(U.b,b);gl.uniform3fv(U.kind,KIND[look]||KIND.cinema);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3);
 }
 return {on(){if(!on){on=true;last=performance.now();requestAnimationFrame(draw);}},off(){on=false;},level(v){want=Math.max(want,Math.min(1,v));},think(v){thinking=v;},look(v){look=v;}};
}
