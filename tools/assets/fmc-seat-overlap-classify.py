#!/usr/bin/env python3
"""FMC52: classify regional self-overlap by primitive on private posed mesh fixture.
Run with Blender 4.5.17 --background --python-exit-code 1 --python fmc-seat-overlap-classify.py -- INPUT.npz REPORT.json
Fixture fields: verts [pose,N,3], tri [F,3], weld [N], primitive [F], names [pose].
A triangle pair is counted once, excluding pairs sharing a welded vertex.
This does not certify penetration depth, actual visibility or contact physics.
"""
import json,sys
from collections import Counter
from pathlib import Path
import numpy as np
from mathutils.bvhtree import BVHTree

def classify(f):
    T,W,pr=f['tri'],f['weld'],f['primitive']
    V,names=f['verts'],f['names']
    if T.ndim!=2 or T.shape[1]!=3 or V.ndim!=3 or V.shape[-1]!=3 or len(W)!=V.shape[1] or len(pr)!=len(T) or len(names)!=len(V):
        raise ValueError('Invalid fixture dimensions')
    if not np.isfinite(V).all() or T.min()<0 or T.max()>=len(W):raise ValueError('Invalid geometry')
    tw=W[T];rows=[]
    for name,v in zip(names,V):
        b=BVHTree.FromPolygons(v.tolist(),T.tolist(),all_triangles=True,epsilon=0)
        counts=Counter()
        for i,j in b.overlap(b):
            if i>=j or set(tw[i])&set(tw[j]):continue
            counts[tuple(sorted((int(pr[i]),int(pr[j]))))]+=1
        same=sum(n for (a,c),n in counts.items() if a==c)
        total=sum(counts.values())
        rows.append(dict(pose=str(name),total=total,same=same,cross=total-same,pairsByPrimitive={str(k):n for k,n in sorted(counts.items())}))
    return dict(triangles=len(T),samples=rows,admitted=False)

if __name__=='__main__':
    a=sys.argv[sys.argv.index('--')+1:]
    if len(a)!=2:raise ValueError('Expected INPUT.npz REPORT.json')
    with np.load(a[0],allow_pickle=False) as f:r=classify(f)
    Path(a[1]).write_text(json.dumps(r,indent=2))
