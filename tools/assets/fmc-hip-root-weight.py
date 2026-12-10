#!/usr/bin/env python3
"""FMC48: diagnostic shared hip-root weight diffusion on the exact FMC23 GLB.
No production admission. Original geometry, animations, morphs and materials unchanged.
Requires numpy/scipy. Output private; do not commit asset.
"""
import argparse, hashlib, json, struct
from pathlib import Path
import numpy as np
from scipy import sparse
from scipy.spatial import cKDTree

SHA="e9b2031e26965039a8105f580de81b7db3f0c873df8ed903e81dddb492d1e4cd"

def run(raw, steps=32, blend=.4):
    if hashlib.sha256(raw).hexdigest()!=SHA: raise ValueError("Wrong exact source")
    if steps not in (3,8,16,32) or blend not in (.4,.8,1.): raise ValueError("Unknown diagnostic configuration")
    n=struct.unpack_from("<I",raw,12)[0]; d=json.loads(raw[20:20+n]); start=28+n
    def acc(i):
        a=d["accessors"][i]; v=d["bufferViews"][a["bufferView"]]
        dt=np.dtype({5123:"<u2",5125:"<u4",5126:"<f4"}[a["componentType"]])
        k={"SCALAR":1,"VEC3":3,"VEC4":4}[a["type"]]
        stride=v.get("byteStride",k*dt.itemsize)
        off=start+v.get("byteOffset",0)+a.get("byteOffset",0)
        if "sparse" in a or v["buffer"]!=0:raise ValueError("Unexpected accessor")
        return np.ndarray((a["count"],k),dtype=dt,buffer=raw,offset=off,strides=(stride,dt.itemsize)).copy()
    node=next(x for x in d["nodes"] if x["name"]=="dragon_mesh")
    ps=d["meshes"][node["mesh"]]["primitives"]; q=ps[0]; a=q["attributes"]
    P=acc(a["POSITION"]).astype(float); T=acc(q["indices"]).reshape(-1,3).astype(int)
    J=acc(a["JOINTS_0"]); W=acc(a["WEIGHTS_0"]).astype(float)
    if (a["JOINTS_0"],a["WEIGHTS_0"])!=(640,641) or P.shape!=(30854,3) or T.shape!=(35663,3):raise ValueError("Unexpected mesh")
    A=np.zeros((len(P),35));np.add.at(A,(np.arange(len(P))[:,None],J),W)
    U,weld=np.unique(P,axis=0,return_inverse=True);weld=weld.ravel();ng=len(U)
    G=np.zeros((ng,35));np.add.at(G,weld,A);G/=np.bincount(weld)[:,None]
    other=np.concatenate([acc(p["attributes"]["POSITION"])[np.unique(acc(p["indices"]))] for p in ps[1:]])
    dist=cKDTree(other).query(U)[0]
    leg=G[:,[7,8,9,12,13,14]].sum(1)
    mask=(U[:,1]>-.79)&(U[:,1]<-.40)&(abs(U[:,0])>.10)&(U[:,2]>-.18)&(U[:,2]<.58)&(leg>.025)&(leg<.98)&(dist>1e-8)
    bad=np.zeros(ng,bool);bad[weld[np.max(abs(G[weld]-A),axis=1)>1e-6]]=True
    mask &= ~bad
    mask &= G[:,[0,1,2,7,8,9,12,13,14]].sum(1)>.99999
    E=np.unique(np.sort(weld[T[:,[0,1,1,2,2,0]].reshape(-1,2),axis=1),axis=0),axis=0);E=E[E[:,0]!=E[:,1]]
    el=np.linalg.norm(U[E[:,0]]-U[E[:,1]],axis=1)
    ww=1/np.maximum(el,.004)
    adj=sparse.csr_matrix((np.r_[ww,ww],(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(ng,ng))
    adj=sparse.diags(1/np.maximum(np.asarray(adj.sum(1)).ravel(),1e-12))@adj
    g=G.copy()
    for _ in range(steps):g[mask]=.5*g[mask]+.5*(adj@g)[mask]
    sel=mask[weld]; z=(G*(1-blend)+g*blend)[weld[sel]]
    ids=np.argsort(z,axis=1)[:,-4:]; s=np.take_along_axis(z,ids,axis=1)
    z=np.zeros_like(z);np.put_along_axis(z,ids,s/s.sum(1)[:,None],axis=1)
    ids=np.argsort(z,axis=1)[:,-4:][:,::-1]; vals=np.take_along_axis(z,ids,axis=1)
    jj=J.copy();w=W.copy();jj[sel]=ids;w[sel]=vals
    if not np.isfinite(w).all() or np.max(abs(w[sel].sum(1)-1))>1e-7:raise ValueError("Invalid weights")
    out=bytearray(raw)
    for i,arr in [(640,jj.astype("<u2")),(641,w.astype("<f4"))]:
        a=d["accessors"][i];v=d["bufferViews"][a["bufferView"]]
        if v.get("byteStride",arr.dtype.itemsize*4)!=arr.dtype.itemsize*4:raise ValueError("Unexpected stride")
        off=start+v.get("byteOffset",0)+a.get("byteOffset",0)
        out[off:off+arr.nbytes]=arr.tobytes()
    return out,dict(groups=int(mask.sum()),rows=int(sel.sum()),sha256=hashlib.sha256(out).hexdigest(),admitted=False)

def main():
    p=argparse.ArgumentParser();p.add_argument("source",type=Path);p.add_argument("output",type=Path)
    p.add_argument("--steps",type=int,default=32);p.add_argument("--blend",type=float,default=.4)
    a=p.parse_args();out,report=run(a.source.read_bytes(),a.steps,a.blend)
    with a.output.open("xb") as f:f.write(out)
    print(json.dumps(report))
if __name__=="__main__":main()
