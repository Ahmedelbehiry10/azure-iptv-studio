import bpy,bmesh,math,random,sys,os
from mathutils import Vector,Matrix,noise
A=dict(a.split('=') for a in sys.argv[sys.argv.index('--')+1:]);HERE=os.path.dirname(os.path.abspath(__file__));T=lambda n:os.path.join(HERE,'tex',n+('.png' if n.startswith('relief') else '.jpg'))
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;random.seed(4);C=(0,0,3.12)
def obj(name,bm,mat,bevel=0,smooth=False,seg=2):
    me=bpy.data.meshes.new(name);bm.normal_update();bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);S.collection.objects.link(o);me.materials.append(mat)
    if bevel:
        b=o.modifiers.new('b','BEVEL');b.width=bevel;b.segments=seg;b.limit_method='ANGLE';b.angle_limit=.6;b.harden_normals=False
    for p in me.polygons:p.use_smooth=smooth
    if smooth and bevel is not None:
        try:
            m=o.modifiers.new('w','WEIGHTED_NORMAL');m.keep_sharp=True
        except Exception:pass
    return o
# ---------- materials
class M:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.t.nodes.clear();s.out=s.n('ShaderNodeOutputMaterial')
    def n(s,k,**p):
        x=s.t.nodes.new(k)
        for a,b in p.items():setattr(x,a,b)
        return x
    def l(s,a,b):s.t.links.new(a,b)
    def v(s,node,**k):
        for a,b in k.items():node.inputs[a.replace('_',' ')].default_value=b
        return node
    def coord(s,scale,kind='Object',rot=(0,0,0)):
        c=s.n('ShaderNodeTexCoord');m=s.n('ShaderNodeMapping');m.inputs['Scale'].default_value=(scale,)*3;m.inputs['Rotation'].default_value=rot;s.l(c.outputs[kind],m.inputs['Vector']);return m.outputs['Vector']
    def img(s,name,vec,data=False,box=True):
        i=s.n('ShaderNodeTexImage');i.image=bpy.data.images.load(T(name),check_existing=True)
        if data:i.image.colorspace_settings.name='Non-Color'
        if box:i.projection='BOX';i.projection_blend=.25
        s.l(vec,i.inputs['Vector']);return i.outputs['Color']
    def ramp(s,x,*stops):
        r=s.n('ShaderNodeValToRGB');e=r.color_ramp.elements
        while len(e)<len(stops):e.new(.5)
        for q,(p,c) in zip(e,stops):q.position=p;q.color=(c,c,c,1) if not isinstance(c,tuple) else (*c,1)
        s.l(x,r.inputs[0]);return r.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        x=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode)
        for sock,val in ((x.inputs[0],f),(x.inputs[6],a),(x.inputs[7],b)):
            if hasattr(val,'node'):s.l(val,sock)
            else:sock.default_value=val if not isinstance(val,tuple) else (*val,1)
        return x.outputs[2]
    def math(s,op,a,b=0.):
        x=s.n('ShaderNodeMath',operation=op)
        for i,v in enumerate((a,b)):
            if hasattr(v,'node'):s.l(v,x.inputs[i])
            else:x.inputs[i].default_value=v
        return x.outputs[0]
    def noise(s,vec,scale,detail=8,rough=.6):
        x=s.n('ShaderNodeTexNoise');s.v(x,Scale=scale,Detail=detail,Roughness=rough);s.l(vec,x.inputs['Vector']);return x.outputs['Fac']
def wear(m,r=.02):
    # where edges have been rubbed bright
    b=m.n('ShaderNodeBevel',samples=6);b.inputs['Radius'].default_value=r;g=m.n('ShaderNodeNewGeometry');d=m.n('ShaderNodeVectorMath',operation='DOT_PRODUCT');m.l(b.outputs[0],d.inputs[0]);m.l(g.outputs['Normal'],d.inputs[1]);return m.ramp(d.outputs['Value'],(.70,1.),(.97,0.))
def ao(m,d=.12):
    a=m.n('ShaderNodeAmbientOcclusion',samples=6);a.inputs['Distance'].default_value=d;return a.outputs['AO']
def metal(name,dark,light,ro=.42):
    m=M(name);v=m.coord(.42);p=m.n('ShaderNodeBsdfPrincipled');patch=m.ramp(m.img('rusty_metal_04_Rough',v,True),(.35,0.),(.75,1.));big=m.noise(v,2.3);fine=m.noise(v,38,6,.7)
    col=m.mix(m.ramp(big,(.38,0.),(.66,1.)),dark,light);col=m.mix(m.math('MULTIPLY',patch,.38),col,(.042,.028,.020));occ=ao(m,.07);cav=m.ramp(occ,(.35,1.),(.92,0.))
    e=m.math('MULTIPLY',wear(m,.007),m.ramp(m.noise(v,9),(.44,0.),(.70,1.)));col=m.mix(m.math('MULTIPLY',e,.6),col,(.36,.34,.31));col=m.mix(m.math('MULTIPLY',cav,.85),col,(.030,.022,.015));m.l(col,p.inputs['Base Color'])
    r=m.math('ADD',m.math('MULTIPLY',patch,.26),m.math('MULTIPLY',fine,.22));r=m.math('ADD',r,ro-.17);r=m.math('SUBTRACT',r,m.math('MULTIPLY',e,.14));m.l(m.math('ADD',r,m.math('MULTIPLY',cav,.35)),p.inputs['Roughness']);m.l(m.math('SUBTRACT',.96,m.math('MULTIPLY',cav,.75)),p.inputs['Metallic'])
    n=m.n('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.55;m.l(m.img('rusty_metal_04_nor_gl',v,True),n.inputs['Color']);b=m.n('ShaderNodeBump');m.v(b,Strength=.22,Distance=.01);m.l(fine,b.inputs['Height']);m.l(n.outputs[0],b.inputs['Normal']);m.l(b.outputs[0],p.inputs['Normal']);m.l(p.outputs[0],m.out.inputs[0]);return m.m
def stone(name,tex,scale,tint,sat=.6,bump=.05,wet=0,dirt=(.05,.04,.03),kind='Object'):
    m=M(name);v=m.coord(scale,kind);p=m.n('ShaderNodeBsdfPrincipled');h=m.n('ShaderNodeHueSaturation');h.inputs['Saturation'].default_value=sat;m.l(m.img(tex+'_Diffuse',v),h.inputs['Color']);big=m.noise(m.coord(.16),1.,6)
    col=m.mix(1.,h.outputs[0],tint,'MULTIPLY');col=m.mix(m.ramp(big,(.35,.65),(.65,0.)),col,m.mix(.75,col,dirt));cav=m.ramp(ao(m,.5),(.25,1.),(.9,0.));col=m.mix(m.math('MULTIPLY',cav,.6),col,dirt)
    r=m.img(tex+'_Rough',v,True);n=m.n('ShaderNodeNormalMap');n.inputs['Strength'].default_value=1.;m.l(m.img(tex+'_nor_gl',v,True),n.inputs['Color']);b=m.n('ShaderNodeBump');m.v(b,Strength=.8,Distance=bump);m.l(m.img(tex+'_Displacement',v,True),b.inputs['Height']);m.l(n.outputs[0],b.inputs['Normal'])
    if wet:
        # damp patches that lie in the low parts of the floor
        w=m.ramp(m.math('SUBTRACT',m.noise(m.coord(.22),1.3,5,.5),m.math('MULTIPLY',m.img(tex+'_Displacement',v,True),.22)),(.24,0.),(.36,1.));col=m.mix(m.math('MULTIPLY',w,.55),col,m.mix(1.,col,(.32,.30,.28),'MULTIPLY'));q=m.n('ShaderNodeMix',data_type='FLOAT');m.l(w,q.inputs[0]);m.l(r,q.inputs[2]);q.inputs[3].default_value=.07;r=q.outputs[0];g=m.n('ShaderNodeNewGeometry');z=m.n('ShaderNodeMix',data_type='VECTOR');m.l(m.math('MULTIPLY',w,.93),z.inputs[0]);m.l(b.outputs[0],z.inputs[4]);m.l(g.outputs['Normal'],z.inputs[5]);m.l(z.outputs[1],p.inputs['Normal'])
    else:m.l(b.outputs[0],p.inputs['Normal'])
    m.l(col,p.inputs['Base Color']);m.l(r,p.inputs['Roughness']);p.inputs['Specular IOR Level'].default_value=.4;m.l(p.outputs[0],m.out.inputs[0]);return m.m
IRON=metal('iron',(.075,.083,.095),(.15,.155,.16),.30);DARK=metal('dark',(.030,.034,.041),(.070,.074,.080),.30);BRZ=metal('bronze',(.17,.13,.085),(.30,.235,.155),.30)
WALL=stone('wall','large_sandstone_blocks_01',.19,(.80,.70,.58),.55,.08);FLOOR=stone('floor','monastery_stone_floor',.21,(.62,.58,.54),.5,.05,1);STEP=stone('step','sandstone_cracks',.42,(.40,.37,.335),.28,.035);SAND=stone('sand','sandstone_cracks',.8,(.62,.50,.37),.75,.01,dirt=(.2,.15,.1))
def ember():
    m=M('ember');p=m.n('ShaderNodeBsdfPrincipled');m.v(p,Base_Color=(.30,.045,.012,1),Roughness=.09,Coat_Weight=1.,Transmission_Weight=.35);f=m.math('MULTIPLY',m.noise(m.coord(1),16,7,.7),m.ramp(m.noise(m.coord(1),3.1,2),(.36,.12),(.66,1.)));m.l(m.ramp(f,(.16,(.03,.002,.0)),(.36,(.42,.05,.008)),(.62,(1.,.30,.07))),p.inputs['Emission Color']);p.inputs['Emission Strength'].default_value=float(A.get('ember','2.2'));m.l(p.outputs[0],m.out.inputs[0]);return m.m
EMB=ember()
def carved(name,rel,su,tex,scale,tint,dist=.05,paint=.55,gold=0):
    m=M(name);v=m.coord(scale);p=m.n('ShaderNodeBsdfPrincipled');h=m.n('ShaderNodeHueSaturation');h.inputs['Saturation'].default_value=.62;m.l(m.img(tex+'_Diffuse',v),h.inputs['Color'])
    c=m.n('ShaderNodeTexCoord');mp=m.n('ShaderNodeMapping');mp.inputs['Scale'].default_value=(*su,1);m.l(c.outputs['UV'],mp.inputs['Vector']);im=m.n('ShaderNodeTexImage');im.image=bpy.data.images.load(T(rel),check_existing=True);im.image.colorspace_settings.name='Non-Color';m.l(mp.outputs[0],im.inputs['Vector']);sp=m.n('ShaderNodeSeparateColor');m.l(im.outputs[0],sp.inputs[0])
    big=m.noise(m.coord(.16),1.,6);col=m.mix(1.,h.outputs[0],tint,'MULTIPLY');col=m.mix(m.ramp(big,(.35,.6),(.65,0.)),col,m.mix(.7,col,(.05,.036,.025)))
    # what is left of the paint
    pick=m.noise(m.coord(1),.9,1,.3);pc=m.n('ShaderNodeValToRGB');e=pc.color_ramp;e.interpolation='CONSTANT';e.elements[0].color=(.045,.16,.23,1);e.elements[1].position=.46;e.elements[1].color=(.34,.085,.045,1);q=e.elements.new(.54);q.color=(.52,.33,.10,1);q=e.elements.new(.62);q.color=(.06,.20,.15,1);m.l(pick,pc.inputs[0])
    left=m.ramp(m.noise(m.coord(1.3),2.4,9,.72),(.44,0.),(.60,1.));col=m.mix(m.math('MULTIPLY',m.math('MULTIPLY',sp.outputs[2],left),paint),col,pc.outputs[0]);deep=m.math('SUBTRACT',1.,sp.outputs[0]);col=m.mix(m.math('MULTIPLY',deep,.55),col,(.035,.024,.016));cav=m.ramp(ao(m,.5),(.25,1.),(.9,0.));col=m.mix(m.math('MULTIPLY',cav,.6),col,(.045,.032,.022))
    n=m.n('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.8;m.l(m.img(tex+'_nor_gl',v,True),n.inputs['Color']);b=m.n('ShaderNodeBump');m.v(b,Strength=.7,Distance=.05);m.l(m.img(tex+'_Displacement',v,True),b.inputs['Height']);m.l(n.outputs[0],b.inputs['Normal']);b2=m.n('ShaderNodeBump');m.v(b2,Strength=1.,Distance=dist);m.l(sp.outputs[0],b2.inputs['Height']);m.l(b.outputs[0],b2.inputs['Normal']);m.l(b2.outputs[0],p.inputs['Normal'])
    m.l(col,p.inputs['Base Color']);p.inputs['Roughness'].default_value=.82;p.inputs['Specular IOR Level'].default_value=.35;m.l(p.outputs[0],m.out.inputs[0]);return m.m
def goldm():
    m=M('gold');v=m.coord(.6);p=m.n('ShaderNodeBsdfPrincipled');f=m.noise(v,7,8,.7);cav=m.ramp(ao(m,.06),(.35,1.),(.95,0.));col=m.mix(m.ramp(f,(.38,0.),(.66,1.)),(.62,.36,.10),(.92,.62,.24));col=m.mix(m.math('MULTIPLY',cav,.8),col,(.07,.035,.012));m.l(col,p.inputs['Base Color']);p.inputs['Metallic'].default_value=1;m.l(m.math('ADD',m.math('MULTIPLY',f,.35),.12),p.inputs['Roughness']);b=m.n('ShaderNodeBump');m.v(b,Strength=.25,Distance=.012);m.l(m.noise(v,14,8,.7),b.inputs['Height']);m.l(b.outputs[0],p.inputs['Normal']);m.l(p.outputs[0],m.out.inputs[0]);return m.m
GOLD=goldm()
COLM=carved('column','relief_col',(1,1),'old_sandstone_02',.3,(.86,.74,.60),.055,.75);WALLR=carved('relief','relief_wall',(1,1),'old_sandstone_02',.22,(.80,.68,.54),.09,.55);OBE=carved('obelisk','relief_col',(1,1),'concrete_floor_worn_001',.4,(.50,.36,.29),.03,.0)
# ---------- the ring; built around its own middle, facing -Y
cx,cy,cz=C;P=lambda r,a,y:Vector((cx+r*math.sin(a),cy+y,cz+r*math.cos(a)))
def lathe(name,prof,mat,n=360):
    bm=bmesh.new();k=len(prof);V=[[bm.verts.new(P(r,2*math.pi*i/n,y)) for r,y in prof] for i in range(n)]
    for i in range(n):
        for j in range(k):bm.faces.new((V[i][j],V[i][(j+1)%k],V[(i+1)%n][(j+1)%k],V[(i+1)%n][j]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);return obj(name,bm,mat,.012,True)
def block(bm,a0,a1,r0,r1,yf,yb,n=6,cut=0):
    R=[]
    for y in (yf,yb):
        o=[];i_=[]
        for k in range(n+1):
            a=a0+(a1-a0)*k/n;c=cut if k in(0,n) else 0;o.append(bm.verts.new(P(r1-c,a,y)));i_.append(bm.verts.new(P(r0+c,a,y)))
        R.append((o,i_))
    (fo,fi),(bo,bi)=R
    for k in range(n):
        bm.faces.new((fo[k],fo[k+1],fi[k+1],fi[k]));bm.faces.new((fo[k],bo[k],bo[k+1],fo[k+1]));bm.faces.new((fi[k],fi[k+1],bi[k+1],bi[k]))
    for k in (0,n):bm.faces.new((fo[k],fi[k],bi[k],bo[k]))
def fin(bm):bmesh.ops.recalc_face_normals(bm,faces=bm.faces);return bm
lathe('core',[(2.52,.03),(2.52,.70),(3.62,.70),(3.70,.60),(3.70,.16),(3.62,.10),(3.045,.10),(3.045,.05),(3.0,.05),(3.0,.12),(2.62,.12),(2.62,.03)],DARK)
lathe('lipin',[(2.49,-.075),(2.49,.12),(2.625,.12),(2.625,.015),(2.60,-.04),(2.56,-.075)],IRON);lathe('goldin',[(2.628,-.030),(2.628,.10),(2.655,.10),(2.655,-.030)],GOLD)
lathe('goldout',[(2.985,-.035),(2.985,.10),(3.012,.10),(3.012,-.035)],GOLD);lathe('rib',[(3.012,-.075),(3.012,.10),(3.09,.10),(3.09,-.05),(3.06,-.075)],IRON);lathe('rib2',[(3.375,-.045),(3.375,.12),(3.425,.12),(3.425,-.045)],IRON);lathe('lipout',[(3.60,-.02),(3.60,.16),(3.73,.16),(3.73,.03),(3.69,-.02)],IRON);lathe('back',[(2.45,.66),(2.45,.76),(3.78,.76),(3.78,.66)],IRON)
SPIN=float(A.get('spin','0'));LOCK=float(A.get('lock','9'));ring=[]
bm=bmesh.new();w=2*math.pi/39
for k in range(39):block(bm,k*w+.007,(k+1)*w-.007,2.664,2.978,.012,.12,5)
ring.append(obj('tiles',fin(bm),DARK,.010,False))
# star figures of the sky, one on every tile
SKY='''0,0 2,3 5,2 7,5 4,7 5,2|0,8 2,5 4,4 6,3 8,0 9,3 6,3|1,0 1,4 4,6 8,5 8,1 4,6 5,9|0,2 3,3 5,1 8,2 6,5 8,8 3,3|4,0 4,3 1,5 4,8 7,5 4,3|0,6 2,8 4,6 6,8 8,6 8,2|1,1 3,4 2,8 6,8 5,4 7,1 3,4|0,4 3,4 5,7 9,7 7,3 3,4|2,0 4,2 3,5 6,6 7,9 3,5 0,7|0,0 3,1 6,0 6,4 3,5 3,1|1,8 1,4 4,2 7,4 7,8 4,2 4,0|0,3 4,3 8,3 6,6 4,9 2,6 4,3|5,0 2,2 4,5 1,7 4,9 7,7 4,5|0,1 2,4 5,4 7,1 5,4 5,8 2,8 2,4|1,2 5,0 8,3 5,5 8,8 3,8 5,5'''.split('|')
bm=bmesh.new()
def bar(bm,a,b,wd,h):
    d=(b-a);L=d.length;d.normalize();y=Vector((0,-1,0));s=d.cross(y);c=[a-d*wd*.3+s*wd*.5,a-d*wd*.3-s*wd*.5,b+d*wd*.3-s*wd*.5,b+d*wd*.3+s*wd*.5];lo=[bm.verts.new(p) for p in c];m=(a+b)/2;hi=[bm.verts.new(p+(m-p).normalized()*.005+y*h) for p in c];bm.faces.new(hi)
    for i in range(4):bm.faces.new((lo[i],lo[(i+1)%4],hi[(i+1)%4],hi[i]))
for k in range(39):
    am=(k+.5)*w;v=k//15;q=[tuple(int(c) for c in p.split(',')) for p in SKY[k%15].split()];q=[(9-x if v==1 else x,9-y if v==2 else y) for x,y in q];mx=(min(p[0] for p in q)+max(p[0] for p in q))/2;my=(min(p[1] for p in q)+max(p[1] for p in q))/2;W=lambda p:P(2.821+(p[1]-my)*.0265,am+(p[0]-mx)*.0300/2.82,.0125)
    for i in range(1,len(q)):bar(bm,W(q[i-1]),W(q[i]),.017,.012)
    for i,p in enumerate(dict.fromkeys(q)):
        c=W(p);R0=.026 if i%3==0 else .018;n=14;t=[bm.verts.new(c+Vector((math.cos(j*2*math.pi/n)*R0*.7,-.022,math.sin(j*2*math.pi/n)*R0*.7))) for j in range(n)];b=[bm.verts.new(c+Vector((math.cos(j*2*math.pi/n)*R0,0,math.sin(j*2*math.pi/n)*R0))) for j in range(n)];bm.faces.new(t)
        for j in range(n):bm.faces.new((b[j],b[(j+1)%n],t[(j+1)%n],t[j]))
MARK=GOLD.copy();MARK.name='mark';MB=[n for n in MARK.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0];MB.inputs['Emission Color'].default_value=(.12,.55,1.,1);ring.append(obj('marks',fin(bm),MARK,0))
bm=bmesh.new();bm2=bmesh.new();bm3=bmesh.new();w=2*math.pi/54
for k in range(54):
    a=k*w;f=lambda u:a+u*w
    block(bm,f(.025),f(.975),3.098,3.368,.030,.11,4,.016);block(bm,f(.03),f(.97),3.432,3.592,.050,.13,4,.012);kind=k%6
    if kind in(1,4):
        for i in range(6):block(bm2,f(.14+i*.125),f(.14+i*.125+.062),3.135,3.33,-.008,.04,1)
    elif kind in(0,3):block(bm2,f(.10),f(.90),3.13,3.336,.004,.04,4,.03);block(bm3,f(.20),f(.80),3.165,3.30,-.010,.04,3,.022);block(bm2,f(.29),f(.71),3.195,3.27,-.026,.04,3,.014)
    else:block(bm2,f(.10),f(.90),3.13,3.19,-.004,.04,4,.012);block(bm2,f(.10),f(.90),3.205,3.262,-.014,.04,4,.012);block(bm2,f(.10),f(.90),3.277,3.336,-.004,.04,4,.012)
    if k%2:block(bm2,f(.16),f(.84),3.463,3.561,.022,.06,3,.02)
    else:
        for i in range(3):block(bm2,f(.16+i*.25),f(.16+i*.25+.17),3.463,3.561,.028,.06,2,.01)
obj('plates',fin(bm),DARK,.008);obj('details',fin(bm2),IRON,.006);obj('inlay',fin(bm3),GOLD,.005)
bm=bmesh.new()
for k in range(108):
    c=P(3.512 if k%2 else 3.233,(k//2*w),.018 if k%2 else -.0);bmesh.ops.create_cone(bm,cap_ends=True,segments=12,radius1=.017,radius2=.012,depth=.05,matrix=Matrix.Translation(c)@Matrix.Rotation(math.pi/2,4,'X'))
obj('bolts',bm,BRZ,.003)
def ext(bm,pts,a,yf,yb,sl=0,dr=0):
    f=[];b=[];mx=sum(p[0] for p in pts)/len(pts);my=sum(p[1] for p in pts)/len(pts)
    for x,r in pts:
        def W(x,r,y):
            r+=dr;return Vector((cx+x*math.cos(a)+r*math.sin(a),cy+y,cz-x*math.sin(a)+r*math.cos(a)))
        f.append(bm.verts.new(W(mx+(x-mx)*(1-sl),my+(r-my)*(1-sl),yf)));b.append(bm.verts.new(W(x,r,yb)))
    bm.faces.new(f);n=len(pts)
    for i in range(n):bm.faces.new((f[i],b[i],b[(i+1)%n],f[(i+1)%n]))
# nine clamps: a shield, two swept wings, a gold cradle and the crystal in it. A locked one is drawn in and lit.
ORDER=[1,2,3,6,7,8,4,5,0]
def ember2(name,e):
    m=M(name);p=m.n('ShaderNodeBsdfPrincipled');m.v(p,Base_Color=(.42,.055,.010,1),Roughness=.16,Coat_Weight=.5);lw=m.n('ShaderNodeLayerWeight');lw.inputs['Blend'].default_value=.35;f=m.math('ADD',m.math('MULTIPLY',m.noise(m.coord(1),7,6,.65),.75),m.math('MULTIPLY',m.math('SUBTRACT',1.,lw.outputs['Facing']),.22));m.l(m.ramp(f,(.34,(.06,.003,.0)),(.58,(.75,.060,.004)),(.86,(1.,.24,.03))),p.inputs['Emission Color']);p.inputs['Emission Strength'].default_value=e;m.l(p.outputs[0],m.out.inputs[0]);return m.m
CL=[];GEM=[ember2('gem%d'%k,.04) for k in range(9)]
for k in range(9):
    a=k*2*math.pi/9;q=max(0,min(1,LOCK-ORDER.index(k)));dr=.0;b1,b2,b3,b4=(bmesh.new() for _ in range(4))
    ext(b1,[(-.15,3.02),(.15,3.02),(.33,3.40),(.40,3.72),(.27,3.86),(-.27,3.86),(-.40,3.72),(-.33,3.40)],0,-.10,.74,.03)
    for s_ in (1,-1):
        ext(b2,[(s_*x,r) for x,r in [(.050,2.955),(.150,2.930),(.385,3.42),(.455,3.80),(.36,3.93),(.285,3.50)]],0,-.235,-.06,.05);ext(b1,[(s_*x,r) for x,r in [(.40,3.42),(.52,3.56),(.56,3.76),(.47,3.80)]],0,-.13,.50,.05);ext(b2,[(s_*x,r) for x,r in [(.09,3.02),(.125,3.015),(.325,3.44),(.355,3.66),(.325,3.67),(.29,3.46)]],0,-.262,-.20,.02)
    ext(b2,[(-.17,3.60),(.17,3.60),(.205,3.95),(.12,4.02),(-.12,4.02),(-.205,3.95)],0,-.19,.72,.04);ext(b1,[(-.10,3.69),(.10,3.69),(.12,3.91),(-.12,3.91)],0,-.225,-.15,.06)
    ext(b3,[(-.088,3.085),(.088,3.085),(.232,3.50),(.17,3.565),(-.17,3.565),(-.232,3.50)],0,-.16,-.08,.02)
    # the crystal, cut to a ridge
    base=[(-.052,3.125),(.052,3.125),(.186,3.485),(.145,3.525),(-.145,3.525),(-.186,3.485)];top=[(-.018,3.20),(.018,3.20),(.092,3.43),(.07,3.455),(-.07,3.455),(-.092,3.43)];V=lambda p,y:b4.verts.new((cx+p[0],cy+y,cz+p[1]));B_=[V(p,-.15) for p in base];T_=[V(p,-.262) for p in top];b4.faces.new(T_)
    for i in range(6):b4.faces.new((B_[i],B_[(i+1)%6],T_[(i+1)%6],T_[i]))
    for n_,b_,m_,bv in (('body',b1,DARK,.018),('arms',b2,IRON,.012),('cradle',b3,GOLD,.010),('gem',b4,GEM[k],.006)):
        o=obj('clamp_%s_%d'%(n_,k),fin(b_),m_,bv);mt=Matrix.Translation(C)@Matrix.Rotation(a,4,'Y')@Matrix.Translation((0,0,.10*(1-q) if n_!='body' else 0))@Matrix.Translation(-Vector(C));o.matrix_world=mt;CL.append((k,n_,o,a))
for o in ring:o.matrix_world=Matrix.Translation(C)@Matrix.Rotation(SPIN,4,'Y')@Matrix.Translation(-Vector(C))
# ---------- the water standing in it, with the film on the far side
def water():
    m=M('water');uv=m.n('ShaderNodeTexCoord');im=m.n('ShaderNodeTexImage');im.image=bpy.data.images.load(T(A.get('film','film_tt0816692')));im.extension='EXTEND';g=m.n('ShaderNodeNewGeometry')
    # the surface bends what is seen through it
    of=m.n('ShaderNodeVectorMath',operation='SUBTRACT');m.l(g.outputs['Normal'],of.inputs[0]);of.inputs[1].default_value=(0,-1,0);ma=m.n('ShaderNodeSeparateXYZ');m.l(of.outputs[0],ma.inputs[0]);cb=m.n('ShaderNodeCombineXYZ');k=float(A.get('bend','.16'));m.l(m.math('MULTIPLY',ma.outputs[0],k),cb.inputs[0]);m.l(m.math('MULTIPLY',ma.outputs[2],k),cb.inputs[1]);ad=m.n('ShaderNodeVectorMath',operation='ADD');m.l(uv.outputs['UV'],ad.inputs[0]);m.l(cb.outputs[0],ad.inputs[1]);m.l(ad.outputs[0],im.inputs['Vector'])
    at=m.n('ShaderNodeAttribute');at.attribute_name='rim';i2=m.n('ShaderNodeTexImage');i2.image=bpy.data.images.load(T(A.get('film2','film_tt1160419')));i2.extension='EXTEND';m.l(ad.outputs[0],i2.inputs['Vector'])
    def val(n,v):
        x=m.n('ShaderNodeValue');x.name=n;x.outputs[0].default_value=v;return x.outputs[0]
    rr_=m.n('ShaderNodeAttribute');rr_.attribute_name='rim';sw=m.n('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP');m.l(m.math('SUBTRACT',m.math('MULTIPLY',val('swap',0.),1.35),rr_.outputs['Fac']),sw.inputs[0]);sw.inputs[1].default_value=0.;sw.inputs[2].default_value=.30
    pic=m.mix(sw.outputs[0],im.outputs[0],i2.outputs[0]);cal=m.noise(uv.outputs['Object'],1.6,5,.6);raw=m.mix(m.ramp(cal,(.35,0.),(.70,1.)),(.012,.085,.17),(.16,.52,.80));sr=m.n('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP');m.l(m.math('SUBTRACT',m.math('MULTIPLY',val('show',1.),1.5),rr_.outputs['Fac']),sr.inputs[0]);sr.inputs[1].default_value=0.;sr.inputs[2].default_value=.5
    class _o:outputs=[m.mix(sr.outputs[0],raw,pic)]
    im=_o
    deep=m.mix(m.ramp(at.outputs['Fac'],(.66,0.),(1.,.9)),m.mix(.30,im.outputs[0],m.mix(1.,im.outputs[0],(.42,.78,1.),'MULTIPLY')),(.010,.075,.125))
    em=m.n('ShaderNodeEmission');em.inputs['Strength'].default_value=float(A.get('glow','1.5'));fa=m.n('ShaderNodeAttribute');fa.attribute_name='focus';ga=m.math('MULTIPLY',m.math('MULTIPLY',fa.outputs['Fac'],m.math('ADD',.16,m.math('POWER',at.outputs['Fac'],3.))),float(A.get('focus','.9')));ga=m.math('MAXIMUM',m.math('ADD',1.,ga),.35);ga=m.math('MINIMUM',ga,2.6);lit=m.n('ShaderNodeVectorMath',operation='SCALE');m.l(deep,lit.inputs[0]);m.l(ga,lit.inputs['Scale']);sp=m.math('MULTIPLY',m.math('MAXIMUM',m.math('SUBTRACT',ga,1.25),0.),m.math('POWER',at.outputs['Fac'],2.));gc=m.n('ShaderNodeVectorMath',operation='SCALE');gc.inputs[0].default_value=(.35,.75,1.);m.l(sp,gc.inputs['Scale']);su=m.n('ShaderNodeVectorMath',operation='ADD');m.l(lit.outputs[0],su.inputs[0]);m.l(gc.outputs[0],su.inputs[1]);fo=m.n('ShaderNodeAttribute');fo.attribute_name='foam';mp_=m.n('ShaderNodeMapping');mp_.name='flow';mp_.inputs['Scale'].default_value=(1.,.22,1.);m.l(uv.outputs['Object'],mp_.inputs['Vector']);dn_=m.n('ShaderNodeTexNoise');m.v(dn_,Scale=2.2,Detail=4.,Roughness=.55,Distortion=1.6);m.l(mp_.outputs[0],dn_.inputs['Vector']);fn=m.math('SUBTRACT',1.,m.math('MULTIPLY',m.math('ABSOLUTE',m.math('SUBTRACT',dn_.outputs['Fac'],.5)),9.));lw=m.n('ShaderNodeLayerWeight');lw.inputs['Blend'].default_value=.42;body=m.mix(m.ramp(lw.outputs['Facing'],(.05,0.),(.85,1.)),(.010,.10,.27),(.34,.82,1.25));body=m.mix(m.ramp(fn,(.25,0.),(1.,.50)),body,(.42,.86,1.25));fc=m.mix(m.ramp(ao(m,.9),(.15,.8),(.85,0.)),body,(.55,.95,1.2),'ADD')
    m.l(m.mix(m.math('MINIMUM',fo.outputs['Fac'],1.),su.outputs[0],fc),em.inputs['Color']);gl=m.n('ShaderNodeBsdfGlossy');gl.inputs['Roughness'].default_value=.03;gl.inputs['Color'].default_value=(.9,.97,1,1);fr=m.n('ShaderNodeFresnel');fr.inputs['IOR'].default_value=1.6;mx=m.n('ShaderNodeMixShader');m.l(fr.outputs[0],mx.inputs[0]);m.l(em.outputs[0],mx.inputs[1]);m.l(gl.outputs[0],mx.inputs[2]);m.l(mx.outputs[0],m.out.inputs[0]);return m.m
bm=bmesh.new();NR,NA=190,420;rl=bm.verts.layers.float.new('rim');fol=bm.verts.layers.float.new('focus');foa=bm.verts.layers.float.new('foam');uvl=bm.loops.layers.uv.new('UVMap');grid=[]
def wave(x,z,t=0.,hit=-1.):
    r=math.hypot(x,z);e=(r/2.52)**2;v=noise.fractal(Vector((x*.75,z*.75,3.+t*.55)),1.,2.,3)*(.055+.10*e);v+=noise.fractal(Vector((x*2.4+5,z*2.4,1.+t*.9)),1.,2.1,2)*(.007+.022*e);d=math.hypot(x-.35,z+.25);v+=.020*math.sin(d*7.5-t*3.2)*math.exp(-d*.55)
    if hit>=0:q=(r-hit*3.4)/.34;v+=-.24*math.exp(-hit*1.7)*math.exp(-q*q)*math.cos(q*2.2)
    return v
def ridge(x,z,t=0.):
    # light gathered by the ripples: thin bright threads, few in the middle and more at the edge
    p=Vector((x*1.05,z*1.05,2.+t*.4));p+=Vector((noise.noise(p*1.3),noise.noise(p*1.3+Vector((7,0,0))),0))*.55;a=1-abs(noise.noise(p))*2.4;b=1-abs(noise.noise(p*2.1+Vector((3,5,1))))*2.4;return max(0,a)**2.2*.75+max(0,b)**2.4*.35-.30
for i in range(NR+1):
    r=2.525*i/NR;row=[]
    for j in range(NA):
        a=2*math.pi*j/NA;x,z=r*math.sin(a),r*math.cos(a);v=bm.verts.new((cx+x,cy+.27+wave(x,z)+.05*(r/2.525)**14,cz+z));v[rl]=r/2.525;v[fol]=ridge(x,z);row.append(v)
        if i==0:break
    grid.append(row)
for i in range(1,NR+1):
    for j in range(NA):
        k=(j+1)%NA
        if i==1:bm.faces.new((grid[0][0],grid[1][k],grid[1][j]))
        else:bm.faces.new((grid[i-1][j],grid[i-1][k],grid[i][k],grid[i][j]))
for f in bm.faces:
    for l in f.loops:l[uvl].uv=(.5+(l.vert.co.x-cx)/2.52*.5*.5625*1.02+float(A.get('ux','0')),.5+(l.vert.co.z-cz)/2.52*.5*1.02)
bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
if sum(f.normal.y for f in list(bm.faces)[:900])>0:bmesh.ops.reverse_faces(bm,faces=bm.faces)
W=obj('water',bm,water(),None,True);W.modifiers.clear();WM=[(math.hypot(v.co.x-cx,v.co.z-cz),math.atan2(v.co.x-cx,v.co.z-cz)) for v in W.data.vertices];W.hide_render='closed' in A
# ---------- the hall
def rough(name,size,loc,mat,cuts=26,amp=.05,sc=1.3,bev=.06,rot=0):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);
    for v in bm.verts:v.co=Vector((v.co.x*size[0],v.co.y*size[1],v.co.z*size[2]))
    if bev:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=2,affect='EDGES')
    big=max(size);
    for _ in range(9):
        L=[e for e in bm.edges if e.calc_length()>big/cuts]
        if not L:break
        bmesh.ops.subdivide_edges(bm,edges=L,cuts=1,use_grid_fill=True)
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4]);bm.normal_update();ox=Vector(loc)
    for v in bm.verts:
        p=(v.co+ox)*sc;n=noise.fractal(p,1.,2.,5);e=noise.noise(p*.7+Vector((9,0,0)));edge=min(1,max(0,(sum(abs(c) for c in v.normal)-1.05)*2.2));v.co+=v.normal*(n*amp*.6-edge*amp*(1.2+1.8*max(0,e)))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);o=obj(name,bm,mat,0,True);o.location=loc;o.rotation_euler[2]=rot;return o
def reliefwall():
    bm=bmesh.new();uvl=bm.loops.layers.uv.new('UVMap');bmesh.ops.create_grid(bm,x_segments=420,y_segments=150,size=1)
    for v in bm.verts:
        x,z=v.co.x*26,v.co.y*8.5+8;v.co=Vector((x,17.+.16*noise.fractal(Vector((x*.4,z*.4,0)),1.,2.,5),z))
    for f in bm.faces:
        for l in f.loops:l[uvl].uv=(l.vert.co.x/11.5+.63,(l.vert.co.z+.3)/11.5)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    if sum(f.normal.y for f in list(bm.faces)[:500])>0:bmesh.ops.reverse_faces(bm,faces=bm.faces)
    return obj('relief',bm,WALLR,None,True)
RW=reliefwall()
for sg in (1,-1):
    o=bpy.data.objects.new('sidewall',RW.data);S.collection.objects.link(o);o.rotation_euler[2]=-sg*math.pi/2;o.location=(sg*1.5,0,0)
def column(x,y,rot,sd):
    H=[(1.62,-.2),(1.66,.22),(1.60,.34),(1.18,.36),(1.12,.42),(1.20,.9),(1.27,1.7),(1.25,3.),(1.18,5.),(1.09,7.2),(1.05,8.25)];z=8.25
    for i in range(5):H+=[(1.10,z+.02),(1.12,z+.09),(1.10,z+.16),(1.05,z+.18)];z+=.18
    H+=[(1.06,z+.1),(1.12,z+.6),(1.28,z+1.2),(1.60,z+1.75),(2.02,z+2.05),(2.10,z+2.12),(2.06,z+2.22),(1.2,z+2.26)];ztop=z+2.26
    Q=[H[0]]
    for (r0,z0),(r1,z1) in zip(H,H[1:]):
        n=max(1,int(math.hypot(r1-r0,z1-z0)/.07));Q+=[(r0+(r1-r0)*i/n,z0+(z1-z0)*i/n) for i in range(1,n+1)]
    bm=bmesh.new();uvl=bm.loops.layers.uv.new('UVMap');n=190;rows=[]
    for r_,z_ in Q:
        row=[]
        for j in range(n):
            a=2*math.pi*j/n;d=Vector((math.sin(a),-math.cos(a),0));p=Vector((d.x*r_,d.y*r_,z_));e=noise.fractal((p+Vector((sd*9,0,0)))*.8,1.,2.,5)*.03;chip=max(0,noise.noise((p+Vector((sd*5,3,0)))*.55)-.32)*.42;row.append(bm.verts.new(p+d*(e-chip)))
        rows.append(row)
    for i in range(len(Q)-1):
        for j in range(n):
            k=(j+1)%n;f=bm.faces.new((rows[i][j],rows[i][k],rows[i+1][k],rows[i+1][j]))
            for l,(jj,ii) in zip(f.loops,((j,i),(j+1,i),(j+1,i+1),(j,i+1))):l[uvl].uv=(jj/n,(Q[ii][1]-.35)/7.6)
    o=obj('column',bm,COLM,None,True);o.location=(x,y,0);o.rotation_euler[2]=rot;rough('abacus',(2.7,2.7,.9),(x,y,ztop+.42),WALL,30,.04,1.,.05);return ztop+.87
for i,(x,y) in enumerate(((-6.9,3.2),(6.9,3.2),(-6.9,9.),(6.9,9.),(-13.4,3.2),(13.4,3.2),(-13.4,9.),(13.4,9.),(6.9,-3.4) if 'near' in A else (20.,3.2))):zt=column(x,y,i*1.3+.35,i)
for y in (3.2,9.):rough('beam',(46,2.5,2.2),(3,y,zt+1.1),WALL,120,.07,.8,.06)
for x in (-6.9,6.9):rough('beam2',(2.4,20,1.6),(x,8,zt+2.9),WALL,70,.07,.8,.06)
def obelisk(x,y):
    bm=bmesh.new();uvl=bm.loops.layers.uv.new('UVMap');h=6.6;L=[(.62,.55),(.44,h)];n=60
    for s_ in range(4):
        M_=Matrix.Rotation(s_*math.pi/2,4,'Z');g=[[bm.verts.new(M_@Vector((t*(.62-.18*i/n),-(.62-.18*i/n),.55+(h-.55)*i/n))) for t in (-1,-.5,0,.5,1)] for i in range(n+1)]
        for i in range(n):
            for j in range(4):
                f=bm.faces.new((g[i][j],g[i][j+1],g[i+1][j+1],g[i+1][j]))
                for l,(jj,ii) in zip(f.loops,((j,i),(j+1,i),(j+1,i+1),(j,i+1))):l[uvl].uv=(.0+(jj/4)*.125+s_*.125,.302+(ii/n*3%1)*.176)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.001);o=obj('obelisk',bm,OBE,.02);o.location=(x,y,0)
    bm=bmesh.new();a=[bm.verts.new((sx*.445,sy*.445,h)) for sx,sy in ((-1,-1),(1,-1),(1,1),(-1,1))];b=[bm.verts.new((sx*.46,sy*.46,h+.10)) for sx,sy in ((-1,-1),(1,-1),(1,1),(-1,1))];t=bm.verts.new((0,0,h+.95))
    for i in range(4):bm.faces.new((a[i],a[(i+1)%4],b[(i+1)%4],b[i]));bm.faces.new((b[i],b[(i+1)%4],t))
    o=obj('tip',fin(bm),GOLD,.015);o.location=(x,y,0);rough('plinth',(1.7,1.7,.6),(x,y,.27),STEP,40,.02,2.,.03)
obelisk(-5.3,1.5);obelisk(5.3,1.5)
def bowl(x,y):
    # a bronze fire bowl on a stand
    def lt(prof,mat):
        bm=bmesh.new();n=96;V=[[bm.verts.new((r_*math.cos(2*math.pi*j/n),r_*math.sin(2*math.pi*j/n),z)) for j in range(n)] for r_,z in prof]
        for i in range(len(prof)-1):
            for j in range(n):bm.faces.new((V[i][j],V[i][(j+1)%n],V[i+1][(j+1)%n],V[i+1][j]))
        o=obj('bowl',fin(bm),mat,.006,True);o.location=(x,y,-.42);return o
    lt([(.0,0),(.34,0),(.34,.06),(.22,.12),(.08,.24),(.055,.7),(.085,.74),(.085,.80),(.055,.84),(.05,1.32),(.12,1.40),(.30,1.46),(.50,1.62),(.58,1.80),(.62,1.82),(.62,1.86),(.55,1.86),(.45,1.68),(.0,1.60)],BRZ)
    for i in range(26):
        r_=random.Random(i+int(x*10));bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=2,radius=r_.uniform(.06,.11))
        for v in bm.verts:v.co*=1+.35*noise.noise(v.co*9+Vector((i,0,0)))
        a=r_.uniform(0,6.3);q=r_.uniform(0,.42);o=obj('coal',bm,COAL);o.location=(x+q*math.cos(a),y+q*math.sin(a),-.42+1.80+.05*r_.random())
    bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=32,v_segments=24,radius=1);o=obj('flame',bm,flame(x));o.scale=(.62,.62,.95);o.location=(x,y,2.22)
    d=bpy.data.lights.new('fire','POINT');d.energy=float(A.get('fire','620'));d.color=(1.,.46,.15);d.shadow_soft_size=.28;o=bpy.data.objects.new('fire',d);S.collection.objects.link(o);o.location=(x,y,2.25);o.visible_camera=False
def coal():
    m=M('coal');p=m.n('ShaderNodeBsdfPrincipled');m.v(p,Base_Color=(.012,.010,.009,1),Roughness=.9);m.l(m.ramp(m.noise(m.coord(9,'Generated'),1.3,5),(.45,(0.,0.,0.)),(.62,(1.,.16,.02))),p.inputs['Emission Color']);p.inputs['Emission Strength'].default_value=9;m.l(p.outputs[0],m.out.inputs[0]);return m.m
FL=[];COAL=coal();FT=float(A.get('t','0'))
def flame(sd):
    m=M('flame');c=m.n('ShaderNodeTexCoord');mp=m.n('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1.25,1.25,.62);mp.inputs['Location'].default_value=(sd,0,-FT*2.1);FL.append(mp);m.l(c.outputs['Object'],mp.inputs['Vector']);w_=m.n('ShaderNodeTexNoise');m.v(w_,Scale=1.5,Detail=3.,Roughness=.5);m.l(mp.outputs[0],w_.inputs['Vector']);sb=m.n('ShaderNodeVectorMath',operation='SUBTRACT');m.l(w_.outputs['Color'],sb.inputs[0]);sb.inputs[1].default_value=(.5,.5,.5);sp=m.n('ShaderNodeSeparateXYZ');m.l(c.outputs['Object'],sp.inputs[0]);up=m.math('MULTIPLY',m.math('ADD',sp.outputs[2],1.),.5)
    sc=m.n('ShaderNodeVectorMath',operation='SCALE');m.l(sb.outputs[0],sc.inputs[0]);m.l(m.math('MULTIPLY',up,2.3),sc.inputs['Scale']);ad=m.n('ShaderNodeVectorMath',operation='ADD');m.l(c.outputs['Object'],ad.inputs[0]);m.l(sc.outputs[0],ad.inputs[1]);s2=m.n('ShaderNodeSeparateXYZ');m.l(ad.outputs[0],s2.inputs[0]);rr=m.math('SQRT',m.math('ADD',m.math('POWER',m.math('ABSOLUTE',s2.outputs[0]),2.),m.math('POWER',m.math('ABSOLUTE',s2.outputs[1]),2.)))
    wd=m.math('MULTIPLY',m.math('POWER',m.math('MAXIMUM',m.math('SUBTRACT',1.02,up),0.),.75),.80);body=m.math('MAXIMUM',m.math('SUBTRACT',1.,m.math('DIVIDE',rr,m.math('MAXIMUM',wd,.02))),0.);body=m.math('MULTIPLY',body,m.math('MINIMUM',m.math('MULTIPLY',up,7.),1.));em=m.n('ShaderNodeEmission');m.l(m.ramp(m.math('MULTIPLY',body,m.math('SUBTRACT',1.15,m.math('MULTIPLY',up,.55))),(.02,(.9,.07,.006)),(.35,(1.,.25,.035)),(.75,(1.,.58,.18))),em.inputs['Color']);m.l(m.math('MULTIPLY',m.math('POWER',body,1.4),10.),em.inputs['Strength']);m.l(em.outputs[0],m.out.inputs['Volume']);return m.m
for x in (-4.75,4.75):bowl(x,-2.1)
rs=random.Random(11)
for lv,(z0,h,front) in enumerate(((-.16,.34,-2.0),(-.42,.30,-2.75))):
    x=-9.5
    while x<11.5:
        L=rs.uniform(1.5,2.9);rough('step',(L-.018,2.6,h),(x+L/2,front+1.3+rs.uniform(-.03,.03),z0+rs.uniform(-.012,.012)),STEP,95,.034,3.4,.012,rs.uniform(-.004,.004));x+=L
x=-9.5
while x<11.5:
    L=rs.uniform(1.7,3.);rough('plat',(L-.018,6.,.34),(x+L/2,3.6,-.165+rs.uniform(-.008,.008)),STEP,70,.026,3.,.012);x+=L
def ground():
    bm=bmesh.new();bmesh.ops.create_grid(bm,x_segments=300,y_segments=230,size=1)
    for v in bm.verts:
        x,y=v.co.x*30+5,v.co.y*22-4;v.co=Vector((x,y,-.50+.035*noise.fractal(Vector((x*.35,y*.35,0)),1.,2.,5)))
    return obj('floor',bm,FLOOR,0,True)
ground()
def dunes():
    # sand blown in against the steps and the walls
    bm=bmesh.new();bmesh.ops.create_grid(bm,x_segments=420,y_segments=300,size=1)
    for v in bm.verts:
        x,y=v.co.x*24+3,v.co.y*13+4;n=noise.fractal(Vector((x*.22,y*.3,7)),1.,2.,5);h=-.86+.28*n;h+=.95*math.exp(-((x+7.6)/3.2)**2-((y-1.2)/2.6)**2);h+=.62*math.exp(-((x-7.3)/2.6)**2-((y-.6)/2.2)**2);h+=.9*math.exp(-((y-14.5)/2.4)**2);h+=.012*math.sin(x*7+3*n+y*2.)*max(0,min(1,(h+.45)*3));v.co=Vector((x,y,h))
    return obj('sand',bm,SAND,0,True)
dunes()
for i in range(85):
    r=random.Random(i);side=r.choice((-1,1));x=side*r.uniform(3.6,10)+r.uniform(-1,1);y=r.uniform(-7,3) if i%3 else r.uniform(5,14);s=r.choice((.05,.07,.09,.12,.2,.34)) if i>9 else r.uniform(.35,.75);bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=4,radius=1);o=Vector((r.random()*50,)*3)
    for v in bm.verts:
        d=v.co.normalized();q=max(abs(d.x),abs(d.y),abs(d.z));v.co=d*(1/q)**.75*(.72+.34*noise.fractal(d*1.1+o,1.,2.,5));v.co=Vector((v.co.x*1.25,v.co.y,v.co.z*.72))*s
    k=obj('rock',bm,STEP,0,True);k.location=(x,y,-.48+s*.38);k.rotation_euler=(r.uniform(-.4,.4),r.uniform(-.4,.4),r.uniform(0,6))
# ---------- light: day through a broken roof, a weak sky, the film itself
def area(name,loc,to,size,power,col,sy=None,spread=math.pi):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.color=col;d.size=size;d.spread=spread
    if sy:d.shape='RECTANGLE';d.size_y=sy
    o=bpy.data.objects.new(name,d);S.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();o.visible_camera=False;return o
K=float(A.get('key','1'))
D=float(A.get('day','1'))
area('day',(-10.5,3.5,19.),(-1.2,8.5,1.),1.5,5200*K*D,(1.,.78,.54),1.,math.radians(26));area('day2',(9.5,6.,19.),(3.4,14.,3.),1.6,6500*K*D,(1.,.72,.44),1.,math.radians(34));area('sky',(3,-3,17),(1,1,0),12,70*K,(.60,.75,1.),9)
area('keyG',(-6.5,-11.,8.),(0,0,3.2),2.6,560*K,(1.,.86,.68),1.6);area('rimL',(-9.,5.,9.),(0,0,3.4),2.2,420*K,(1.,.66,.36),2.);area('wallup',(1.5,14.2,.4),(1.5,17.,7.),9,1500*K,(1.,.56,.27),.8)
g1=area('card',(-7.,-21.,8.5),(0,0,3.),9,620*K,(.80,.88,1.),1.1);g2=area('card2',(12.,-15.,3.5),(0,0,3.),1.2,420*K,(1.,.74,.48),7.)
B_=float(A.get('blue','900'))
if 1:
    bl=area('horizon',(0,.12,3.12),(0,-9.,2.2),4.7,B_,(.20,.58,1.));bl.data.shape='DISK';pt=bpy.data.lights.new('blueair','POINT');pt.energy=B_*.62;pt.color=(.14,.50,1.);pt.shadow_soft_size=1.1;pq=bpy.data.objects.new('blueair',pt);S.collection.objects.link(pq);pq.location=(0,-2.3,3.3);pq.visible_camera=False;bk=area('horizonback',(0,.85,3.12),(0,9.,3.2),4.7,B_*1.5,(.16,.52,1.));bk.data.shape='DISK'
for g_ in (g1,g2):g_.visible_diffuse=False;g_.visible_volume_scatter=False
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.010,.013,.018,1)
dry=bpy.data.collections.new('dry')
for o in S.collection.objects:
    if o.type=='MESH' and o.name!='water':dry.objects.link(o)
for o in S.collection.objects:
    if o.type=='LIGHT' and not o.name.startswith('day'):o.light_linking.receiver_collection=dry
dens=float(A.get('haze','.007'))
if dens:
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);m=M('air');vs=m.n('ShaderNodeVolumeScatter');vs.inputs['Density'].default_value=dens;vs.inputs['Anisotropy'].default_value=.45;vs.inputs['Color'].default_value=(.92,.90,.87,1);m.l(vs.outputs[0],m.out.inputs['Volume']);o=obj('air',bm,m.m);o.scale=(52,40,17);o.location=(4,1.4,7.6)
# ---------- camera
cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co;G=lambda k,d:Vector([float(v) for v in A.get(k,d).split(',')]);co.location=G('cam','3.9,-16.2,1.5');co.rotation_euler=(G('to','.15,0,3.05')-co.location).to_track_quat('-Z','Y').to_euler();cam.lens=float(A.get('lens','33'));cam.shift_x=float(A.get('shift','.165'));cam.shift_y=float(A.get('sy','-.028'));cam.dof.use_dof=True;cam.dof.focus_distance=(G('at','0,0,3.12')-co.location).length;cam.dof.aperture_fstop=float(A.get('f','1.6'))
S.render.engine='CYCLES';cy_=S.cycles;cy_.samples=int(A.get('spp','96'));cy_.use_adaptive_sampling=True;cy_.adaptive_threshold=.02;cy_.use_denoising=True;cy_.denoiser='OPENIMAGEDENOISE';cy_.max_bounces=7;cy_.diffuse_bounces=4;cy_.volume_bounces=1;cy_.sample_clamp_indirect=6;cy_.caustics_reflective=False;cy_.caustics_refractive=False;cy_.volume_step_rate=2 if 'fine' in A else 5
S.render.resolution_x=int(A.get('w','960'));S.render.resolution_y=round(S.render.resolution_x*9/16);S.render.threads_mode='FIXED';S.render.threads=16
S.view_settings.view_transform='AgX';S.view_settings.look=A.get('look','AgX - Medium High Contrast');S.view_settings.exposure=float(A.get('ev','0'));S.render.image_settings.file_format='PNG';S.render.filepath=os.path.join(HERE,A.get('out','r1')+'.png')

# ---------- the motion. Seconds in, a whole state of the gate out.
S.render.use_persistent_data=True
ss=lambda a,b,x:(lambda q:q*q*(3-2*q))(max(0,min(1,(x-a)/(b-a))))
L0,LD=.30,.27;LT=[L0+LD*(i+1) for i in range(9)];OPEN=LT[-1]+.42;SWAP=6.3
drops=[]
def mkdrops():
    m=M('drop');e=m.n('ShaderNodeEmission');e.inputs['Color'].default_value=(.42,.78,1.,1);e.inputs['Strength'].default_value=.9;g=m.n('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=.05;x=m.n('ShaderNodeMixShader');x.inputs[0].default_value=.45;m.l(e.outputs[0],x.inputs[1]);m.l(g.outputs[0],x.inputs[2]);m.l(x.outputs[0],m.out.inputs[0]);bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1);o=obj('drop',bm,m.m,None,True);o.modifiers.clear();o.hide_render=True;me=o.data
    for i in range(1100):
        q=random.Random(i+500);o=bpy.data.objects.new('d',me);S.collection.objects.link(o);o.hide_render=True;a=q.uniform(0,6.283);v=q.uniform(.4,3.3);drops.append((o,q.uniform(.05,.42),a,q.uniform(.6,1.5),v,q.uniform(4.5,10.5),q.uniform(.005,.017)*(1.9 if i%11==0 else 1),dry.objects.link(o)))
PROF=[(0,1.),(.55,.985),(1.02,.92),(1.36,.80),(1.42,.66),(1.24,.50),(1.16,.36),(1.32,.20),(1.75,.075),(2.52,.0)]
def prof(u):
    x=u*(len(PROF)-1);i=min(int(x),len(PROF)-2);f=x-i;P_=lambda j:PROF[max(0,min(len(PROF)-1,j))];o=[]
    for c in (0,1):
        a,b,c_,d=(P_(i+j)[c] for j in (-1,0,1,2));o.append(.5*((2*b)+(c_-a)*f+(2*a-5*b+4*c_-d)*f*f+(3*b-a-3*c_+d)*f**3))
    return o
def state(t):
    n=sum(t>=x for x in LT);spin=0
    # the ring eases into each stop, turning the other way after it
    for i in range(9):
        a=LT[i]-LD;spin+=(1 if i%2==0 else -.55)*ss(a,LT[i]-.03,t)*1.02
    spin+=ss(SWAP,SWAP+1.0,t)*2.1
    mk=0
    for k in range(9):
        lt=LT[ORDER.index(k)];q=ss(lt-.07,lt+.03,t);fl=math.exp(-max(0,t-lt)*7) if t>=lt else 0
        sf=math.exp(-abs(t-SWAP-.09*ORDER.index(k))*9)*1.6;[x for x in GEM[k].node_tree.nodes if x.type=='BSDF_PRINCIPLED'][0].inputs['Emission Strength'].default_value=.05+1.5*q+4.*fl+sf*2.2;mk=max(mk,fl)
        for kk,n_,o,a in CL:
            if kk==k:
                dn=.13*(1-q)-(.05*math.sin(max(0,t-lt)*30)*fl);dn=0 if n_=='body' else dn;o.matrix_world=Matrix.Translation(C)@Matrix.Rotation(a,4,'Y')@Matrix.Translation((0,0,dn))@Matrix.Translation(-Vector(C))
    for o in ring:o.matrix_world=Matrix.Translation(C)@Matrix.Rotation(spin,4,'Y')@Matrix.Translation(-Vector(C))
    MB.inputs['Emission Strength'].default_value=1.5*mk+(.30+.0*t)*ss(OPEN,OPEN+.3,t)+1.4*ss(SWAP,SWAP+.2,t)*(1-ss(SWAP+.8,SWAP+1.2,t))
    u=t-OPEN;on=u>=0;W.hide_render=not on
    push=ss(0,.30,u)*(1-ss(.36,1.10,u)) if on else 0;L=6.2*push;hit=(u-1.02) if on and u>1.02 else -1
    if t>=SWAP:hit=t-SWAP
    if on:
        me=W.data;fa=me.attributes['foam'].data;fc=me.attributes['focus'].data;co_=[0.]*(len(WM)*3);grow=ss(0,.10,u);bl_=min(1,push*3.2)
        for i,(r_,a) in enumerate(WM):
            x,z=r_*math.sin(a),r_*math.cos(a);y=.27+wave(x,z,t,hit)+.05*(r_/2.525)**14;rr=r_;f_=0
            if push>.002:
                R_,D_=prof(r_/2.525);rr=r_+(R_-r_)*bl_*ss(0,.10,push);d=Vector((math.sin(a)*rr,D_*L,math.cos(a)*rr));e=noise.fractal(Vector((d.x*.62,d.y*.5-t*3.2,d.z*.62)),1.3,2.,3);e2=noise.noise(Vector((d.x*1.7+4,d.y*.42-t*5.,d.z*1.7)));am=push*(1-(r_/2.525)**5);rr*=1+(.34*e+.16*e2)*am;y-=D_*L*(1+.16*e*am)-.35*e2*am;f_=min(1,am*3.2)
                x,z=rr*math.sin(a),rr*math.cos(a)
            f_=max(f_,(1-ss(.9,1.9,u))*.55*max(0,ridge(x,z,t*2)+.35));co_[3*i:3*i+3]=(cx+x*grow,cy+y,cz+z*grow);fa[i].value=f_;fc[i].value=ridge(x,z,t)
        me.vertices.foreach_set('co',co_);me.update()
        N_=[x for x in me.materials[0].node_tree.nodes if x.type=='VALUE']
        for x in N_:
            if x.name.startswith('show'):x.outputs[0].default_value=ss(1.15,2.5,u)*1.05
            if x.name.startswith('swap'):x.outputs[0].default_value=ss(SWAP,SWAP+.95,t)*1.02
    fl=(ss(0,.12,u)*(1+4.2*push+1.*(1-ss(.9,2.2,u)))) if on else 0;fl*=1+.7*(math.exp(-(t-SWAP)*3) if t>=SWAP else 0)
    bl.data.energy=B_*fl;bk.data.energy=B_*1.5*fl;pt.energy=B_*.62*fl;pq.location=(0,-2.3-.45*L,3.3)
    for o,t0,a,r0,vr,vy,sz,_ in drops:
        q=u-t0;o.hide_render=not(on and 0<q<1.5)
        if not o.hide_render:
            x,z=(r0+vr*q)*math.sin(a),(r0+vr*q)*math.cos(a)-3.6*q*q;y=-L*0-vy*q*(1-.32*q);zz=cz+z;o.hide_render=zz<-.4;o.location=(x,y,zz);k_=sz*(1-ss(1.,1.5,q));o.scale=(k_,k_,k_*(1.6+abs(vy)*.42));o.rotation_euler=Vector((vr*math.sin(a),-vy*(1-.64*q),vr*math.cos(a)-7.2*q)).to_track_quat('Z','Y').to_euler()
    for j,mp in enumerate(FL):mp.inputs['Location'].default_value[2]=-(t*1.55)
    fk=1+.16*noise.noise(Vector((t*5,1,0)));gust=1-.45*push
    for o in FIRE:o.data.energy=float(A.get('fire','620'))*fk*gust
    # the hall shakes a little, and the eye drifts in
    sh=.030*push+.012*(math.exp(-(t-OPEN+.0)*3) if on else 0)+.006*mk;co.location=CAM0+Vector((-.10*t*.5+sh*noise.noise(Vector((t*17,0,0))),.16*t*.5,sh*noise.noise(Vector((0,t*17,3)))));co.rotation_euler=(G('to','.15,0,3.05')-co.location).to_track_quat('-Z','Y').to_euler()
    S.view_settings.exposure=float(A.get('ev','0'))
FIRE=[o for o in S.collection.objects if o.name.startswith('fire')];CAM0=co.location.copy();mkdrops()
if 'range' in A:
    a,b,st=(int(x) for x in A['range'].split(','));os.makedirs(os.path.join(HERE,'fr'),exist_ok=True)
    for f in range(a,b,st):
        fp=os.path.join(HERE,'fr','%04d.png'%f)
        if os.path.exists(fp):continue
        state(f/24);cy_.seed=f;S.render.filepath=fp;bpy.ops.render.render(write_still=True)
else:
    for x in A.get('at_t','5.9').split(','):
        state(float(x));S.render.filepath=os.path.join(HERE,A.get('out','r1')+('_'+x if 'at_t' in A else '')+'.png');bpy.ops.render.render(write_still=True)
print('DONE')
