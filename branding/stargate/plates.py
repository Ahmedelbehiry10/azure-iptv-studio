# Draws one place of the temple as separate lights, for the live scene in the app. Args: temple.py's own, and name=, parts=main,ring,mask,shut,burst
import os,sys,json
HERE=os.path.dirname(os.path.abspath(__file__));src=open(os.path.join(HERE,'temple.py'),encoding='utf8').read();src=src[:src.index("if 'range' in A:")]
exec(compile(src,'temple.py','exec'))
import numpy as np
from bpy_extras.object_utils import world_to_camera_view as w2c
NAME=A['name'];OUT=os.path.join(HERE,'pl',NAME);os.makedirs(OUT,exist_ok=True);parts=A.get('parts','main,ring,mask').split(',');SP=int(A.get('spp','96'));wd_=int(A.get('w','1920'))
air=bpy.data.objects.get('air');flames=[o for o in S.objects if o.name.startswith('flame')]
VL=S.view_layers[0]
for g in ('day','fire','gate','gems','marks'):VL.lightgroups.add(name=g)
S.world.lightgroup='day'
for o in S.objects:
    if o.type=='LIGHT':o.lightgroup='fire' if o.name.startswith('fire') else 'gate' if o.name in('horizon','horizonback','blueair') else 'day'
    if o.name.startswith('clamp_gem'):o.lightgroup='gems'
    if o.name.startswith('marks'):o.lightgroup='marks'
def still(locked=True):
    state(5.9 if locked else 0.);co.location=CAM0;co.rotation_euler=(G('to','.15,0,3.05')-co.location).to_track_quat('-Z','Y').to_euler();W.hide_render=True
    for o in ring:o.matrix_world=Matrix.Identity(4)
    for o,*_ in drops:o.hide_render=True
    for o in flames:o.visible_camera=False
    for o in S.objects:
        if o.name.startswith('coal'):o.lightgroup='fire'
    for l in FIRE:l.data.energy=float(A.get('fire','620'))
    # the light of the gate is white here; the app gives it the colour of the film
    for l in (bl,pq,bk):l.data.color=(1,1,1)
    bl.data.energy=B_*.62;bk.data.energy=B_*.93;pt.energy=B_*.38;pq.location=(0,-2.3,3.3)
    for g in GEM:[x for x in g.node_tree.nodes if x.type=='BSDF_PRINCIPLED'][0].inputs['Emission Strength'].default_value=1.
    MB.inputs['Emission Strength'].default_value=1.;MB.inputs['Emission Color'].default_value=(1,1,1,1)
def render(tag,spp,passes,border=None,depth=False):
    S.cycles.samples=spp;S.cycles.use_denoising=False;VL.cycles.denoising_store_passes=True;VL.use_pass_z=True;S.use_nodes=True;t=S.node_tree;t.nodes.clear();r=t.nodes.new('CompositorNodeRLayers');f=t.nodes.new('CompositorNodeOutputFile');f.base_path=OUT;f.format.file_format='OPEN_EXR';f.format.color_depth='16';f.format.color_mode='RGB';f.file_slots.clear()
    c=t.nodes.new('CompositorNodeComposite');t.links.new(r.outputs['Image'],c.inputs[0])
    for p in passes:
        f.file_slots.new(tag+'_'+p+'_');so=r.outputs['Combined_'+p if p!='all' else 'Image']
        if tag!='mask':
            d=t.nodes.new('CompositorNodeDenoise');d.use_hdr=True;t.links.new(so,d.inputs['Image']);t.links.new(r.outputs['Denoising Normal'],d.inputs['Normal']);t.links.new(r.outputs['Denoising Albedo'],d.inputs['Albedo']);so=d.outputs[0]
        t.links.new(so,f.inputs[len(f.inputs)-1])
    if depth:
        f.file_slots.new(tag+'_z_');f.file_slots[-1].use_node_format=False;f.file_slots[-1].format.file_format='OPEN_EXR';f.file_slots[-1].format.color_depth='32';t.links.new(r.outputs['Depth'],f.inputs[len(f.inputs)-1])
    S.render.use_border=bool(border)
    if border:S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=border;S.render.use_crop_to_border=False
    S.frame_current=1;bpy.ops.render.render(write_still=False);S.render.use_border=False
still();bpy.context.view_layer.update()
uv=lambda p:w2c(S,co,Vector(p))
# where things stand in the picture (0..1, y down)
def plane(y):
    pts=[];
    for x,z in ((-2,-2),(2,-2),(2,2),(-2,2)):q=uv((x,y,3.12+z));pts.append((x,z,q.x,1-q.y))
    M_=[];b=[]
    for x,z,u,v in pts:M_+=[[x,z,1,0,0,0,-u*x,-u*z],[0,0,0,x,z,1,-v*x,-v*z]];b+=[u,v]
    return [*np.linalg.solve(np.array(M_),np.array(b)).tolist(),1.]
pm=co.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(),x=1920,y=1080)@co.matrix_world.inverted();cm=[[(pm[0][j]+pm[3][j])/2 for j in range(4)],[(pm[3][j]-pm[1][j])/2 for j in range(4)],[0,0,0,0],list(pm[3])]
info=dict(cam=[cm[r_][c_] for c_ in range(4) for r_ in range(4)],px=cam.lens/36,ring=plane(.0),water=plane(.27),gems=plane(-.2),fires=[])
for x in (-4.75,4.75):
    a,b=uv((x,-2.1,1.30)),uv((x,-2.1,3.17));info['fires'].append([a.x,1-a.y,b.x,1-b.y,a.z])
json.dump(info,open(os.path.join(OUT,'info.json'),'w'))
B=[uv(P(3.1,k*math.pi/18,0)) for k in range(36)];box=(max(0,min(q.x for q in B)),min(1,max(q.x for q in B)),max(0,min(q.y for q in B)),min(1,max(q.y for q in B)))
if 'main' in parts:render('main',SP,['day','fire','gate','gems'],None,True)
if 'ring' in parts:
    for k,n_,o,a in CL:o.visible_camera=False
    render('ring',SP,['day','fire','gate','marks'],box)
    for k,n_,o,a in CL:o.visible_camera=True
if 'shut' in parts:still(False);render('shut',SP,['day','fire']);still()
if 'burst' in parts:
    # the water leaving the gate, alone; everything else only covers it
    keep={W.name}|{o.name for o,*_ in drops}
    S.use_nodes=False;S.cycles.use_denoising=True;S.cycles.samples=int(A.get('bspp','20'));S.render.film_transparent=True;air.hide_render=True;S.render.resolution_x=1280;S.render.resolution_y=720;S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_mode='RGBA';S.render.image_settings.color_depth='16'
    for o in S.objects:
        if o.type=='MESH' and o.name not in keep:o.is_holdout=True
    for o in flames:o.hide_render=True
    for f in range(int(A.get('frames','27'))):
        fp=os.path.join(OUT,'burst_%02d.exr'%f)
        if os.path.exists(fp):continue
        for l,c_ in ((bl,(.20,.58,1.)),(pq,(.14,.50,1.)),(bk,(.16,.52,1.))):l.data.color=c_
        state(OPEN+(f+.5)/24);[setattr(o,'hide_render',True) for o,*_ in drops];co.location=CAM0;co.rotation_euler=(G('to','.15,0,3.05')-co.location).to_track_quat('-Z','Y').to_euler()
        S.cycles.seed=f;S.render.filepath=fp;bpy.ops.render.render(write_still=True)
if 'mask' in parts:
    still();air.hide_render=True;W.hide_render=False;S.render.film_transparent=False
    def flat(n,c):
        m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;t.nodes.clear();e=t.nodes.new('ShaderNodeEmission');e.inputs[0].default_value=(*c,1);o=t.nodes.new('ShaderNodeOutputMaterial');t.links.new(e.outputs[0],o.inputs[0]);return m
    bk_,rd,gn=flat('k',(0,0,0)),flat('r',(1,0,0)),flat('g',(0,1,0));S.world.node_tree.nodes['Background'].inputs[1].default_value=0
    for o in S.objects:
        if o.type=='LIGHT':o.hide_render=True
        if o.type=='MESH':
            for s_ in o.material_slots:s_.link='OBJECT';s_.material=rd if o in ring else gn if o==W else bk_
    VL.lightgroups.clear() if hasattr(VL.lightgroups,'clear') else None
    render('mask',32,['all'])
print('DONE')
