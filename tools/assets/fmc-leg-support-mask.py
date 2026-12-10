"""Diagnostic sole/contact mask on fixed welded mesh groups.
Input: neutral[N,3], poses[P,N,3], butt[N] bool, feet[2,N] bool.
Neutral Y is up. Foot membership must be supplied from the verified mesh.
The mask preserves the neutral low sole patch and each provided pose's
near-minimum foot patch. It is NOT a semantic sole segmentation or proof
of physical contact. All supplied poses are independent diagnostic inputs.
"""
import numpy as np

def select_support(neutral, poses, butt, feet, sole_band=.025, endpoint_band=.006):
    neutral=np.asarray(neutral);poses=np.asarray(poses)
    butt=np.asarray(butt);feet=np.asarray(feet)
    n=len(neutral)
    if neutral.shape!=(n,3) or poses.ndim!=3 or poses.shape[1:]!=(n,3) or not len(poses):
        raise ValueError("Invalid position arrays")
    if butt.shape!=(n,) or feet.shape!=(2,n) or butt.dtype!=bool or feet.dtype!=bool:
        raise ValueError("Invalid region masks")
    if not np.isfinite(neutral).all() or not np.isfinite(poses).all():
        raise ValueError("Invalid positions")
    if not all(np.isfinite(x) and x>=0 for x in (sole_band,endpoint_band)):
        raise ValueError("Invalid bands")
    if not butt.any() or feet.all(axis=0).any() or not feet.any(axis=1).all():
        raise ValueError("Empty or overlapping foot regions")
    result=np.zeros_like(feet)
    for s,mask in enumerate(feet):
        indices=np.flatnonzero(mask)
        y=neutral[indices,1]
        result[s,indices[y<=y.min()+sole_band]]=True
        for pose in poses:
            y=pose[indices,1]
            result[s,indices[y<=y.min()+endpoint_band]]=True
    return result, butt|result.any(axis=0)

if __name__=="__main__":
    import sys
    if len(sys.argv)!=3:
        raise SystemExit("Usage: python fmc-leg-support-mask.py INPUT.npz OUTPUT.npz")
    with np.load(sys.argv[1],allow_pickle=False) as d:
        soles,protected=select_support(d["neutral"],d["poses"],d["butt"],d["feet"])
    np.savez_compressed(sys.argv[2],soles=soles,protected=protected)
