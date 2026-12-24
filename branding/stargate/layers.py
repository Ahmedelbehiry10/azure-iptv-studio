# Takes the picture of the temple apart so that it can move: a sharper picture at twice the size, how far away each part
# is, the band of signs unrolled so it can turn, and what stands before the band.
import sys
from im import *
SRC=sys.argv[1] if len(sys.argv)>1 else 'temple.png';OUT=sys.argv[2] if len(sys.argv)>2 else 'out'
im=load(SRC);H,W=im.shape[:2];CX,CY,RI=834.,449.3,313.
def box(a,s,ax):
    k=np.exp(-.5*(np.arange(-int(3*s),int(3*s)+1)/s)**2);k/=k.sum();n=len(k)//2;p=[(0,0)]*a.ndim;p[ax]=(n,n);b=np.pad(a,p,'edge');return sum(w*np.take(b,np.arange(i,i+a.shape[ax]),ax) for i,w in enumerate(k))
blur=lambda a,s:box(box(a,s,0),s,1)
# ---- twice the size, with the edges drawn tight again
subprocess.run([FF,'-y','-v','error','-i',SRC,'-vf','scale=3344:1882:flags=lanczos',OUT+'/_big.png'],check=True);big=load(OUT+'/_big.png',3344,1882);src=big.copy()
for it in range(4):
    l=blur(big.mean(2),1.1);gy,gx=np.gradient(l);gyy,_=np.gradient(gy);gxy,gxx=np.gradient(gx);e=gx*gx*gxx+2*gx*gy*gxy+gy*gy*gyy;e=np.tanh(e/(np.abs(e).mean()*.25+1e-6))
    dx=np.stack([np.roll(big,-1,1)-big,big-np.roll(big,1,1)]);dy=np.stack([np.roll(big,-1,0)-big,big-np.roll(big,1,0)]);mm=lambda d:np.where(d[0]*d[1]>0,np.sign(d[0])*np.minimum(abs(d[0]),abs(d[1])),0);g=np.sqrt(mm(dx)**2+mm(dy)**2);big=big-.26*e[...,None]*g
big=src*.55+big*.45;d=big-blur(big,1.3);lum=big.mean(2,keepdims=True);big=np.clip(big+np.clip(.75*d,-26,26)+np.random.default_rng(4).normal(0,1.6,big.shape[:2]+(1,))*np.clip(lum/40,.2,1),0,255)
save(OUT+'/temple.webp',big,'-quality','90','-preset','photo');save(OUT+'/_crop.png',big[60:760,1250:2450])
# ---- how far: 1 is near. The gate itself is .85 and never moves against its own water.
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);D=np.full((H,W),.12,np.float32);floor=np.clip(.5+(yy-745)/(835-745)*.35,0,1.25);D=np.where(yy>752,floor,D)
def put(v,m):
    global D;D=np.where(m,v,D)
for s in (0,1):
    x=xx if s==0 else 2*CX+6-xx
    put(.38,(abs(x-297)<(52+np.clip((242-yy)/100,0,1)*30))&(yy>138)&(yy<770));put(.62,(abs(x-90)<(96+np.clip((60-yy)/60,0,1)*32))&(yy<800));put(.70,(abs(x-206)<48)&(yy>612)&(yy<655));put(.70,(abs(x-206)<30)&(yy>560)&(yy<785));put(.45,(abs(x-360)<22)&(yy>668)&(yy<735))
r=np.hypot(xx-CX,yy-CY);a=np.arctan2(xx-CX,-(yy-CY));D=blur(D,7)
# a soft way from the gate to what lies behind it, or its rim would show twice when one looks from the side
g=1-np.clip((np.minimum(r-484,np.maximum(abs(xx-CX)-305,abs(yy-804)-34)))/62,0,1);g=g*g*(3-2*g);D=D+(.85-D)*g
# ---- the band of signs: its two edges are not quite round, so both are followed
ctl=np.array([(0,300),(50,294),(200,282),(400,264),(560,264),(592,284),(700,288),(830,294),(1070,294),(1300,288),(1345,268),(1500,264),(1700,287),(1860,297),(1900,300)],float)
n=4096;A=np.linspace(-np.pi,np.pi,n,endpoint=False);ro=480-(np.interp((A+np.pi)/(2*np.pi)*1900,ctl[:,0],ctl[:,1])+10)/3;k=np.fft.fft(ro);k[40:-40]=0;ro=np.fft.ifft(k).real;ri=np.full(n,324.)
v=np.linspace(0,1,192)[:,None];R=ri+(ro-ri)*v;strip=at(im,CX+R*np.sin(A),CY-R*np.cos(A))
deg=np.degrees(A);bad=(abs(deg)<27.5)|(abs(deg)>172)
# what the beetle and the lower stone hide is borrowed from the rest of the band
donor=np.roll(strip,int(n*75/360),1);donor2=np.roll(strip,int(n*-60/360),1);w=lambda c,h,s=1.2:1/(1+np.exp(np.clip((abs((deg-c+180)%360-180)-h)/s*2,-40,40)))
m1=w(0,28.5,.5)[None,:,None];m2=w(180,8.6,.4)[None,:,None];F=np.exp(-.5*(np.minimum(np.arange(n),n-np.arange(n))/110.)**2);F/=F.sum();low=lambda q:np.fft.ifft(np.fft.fft(q.mean(0),axis=0)*np.fft.fft(F)[:,None],axis=0).real[None]
good=strip*(1-m1)*(1-m2)+(donor)*m1*(1-m2)+(donor2)*m2
light=low(good);save(OUT+'/ring.webp',good[::-1],'-quality','94')
light=np.repeat(light,8,0);save(OUT+'/ringlight.png',light)
# ---- before the band: the beetle, its wings, the lower stone
lum=im.max(2);gold=blur((im[...,0]>im[...,2]*1.25).astype(np.float32)*(lum>58),1.4);wing=(abs(xx-CX)<196)&(yy<134)&(yy>0);wing&=yy<134-np.clip((abs(xx-CX)-70)/125,0,1)*62+4;front=np.clip(wing*1.,0,1);front=np.maximum(front,(abs(xx-CX)<40)&(yy<140));front=np.maximum(front,(abs(xx-CX)<45)&(yy>758));front=blur(front.astype(np.float32),1.3)
rel=(r-324)/(np.interp(a,A,ro)-324);band=np.clip((r-323.)/2.5,0,1)*np.clip((np.interp(a,A,ro)-r)/2.5,0,1)*(1-front)
save(OUT+'/mask.webp',np.stack([D/1.25*255,band*255,front*255],-1),'-lossless','1')
# the outer edge of the band, by angle, for the page
import json;json.dump({'outer':[round(float(x),2) for x in np.interp(np.linspace(-np.pi,np.pi,64,endpoint=False),A,ro)]},open(OUT+'/ring.json','w'))
save(OUT+'/_look.png',np.concatenate([np.repeat(D[...,None]/1.25*255,3,2),im*(1-band[...,None])+band[...,None]*np.array([255,0,255.])],1)[::2,::2]);save(OUT+'/_ring.png',np.concatenate([strip[::-1],good[::-1]],0)[:,::2])
