"""Shared neutral thigh shape diagnostic. No pose-dependent morph or rig changes."""
import numpy as np
from scipy import sparse

def build_delta(pos, weld, edges, weights, fixed, hips, segments, straight_positions, straight_matrices, thigh_indices, inflate=.015, drop=0.):
    pos=np.asarray(pos,float); weld=np.asarray(weld,int); weights=np.asarray(weights,float)
    n=int(weld.max())+1
    if pos.shape!=(len(weld),3) or weights.shape!=(len(weld),35) or fixed.shape!=(n,) or not np.array_equal(np.unique(weld),np.arange(n)):
        raise ValueError("invalid fixture")
    if not np.isfinite(pos).all() or not np.isfinite(weights).all() or not all(np.isfinite(x) and 0<=x<=.1 for x in (inflate,drop)):
        raise ValueError("invalid parameters")
    rep=np.unique(weld,return_index=True)[1]
    if not np.array_equal(pos,pos[rep[weld]]):raise ValueError("inconsistent welded coordinates")
    pg=pos[rep];cnt=np.bincount(weld)
    def avg(v):
        return np.stack([np.bincount(weld,weights=v[:,i],minlength=n)/cnt for i in range(v.shape[1])],1)
    ge=np.unique(np.sort(weld[edges],axis=1),axis=0);ge=ge[ge[:,0]!=ge[:,1]]
    adj=sparse.csr_matrix((np.ones(2*len(ge)),(np.r_[ge[:,0],ge[:,1]],np.r_[ge[:,1],ge[:,0]])),shape=(n,n))
    den=np.maximum(np.asarray(adj.sum(1)).ravel(),1)[:,None]
    a=avg(weights);bulk=np.zeros((n,3));support=np.zeros((n,3));gm=np.zeros(n)
    low=avg(straight_positions)[:,1]
    direction=avg(-straight_matrices[:,1,:])
    direction/=np.maximum(np.linalg.norm(direction,axis=1)[:,None],1e-10)
    for i,(sign,h) in enumerate([(1,7),(-1,12)]):
        m=(pg[:,0]*sign>.13)&(a[:,h]>.035)&~fixed
        w=np.clip((a[:,h]-.035)/.45,0,1);w=w*w*(3-2*w);w*=m
        u=segments[i]/np.linalg.norm(segments[i]);r=pg-hips[i]-(pg-hips[i])@u[:,None]*u
        gy=low[np.unique(weld[thigh_indices[i]])]
        taper=np.exp(-.5*((low-np.quantile(gy,.15))/.09)**2)
        bulk+=w[:,None]*r/np.maximum(np.linalg.norm(r,axis=1)[:,None],.04)
        support+=w[:,None]*taper[:,None]*direction
        gm=np.maximum(gm,w)
    mask=(gm>0)&~fixed
    def smooth(v):
        for _ in range(12):v=np.where(mask[:,None],.6*v+.4*(adj@v)/den,0)
        return v
    return (inflate*smooth(bulk)+drop*smooth(support))[weld]

if __name__ == "__main__":
    import sys
    if len(sys.argv)!=4:raise SystemExit("Usage: python fmc-shared-thigh-shape.py FIXTURE.npz OUTPUT.npy INFLATE")
    with np.load(sys.argv[1],allow_pickle=False) as f:
        d=build_delta(f["pos"],f["weld"],f["edges"],f["weights"],f["fixed"],f["hips"],f["segments"],f["straight_positions"],f["straight_matrices"],[f["thigh_pos"],f["thigh_neg"]],inflate=float(sys.argv[3]))
    np.save(sys.argv[2],d,allow_pickle=False)
