"""FMC44: replay a same-budget split plan on a private collapse fixture.
Input: pos, weights, weld, posed, palettes, tri, source_faces.
Plan: JSON list of distinct undirected edges; existing triangles only.
Outputs private numerical diagnostic, not a GLB.
"""
import argparse
import json
import numpy as np
from scipy.optimize import minimize

def replay(f, plan):
    p, a, w, v, b, t, parent = [f[k].copy() for k in
        ("pos", "weights", "weld", "posed", "palettes", "tri", "source_faces")]
    used = set()
    extra, extra_par, errs = [], [], []
    for x, y in plan:
        if x == y or min(x,y)<0 or max(x,y)>=len(p):
            raise ValueError("Invalid edge")
        faces = np.flatnonzero(np.any(t==x,axis=1)&np.any(t==y,axis=1))
        if len(faces)!=2 or set(w[t[faces]].ravel())&used:
            raise ValueError("Expected disjoint interior patches")
        if np.count_nonzero(w==w[x])!=1 or np.count_nonzero(w==w[y])!=1:
            raise ValueError("Weld seam")
        used.update(w[t[faces]].ravel())
        midpoint=(p[x]+p[y])/2
        avg=(a[x]+a[y])/2
        js=np.argsort(avg)[-4:]
        js=js[avg[js]>1e-12]
        z=avg[js]/avg[js].sum()
        target=(v[:,x]+v[:,y])/2
        X=np.einsum("pjkl,l->pjk",b[:,js],np.r_[midpoint,1])[:,:,:3]
        def err(q):
            return float(np.sum((np.einsum("pjk,j->pk",X,q)-target)**2))
        base=err(z)
        opt=minimize(lambda q:err(q)+1e-6*np.sum((q-z)**2),z,
            method="SLSQP",bounds=[(0,1)]*len(js),
            constraints=[{"type":"eq","fun":lambda q:q.sum()-1}],
            options={"ftol":1e-14,"maxiter":100})
        q=opt.x if opt.success and err(opt.x)<=base else z
        n=len(p)
        weights=np.zeros(a.shape[1]);weights[js]=q
        p=np.vstack([p,midpoint]);a=np.vstack([a,weights])
        w=np.r_[w,w.max()+1]
        v=np.concatenate([v,np.einsum("pjk,j->pk",X,q)[:,None,:]],axis=1)
        for i in faces:
            face=t[i].copy()
            for j in range(3):
                s,u,h=face[j],face[(j+1)%3],face[(j+2)%3]
                if {s,u}=={x,y}:
                    t[i]=[s,n,h];extra.append([n,u,h]);extra_par.append(parent[i]);break
        errs.append([base,err(q)])
    return dict(pos=p,weights=a,weld=w,posed=v,palettes=b,tri=np.vstack([t,extra]),
        source_faces=np.r_[parent,extra_par],fit_squared_error=np.asarray(errs))

def main():
    p=argparse.ArgumentParser()
    p.add_argument("fixture");p.add_argument("plan");p.add_argument("output")
    a=p.parse_args()
    with np.load(a.fixture,allow_pickle=False) as f:
        result=replay(f,json.load(open(a.plan)))
    np.savez_compressed(a.output,**result)
if __name__=="__main__":
    main()
