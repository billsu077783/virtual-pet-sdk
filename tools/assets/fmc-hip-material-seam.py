#!/usr/bin/env python3
"""FMC49: synchronize actual hip-region material seam weights.
Diagnostic only. Preserve positions, UVs, normals, morphs, materials and animations.
"""
import argparse,hashlib,json,struct
from pathlib import Path
import numpy as np
SOURCE="2065811b2586995fc0f37c90ce4bcce9aa28db4cf999752f9db7e49162fbb56c"
PLAYBACK="c08300de7b890513c04305b936ee15760c83f2d46390f5814f23133229742890"
def repair(raw,blend=.25):
    if blend not in (0.,.25,.5,.75,1.):raise ValueError("Unknown blend")
    sha=hashlib.sha256(raw).hexdigest()
    if sha not in (SOURCE,PLAYBACK):raise ValueError("Unexpected source")
    n=struct.unpack_from("<I",raw,12)[0];d=json.loads(raw[20:20+n]);start=28+n
    out=bytearray(raw)
    def view(i):
        a=d["accessors"][i];v=d["bufferViews"][a["bufferView"]]
        dt=np.dtype({5123:"<u2",5125:"<u4",5126:"<f4"}[a["componentType"]])
        k={"SCALAR":1,"VEC3":3,"VEC4":4}[a["type"]]
        if "sparse" in a or v["buffer"]!=0:raise ValueError("Unexpected accessor")
        return np.ndarray((a["count"],k),dtype=dt,buffer=out,offset=start+v.get("byteOffset",0)+a.get("byteOffset",0),strides=(v.get("byteStride",k*dt.itemsize),dt.itemsize))
    node=next(x for x in d["nodes"] if x["name"]=="dragon_mesh")
    ps=d["meshes"][node["mesh"]]["primitives"]
    if len(ps)!=7:raise ValueError("Unexpected primitives")
    refs=[np.unique(view(p["indices"])) for p in ps]
    pids=np.concatenate([np.full(len(r),i) for i,r in enumerate(refs)])
    rid=np.concatenate(refs)
    P=np.concatenate([view(p["attributes"]["POSITION"])[r] for p,r in zip(ps,refs)])
    J=np.concatenate([view(p["attributes"]["JOINTS_0"])[r] for p,r in zip(ps,refs)])
    W=np.concatenate([view(p["attributes"]["WEIGHTS_0"])[r] for p,r in zip(ps,refs)])
    U,wi,ct=np.unique(P,axis=0,return_inverse=True,return_counts=True);wi=wi.ravel()
    A=np.zeros((len(P),35));np.add.at(A,(np.arange(len(P))[:,None],J),W)
    lo=np.full((len(U),35),np.inf);hi=-lo.copy();np.minimum.at(lo,wi,A);np.maximum.at(hi,wi,A)
    delta=np.max(hi-lo,axis=1)
    mask=(U[:,1]>-.79)&(U[:,1]<-.40)&(abs(U[:,0])>.10)&(U[:,2]>-.18)&(U[:,2]<.58)&(delta>1e-5)
    groups=0;changes={}
    for g in np.flatnonzero(mask):
        ii=np.flatnonzero(wi==g);main=ii[pids[ii]==0];other=ii[pids[ii]!=0]
        if not len(main) or not len(other):continue
        if np.max(abs(A[main]-A[main[0]]))>1e-7 or not set(pids[other]).issubset({4,5}):raise ValueError("Unverified seam ownership")
        i=main[0]
        if np.max(abs(A[other]-A[other[0]]))>1e-7:raise ValueError("Different secondary weights")
        w=blend*A[i]+(1-blend)*A[other[0]]
        jj=np.argsort(w)[-4:][::-1];ww=w[jj];ww/=ww.sum()
        for k in ii:
            if np.max(abs(A[k]-np.bincount(jj,weights=ww,minlength=35)))<=1e-7:continue
            p=int(pids[k]);row=int(rid[k]);a=ps[p]["attributes"]
            view(a["JOINTS_0"])[row]=jj;view(a["WEIGHTS_0"])[row]=ww
            changes[p]=changes.get(p,0)+1
        groups+=1
    if groups!=56:raise ValueError("Unexpected seam group count")
    return out,dict(groups=groups,rows=changes,sha256=hashlib.sha256(out).hexdigest(),admitted=False)
def main():
    p=argparse.ArgumentParser();p.add_argument("source",type=Path);p.add_argument("output",type=Path);p.add_argument("--blend",type=float,default=.25);a=p.parse_args()
    raw,report=repair(a.source.read_bytes(),a.blend)
    with a.output.open("xb") as f:f.write(raw)
    print(json.dumps(report))
if __name__=="__main__":main()
