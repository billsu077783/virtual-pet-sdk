"""FMC36 private diagnostic: split mixed hip/torso weights between two helper joints.
Requires the exact FMC23 palette ordering. Only applicable to poses with equal
pelvis/spine/chest skin palettes. Not a runtime rig or general-purpose rebind.
"""
import numpy as np

def split_weights(A, protected):
    A=np.asarray(A,dtype=float)
    protected=np.asarray(protected)
    if A.ndim!=2 or A.shape[1]!=35 or protected.shape!=(len(A),) or protected.dtype!=bool:
        raise ValueError("Expected 35-joint weights and boolean protection mask")
    if not np.isfinite(A).all() or np.any(A<0) or np.max(abs(A.sum(1)-1))>1e-3 or np.max((A>1e-12).sum(1))>4:
        raise ValueError("Invalid source weights")
    a=np.pad(A,((0,0),(0,4)))
    for side,h in enumerate([7,12]):
        donor=A[:,:3].sum(1); total=donor+A[:,h]
        mask=(A[:,h]>1e-5)&(donor>1e-5)&(A[:,7 if h==12 else 12]<1e-7)&~protected
        ids=np.flatnonzero(mask)
        x=3*A[ids,h]/total[ids]
        lo=np.minimum(2,np.floor(x).astype(int));u=x-lo
        idx=np.array([0,35+side*2,36+side*2,h])
        a[ids,:3]=0;a[ids,h]=0
        a[ids,idx[lo]]+=total[ids]*(1-u)
        a[ids,idx[lo+1]]+=total[ids]*u
    if np.max(abs(a.sum(1)-A.sum(1)))>1e-9 or np.max((a>1e-12).sum(1))>4:
        raise ValueError("Unexpected weight redistribution")
    ids=np.argsort(-a,axis=1)[:,:4]
    return a,ids,np.take_along_axis(a,ids,axis=1)
