#!/usr/bin/env python3
"""FMC62: private supine tail-compression probe, not a runtime or admission.
Input: exact referenced body vertices and weights, actual posed world geometry,
35 skin matrices, root quaternion, torso-derived ground height. No root lift.
Usage: python fmc-tail-compression-probe.py FIXTURE.npz OUT.npz
"""
import argparse
import hashlib
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation

SOURCE="115ee35f78d3a9eb056996b115f8e3cfe41d33c5b5da16c9358fb1fba979c78c"
FIXTURE="e49deca3a6dd85165d110f29db88b0774d75184e74f24c081e0cf5a9ec12cbd8"

def smooth(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)

def build(f):
    P,W,B,A=(f[k] for k in ("pos","weights","posed","palette"))
    if str(f["source_sha"])!=SOURCE or P.shape!=(154746,3) or W.shape!=(len(P),35) or B.shape!=P.shape or A.shape!=(35,4,4):
        raise ValueError("Unexpected private fixture layout")
    if not all(np.isfinite(a).all() for a in (P,W,B,A)):raise ValueError("Invalid geometry")
    U,wi,ct=np.unique(P,axis=0,return_inverse=True,return_counts=True);wi=wi.ravel()
    G=np.zeros((len(U),35));np.add.at(G,wi,W);G/=ct[:,None]
    b=np.zeros_like(U);np.add.at(b,wi,B);b/=ct[:,None]
    lo=np.full_like(G,np.inf);hi=-lo.copy();np.minimum.at(lo,wi,W);np.maximum.at(hi,wi,W)
    mismatch=np.max(hi-lo,axis=1)>1e-6
    ground=float(f["floor"]);q=Rotation.from_quat(f["root_rotation"])
    y=b[:,1]-ground;tail=G[:,15:19].sum(1)
    if not (tail>1e-7).any():raise ValueError("No tail-influenced groups")
    depth=max(0,-float(y[tail>1e-7].min()));band=.1
    if depth<=0:raise ValueError("No tail penetration to compress")
    dy=np.maximum(0,(band-y)*depth/(band+depth))*smooth(tail/.08)
    dy[mismatch|(tail<=1e-7)]=0;dy=np.minimum(dy,depth)
    sel=dy>1e-7
    L=np.einsum("ij,jkl->ikl",G[sel],A[:,:3,:3])
    if np.linalg.svd(L,compute_uv=False).min()<.4:raise ValueError("Ill-conditioned inverse skinning")
    world=np.stack([np.zeros_like(dy),dy,np.zeros_like(dy)],axis=1)
    delta=np.zeros_like(U)
    delta[sel]=np.linalg.solve(L,q.inv().apply(world[sel])[:,:,None])[:,:,0]
    return dict(group_positions=U,weld=wi,delta=delta)

def main():
    p=argparse.ArgumentParser();p.add_argument("fixture",type=Path);p.add_argument("output",type=Path);a=p.parse_args()
    if hashlib.sha256(a.fixture.read_bytes()).hexdigest()!=FIXTURE:raise ValueError("Wrong measured supine fixture")
    with np.load(a.fixture,allow_pickle=False) as f:r=build(f)
    np.savez_compressed(a.output,**r)
    print("FMC62 tail compression probe; no admission")
if __name__=="__main__":main()
