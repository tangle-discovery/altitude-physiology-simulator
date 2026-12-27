import numpy as np,json,os,functools
D=os.environ.get('MH_DATA',os.path.expanduser('~/artwork/bake/dl/mh/makehuman/data/'))
@functools.lru_cache(None)
def base():
    V=[];VT=[];F=[];FT=[];G=[];g=None
    for l in open(D+'3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='vt': VT.append([float(x) for x in p[1:3]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f':
            q=[x.split('/') for x in p[1:]]
            if len(q)==3: q=q+[q[2]]
            F.append([int(x[0])-1 for x in q]);FT.append([int(x[1])-1 for x in q]);G.append(g)
    return np.array(V),np.array(VT),np.array(F),np.array(FT),np.array(G)
@functools.lru_cache(None)
def target(n):
    p=D+'targets/'+n+'.target'
    I=[];X=[]
    for l in open(p):
        if l[0]=='#' or not l.strip(): continue
        q=l.split();I.append(int(q[0]));X.append([float(t) for t in q[1:4]])
    return np.array(I,int),np.array(X,float).reshape(-1,3)
def body(w):
    V=base()[0].copy()
    for n,k in w.items():
        if k==0: continue
        i,x=target(n); V[i]+=k*x
    return V
def macro(gender=1.,age='young',eth=None,muscle=.5,weight=.5,height=.5,closed=1.):
    """gender 1 male..0 female, age name or dict, weight/muscle/height 0..1 with .5 average"""
    eth=eth or dict(caucasian=1/3,asian=1/3,african=1/3)
    ages=age if isinstance(age,dict) else {age:1.}
    def tri(v,a,b,c): return {a:max(0,1-2*v),b:1-abs(2*v-1),c:max(0,2*v-1)}
    w={}
    for g,gw in(('male',gender),('female',1-gender)):
        for a,aw in ages.items():
            for e,ew in eth.items():
                w[f'macrodetails/{e}-{g}-{a}']=w.get(f'macrodetails/{e}-{g}-{a}',0)+gw*aw*ew
            for mu,mw in tri(muscle,'minmuscle','averagemuscle','maxmuscle').items():
                for we,ww in tri(weight,'minweight','averageweight','maxweight').items():
                    k=gw*aw*mw*ww
                    if k<=0: continue
                    w[f'macrodetails/universal-{g}-{a}-{mu}-{we}']=k
                    for h,hw in {'minheight':max(0,1-2*height),'maxheight':max(0,2*height-1)}.items():
                        if hw>0: w[f'macrodetails/height/{g}-{a}-{mu}-{we}-{h}']=k*hw
    e0='caucasian'
    for s in('left','right'):
        for e,ew in eth.items(): 
            for g,gw in(('male',gender),('female',1-gender)):
                for a,aw in ages.items():
                    f=f'expression/units/{e}/eye-{s}-closure'
                    w[f]=ew*closed+w.get(f,0)*0
    return w
def joints(V):
    _,_,F,_,G=base();J={}
    for g in np.unique(G):
        if g.startswith('joint-'): J[g[6:]]=V[np.unique(F[G==g])].mean(0)
    return J
@functools.lru_cache(None)
def rig():
    s=json.load(open(D+'rigs/default.mhskel'));w=json.load(open(D+'rigs/default_weights.mhw'))['weights']
    return s,w
def faces(group='body'):
    _,_,F,FT,G=base();k=G==group;return F[k],FT[k]
def bonepts(V):
    s,_=rig();jv={k:V[v].mean(0) for k,v in s['joints'].items()}
    return {b:(jv[x['head']],jv[x['tail']],x['parent']) for b,x in s['bones'].items()}
def pose(V,rots):
    """rots {bone: 3x3 matrix in world axes, applied about that bone's head}; children follow. linear blend."""
    B=bonepts(V);s,W=rig();T={}
    def get(b):
        if b in T: return T[b]
        h,t,p=B[b]; P=get(p) if p else np.eye(4)
        M=np.eye(4)
        if b in rots: R=rots[b];M[:3,:3]=R;M[:3,3]=h-R@h
        T[b]=P@M;return T[b]
    out=np.zeros_like(V);tw=np.zeros(len(V))
    for b in B:
        if b not in W or not W[b]: continue
        a=np.array(W[b]);i=a[:,0].astype(int);k=a[:,1];M=get(b)
        out[i]+=k[:,None]*(V[i]@M[:3,:3].T+M[:3,3]);tw[i]+=k
    z=tw<1e-6;out[z]=V[z];out[~z]/=tw[~z,None];return out
def rot(axis,deg):
    a=np.array(axis,float);a/=np.linalg.norm(a);t=np.radians(deg);K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def r_between(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);s=np.linalg.norm(v)
    return np.eye(3) if s<1e-8 else rot(v/s,np.degrees(np.arctan2(s,a@b)))
