// The city of light behind the space theme, drawn away from the page's own thread so that nothing on the page waits for it.
const SHADER=`precision highp float;uniform vec2 R;uniform float T;uniform vec3 O;uniform vec3 A;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
float tall(vec2 i){float k=h(i+11.);return i.x==0.?-9.:.7+k*k*7.5+abs(i.x)*.5;}
float map(vec3 p){vec2 i=floor(p.xz/4.+.5),q=abs(p.xz-i*4.);float H=tall(i);vec3 d=vec3(q-1.45,p.y-H).xzy;float b=length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.);return min(b,2.12-max(q.x,q.y)+.12);}
vec3 lit(vec3 p,float t){vec2 i=floor(p.xz/4.+.5),l=p.xz-i*4.,q=abs(l);float H=tall(i),k=h(i+3.),w=.012+t*.0016;bool s=q.x>q.y;float a=s?q.y:q.x,e=1.45-a,up=H-p.y;vec3 c=k>.96?vec3(1.,.42,.12):vec3(.25,.82,1.);float L=smoothstep(.026+w,.006,e)+smoothstep(.034+w,.006,up);float rows=step(.9,fract(p.y*1.7+k))*step(.45,h(vec2(floor(a*5.),floor(p.y*1.7+k)+i.y*7.)));L+=rows*.24+smoothstep(.02+w,.0,abs(a-.5))*step(.6,k)*.7;if(up<.01)L=smoothstep(.09+w,.02,min(1.45-q.x,1.45-q.y));return c*L*1.5+vec3(.006,.016,.022);}
vec3 sky(vec3 d){float b=exp(-abs(d.x)*7.)*exp(-max(d.y,0.)*2.2);float w=exp(-abs(d.x)*55.);return vec3(.015,.075,.11)*exp(-max(d.y,0.)*3.5)+vec3(.12,.5,.68)*b*.5+vec3(.7,.95,1.)*w*exp(-max(d.y,0.)*.9)*.75+vec3(.04,.12,.16)*fb(d.xy*vec2(3.,7.)+T*.01)*exp(-abs(d.y-.25)*5.)*.6;}
vec3 seek(vec3 o,vec3 d,out float t){t=0.;for(int i=0;i<72;i++){vec3 p=o+d*t;float s=map(p);if(s<.006*(1.+t*.2)){float f=1.-exp(-t*.036);return mix(lit(p,t),sky(d)*.9,f);}t+=s*.92;if(t>70.||p.y>18.)break;}t=70.;return sky(d);}
void main(){
  vec2 u=(gl_FragCoord.xy-.5*R)/R.y;vec3 o=O,d=normalize(vec3(u.x,u.y,1.25));
  float a=sin(A.x),b=cos(A.x);d.yz=vec2(d.y*b+d.z*a,d.z*b-d.y*a);a=sin(A.y);b=cos(A.y);d.xz=vec2(d.x*b+d.z*a,d.z*b-d.x*a);
  float t;vec3 c=seek(o,d,t);float f=d.y<0.?-o.y/d.y:1e4;
  if(f<t){vec3 p=o+d*f,r=vec3(d.x,-d.y,d.z);float t2;vec2 w=vec2(n(p.xz*9.),n(p.xz*9.+5.))-.5;r.xz+=w*.025;vec3 re=seek(p+vec3(0,.01,0),normalize(r),t2);
    float fr=.25+.6*pow(1.-abs(d.y),4.);vec2 q=abs(fract(p.xz)-.5);float ln=smoothstep(.488-f*.002,.5,max(q.x,q.y));c=re*fr+vec3(.1,.5,.65)*ln*.55*exp(-f*.06);
    for(int i=0;i<2;i++){float k=float(i),x=k<.5?-.85:1.05,hd=o.z+mod(T*(9.+k*4.)+k*17.,46.)-4.;vec3 lc=k<.5?vec3(.5,.93,1.):vec3(1.,.46,.13);float g=step(p.z,hd)*exp(-(hd-p.z)*.09);c+=lc*g*(smoothstep(.045+f*.002,.0,abs(p.x-x))*2.2+exp(-abs(p.x-x)*7.)*.35);}
    c=mix(c,sky(normalize(vec3(d.x,.0,d.z)))*.9,1.-exp(-f*.034));}
  c=1.-exp(-c*1.5);c*=1.-.4*dot(u,u);c+=(h(gl_FragCoord.xy+fract(T)*61.)-.5)*.02;gl_FragColor=vec4(c*A.z,1.);}`;
let g=null,canvas,P,at={},ready=false,size={w:1280,h:720},run=false,still=false,scale=.5,timer=0,clock=0,last=0,frames=0,cost=0;
// Where the eye stands: x, height, pitch, yaw. The street runs along x = 0.
let eye=[0,1.05,-.02,0],goal=[...eye],from=[...eye],flight=1,way=0;
self.onmessage=({data:d})=>{
  if(d.canvas){canvas=d.canvas;start();}
  if(d.size){size=d.size;}
  if(d.eye){if(!ready||still){eye=[...d.eye];goal=[...d.eye];flight=1;}else{from=[...eye];goal=[...d.eye];flight=0;}}
  if('still' in d)still=d.still;if('run' in d)run=d.run;
  if(ready){clearTimeout(timer);if(still)paint();else if(run){last=performance.now();loop();}}
};
function start(){
  g=canvas.getContext('webgl',{antialias:false,alpha:false,powerPreference:'low-power'});if(!g)return self.postMessage({failed:true});
  const make=(type,text)=>{const s=g.createShader(type);g.shaderSource(s,text);g.compileShader(s);return s;};P=g.createProgram();g.attachShader(P,make(g.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));g.attachShader(P,make(g.FRAGMENT_SHADER,SHADER));g.linkProgram(P);
  if(!g.getProgramParameter(P,g.LINK_STATUS))return self.postMessage({failed:true});
  g.useProgram(P);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);const a=g.getAttribLocation(P,'a');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
  for(const n of ['R','T','O','A'])at[n]=g.getUniformLocation(P,n);
  // How strong the graphics are is measured with one small picture before the first one is shown.
  scale=.2;const t=time();cost=t*3.4;scale=Math.max(.38,Math.min(.75,.2*Math.sqrt(12/Math.max(.5,t))));ready=true;paint();self.postMessage({ready:true,scale});last=performance.now();if(run&&!still)loop();
}
const pixel=new Uint8Array(4);
function time(){paint();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);const t=performance.now();paint();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);return performance.now()-t;}
function paint(){
  const w=Math.max(64,Math.round(size.w*scale)),h=Math.max(64,Math.round(size.h*scale));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  g.viewport(0,0,w,h);g.uniform2f(at.R,w,h);g.uniform1f(at.T,clock+2);g.uniform3f(at.O,eye[0],eye[1],way);g.uniform3f(at.A,eye[2],eye[3],1);g.drawArrays(g.TRIANGLES,0,3);
}
function loop(){
  if(!run||still||!ready)return;const now=performance.now(),dt=Math.min(.12,(now-last)/1000);last=now;clock+=dt;way+=dt*.55;
  // To another part of the city: up, down or round the corner, a little faster in the middle of the way.
  if(flight<1){flight=Math.min(1,flight+dt/1.5);const e=flight*flight*(3-2*flight);eye=eye.map((_,i)=>from[i]+(goal[i]-from[i])*e);way+=dt*9*Math.sin(Math.PI*flight);}
  if(++frames%48===0){cost=time();if(cost>18&&scale>.38)scale=Math.max(.38,scale*.85);else if(cost<9&&scale<.75)scale=Math.min(.75,scale*1.1);self.postMessage({scale,cost});}else paint();
  // A slow machine gets fewer pictures a second, so that the street never takes more than a third of its time.
  timer=setTimeout(loop,Math.max(4,Math.max(flight<1?30:42,Math.min(110,cost*3))-(performance.now()-now)));
}
