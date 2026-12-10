"""FMC41: localize observed self-contact on the original welded surface.
Pairs must be actual audited source triangle IDs. No collision solver implied.
"""
import json
import numpy as np
from scipy import sparse
from scipy.sparse.csgraph import connected_components

def locate(tri,weld,fixed,pose_pairs,rings=2):
    tri=np.asarray(tri);weld=np.asarray(weld);fixed=np.asarray(fixed)
    if tri.ndim!=2 or tri.shape[1]!=3 or not np.issubdtype(tri.dtype,np.integer) or weld.ndim!=1 or not np.issubdtype(weld.dtype,np.integer) or fixed.ndim!=1 or fixed.dtype!=bool or not len(tri) or not len(weld) or np.min(tri)<0 or np.max(tri)>=len(weld) or not np.array_equal(np.unique(weld),np.arange(len(fixed))) or not isinstance(rings,int) or not 0<=rings<=8:
        raise ValueError("Invalid welded mesh or ring count")
    wt=weld[tri]
    edges=np.unique(np.sort(wt[:,[0,1,1,2,2,0]].reshape(-1,2),axis=1),axis=0)
    edges=edges[edges[:,0]!=edges[:,1]]
    adj=sparse.csr_matrix((np.ones(2*len(edges)),(np.r_[edges[:,0],edges[:,1]],np.r_[edges[:,1],edges[:,0]])),shape=(len(fixed),len(fixed)))
    seed=np.zeros(len(fixed),bool);stats=[]
    for pairs in pose_pairs:
        a=np.asarray(pairs)
        if not a.size:a=np.empty((0,2),int)
        if a.ndim!=2 or a.shape[1]!=2 or not np.issubdtype(a.dtype,np.integer) or np.any(a<0) or np.any(a>=len(tri)) or np.any(a[:,0]==a[:,1]):
            raise ValueError("Invalid source-face pair")
        a=np.unique(np.sort(a,axis=1),axis=0)
        faces=np.unique(a);ids=np.unique(wt[faces]);seed[ids]=True
        _,labels=connected_components(adj[ids][:,ids])
        stats.append(dict(pairs=len(a),faces=len(faces),groups=len(ids),fully_fixed_pairs=int(fixed[wt[a]].all(axis=(1,2)).sum()),components=sorted(np.bincount(labels).tolist(),reverse=True)))
    ids=np.flatnonzero(seed);_,labels=connected_components(adj[ids][:,ids])
    mask=seed.copy()
    for _ in range(rings):mask|=(adj@mask.astype(float)>0)
    free=mask&~fixed
    return seed,free,dict(poses=stats,union_groups=int(seed.sum()),fixed_seed_groups=int((seed&fixed).sum()),union_components=sorted(np.bincount(labels).tolist(),reverse=True),free_groups=int(free.sum()))

if __name__=="__main__":
    import sys
    if len(sys.argv)!=4:raise SystemExit("Usage: python fmc-fold-locate.py FIXTURE.npz PAIRS.json OUTPUT.npz")
    with np.load(sys.argv[1],allow_pickle=False) as f:
        pairs=json.load(open(sys.argv[2]))
        seed,free,report=locate(f["tri"],f["weld"],f["fixed"],[p["posX"]+p["negX"] for p in pairs.values()])
    np.savez_compressed(sys.argv[3],seed=seed,free=free)
    print(json.dumps(report,indent=2))
