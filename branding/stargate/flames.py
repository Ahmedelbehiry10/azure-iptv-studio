# The fire of one bowl, alone, as a loop of 48 pictures on one sheet.
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));src=open(os.path.join(HERE,'temple.py'),encoding='utf8').read();src=src[:src.index("if 'range' in A:")];src=src.replace("v_segments=24,radius=1)","v_segments=24,radius=1.7)");k0="m.math('SUBTRACT',1.02,up),0.),.75),.80)";assert k0 in src;src=src.replace(k0,"m.math('SUBTRACT',1.12,up),0.),1.15),.74)");exec(compile(src,'temple.py','exec'))
import numpy as np
D_=os.path.join(HERE,'pl','flame');os.makedirs(D_,exist_ok=True);fl=[o for o in S.objects if o.name.startswith('flame')][0]
for o in S.objects:
    if o.type=='LIGHT' or (o.type=='MESH' and o!=fl and not o.name.startswith(('bowl','coal'))):o.hide_render=True
    elif o.type=='MESH' and o!=fl:o.is_holdout=True
S.world.node_tree.nodes['Background'].inputs[1].default_value=0;S.render.film_transparent=True;cam.type='ORTHO';cam.ortho_scale=2.4;cam.sensor_fit='VERTICAL';cam.shift_x=cam.shift_y=0;cam.dof.use_dof=False;co.location=(-4.75,-12,2.3);co.rotation_euler=(math.pi/2,0,0)
S.render.resolution_x=192;S.render.resolution_y=288;S.cycles.samples=64;S.cycles.volume_step_rate=.5;S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_mode='RGB';S.render.image_settings.color_depth='16'
fr=[]
for f in range(60):
    for mp in FL:mp.inputs['Location'].default_value[2]=-(f/24*1.55)
    fp=os.path.join(D_,'%02d.exr'%f);S.render.filepath=fp;S.cycles.seed=f
    if not os.path.exists(fp):bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(fp);a=np.empty(192*288*im.channels,np.float32);im.pixels.foreach_get(a);fr.append(a.reshape(288,192,-1)[::-1,:,:3]);bpy.data.images.remove(im)
out=[fr[i] if i>=12 else fr[i]*(i/12)+fr[i+48]*(1-i/12) for i in range(48)];sheet=np.vstack([np.hstack(out[r*8:r*8+8]) for r in range(6)]);print('MAX',sheet.max())
v=np.clip(sheet/6,0,1)**(1/2.2);im=bpy.data.images.new('o',1536,1728);im.colorspace_settings.name='Non-Color';b=np.ones((1728,1536,4),np.float32);b[...,:3]=v;im.pixels.foreach_set(b[::-1].ravel());im.file_format='WEBP';im.save(filepath=os.path.join(HERE,'app','flame.webp'),quality=88);print('DONE')
