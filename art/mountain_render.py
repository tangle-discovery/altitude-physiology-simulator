"""blender -b --factory-startup -t 3 -P mountain_render.py -- WORK OUT.png WIDTH SAMPLES : the Weisshorn above Randa by moonlight, tall"""
import bpy,sys,math,numpy as np
from mathutils import Vector
W,OUT,RW,SPP=sys.argv[sys.argv.index('--')+1:][:4];RW,SPP=int(RW),int(SPP);T=np.load(W+'/terrain.npz');z=T['z'];x0,x1,y0,y1,st=[float(T[k]) for k in('x0','x1','y0','y1','step')];K=.001;OX,OY=2624000.,1105000. # kilometres
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';c=sc.cycles;c.device='CPU';c.samples=SPP;c.use_denoising=True;c.max_bounces=2;c.diffuse_bounces=2;c.use_adaptive_sampling=True;c.adaptive_threshold=.02
sc.render.resolution_x=RW;sc.render.resolution_y=int(RW*1.95);sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - High Contrast'
EYE=(2628300.,1104600.);ix=lambda e,n:(int((y1-n)/st),int((e-x0)/st));ez=float(z[ix(*EYE)])+22
h,w=z.shape;X=(x0+np.arange(w)*st-OX)*K;Y=(y1-np.arange(h)*st-OY)*K;gx,gy=np.meshgrid(X,Y);V=np.stack([gx,gy,z*K],-1).reshape(-1,3)
# keep only what stands in the picture's fan
az0=math.atan2(1105400-EYE[1],2621452-EYE[0]);d=np.arctan2(gy-(EYE[1]-OY)*K,gx-(EYE[0]-OX)*K);d=np.abs((d-az0+np.pi)%(2*np.pi)-np.pi);keep=(d<math.radians(21))
I=np.arange(h*w).reshape(h,w);k=keep[:-1,:-1]|keep[1:,1:];q=np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:],I[:-1,1:]],-1)[k];u,inv=np.unique(q,return_inverse=True);V=V[u].astype(np.float32);q=inv.reshape(-1,4).astype(np.int32);print('verts',len(V))
me=bpy.data.meshes.new('land');me.vertices.add(len(V));me.vertices.foreach_set('co',V.ravel());me.loops.add(q.size);me.loops.foreach_set('vertex_index',q.ravel());me.polygons.add(len(q));me.polygons.foreach_set('loop_start',np.arange(0,q.size,4,dtype=np.int32));me.update(calc_edges=True);me.polygons.foreach_set('use_smooth',np.ones(len(q),bool))
uv=me.uv_layers.new(name='uv');uv.data.foreach_set('uv',np.stack([(V[q.ravel(),0]/K+OX-x0)/(x1-x0),1-(y1-(V[q.ravel(),1]/K+OY))/(y1-y0)],1).astype(np.float32).ravel());o=bpy.data.objects.new('land',me);sc.collection.objects.link(o)
m=bpy.data.materials.new('land');m.use_nodes=True;t=m.node_tree;p=t.nodes['Principled BSDF'];p.inputs['Roughness'].default_value=.85;p.inputs['Specular IOR Level'].default_value=.15;im=t.nodes.new('ShaderNodeTexImage');im.image=bpy.data.images.load(W+'/albedo.png');im.interpolation='Cubic'
t.links.new(im.outputs[0],p.inputs['Base Color']);bw=t.nodes.new('ShaderNodeRGBToBW');t.links.new(im.outputs[0],bw.inputs[0]);bp=t.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.45;bp.inputs['Distance'].default_value=.004;t.links.new(bw.outputs[0],bp.inputs['Height']);t.links.new(bp.outputs[0],p.inputs['Normal'])
# night air: more of it between the eye and far things, thicker low in the valley
cd=t.nodes.new('ShaderNodeCameraData');geo=t.nodes.new('ShaderNodeNewGeometry');sp=t.nodes.new('ShaderNodeSeparateXYZ');t.links.new(geo.outputs['Position'],sp.inputs[0])
def ma(op,a,b=0.):
    x=t.nodes.new('ShaderNodeMath');x.operation=op
    for i,v in enumerate((a,b)): t.links.new(v,x.inputs[i]) if hasattr(v,'is_output') else setattr(x.inputs[i],'default_value',v)
    return x.outputs[0]
low=ma('EXPONENT',ma('MULTIPLY',ma('SUBTRACT',sp.outputs['Z'],1.35),-2.1));tau=ma('MULTIPLY',cd.outputs['View Distance'],ma('ADD',.030,ma('MULTIPLY',low,.085)));f=ma('SUBTRACT',1.,ma('EXPONENT',ma('MULTIPLY',tau,-1.)))
em=t.nodes.new('ShaderNodeEmission');em.inputs[0].default_value=(.034,.066,.135,1);em.inputs[1].default_value=.52;mx=t.nodes.new('ShaderNodeMixShader');t.links.new(f,mx.inputs[0]);t.links.new(p.outputs[0],mx.inputs[1]);t.links.new(em.outputs[0],mx.inputs[2]);t.links.new(mx.outputs[0],t.nodes['Material Output'].inputs[0]);me.materials.append(m)
moon=bpy.data.objects.new('moon',bpy.data.lights.new('moon','SUN'));sc.collection.objects.link(moon);moon.data.energy=4.4;moon.data.color=(.70,.82,1.);moon.data.angle=.009
az,el=math.radians(176),math.radians(33);d=Vector((math.sin(az)*math.cos(el),math.cos(az)*math.cos(el),math.sin(el)));moon.rotation_euler=d.to_track_quat('Z','Y').to_euler()
wd=bpy.data.worlds.new('w');sc.world=wd;wd.use_nodes=True;t=wd.node_tree;bg=t.nodes['Background'];tc=t.nodes.new('ShaderNodeTexCoord');s=t.nodes.new('ShaderNodeSeparateXYZ');t.links.new(tc.outputs['Generated'],s.inputs[0]);r=t.nodes.new('ShaderNodeValToRGB');t.links.new(s.outputs['Z'],r.inputs[0]);e=r.color_ramp.elements;e[0].position=.0;e[0].color=(.030,.055,.105,1);e[1].position=.62;e[1].color=(.0030,.0065,.018,1);x=e.new(.24);x.color=(.0135,.027,.060,1);x=e.new(.40);x.color=(.0060,.0125,.032,1);t.links.new(r.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=1.
# windows still lit in the village
rng=np.random.default_rng(4);H=np.load(W+'/houses.npy');H=H[rng.random(len(H))<.55];wm=bpy.data.materials.new('win');wm.use_nodes=True;pp=wm.node_tree.nodes['Principled BSDF'];pp.inputs['Emission Color'].default_value=(1.,.36,.07,1);pp.inputs['Emission Strength'].default_value=3.2
vs=[];fs=[]
for e_,n_,zz in H:
    r_=rng.uniform(.8,1.7)*K;b=np.array([(e_-OX)*K,(n_-OY)*K,(zz+5)*K]);vw=np.array([(EYE[0]-OX)*K,(EYE[1]-OY)*K,ez*K])-b;vw/=np.linalg.norm(vw);a=np.cross(vw,[0,0,1]);a/=np.linalg.norm(a);u_=np.cross(a,vw);i=len(vs);vs+=[tuple(b+vw*.01+(a*p_+u_*q_)*r_) for p_,q_ in((-1,-1),(1,-1),(1,1),(-1,1))];fs.append((i,i+1,i+2,i+3))
ml=bpy.data.meshes.new('win');ml.from_pydata(vs,[],fs);wo=bpy.data.objects.new('win',ml);sc.collection.objects.link(wo);ml.materials.append(wm);wo.visible_diffuse=False
cam=bpy.data.objects.new('eye',bpy.data.cameras.new('eye'));sc.collection.objects.link(cam);sc.camera=cam;cam.location=((EYE[0]-OX)*K,(EYE[1]-OY)*K,ez*K);up,dn=math.radians(23.5),math.radians(-37.);mid=(up+dn)/2;cam.data.sensor_fit='VERTICAL';cam.data.sensor_height=24;cam.data.lens=12/math.tan((up-dn)/2);cam.data.clip_start=.001;cam.data.clip_end=60
dr=Vector((math.cos(az0)*math.cos(mid),math.sin(az0)*math.cos(mid),math.sin(mid)));cam.rotation_euler=dr.to_track_quat('-Z','Y').to_euler()
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_depth='16';sc.render.filepath=OUT;bpy.ops.render.render(write_still=True);print('rendered',OUT)
