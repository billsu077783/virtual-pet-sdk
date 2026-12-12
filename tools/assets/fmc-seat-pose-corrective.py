#!/usr/bin/env python3
"""FMC56: local pose-space corrective diagnostic on private FMC50 fixture.
Inputs are referenced vertices from seven dragon_mesh primitives, in model
coordinates, plus exact posed endpoints and 35-bone palettes. Output rest-space
correctives for a shared model. No production admission; no private asset in git.
"""
import argparse
import hashlib
from pathlib import Path
import numpy as np
from scipy import sparse

SOURCE="115ee35f78d3a9eb056996b115f8e3cfe41d33c5b5da16c9358fb1fba979c78c"

def smoothstep(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)

# FMC57: explicit diagnostic alternatives, preserve the FMC56 default.
CROUCH_CONFIG = {
    "fmc56": (8, 0., .016),
    "wide8": (8, 0., .026),
    "detail10": (10, .35, .026),
    "detail12": (12, .50, .030),
    "detail15": (15, .35, .030),
}

def build(f, crouch_profile="fmc56"):
    if crouch_profile not in CROUCH_CONFIG:
        raise ValueError("Unknown crouch corrective profile")
    P,T,A,V,B=(f[k] for k in ("pos","tri","weights","posed","palettes"))
    if str(f["source_sha"])!=SOURCE or P.shape!=(154746,3) or T.shape!=(153820,3) or A.shape!=(len(P),35) or V.shape!=(3,len(P),3) or B.shape!=(2,35,4,4):
        raise ValueError("Unexpected private fixture")
    U,wi,ct=np.unique(P,axis=0,return_inverse=True,return_counts=True);wi=wi.ravel()
    G=np.zeros((len(U),35));np.add.at(G,wi,A);G/=ct[:,None]
    def groupv(v):
        g=np.zeros_like(U);np.add.at(g,wi,v);return g/ct[:,None]
    v0,vc,vs=map(groupv,V)
    floor=v0[:,1].min()
    E=np.unique(np.sort(wi[T[:,[0,1,1,2,2,0]]].reshape(-1,2),axis=1),axis=0);E=E[E[:,0]!=E[:,1]]
    ew=1/np.maximum(np.linalg.norm(U[E[:,0]]-U[E[:,1]],axis=1),.003)
    ad=sparse.csr_matrix((np.r_[ew,ew],(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(len(U),len(U)))
    ad=sparse.diags(1/np.maximum(np.asarray(ad.sum(1)).ravel(),1e-12))@ad
    leg=G[:,[7,8,9,12,13,14]].sum(1)
    butt=smoothstep((.24-abs(U[:,0]))/.08)*smoothstep((-.68-U[:,1])/.10)*smoothstep((U[:,2]+.20)/.07)*smoothstep((.29-U[:,2])/.12)*smoothstep((.25-leg)/.20)*smoothstep((G[:,0]+G[:,1]-.65)/.25)
    fold=smoothstep((abs(U[:,0])-.09)/.06)*smoothstep((-.40-U[:,1])/.12)*smoothstep((U[:,1]+.86)/.09)*smoothstep((U[:,2]+.18)/.10)*smoothstep((.63-U[:,2])/.10)*smoothstep((leg-.02)/.20)
    fold*=smoothstep((G[:,[0,1,2,7,8,9,12,13,14]].sum(1)-.90)/.09)
    lo=np.full_like(G,np.inf);hi=-lo.copy();np.minimum.at(lo,wi,A);np.maximum.at(hi,wi,A)
    mismatch=np.max(hi-lo,axis=1)>1e-6
    steps,detail,depth=CROUCH_CONFIG[crouch_profile]
    if crouch_profile!="fmc56":
        butt=smoothstep((.29-abs(U[:,0]))/.09)*smoothstep((-.65-U[:,1])/.12)*smoothstep((U[:,2]+.24)/.10)*smoothstep((.34-U[:,2])/.16)*smoothstep((.25-leg)/.20)*smoothstep((G[:,0]+G[:,1]-.65)/.25)
        butt*=smoothstep((floor+.11-vc[:,1])/.08)
        butt[mismatch]=0
    g=vc.copy()
    if detail:
        # Retain part of the rest-surface differential detail after the
        # exact blended linear skin transformation; not a normal-map change.
        L=np.einsum("ij,jkl->ikl",G,B[0,:,:3,:3])
        lap=np.einsum("ijk,ik->ij",L,ad@U-U)
        for _ in range(steps):g+=.35*fold[:,None]*(ad@g-g-detail*lap)
    else:
        for _ in range(steps):g+=.35*fold[:,None]*(ad@g-g)
    g[:,1]=np.maximum(g[:,1]-depth*butt,floor)
    dc=g-vc
    # Keep the user-accepted straight seat unchanged.
    ds=np.zeros_like(vs)
    ds[:,0]=np.sign(U[:,0])*.008*fold*smoothstep((abs(U[:,0])-.22)/.10)*smoothstep((G[:,7]+G[:,12]-.10)/.45)
    def inverse(de,pal):
        sel=np.linalg.norm(de,axis=1)>1e-7
        if (mismatch&sel).any():raise ValueError("Cannot modify mismatched weld group")
        L=np.einsum("ij,jkl->ikl",G[sel],pal[:,:3,:3])
        if np.linalg.svd(L,compute_uv=False).min()<.8:raise ValueError("Ill-conditioned skin inverse")
        r=np.zeros_like(de);r[sel]=np.linalg.solve(L,de[sel,:,None])[:,:,0]
        return r
    rc,rs=inverse(dc,B[0]),inverse(ds,B[1])
    u=np.arange(33)/32;u=u*u*(3-2*u)
    weights=np.zeros((97,28),np.float32)
    weights[:33,26]=u;weights[32:65,26]=1-u;weights[32:65,27]=u;weights[64:,27]=(1-u)**7
    return dict(group_positions=U,weld=wi,crouch=rc,straight=rs,animation_weights=weights)

def main():
    p=argparse.ArgumentParser();p.add_argument("fixture",type=Path);p.add_argument("output",type=Path);p.add_argument("--crouch-profile",choices=CROUCH_CONFIG,default="fmc56");a=p.parse_args()
    with np.load(a.fixture,allow_pickle=False) as f: result=build(f,a.crouch_profile)
    np.savez_compressed(a.output,**result)
    print("diagnostic only; fixture sha256",hashlib.sha256(a.fixture.read_bytes()).hexdigest())
if __name__=="__main__":main()
