"""FMC105: bounded welded-rest-space edge strain relaxation (diagnostic).

Positions and palettes must come from the same evaluated pose. This is not a
collision solver, a new skinning mode, or a runtime-admitted corrective.
"""
import numpy as np

def relax_welded_strain(positions, transforms, edges, rest_lengths, mobility,
                        initial_delta=None, iterations=100, cap=.045):
    C=np.asarray(positions,dtype=float)
    A=np.asarray(transforms,dtype=float)
    E=np.asarray(edges)
    L=np.asarray(rest_lengths,dtype=float)
    mob=np.asarray(mobility,dtype=float)
    n=len(C)
    if C.shape!=(n,3) or A.shape!=(n,3,3) or E.ndim!=2 or E.shape[1]!=2 or E.dtype.kind not in "iu" or L.shape!=(len(E),) or mob.shape!=(n,):
        raise ValueError("Invalid strain geometry")
    if not all(np.isfinite(x).all() for x in [C,A,L,mob]) or np.any((mob<0)|(mob>1)) or np.any(L<0) or np.any(E<0) or np.any(E>=n) or not isinstance(iterations,int) or not 0<iterations<=1000 or not np.isfinite(cap) or cap<=0:
        raise ValueError("Invalid strain constraints")
    delta=np.zeros_like(C) if initial_delta is None else np.asarray(initial_delta,dtype=float).copy()
    if delta.shape!=C.shape or not np.isfinite(delta).all() or np.any(delta[mob==0]!=0):
        raise ValueError("Invalid initial correction")
    invA=np.linalg.inv(A)
    a,b=E.T
    valid=(L>1e-7)&(mob[a]+mob[b]>1e-4)&(a!=b)
    a,b,L=a[valid],b[valid],L[valid]
    start=np.einsum("nij,nj->ni",A,delta)
    x=C+start
    degree=np.bincount(np.r_[a,b],minlength=n)
    for _ in range(iterations):
        diff=x[a]-x[b];l=np.linalg.norm(diff,axis=1)
        target=np.clip(l,L*.8,L*1.25)
        corr=diff*((target-l)/np.maximum(l,1e-12))[:,None]
        s=mob[a]+mob[b]
        da=corr*(mob[a]/s)[:,None];db=-corr*(mob[b]/s)[:,None]
        update=np.zeros_like(x)
        np.add.at(update,a,da);np.add.at(update,b,db)
        x+=.85*update/np.maximum(degree,1)[:,None]
        x+=.002*(C+start-x)
        dr=np.einsum("nij,nj->ni",invA,x-C)
        mag=np.linalg.norm(dr,axis=1);dr*=np.minimum(1,cap/np.maximum(mag,1e-12))[:,None]
        x=C+np.einsum("nij,nj->ni",A,dr)
    return dr
