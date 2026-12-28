/* The body of the assistant on a phone and a tablet: the mark of the app, a line of light in a lens of glass, with a soft glow round it.
 * It wears the colour of the look that is on. The canvas is larger than the glass, for the glow. */
const FRAG=`precision highp float;varying vec2 v;uniform float t,lvl,think,pale;uniform vec3 a,b;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,w=.5;for(int i=0;i<4;i++){s+=w*n(p);p=p*2.03+1.7;w*=.5;}return s;}
float box(vec3 r,vec3 d,float k){return smoothstep(k,1.,dot(r,normalize(d)));}
float mark(vec2 q){vec2 u=abs(q-vec2(0.,.33))/.135;float sp=smoothstep(1.06,.94,pow(u.x,.55)+pow(u.y,.55));vec2 w=(q+vec2(.012,.33))/.105;float tr=max(-w.x-.62,abs(w.y)*.866+w.x*.5-.5);return max(sp,smoothstep(.09,-.03,tr));}
vec2 inf(float s){return vec2(.27*sin(2.*s),.6*cos(s));}
void main(){vec2 p0=v*1.5,p=p0/.75;float r=length(p),px=.012,al=0.,R=.86+.03*lvl;vec3 c=vec3(0.);
 if(r<R+.02){float z=sqrt(max(0.,1.-r*r/(R*R)));vec3 N=vec3(p/R,z);al=smoothstep(R+px,R-px,r);vec3 deep=mix(vec3(.03,.028,.036),mix(a,b,.6)*.42,.85)*(1.12-.45*r);if(pale>.5)deep=mix(vec3(1.),mix(a,b,.5),.14+.16*r*r);
  c=deep+a*(pale>.5?0.:1.)*exp(-r*r*3.2)*(.1+.3*lvl);float fr=pow(1.-z,3.2);c=mix(c,mix(a,vec3(1.),pale>.5?.1:.15),fr*.7);
  vec3 rf=reflect(vec3(0,0,-1),N);c+=vec3(1.)*box(rf,vec3(-.5,1.,.42),.88)*(pale>.5?0.:.2);
  // The line is the same in its four quarters, so only one of them is looked through.
  vec2 q=p/(1.+.1*lvl),g=abs(q);float best=9.,s0=0.;vec2 A=inf(0.);for(int i=1;i<=11;i++){float s=float(i)/11.*1.5708;vec2 B=inf(s),w=g-A,e=B-A;float k=clamp(dot(w,e)/dot(e,e),0.,1.),d=length(w-e*k);if(d<best){best=d;s0=(float(i)-1.+k)/44.;}A=B;}
  float at=q.y>=0.?(q.x>=0.?s0:1.-s0):(q.x>=0.?.5+s0:.5-s0);
  float th=.038+.018*lvl*(.5+.5*sin(at*25.1-t*9.)),run=fract(at-t*.13),head=pow(.5+.5*cos(6.2832*run),7.)+.7*pow(.5-.5*cos(6.2832*run),9.),mk=mark(q),ln=max(smoothstep(th+px,th-px,best),mk),gl=exp(-best*13.)*(.22+.5*lvl+.6*head);
  head=mix(head,.45,mk);vec3 k=pale>.5?mix(a,b,.25+.35*head):mix(mix(a,b,.25),vec3(1.),.2+.65*head);c=pale>.5?mix(c,a,gl*.35):c+a*gl*.55;c=mix(c,k,ln*(pale>.5?1.:.78+.22*head))*al;}
 float r0=length(p0),a0=atan(p0.y,p0.x),L=.645+.022*lvl,n1=fbm(vec3(cos(a0)*.8,sin(a0)*.8,t*.35)),n2=fbm(vec3(cos(a0)*1.1+5.,sin(a0)*1.1,t*.5)),reach=.09+.3*n1*(.55+1.1*lvl),g=exp(-max(0.,r0-L)/reach)*(.42+.5*lvl+.4*n2);
 vec3 k;if(pale>.5){k=mix(a*1.15,b,.35+.3*smoothstep(.3,.7,n2));g=min(1.,g*1.25);}else{k=mix(mix(a,b,smoothstep(.3,.7,n2)),vec3(1.),.22*exp(-(r0-L)*18.));g=min(1.,g*1.15);}
 g=clamp(g*smoothstep(L-.005,L+.02,r0)*(1.-smoothstep(.8,1.46,r0)),0.,1.);c+=min(k,vec3(1.))*g*(1.-al);al+=g*(1.-al);
 al=clamp(al,0.,1.);gl_FragColor=vec4(min(c,vec3(al)),al);}`;
/** The second light of the looks that are not one of the eight colours. */
const SECOND={cinema:'#d9521a',stark:'#c2701f',gate:'#1b55c4',grid:'#3f86c9',gallery:'#a5905a',gold:'#a8792a',day:'#e3b85c'};
const parts=(s,or)=>{const m=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s.trim()),x=(m?m[1]:or.slice(1)),y=x.length===3?[...x].map(c=>c+c).join(''):x;return [0,2,4].map(i=>parseInt(y.slice(i,i+2),16)/255);};
/** The lens as a picture that stands still, for a page that is not drawn here. Nothing where the glass cannot be drawn. */
export function lensOf(look,size=276){
 const c=document.createElement('canvas'),x=lens(c,size,size);x.look(look);x.now?.();let u='';if(x.now)try{u=c.toDataURL('image/png');}catch{}c.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();return u;
}
export function lens(canvas,most=420,fixed=0){
 const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'low-power'}),still=matchMedia('(prefers-reduced-motion:reduce)'),nothing=()=>({on(){},off(){},level(){},think(){},look(){},pass(){}});
 if(!gl){canvas.classList.add('is-plain');return nothing();}
 const make=(k,s)=>{const x=gl.createShader(k);gl.shaderSource(x,s);gl.compileShader(x);return x;};let U,ok=false;
 function build(){
  const p=gl.createProgram();gl.attachShader(p,make(gl.VERTEX_SHADER,'attribute vec2 q;varying vec2 v;void main(){v=q;gl_Position=vec4(q,0.,1.);}'));gl.attachShader(p,make(gl.FRAGMENT_SHADER,FRAG));gl.bindAttribLocation(p,0,'q');gl.linkProgram(p);
  ok=!!gl.getProgramParameter(p,gl.LINK_STATUS);if(!ok)return canvas.classList.add('is-plain');
  gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);U=Object.fromEntries(['t','lvl','think','pale','a','b'].map(k=>[k,gl.getUniformLocation(p,k)]));
 }
 build();if(!ok)return nothing();
 let on=false,till=0,runs=false,want=0,lvl=0,think=0,thinking=false,at=1.7,last=0,a=[1,.8,.5],b=[.7,.5,.2],pale=0;
 function paint(){
  const size=fixed||Math.min(most,Math.round(canvas.clientWidth*Math.min(2.5,devicePixelRatio||1)));if(!size||gl.isContextLost())return;if(Math.abs(canvas.width-size)>2){canvas.width=canvas.height=size;gl.viewport(0,0,size,size);}
  gl.uniform1f(U.t,at);gl.uniform1f(U.lvl,lvl);gl.uniform1f(U.think,think);gl.uniform1f(U.pale,pale);gl.uniform3fv(U.a,a);gl.uniform3fv(U.b,b);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3);
 }
 function frame(now){
  if(!on&&now>till){runs=false;return;}requestAnimationFrame(frame);if(document.hidden||now-last<(still.matches?200:30))return;const d=Math.min(.1,(now-last)/1000);last=now;
  lvl+=(want-lvl)*(want>lvl?.14:.07);want*=.95;think+=((thinking?1:0)-think)*.08;at+=d*(1+lvl*1.4+think*5);paint();
 }
 const go=()=>{if(!runs){runs=true;last=performance.now()-31;requestAnimationFrame(frame);}};
 canvas.addEventListener('webglcontextlost',e=>e.preventDefault());canvas.addEventListener('webglcontextrestored',()=>{build();paint();});
 const api={now:paint,on(){on=true;go();},off(){on=false;},/** The light runs once round and then rests: a lens that nobody touches draws nothing. */pass(ms=2600){if(still.matches)return void requestAnimationFrame(paint);till=Math.max(till,performance.now()+ms);go();},
  level(v){want=Math.max(want,Math.min(1,v));},think(v){thinking=v;},
  /** Over a film the glass is always dark: a white one would stand in the dark of the film like a lamp. */look(l,film=false){const css=getComputedStyle(document.documentElement);const day=['day','gallery'].includes(l);a=day&&film?parts(l==='day'?css.getPropertyValue('--two'):'','#e0cf9c'):parts(css.getPropertyValue('--accent'),'#e8c47c');b=parts('',SECOND[l]||SECOND.gold);
   // In the eight colours the glow is the colour itself, a little deeper: a second colour beside it would make it muddy.
   if(document.documentElement.dataset.tone){const two=parts(css.getPropertyValue('--two'),SECOND.gold),mid=(a[0]+a[1]+a[2])/3;b=a.map((v,k)=>Math.max(0,Math.min(1,(mid+(v-mid)*1.55)*.84*.85+two[k]*.12)));}
   pale=day&&!film?1:0;if(!runs)requestAnimationFrame(paint);}};
 return api;
}
