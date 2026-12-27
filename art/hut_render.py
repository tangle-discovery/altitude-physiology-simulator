"""Render the hut from straight above. blender -b --factory-startup -t 3 -P hut_render.py -- WORKDIR OUT.png WIDTH SAMPLES [x0 y0 x1 y1 crop]"""
import bpy,sys,json,math,numpy as np
from mathutils import Vector,Matrix
a=sys.argv[sys.argv.index('--')+1:];W,OUTP,RW,SPP=a[0],a[1],int(a[2]),int(a[3]);CROP=[float(x) for x in a[4:8]] if len(a)>=8 else None
rng=np.random.default_rng(5);S=np.load(W+'/hut_scene.npz');L=json.load(open(W+'/hut_layout.json'))
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
VIEW=dict(cx=0.,cy=-.65,w=6.62,h=3.0)
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=SPP;sc.cycles.use_denoising=True;sc.cycles.denoiser='OPENIMAGEDENOISE';sc.cycles.max_bounces=5;sc.cycles.diffuse_bounces=3;sc.cycles.glossy_bounces=2;sc.cycles.transmission_bounces=3;sc.cycles.transparent_max_bounces=8
sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.02;sc.cycles.sample_clamp_indirect=4;sc.cycles.caustics_reflective=False;sc.cycles.caustics_refractive=False
sc.render.resolution_x=RW;sc.render.resolution_y=round(RW*VIEW['h']/VIEW['w']);sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.45
if CROP: sc.render.use_border=True;sc.render.use_crop_to_border=True;sc.render.border_min_x,sc.render.border_min_y,sc.render.border_max_x,sc.render.border_max_y=CROP[0],1-CROP[3],CROP[2],1-CROP[1]
# ---------- materials ----------
class M:
    def __init__(s,n,rough=.6,spec=.3):
        s.m=bpy.data.materials.new(n);s.m.use_nodes=True;s.t=s.m.node_tree;s.p=s.t.nodes['Principled BSDF'];s.p.inputs['Roughness'].default_value=rough;s.p.inputs['Specular IOR Level'].default_value=spec
    def n(s,ty,**k):
        x=s.t.nodes.new(ty)
        for q,v in k.items():
            if q.startswith('i_'): x.inputs[q[2:].replace('_',' ')].default_value=v
            else: setattr(x,q,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def attr(s,n,kind='Fac'): x=s.n('ShaderNodeAttribute',attribute_name=n);return x.outputs[kind]
    def mix(s,f,a,b,mode='MIX'):
        x=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode)
        for i,v in((0,f),(6,a),(7,b)):
            if hasattr(v,'links') or isinstance(v,bpy.types.NodeSocket): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v if i==0 else (*v[:3],1)
        return x.outputs[2]
    def math(s,op,a,b=0.,c=0.):
        x=s.n('ShaderNodeMath',operation=op)
        for i,v in enumerate((a,b,c)):
            if isinstance(v,bpy.types.NodeSocket): s.l(v,x.inputs[i])
            else: x.inputs[i].default_value=v
        return x.outputs[0]
    def ramp(s,f,lo,hi): x=s.n('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP');s.l(f,x.inputs[0]);x.inputs[1].default_value=lo;x.inputs[2].default_value=hi;return x.outputs[0]
    def noise(s,scale,detail=4,vec=None,dist=0.): x=s.n('ShaderNodeTexNoise');x.inputs['Scale'].default_value=scale;x.inputs['Detail'].default_value=detail;x.inputs['Distortion'].default_value=dist;(s.l(vec,x.inputs['Vector']) if vec else None);return x.outputs['Fac']
    def bump(s,h,st,d=.002): x=s.n('ShaderNodeBump');x.inputs['Strength'].default_value=st;x.inputs['Distance'].default_value=d;s.l(h,x.inputs['Height']);s.l(x.outputs[0],s.p.inputs['Normal'])
    def obj(s): return s.n('ShaderNodeTexCoord').outputs['Object']
    def uv(s): return s.n('ShaderNodeTexCoord').outputs['UV']
def meshobj(n,V,Q,mat,uv=None,attrs=None,solid=0,sub=0):
    me=bpy.data.meshes.new(n);Q=np.asarray(Q);tri=Q.shape[1]==4 and (Q[:,3]==Q[:,2]).any()
    if tri:
        fs=[[x for i,x in enumerate(f) if x not in f[:i]] for f in Q.tolist()];me.from_pydata(V.tolist(),[],fs)
    else:
        k=Q.shape[1];me.vertices.add(len(V));me.vertices.foreach_set('co',V.astype(np.float32).ravel());me.loops.add(Q.size);me.loops.foreach_set('vertex_index',Q.astype(np.int32).ravel());me.polygons.add(len(Q));me.polygons.foreach_set('loop_start',np.arange(0,Q.size,k,dtype=np.int32))
    me.update(calc_edges=True)
    if uv is not None and not tri: l=me.uv_layers.new(name='uv');l.data.foreach_set('uv',uv[Q.ravel()].astype(np.float32).ravel())
    for q,v in (attrs or {}).items(): x=me.attributes.new(q,'FLOAT','POINT');x.data.foreach_set('value',v.astype(np.float32))
    me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool));o=bpy.data.objects.new(n,me);sc.collection.objects.link(o);me.materials.append(mat.m if isinstance(mat,M) else mat)
    if solid: m=o.modifiers.new('so','SOLIDIFY');m.thickness=solid;m.offset=1
    if sub: m=o.modifiers.new('su','SUBSURF');m.levels=sub;m.render_levels=sub
    return o
def box(n,x0,x1,y0,y1,z0,z1,mat,bev=.004):
    me=bpy.data.meshes.new(n);v=[(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)];me.from_pydata(v,[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]);o=bpy.data.objects.new(n,me);sc.collection.objects.link(o);me.materials.append(mat.m)
    if bev: m=o.modifiers.new('b','BEVEL');m.width=bev;m.segments=3
    return o
def tube(n,pts,r,mat,cyc=False,res=3):
    c=bpy.data.curves.new(n,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=res;s=c.splines.new('NURBS' if len(pts)>3 and not cyc else 'POLY');s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q,1)
    if s.type=='NURBS': s.order_u=4;s.use_endpoint_u=True
    s.use_cyclic_u=cyc;o=bpy.data.objects.new(n,c);sc.collection.objects.link(o);c.materials.append(mat.m);return o
def ring(n,c,ax,R,r,mat,k=64):
    ax=Vector(ax).normalized();u=ax.orthogonal().normalized();w=ax.cross(u);return tube(n,[tuple(Vector(c)+R*(math.cos(t)*u+math.sin(t)*w)) for t in np.linspace(0,2*np.pi,k,endpoint=False)],r,mat,True)
def wood(n,ca,cb,rough=.55,along='x',scale=1.,board=0.):
    m=M(n,rough,.25);co=m.obj();mp=m.n('ShaderNodeMapping');m.l(co,mp.inputs[0]);mp.inputs['Scale'].default_value=(1.1*scale,16*scale,16*scale) if along=='x' else (16*scale,1.1*scale,16*scale)
    inf=m.n('ShaderNodeObjectInfo');off=m.n('ShaderNodeVectorMath',operation='SCALE');m.l(inf.outputs['Random'],off.inputs['Scale']);off.inputs[0].default_value=(37,51,13);ad=m.n('ShaderNodeVectorMath',operation='ADD');m.l(mp.outputs[0],ad.inputs[0]);m.l(off.outputs[0],ad.inputs[1])
    g1=m.noise(1.6,6,ad.outputs[0],1.4);g2=m.noise(9,3,ad.outputs[0]);f=m.math('ADD',m.math('MULTIPLY',g1,.75),m.math('MULTIPLY',g2,.25));c=m.mix(m.ramp(f,.35,.66),ca,cb);b=m.math('ADD',.72,m.math('MULTIPLY',inf.outputs['Random'],.5));hv=m.n('ShaderNodeHueSaturation');m.l(c,hv.inputs['Color']);m.l(b,hv.inputs['Value']);m.l(hv.outputs[0],m.p.inputs['Base Color']);m.bump(f,.35,.002);return m
plank=wood('plank',(.115,.055,.024),(.30,.165,.078));floor=wood('floor',(.055,.030,.016),(.15,.085,.045),along='x');beam=wood('beam',(.09,.042,.018),(.22,.115,.052))
# ---------- skin ----------
def skin(id_,c,shirt):
    m=M('skin_'+id_,.48,.38);m.p.inputs['Subsurface Weight'].default_value=.22 if max(c)>.2 else .10;m.p.inputs['Subsurface Radius'].default_value=(.012,.005,.003);m.p.inputs['Subsurface Scale'].default_value=1.
    lip=tuple(np.clip(np.array(c)*[1.02,.60,.62],0,1));base=m.mix(m.ramp(m.attr('lip'),.35,.8),c,lip);warm=m.mix(m.ramp(m.attr('flush'),0,1),base,tuple(np.array(c)*[1.05,.74,.70]));mot=m.mix(m.ramp(m.noise(55,4),.35,.7),warm,tuple(np.array(c)*[.90,.84,.82]))
    k=m.ramp(m.attr('shirt'),.47,.53);cl=m.mix(m.ramp(m.noise(420,2),.3,.7),tuple(np.array(shirt)*.75),tuple(np.array(shirt)*1.15));m.l(m.mix(k,mot,cl),m.p.inputs['Base Color']);m.l(m.math('ADD',.46,m.math('MULTIPLY',k,.45)),m.p.inputs['Roughness'])
    n1=m.math('MULTIPLY',m.noise(900,2),.5);wr=m.math('MULTIPLY',m.math('MULTIPLY',m.noise(9,3,m.obj(),.5),k),14.);m.bump(m.math('ADD',n1,wr),.30,.0016);return m
for id_,l in L.items():
    V=S['skin_'+id_];Q=S['skin_'+id_+'|q'];lip=S['skin_'+id_+'|lip'];sh=S['skin_'+id_+'|shirt'];eL,eR=np.array(l['eyeL']),np.array(l['eyeR']);R=np.array(l['R']);mid=(eL+eR)/2;q=(V-mid)@R # head frame: x left, y up, z forward
    g=lambda c,r:np.exp(-(((q-np.array(c))/r)**2).sum(1));k=np.linalg.norm(eL-eR)/.064
    fl=np.clip(g((.034*k,-.034*k,.02),.020*k)+g((-.034*k,-.034*k,.02),.020*k)+.9*g((0,-.036*k,.045),.013*k)+.8*g((.075*k,-.02*k,-.06),.022)+.8*g((-.075*k,-.02*k,-.06),.022),0,1)*S['skin_'+id_+'|head']
    me=V.copy();nrm=None
    o=meshobj('skin_'+id_,me,Q,skin(id_,l['skin'],l['shirt']),attrs=dict(lip=lip,shirt=sh,flush=fl),sub=2)
    vg=o.vertex_groups.new(name='s')
    for i in np.where(sh>.5)[0]: vg.add([int(i)],1.,'REPLACE')
    d=o.modifiers.new('cloth','DISPLACE');d.vertex_group='s';d.strength=.007;d.mid_level=0;o.modifiers.move(1,0)
# ---------- wool, linen ----------
def wool(n,c,stripe,hem=None):
    m=M('wool'+n,.95,.08);m.p.inputs['Sheen Weight'].default_value=.55;m.p.inputs['Sheen Roughness'].default_value=.5;m.p.inputs['Sheen Tint'].default_value=(*[min(1,x*2.2+.1) for x in c],1);uv=m.uv();sp=m.n('ShaderNodeSeparateXYZ');m.l(uv,sp.inputs[0]);y=sp.outputs['Y']
    b=m.mix(m.ramp(m.noise(38,7,uv),.3,.72),tuple(np.array(c)*.80),tuple(np.array(c)*1.13));fz=m.mix(m.ramp(m.noise(700,2,uv),.35,.7),b,tuple(np.array(c)*1.9),'MIX');b=m.mix(.5,b,fz)
    for a0,a1,col in stripe:
        f=m.math('MULTIPLY',m.ramp(y,a0-.003,a0+.003),m.math('SUBTRACT',1.,m.ramp(y,a1-.003,a1+.003)));b=m.mix(f,b,col)
    m.l(b,m.p.inputs['Base Color']);w=m.n('ShaderNodeTexWave');w.inputs['Scale'].default_value=55;w.inputs['Distortion'].default_value=3;m.l(uv,w.inputs['Vector']);m.bump(m.math('ADD',m.math('MULTIPLY',m.noise(260,4,uv),1.),m.math('MULTIPLY',w.outputs['Fac'],.25)),.55,.003);return m
red=(.36,.035,.025);cream=(.56,.48,.36);dk=(.035,.032,.03)
WO=[wool('grey',(.155,.145,.135),[(.22,.30,red),(.32,.335,red),(.185,.20,red)]),wool('moss',(.085,.105,.055),[(.22,.27,cream),(.29,.30,cream)]),wool('ochre',(.30,.165,.055),[(.21,.25,dk),(.27,.31,cream),(.33,.37,dk)])]
def linen(n,check):
    m=M('linen'+n,.85,.15);uv=m.uv();c0=(.60,.57,.51)
    if check:
        sp=m.n('ShaderNodeSeparateXYZ');m.l(uv,sp.inputs[0]);st=lambda s:m.math('GREATER_THAN',m.math('FRACT',m.math('MULTIPLY',s,1/.040)),.5);f=m.math('MULTIPLY',m.math('ADD',st(sp.outputs['X']),st(sp.outputs['Y'])),.5);c=m.mix(f,c0,check)
    else: c=m.mix(m.ramp(m.noise(18,4,uv),.3,.7),tuple(np.array(c0)*.86),c0)
    m.l(c,m.p.inputs['Base Color']);m.p.inputs['Subsurface Weight'].default_value=.08;m.p.inputs['Subsurface Radius'].default_value=(.01,.01,.01);m.bump(m.noise(60,5,uv),.25,.003);return m
PL=[linen('red',(.42,.045,.035)),linen('blue',(.055,.10,.20)),linen('plain',None)];LN=linen('liner',None)
pc=dict(aiko=1,bruno=0,henrik=0,ines=0,joao=1,kofi=0,mirela=0,noor=1,wayra=0)
for id_,l in L.items():
    meshobj('pillow_'+id_,S['pillow_'+id_],S['pillow_'+id_+'|q'],PL[pc[id_]],uv=S['pillow_'+id_+'|uv'],sub=1)
    meshobj('blanket_'+id_,S['blanket_'+id_],S['blanket_'+id_+'|q'],WO[l['blanket']],uv=S['blanket_'+id_+'|uv'],solid=.006,sub=1);meshobj('liner_'+id_,S['liner_'+id_],S['liner_'+id_+'|q'],LN,uv=S['liner_'+id_+'|uv'],solid=.003,sub=1)
sf=M('scarf',.8,.2);uvs=sf.uv();sf.l(sf.mix(sf.ramp(sf.noise(24,2,uvs),.45,.55),(.05,.10,.19),(.30,.34,.38)),sf.p.inputs['Base Color']);meshobj('scarf',S['scarf'],S['scarf|q'],sf,uv=S['scarf|uv'],solid=.002,sub=1)
# ---------- hair ----------
def hairmat(n,c,rough=.38):
    m=bpy.data.materials.new('h'+n);m.use_nodes=True;t=m.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');p=t.nodes.new('ShaderNodeBsdfHairPrincipled');p.model='CHIANG';p.parametrization='COLOR';p.inputs['Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;p.inputs['Radial Roughness'].default_value=.5;t.links.new(p.outputs[0],o.inputs[0]);return m
def strands(n,P,r0,r1,mat):
    k,m=P.shape[:2];print('hair',n,k,m,flush=True)
    if k<2: return
    h=bpy.data.hair_curves.new(n);h.add_curves([m]*k);h.position_data.foreach_set('vector',P.astype(np.float32).ravel());rad=np.tile(np.linspace(r0,r1,m),k).astype(np.float32);at=h.attributes.new('radius','FLOAT','POINT');at.data.foreach_set('value',rad);o=bpy.data.objects.new(n,h);sc.collection.objects.link(o);h.materials.append(mat);return o
from mathutils.bvhtree import BVHTree
ALL=S['PIL'];X0,Y0=-3.32,-1.95
def hz(x,y): i=np.clip(((x-X0)/.005).astype(int),0,ALL.shape[0]-1);j=np.clip(((y-Y0)/.005).astype(int),0,ALL.shape[1]-1);return ALL[i,j]
def hzA(x,y): i=np.clip(((x-X0)/.005).astype(int),0,ALL.shape[0]-1);j=np.clip(((y-Y0)/.005).astype(int),0,ALL.shape[1]-1);return S['ALL_'][i,j]
S=dict(S);S['ALL_']=S['ALL']
def scalp(id_,N,kind):
    l=L[id_];V=S['skin_'+id_];Q=S['skin_'+id_+'|q'];eL,eR=np.array(l['eyeL']),np.array(l['eyeR']);R=np.array(l['R']);mid=(eL+eR)/2;k=np.linalg.norm(eL-eR)/.064
    T=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]);h=S['skin_'+id_+'|head'];T=T[h[T].min(1)>.5];tr=V[T];n=np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]);ar=np.linalg.norm(n,axis=1);ok=ar>1e-9;tr=tr[ok];n=n[ok]/ar[ok,None];ar=ar[ok]
    K=N*(120 if kind=='brow' else 6);i=rng.choice(len(tr),K,p=ar/ar.sum());r=np.sqrt(rng.random(K))[:,None];u=rng.random(K)[:,None];P=tr[i,0]*(1-r)+tr[i,1]*r*(1-u)+tr[i,2]*r*u;n=n[i];q=(P-mid)@R/k # q: x to their left, y to the crown, z forward, eyes at 0
    zf=q[:,2];y=q[:,1];x=abs(q[:,0])
    ang=np.arctan2(y,zf+.085) # around the ear axis, 0 = towards the face
    ear=(x>.066)&(abs(y+.018)<.036)&(abs(zf+.088)<.026)
    line=.058+.010*np.cos(x*40)-np.clip(x-.045,0,.1)*.55  # hairline height above the eyes
    front=zf>-.055;cap=np.where(front,y>line,np.where(zf>-.095,y>-.005+(zf+.095)*1.2,y>-.045-.25*np.clip(-zf-.10,0,.08)))
    if kind=='bald': cap&=(y<.070)&~((zf>-.06))|((y<.05)&(zf<-.10))
    if kind=='beard': cap=((y<-.050-.0*x)&(zf>-.085+.0*y)&(y>-.125)&~((x<.026)&(abs(y+.071)<.0075))&((y<-.075)|(x>.022)|(abs(y+.060)<.007))&((x<.052)|(zf<-.02)&(y<-.05)))
    if kind=='brow': cap=(abs(y-(.021+.004*np.sin((x-.012)*60)))<.0042)&(x>.012)&(x<.050)&(zf>-.03)
    ok=cap&(~ear if kind!='brow' else True);j=np.where(ok)[0][:N];return P[j],n[j],q[j],R,mid,k
def comb(id_,N,length,m,dirf,curl=0,lift=.25,kind='cap',step_noise=.12,grav=.5,locks=0,spread=None):
    P,n,q,R,mid,k=scalp(id_,N,kind);N=len(P);V=S['skin_'+id_];st=(length*rng.uniform(.8,1.05,N)/(m-1))[:,None];out=np.empty((N,m,3));out[:,0]=P;d=n.copy();X=P.copy();ph=rng.uniform(0,6.28,N)
    T=S['skin_'+id_+'|q'];bv=BVHTree.FromPolygons(V.tolist(),[t for t in np.concatenate([T[:,[0,1,2]],T[:,[0,2,3]]]).tolist() if len(set(t))==3]);wn=rng.normal(size=(N,3))*step_noise
    bk=R@np.array([0,.15,-1.]);cen=mid+R@np.array([0,.01,-.09])*k
    for s in range(1,m):
        t=s/(m-1);want=dirf(X,q,R,t);want=want/(np.linalg.norm(want,axis=1)[:,None]+1e-9);d=d*.5+.5*(want+n*lift*(1-t)**2+wn);d[:,2]-=grav*.4
        if curl: a=ph+s*curl;d+=.55*(np.cos(a)[:,None]*np.cross(d,[0,0,1.])+np.sin(a)[:,None]*np.array([0,0,1.]))
        d/=np.linalg.norm(d,axis=1)[:,None];Y=X+d*st;low=Y[:,1]<L[id_]['head'][1]-.16;fl=np.where(low,hzA(Y[:,0],Y[:,1]),hz(Y[:,0],Y[:,1]))+.002+(np.arange(N)%9)*.0012;Y[:,2]=np.maximum(Y[:,2],fl)
        if m>4:
            for i in range(N):
                r=bv.find_nearest(Y[i],.03)
                if r[0] is not None:
                    nn=np.array(r[1]);v=Y[i]-np.array(r[0]);g_=.0015+.0007*(i%7)
                    if v@nn<g_: Y[i]=np.array(r[0])+nn*g_
        d=(Y-X)/np.maximum(np.linalg.norm(Y-X,axis=1)[:,None],1e-6);X=X+d*st;out[:,s]=X
    if locks:
        gi=rng.choice(N,min(locks,N),replace=False);D2=((P[:,None]-P[gi][None])**2).sum(-1);j=gi[D2.argmin(1)];w=(np.linspace(0,1,m)**1.3*.72)[None,:,None];off=(P-P[j])[:,None];out=out*(1-w)+(out[j]+off*.35)*w
    return out
def H(id_,kind):
    l=L[id_];R=np.array(l['R']);up=R[:,1];mat=hairmat(id_,l['hc']);back=lambda X,q,R,t:np.outer(np.ones(len(X)),R@np.array([0,.55,-1.]))
    sw=np.array(dict(mirela=(-.80,-.62,0),aiko=(-.85,-.30,0),ines=(-.75,.10,0),noor=(.75,.12,0)).get(id_,(-.8,0,0))) # the way it was swept when they lay down
    def flow(q0=.30,fan=.45):
        def f(X,q,R,t):
            s1=(R@np.stack([np.sign(q[:,0])*.35,.10-.4*t+0*q[:,0],-1.+0*q[:,0]],0)).T;u=np.clip((t-q0)/.25,0,1);fanv=np.stack([-sw[1]*0+.0*q[:,0],fan*(q[:,1]/.10-.2),0*q[:,0]],1);return s1*(1-u)+(sw+fanv+np.array([0,-.35,0])*t)*u*1.2
        return f
    if kind=='long': strands('hair_'+id_,comb(id_,10000,.33 if id_=='mirela' else .27,15,flow(),lift=.04,step_noise=.07,locks=170),.00042,.00018,mat)
    if kind=='curly': strands('hair_'+id_,comb(id_,9000,.21,16,flow(.25,.55),curl=1.2,lift=.18,step_noise=.10,locks=190),.00040,.0002,mat)
    if kind=='bob': strands('hair_'+id_,comb(id_,9000,.135,10,flow(.35,.35),lift=.04,step_noise=.04,locks=130),.00042,.0002,mat)
    if kind=='short': strands('hair_'+id_,comb(id_,9000,.024,5,back,curl=.9,lift=.5,step_noise=.3),.00042,.0002,mat)
    if kind=='cropped': strands('hair_'+id_,comb(id_,11000,.006,3,back,lift=1.,step_noise=.5),.00036,.0002,mat)
    if kind=='thin': strands('hair_'+id_,comb(id_,3600,.05,7,back,lift=.35,step_noise=.2),.00034,.00015,mat)
    if kind=='bald': strands('hair_'+id_,comb(id_,3500,.018,4,back,lift=.5,kind='bald',step_noise=.3),.00036,.00018,mat)
    if kind=='braids':
        f=lambda X,q,R,t:(R@np.stack([np.sign(q[:,0])*1.0,-.15-.5*t+0*q[:,0],-.9+0*q[:,0]],0)).T;strands('hair_'+id_,comb(id_,9000,.10,9,f,lift=.02,step_noise=.03),.00042,.0003,mat);braid(id_,mat)
    bm=hairmat(id_+'b',tuple(np.array(l['hc'])*(.8 if max(l['hc'])<.3 else .7)));strands('brow_'+id_,comb(id_,420,.007,3,lambda X,q,R,t:(R@np.stack([np.sign(q[:,0])*1.,.25+0*q[:,0],-.2+0*q[:,0]],0)).T,lift=.35,kind='brow',step_noise=.12),.00030,.00012,bm)
    if l['beard']: strands('beard_'+id_,comb(id_,5200,.012,4,lambda X,q,R,t:(R@np.stack([.15*np.sign(q[:,0]),-1+0*q[:,0],.3+0*q[:,0]],0)).T,lift=.6,kind='beard',step_noise=.3),.00034,.00018,bm)
    if id_=='bruno': strands('beard_'+id_,comb(id_,4200,.009,4,lambda X,q,R,t:(R@np.stack([.15*np.sign(q[:,0]),-1+0*q[:,0],.3+0*q[:,0]],0)).T,lift=.6,kind='beard',step_noise=.3),.00034,.00018,hairmat('brb',(.22,.18,.15)))
def braid(id_,mat):
    l=L[id_];R=np.array(l['R']);mid=(np.array(l['eyeL'])+np.array(l['eyeR']))/2
    for s in(1,-1):
        p0=mid+R@np.array([s*.052,-.060,-.125]);y=np.linspace(0,1,40);end=np.array([p0[0]-.075,p0[1]-.30,0]) if s>0 else np.array([p0[0]+.055,p0[1]-.25,0])
        c=p0[None]*(1-y[:,None])+end[None]*y[:,None];c[:,0]+=.03*np.sin(y*3.1)*s;c[:,2]=np.maximum(np.maximum(S['ALL'][np.clip(((c[:,0]-X0)/.005).astype(int),0,1327),np.clip(((c[:,1]-Y0)/.005).astype(int),0,513)],hz(c[:,0],c[:,1]))+.010,p0[2]*(1-y*4));w=.0105*(1-.55*y)
        for k in range(3):
            a=y*np.pi*2*5.5+k*2*np.pi/3;ctr=c+np.stack([w*1.05*np.sin(a),0*y,w*.55*np.sin(2*a)],1);B=[]
            for _ in range(130): r=rng.normal(size=3)*w.max()*.30;B.append(ctr+r*[1,1,.8]*(w/w.max())[:,None])
            strands(f'braid_{id_}{s}{k}',np.array(B),.00045,.0003,mat)
for id_,l in L.items(): H(id_,l['hair'])
lm=M('lash',.6,.2);lm.p.inputs['Base Color'].default_value=(.02,.014,.012,1)
for id_ in L:
    if id_=='aiko': continue
    for sd in 'lr': meshobj('lash'+sd+id_,S['lash'+sd+'_'+id_],S['lash'+sd+'_'+id_+'|q'],lm)
# ---------- the room ----------
bx0,bx1=VIEW['cx']-VIEW['w']/2-.3,VIEW['cx']+VIEW['w']/2+.3;FOOT=-1.46;WALL=.56
mt=M('ticking',.9,.1);uv=mt.obj();sp=mt.n('ShaderNodeSeparateXYZ');mt.l(uv,sp.inputs[0]);f=mt.math('GREATER_THAN',mt.math('FRACT',mt.math('MULTIPLY',sp.outputs['X'],22.)),.72);mt.l(mt.mix(f,(.44,.40,.33),(.12,.15,.20)),mt.p.inputs['Base Color']);mt.bump(mt.noise(7,3),.5,.01)
box('platform',bx0,bx1,FOOT,WALL,-.16,-.101,plank,0)
for k in range(5):
    for sx in(-1,1): xx=sx*(sum(l['w'] for l in L.values())/2+.012+k*.13);box('board',min(xx,xx+sx*.125),max(xx,xx+sx*.125),FOOT+.05,.47,-.10,-.012,plank,.004)
xe=-sum(l['w'] for l in L.values())/2
for id_,l in L.items(): box('mat_'+id_,l['x']-l['w']/2+.006,l['x']+l['w']/2-.006,FOOT+.05,.47,-.10,-.001,mt,.025)
y=FOOT-.16
for i,(ya,yb) in enumerate([(FOOT-.13,FOOT+.055),(.468,WALL)]): box(f'edge{i}',bx0,bx1,ya,yb,-.12,.012 if i==0 else .004,plank,.008)
for i in range(3): box(f'wall{i}',bx0,bx1,WALL+i*.0,WALL+.12,.0+i*.01,.75 if i==0 else .75,beam,.01) if i==0 else None
for k in range(14):
    yb=FOOT-.135-k*.115;box(f'fl{k}',bx0,bx1,yb-.112,yb,-.50,-.46,floor,.003)
shelf=box('shelf',bx0,bx1,WALL-.0,WALL+.30,.70,.73,plank,.006)
# wall above the shelf is out of the picture: window and ceiling only steer the light
blk=M('dark',1,0);blk.p.inputs['Base Color'].default_value=(.02,.015,.012,1)
def hide(o,cam=True): o.visible_camera=False;return o
wx=L['mirela']['x']+.10;ww,wz0,wz1=.74,.92,1.78
for n,x0,x1,z0,z1 in(('wl',bx0-3,wx-ww/2,0,3),('wr',wx+ww/2,bx1+3,0,3),('wb',wx-ww/2,wx+ww/2,0,wz0),('wt',wx-ww/2,wx+ww/2,wz1,3),('mu1',wx-.018,wx+.018,wz0,wz1),('mu2',wx-ww/2,wx+ww/2,1.40,1.435)): hide(box(n,x0,x1,WALL+.31,WALL+.36,z0,z1,blk,0))
hide(box('ceil',bx0-3,bx1+3,-6,WALL+.36,2.5,2.55,blk,0))
moon=bpy.data.objects.new('moon',bpy.data.lights.new('moon','SUN'));sc.collection.objects.link(moon);moon.data.energy=5.2;moon.data.color=(.60,.74,1.);moon.data.angle=.012
el=math.radians(49);dr=Vector((-.10,-math.cos(el),-math.sin(el)));moon.rotation_euler=dr.to_track_quat('-Z','Y').to_euler()
def area(n,loc,to,sz,e,c,sy=None):
    l=bpy.data.lights.new(n,'AREA');l.energy=e;l.color=c;l.size=sz
    if sy: l.shape='RECTANGLE';l.size_y=sy
    o=bpy.data.objects.new(n,l);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();o.visible_camera=False;return o
area('skyglow',(wx,WALL+.28,1.36),(wx,-.6,0),.7,5.5,(.45,.62,1.),.8)
area('dim',(0,-.7,2.3),(0,-.7,0),6.,22.,(.52,.62,.95),2.4)
# ---------- lamp: a small oil lamp on a stool in the aisle ----------
LX,LY=-1.12,-1.86
brass=M('brass',.35,.5);brass.p.inputs['Metallic'].default_value=1.;brass.p.inputs['Base Color'].default_value=(.55,.34,.12,1)
iron=M('iron',.45,.5);iron.p.inputs['Metallic'].default_value=1.;iron.p.inputs['Base Color'].default_value=(.12,.12,.125,1);steel=M('steel',.28,.5);steel.p.inputs['Metallic'].default_value=1.;steel.p.inputs['Base Color'].default_value=(.45,.45,.46,1);rubber=M('rubber',.8,.2);rubber.p.inputs['Base Color'].default_value=(.02,.02,.02,1)
def disc(n,c,r,h,mat,k=48,bev=.004):
    me=bpy.data.meshes.new(n);t=np.linspace(0,2*np.pi,k,endpoint=False);v=[(c[0]+r*math.cos(x),c[1]+r*math.sin(x),c[2]) for x in t]+[(c[0]+r*math.cos(x),c[1]+r*math.sin(x),c[2]+h) for x in t];me.from_pydata(v,[],[list(range(k))[::-1],list(range(k,2*k))]+[(i,(i+1)%k,k+(i+1)%k,k+i) for i in range(k)]);o=bpy.data.objects.new(n,me);sc.collection.objects.link(o);me.materials.append(mat.m)
    if bev: m=o.modifiers.new('b','BEVEL');m.width=bev;m.segments=3;m.limit_method='ANGLE'
    return o
disc('stool',(LX,LY,-.10),.155,.03,plank);disc('lampbase',(LX,LY,-.07),.052,.035,brass);ring('lamprim',(LX,LY,.165),(0,0,1),.040,.003,brass);ring('lampbail',(LX,LY,.09),(1,.25,0),.085,.0022,brass)
gl=M('chim',.05,.5);gl.p.inputs['Transmission Weight'].default_value=1.;gl.p.inputs['Base Color'].default_value=(1,.95,.88,1);gl.p.inputs['IOR'].default_value=1.05
fm=M('flame');fm.p.inputs['Emission Color'].default_value=(1.,.50,.14,1);fm.p.inputs['Emission Strength'].default_value=26.
bpy.ops.mesh.primitive_uv_sphere_add(radius=.013,location=(LX,LY,.045),segments=20,ring_count=12);o=bpy.context.object;o.scale=(1,1,2.1);o.data.materials.append(fm.m);o.visible_shadow=False;o.visible_diffuse=False
pl=bpy.data.objects.new('lamp',bpy.data.lights.new('lamp','POINT'));sc.collection.objects.link(pl);pl.location=(LX,LY,.42);pl.data.energy=20.;pl.data.color=(1.,.52,.20);pl.data.shadow_soft_size=.045
# a second flame of the same lamp, thrown back by the ceiling
area('bounce',(LX*.5,-1.0,2.35),(LX*.4,-.7,0),2.6,20.,(1.,.62,.34),1.8)
area('spread',(-.6,-3.0,1.25),(-.3,0.,.0),3.0,32.,(1.,.56,.27),.5)
area('far',(2.3,-3.0,1.3),(2.4,0,.1),1.6,11.,(1.,.62,.36),.5)
# ---------- things people brought ----------
def boots(x,y,ang,c):
    m=M('boot',.55,.35);m.p.inputs['Base Color'].default_value=(*c,1);m.bump(m.noise(80,3),.3,.002)
    for s in(-1,1):
        n,k=26,20;u=np.linspace(0,1,n);t=np.linspace(0,2*np.pi,k,endpoint=False);w=.048*np.sqrt(np.clip(1-(abs(2*u-1))**3.2,0,1))*(1+.10*np.sin(u*6.0-1.2));V=[];ca,sa=math.cos(ang+s*.07),math.sin(ang+s*.07)
        for r,zz in((1.,-.455),(1.,-.40),(.88,-.36)):
            pass
        P=[]
        for zz,sc_ in((-.46,1.),(-.42,1.02),(-.385,.80)):
            P.append(np.stack([np.r_[w,-w[::-1]]*sc_,np.r_[u,u[::-1]]*.29-.145,np.full(2*n,zz)+(.05 if zz>-.4 else 0)*np.r_[(1-u),(1-u)[::-1]]],1))
        V=np.concatenate(P);K=2*n;F=[(i,(i+1)%K,K*(j)+(i+1)%K+K,K*j+i+K) if 0 else (j*K+i,j*K+(i+1)%K,(j+1)*K+(i+1)%K,(j+1)*K+i) for j in range(2) for i in range(K)]
        V[:,0]+=s*.062;V=np.stack([V[:,0]*ca-V[:,1]*sa+x,V[:,0]*sa+V[:,1]*ca+y,V[:,2]],1);me=bpy.data.meshes.new('boot');me.from_pydata(V.tolist(),[],F+[tuple(range(2*K,3*K))]);me.update();o=bpy.data.objects.new('boot',me);sc.collection.objects.link(o);me.materials.append(m.m);mm=o.modifiers.new('s','SUBSURF');mm.levels=1;mm.render_levels=2
        shaft=np.array([0,-.075]);cx=x+s*.062*ca-shaft[1]*sa;cy=y+s*.062*sa+shaft[1]*ca;ring('shaft',(cx,cy,-.30),(0,0,1),.040,.011,m,24);disc('shaftin',(cx,cy,-.33),.036,.004,rubber,24,0)
for i,(id_,c) in enumerate(dict(aiko=(.10,.05,.03),bruno=(.16,.08,.035),henrik=(.09,.055,.035),ines=(.13,.04,.03),joao=(.05,.05,.055),noor=(.28,.05,.05),wayra=(.07,.04,.028)).items()): boots(L[id_]['x']+rng.uniform(-.08,.08) if id_!='bruno' else L[id_]['x']-.18,-1.86+rng.uniform(-.05,.04),rng.uniform(-.25,.25)+math.pi*(rng.random()<.25),c)
ra=M('racer',.5,.4);ra.p.inputs['Base Color'].default_value=(.50,.10,.02,1);boots(L['kofi']['x']-.02,-1.88,.35,(.42,.11,.02))
# guitar at the feet of its player
def outline(pts,z0,z1,mat,n):
    k=len(pts);me=bpy.data.meshes.new(n);me.from_pydata([(x,y,z0) for x,y in pts]+[(x,y,z1) for x,y in pts],[],[tuple(range(k))[::-1],tuple(range(k,2*k))]+[(i,(i+1)%k,k+(i+1)%k,k+i) for i in range(k)]);o=bpy.data.objects.new(n,me);sc.collection.objects.link(o);me.materials.append(mat.m);b=o.modifiers.new('b','BEVEL');b.width=.004;b.segments=2;b.limit_method='ANGLE';return o
def guitar(x,y,ang):
    top_=wood('spruce',(.36,.19,.07),(.52,.30,.12),.3,along='x',scale=1.5);dkw=wood('rosew',(.03,.014,.008),(.07,.034,.018),.4)
    t=np.linspace(0,1,60);w=lambda u:np.interp(u,[0,.04,.12,.25,.42,.58,.72,.86,.95,1.],[0,.085,.150,.185,.165,.118,.130,.138,.105,0.]);uu=t*.48;W_=w(t);from_=np.r_[np.stack([uu,W_],1),np.stack([uu[::-1],-W_[::-1]],1)[1:-1]]
    R=lambda p:(x+p[0]*math.cos(ang)-p[1]*math.sin(ang),y+p[0]*math.sin(ang)+p[1]*math.cos(ang));outline([R(p) for p in from_],-.46,-.362,dkw,'gb');outline([R((.24+(p[0]-.24)*.985,p[1]*.985)) for p in from_],-.362,-.357,top_,'gt')
    outline([R(p) for p in((.30,.027),(.83,.022),(.83,-.022),(.30,-.027))],-.357,-.346,dkw,'neck');outline([R(p) for p in((.83,.026),(1.0,.033),(1.01,-.033),(.83,-.026))],-.362,-.35,dkw,'headst');outline([R(p) for p in((.125,.085),(.15,.085),(.15,-.085),(.125,-.085))],-.357,-.349,dkw,'bridge')
    c=R((.315,0));disc('hole',(c[0],c[1],-.3575),.046,.0012,rubber,40,0);ring('rosette',(c[0],c[1],-.3565),(0,0,1),.052,.0025,dkw,48)
    for i in range(6): s=(i-2.5)*.0088;a_,b_=R((.138,s*1.15)),R((.985,s*.75));tube('str',[(a_[0],a_[1],-.343),(b_[0],b_[1],-.341)],.0006,steel)
guitar(L['henrik']['x']+.42,-1.72,-.085)
# wheelchair, seen from above, parked at the foot of the bed by the window
def chair(cx,cy,ang):
    R=lambda x,y,z:(cx+x*math.cos(ang)-y*math.sin(ang),cy+x*math.sin(ang)+y*math.cos(ang),z);ax=(math.cos(ang),math.sin(ang),0);frame_=M('frame',.3,.5);frame_.p.inputs['Base Color'].default_value=(.20,.02,.03,1);frame_.p.inputs['Metallic'].default_value=.6
    seat=M('seat',.85,.2);seat.p.inputs['Base Color'].default_value=(.035,.037,.045,1);seat.bump(seat.noise(30,3),.4,.004)
    for s in(-1,1):
        w=R(s*.265,-.04,-.16);ring('tyre',w,(ax[0],ax[1],.0),.300,.0125,rubber);ring('rim',w,(ax[0],ax[1],0),.284,.006,steel);w2=R(s*.297,-.04,-.16);ring('pushrim',w2,(ax[0],ax[1],0),.262,.0075,steel);tube('hub',[R(s*.235,-.04,-.16),R(s*.285,-.04,-.16)],.022,iron)
        for t in np.linspace(0,2*np.pi,18,endpoint=False): tube('sp',[w,tuple(np.array(w)+.284*np.array([-math.sin(ang)*math.cos(t),math.cos(ang)*math.cos(t),math.sin(t)]))],.0011,steel)
        tube('fr',[R(s*.205,-.20,.03),R(s*.205,.20,.03)],.0125,frame_);tube('fr2',[R(s*.205,.20,.03),R(s*.195,.30,.0),R(s*.165,.36,-.22),R(s*.13,.42,-.38)],.0125,frame_);tube('back',[R(s*.205,-.20,.03),R(s*.205,-.225,.38)],.0125,frame_);tube('grip',[R(s*.205,-.225,.38),R(s*.205,-.33,.385)],.016,rubber)
        ring('caster',R(s*.19,.31,-.395),(math.cos(ang+.3*s),math.sin(ang+.3*s),0),.052,.013,rubber,32);tube('fork',[R(s*.19,.29,-.02),R(s*.19,.31,-.36)],.009,steel)
        gd=[R(s*.235,-.20,.035),R(s*.235,.14,.035),R(s*.235,.10,.20),R(s*.235,-.16,.24)];me=bpy.data.meshes.new('guard');me.from_pydata(gd,[],[(0,1,2,3)]);o=bpy.data.objects.new('guard',me);sc.collection.objects.link(o);me.materials.append(seat.m);mm=o.modifiers.new('s','SOLIDIFY');mm.thickness=.004
    n=18;U,Vv=np.meshgrid(np.linspace(-1,1,n),np.linspace(-1,1,n),indexing='ij');e=np.clip((1-abs(U)**4)*(1-abs(Vv)**4),0,1)**.5;P=[R(.20*u,.0+.21*v,.045+.055*q-.012*math.exp(-(u*u*3+v*v*3))) for u,v,q in zip(U.ravel(),Vv.ravel(),e.ravel())];I=np.arange(n*n).reshape(n,n);Q=np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,4);meshobj('cushion',np.array(P),Q,seat,sub=1)
    P=[R(.20*u,-.21-.045*(1-u*u)-.02*v,.21+.16*v) for u,v in zip(U.ravel(),Vv.ravel())];o=meshobj('sling',np.array(P),Q,seat,solid=.012,sub=1)
    tube('foot',[R(-.13,.42,-.38),R(-.06,.45,-.385),R(.06,.45,-.385),R(.13,.42,-.38)],.011,frame_);outline([R(-.12,.40,0)[:2],R(.12,.40,0)[:2],R(.12,.52,0)[:2],R(-.12,.52,0)[:2]],-.392,-.384,iron,'plate')
chair(L['mirela']['x']+.03,-1.765,math.radians(8))
area('chairlight',(L['mirela']['x']-.9,-2.6,1.2),(L['mirela']['x']+.4,-1.6,0),1.0,9.,(1.,.62,.34),.5)
# breathing machine on its battery, beside the big man's pillow
def cpap(id_):
    l=L[id_];R=np.array(l['R']);mid=(np.array(l['eyeL'])+np.array(l['eyeR']))/2;Vh=(S['skin_'+id_]-mid)@R;nz=Vh[(abs(Vh[:,0])<.012)&(Vh[:,1]<-.012)&(Vh[:,1]>-.065)][:,2].max();ph=lambda x,y,z:tuple(mid+R@np.array([x,y,z+nz-.038]));sil=M('silicone',.35,.4);sil.p.inputs['Base Color'].default_value=(.42,.47,.50,1);sil.p.inputs['Subsurface Weight'].default_value=.2;sh_=M('shell',.45,.4);sh_.p.inputs['Base Color'].default_value=(.55,.55,.53,1);st=M('strap',.9,.1);st.p.inputs['Base Color'].default_value=(.10,.12,.15,1)
    U,Vv=np.meshgrid(np.linspace(0,2*np.pi,28,endpoint=False),np.linspace(0,1,9),indexing='ij');r=np.cos(Vv*np.pi/2*.92);x=.031*r*np.sin(U)*(1-.25*np.cos(U));yy=-.040+.033*r*np.cos(U);zz=nz-.020+.034*np.sin(Vv*np.pi/2);P=mid+np.stack([x,yy,zz],-1).reshape(-1,3)@R.T;I=np.arange(28*9).reshape(28,9);Q=np.stack([I,np.roll(I,-1,0)],0);q=np.stack([Q[0][:,:-1],Q[1][:,:-1],Q[1][:,1:],Q[0][:,1:]],-1).reshape(-1,4);meshobj('mask',P,q,sil,sub=1)
    top_=ph(0,-.036,.062);bxx,by=l['x']+.32,.40
    pts=[top_,ph(.0,-.05,.085),ph(.05,-.07,.085)];e=np.array(pts[-1]);pts+=[(l['x']+.21,e[1]-.02,.175),(l['x']+.275,e[1]+.03,.135),(l['x']+.30,e[1]+.14,.13),(bxx,by-.08,.075)]
    c=tube('hose',pts,.0095,sil);C=bpy.data.objects['hose'].evaluated_get(bpy.context.evaluated_depsgraph_get());
    for s in(-1,1): tube('strap',[ph(s*.022,-.034,.040),ph(s*.052,-.026,.012),ph(s*.076,-.012,-.030),ph(s*.082,.0,-.075)],.0045,st);
    box('machine',bxx-.065,bxx+.065,by-.075,by+.065,.015,.10,sh_,.018);box('batt',bxx-.05,bxx+.05,by-.155+.0,by-.085,.012,.05,rubber,.008);disc('dial',(bxx+.02,by-.01,.10),.018,.006,iron,32,.001)
cpap('bruno')
# small things on the head shelf are out of the light; a glass of water and a book by Henrik, a cup by Aiko, a headlamp by Kofi, a wool hat by Noor
def things():
    ce=M('enamel',.25,.5);ce.p.inputs['Base Color'].default_value=(.55,.55,.50,1);bl=M('rimblue',.3,.5);bl.p.inputs['Base Color'].default_value=(.02,.04,.14,1);tea=M('tea',.1,.5);tea.p.inputs['Base Color'].default_value=(.10,.03,.008,1)
    x,y=-2.05,FOOT-.055;disc('cup',(x,y,.012),.040,.07,ce,40,.002);ring('cuprim',(x,y,.082),(0,0,1),.040,.0024,bl,40);disc('tea',(x,y,.0825),.036,.001,tea,40,0);ring('cuph',(x+.05,y,.05),(0,1,0),.020,.0045,ce,24)
    bk=M('book',.7,.2);bk.p.inputs['Base Color'].default_value=(.05,.10,.12,1);o=box('book',-.055,.055,-.08,.08,.013,.035,bk,.002);o.location=(L['henrik']['x']+.10,FOOT-.045,0);o.rotation_euler[2]=.35+1.4;pg=M('page',.8,.1);pg.p.inputs['Base Color'].default_value=(.5,.45,.35,1);gm=ring('g1',(L['henrik']['x']+.075,FOOT-.045,.040),(0,0,1),.019,.0012,iron,28);ring('g2',(L['henrik']['x']+.122,FOOT-.052,.040),(0,0,1),.019,.0012,iron,28)
things()
def pack(x,y,ang,c):
    m=M('pack',.75,.25);m.p.inputs['Base Color'].default_value=(*c,1);m.bump(m.noise(14,4),.6,.012);n=30;U,Vv=np.meshgrid(np.linspace(-1,1,n),np.linspace(-1,1,n),indexing='ij');e=np.clip((1-abs(U)**2.6)*(1-abs(Vv)**3.),0,1)**.45;r=rng.normal(size=(n,n));z=-.46+.24*e+.012*np.sin(U*7+3*Vv)*e;ca,sa=math.cos(ang),math.sin(ang);X,Y=U*.15,Vv*.25;P=np.stack([x+X*ca-Y*sa,y+X*sa+Y*ca,z],-1).reshape(-1,3);I=np.arange(n*n).reshape(n,n);Q=np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,4);meshobj('pack',P,Q,m,sub=1);st=M('webbing',.9,.1);st.p.inputs['Base Color'].default_value=(.02,.02,.022,1)
    f=lambda u,v,h=.004:(x+u*.15*ca-v*.25*sa,y+u*.15*sa+v*.25*ca,-.46+.24*float(np.clip((1-abs(u)**2.6)*(1-abs(v)**3.),0,1)**.45)+h)
    for v in(-.35,.35): tube('st',[f(u,v) for u in np.linspace(-.98,.98,14)],.006,st)
    for u in(-.45,.45): tube('st',[f(u*(1+.2*math.sin(3*v)),v,.012) for v in np.linspace(-.7,.8,12)],.010,st)
pack(L['wayra']['x']+.02,-1.88,1.45,(.10,.12,.04)) if 0 else None
pack(2.92,-1.83,.2,(.05,.09,.13))
# ---------- eye ----------
cam=bpy.data.objects.new('eye',bpy.data.cameras.new('eye'));sc.collection.objects.link(cam);sc.camera=cam;D=9.;cam.location=(VIEW['cx'],VIEW['cy'],D);cam.data.sensor_width=36;cam.data.lens=36*(D-.1)/VIEW['w'];cam.data.clip_end=30
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.03,.05,.10,1);w.node_tree.nodes['Background'].inputs[1].default_value=.25
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_depth='16';sc.render.filepath=OUTP
json.dump(dict(view=VIEW,D=D),open(W+'/hut_view.json','w'));bpy.ops.render.render(write_still=True);print('rendered',OUTP)
