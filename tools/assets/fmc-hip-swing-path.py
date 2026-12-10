"""FMC46 whole-leg seat path and near-ground projected-area audit.
Blender -b --python-exit-code 1 --python fmc-hip-swing-path.py -- FIXTURE.npz REGIONS.npz REPORT.json
Numerical main-mesh diagnostic only; not collision-free, force balance or GLB admission.
"""
import hashlib, json, math, sys
from pathlib import Path
import numpy as np
from mathutils.bvhtree import BVHTree

EXPECTED="0234993d5dd8b8605680793ab2b3efab1de56b3d7bf5a0968507c5bfe1849f00"
HIPS=np.array([[.23999997613750218,-.6247818629781391,.33500000855605727],[-.23999997613750218,-.6247818629781391,.33500000855605727]])
ANKLES=np.array([[.25999999014505043,-.8664485900110339,.34415162971172003],[-.25999999014505043,-.8664485900110339,.34415162971172003]])
def axis(i,d):
    c,s=math.cos(math.radians(d)),math.sin(math.radians(d))
    return np.array([[1,0,0],[0,c,-s],[0,s,c]]) if i==0 else np.array([[c,0,s],[0,1,0],[-s,0,c]])
def about(r,p):
    m=np.eye(4);m[:3,:3]=r;m[:3,3]=p-r@p;return m
def area_band(tris,level):
    total=0.
    for t in tris[tris[:,:,1].min(1)<=level]:
        poly=[]
        for u,w in zip(t,np.roll(t,-1,axis=0)):
            inside=u[1]<=level;other=w[1]<=level
            if inside:poly.append(u[[0,2]])
            if inside!=other:
                p=u+(w-u)*(level-u[1])/(w[1]-u[1]);poly.append(p[[0,2]])
        if len(poly)>=3:
            p=np.asarray(poly)
            total+=abs(np.sum(p[:,0]*np.roll(p[:,1],-1)-p[:,1]*np.roll(p[:,0],-1)))/2
    return float(total)
def run(f,regs):
    P,T,W,A,B=[f[k] for k in ['pos','tri','weld','weights','palettes']]
    assert A.shape==(30854,35) and T.shape==(35663,3)
    H=np.c_[P,np.ones(len(P))]
    ix=[np.flatnonzero(A[:,j]>0) for j in range(35)]
    def skin(pal):
        v=np.zeros((len(P),3))
        for j,ids in enumerate(ix):
            if len(ids):v[ids]+=(H[ids]@pal[j,:3,:].T)*A[ids,j,None]
        return v
    base=skin(B[0])
    assert np.max(abs(base-f['posed'][0]))<1e-7
    leg=A[:,[7,8,9,12,13,14]].sum(1)
    masks={'butt':(leg<.1)&(P[:,1]<-.73)&(P[:,2]<.3)&(P[:,2]>-.15),
           'posleg':A[:,[7,8,9]].sum(1)>.9,'negleg':A[:,[12,13,14]].sum(1)>.9}
    faces={k:m[T].all(1) for k,m in masks.items()}
    edge=np.unique(np.sort(T[:,[0,1,1,2,2,0]].reshape(-1,2),axis=1),axis=0)
    length=np.linalg.norm(base[edge[:,0]]-base[edge[:,1]],axis=1)
    samples=[]
    for kind in ['locked','parallel','late']:
        for step in range(21):
            t=step/20;u=t*t*(3-2*t)
            a,sp=60*u,15*u
            ac=0 if kind=='locked' else 20*u if kind=='parallel' else 20*max(0,(u-.55)/.45)**2
            pal=B[0].copy()
            for ids,p,q,s in zip([[7,8,9],[12,13,14]],HIPS,ANKLES,[1,-1]):
                m=about(axis(1,s*sp)@axis(0,-a),p)
                pal[ids]=m@pal[ids]
                pal[ids[-1]]=m@about(axis(0,-ac),q)@B[0,ids[-1]]
            v=skin(pal);low=v[:,1].min()
            support={k:dict(gap=float(v[m,1].min()-low),area=area_band(v[T[faces[k]]],low+.005)) for k,m in masks.items()}
            overlap=0
            for rr in regs:
                t0=T[rr];tv=v[t0]
                bt=BVHTree.FromPolygons(tv.reshape(-1,3).tolist(),[(3*i,3*i+1,3*i+2) for i in range(len(tv))],all_triangles=True,epsilon=0)
                overlap+=sum(i<j and not set(W[t0[i]]).intersection(W[t0[j]]) for i,j in bt.overlap(bt))
            ratio=np.linalg.norm(v[edge[:,0]]-v[edge[:,1]],axis=1)/np.maximum(length,1e-12)
            ar=v[T];areas=np.linalg.norm(np.cross(ar[:,1]-ar[:,0],ar[:,2]-ar[:,0]),axis=1)
            samples.append(dict(kind=kind,phase=t,hip=a,spread=sp,ankle=ac,offset=float(base[:,1].min()-low),overlap=overlap,extreme=int(((ratio<.5)|(ratio>2)).sum()),deg=int((areas<1e-12).sum()),support=support))
    return dict(supportBand=.005,faceMasks={k:int(m.sum()) for k,m in faces.items()},samples=samples)
def main():
    a=sys.argv[sys.argv.index('--')+1:]
    if len(a)!=3:raise ValueError("Expected FIXTURE REGIONS REPORT")
    if hashlib.sha256(Path(a[0]).read_bytes()).hexdigest()!=EXPECTED:raise ValueError("Wrong fixture")
    with np.load(a[0],allow_pickle=False) as f, np.load(a[1],allow_pickle=False) as r:
        result=run(f,[r['reg0'],r['reg1']])
    result['fixtureSha256']=EXPECTED
    Path(a[2]).write_text(json.dumps(result,indent=2))
if __name__=='__main__':main()
