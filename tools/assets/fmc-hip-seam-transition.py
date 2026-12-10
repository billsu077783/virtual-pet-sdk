#!/usr/bin/env python3
"""FMC50: close residual hip material seams and diffuse into a constrained local ring.
Diagnostic only; never replace the official asset.
"""
import argparse,hashlib,json,struct
from pathlib import Path
import numpy as np
from scipy import sparse
SOURCES={"effa88c51e31dc54db3cdab8b35a2e38720e25d6ee7157b2aea5acf9f3adb750","3dbe9a9169587e669e7fb72ca7907940ed18e83a2efe53c55f6df96d78ec4b71"}
def run(raw,rings=0,steps=8,blend=.5):
    if hashlib.sha256(raw).hexdigest() not in SOURCES:raise ValueError("Wrong source")
    if rings not in (0,2,4) or steps not in (8,16) or blend not in (.5,1.):raise ValueError("Unknown config")
    out=bytearray(raw);n=struct.unpack_from("<I",raw,12)[0];d=json.loads(raw[20:20+n]);start=28+n
    def view(i):
        a=d['accessors'][i];v=d['bufferViews'][a['bufferView']]
        dt=np.dtype({5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]);k={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
        if 'sparse' in a or v['buffer']!=0:raise ValueError('Unexpected accessor')
        return np.ndarray((a['count'],k),dtype=dt,buffer=out,offset=start+v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',k*dt.itemsize),dt.itemsize))
    node=next(x for x in d['nodes'] if x['name']=='dragon_mesh')
    ps=d['meshes'][node['mesh']]['primitives'];refs=[np.unique(view(pr['indices'])) for pr in ps]
    pids=np.concatenate([np.full(len(r),i) for i,r in enumerate(refs)]);rid=np.concatenate(refs)
    P=np.concatenate([view(pr['attributes']['POSITION'])[r] for pr,r in zip(ps,refs)])
    J=np.concatenate([view(pr['attributes']['JOINTS_0'])[r] for pr,r in zip(ps,refs)])
    W=np.concatenate([view(pr['attributes']['WEIGHTS_0'])[r] for pr,r in zip(ps,refs)])
    U,wi,ct=np.unique(P,axis=0,return_inverse=True,return_counts=True);wi=wi.ravel();ng=len(U)
    A=np.zeros((len(P),35));np.add.at(A,(np.arange(len(P))[:,None],J),W)
    G=np.zeros((ng,35));np.add.at(G,wi,A);G/=ct[:,None]
    lo=np.full((ng,35),np.inf);hi=-lo.copy();np.minimum.at(lo,wi,A);np.maximum.at(hi,wi,A)
    delta=np.max(hi-lo,axis=1)
    ownership=np.zeros((ng,len(ps)),bool);ownership[wi,pids]=True
    shared=ownership[:,0]&(ownership[:,4]|ownership[:,5])
    # Hip seam including the two groups just forward of the former Z=.58 cutoff.
    region=(U[:,1]>-.79)&(U[:,1]<-.40)&(abs(U[:,0])>.10)&(U[:,2]>-.18)&(U[:,2]<.60)
    seam=shared&region
    residual=np.flatnonzero(seam&(delta>1e-5))
    if len(residual)!=2:raise ValueError('Expected two residual seam groups')
    for g in residual:
        ii=np.flatnonzero(wi==g);m=ii[pids[ii]==0];s=ii[pids[ii]!=0]
        if not set(pids[s]).issubset({4,5}) or np.max(abs(A[m]-A[m[0]]))>1e-7 or np.max(abs(A[s]-A[s[0]]))>1e-7:raise ValueError('Unexpected seam weights')
        G[g]=.25*A[m[0]]+.75*A[s[0]]
    def top4(z):
        ids=np.argsort(z,axis=1)[:,-4:][:,::-1];vals=np.take_along_axis(z,ids,axis=1);vals/=vals.sum(1)[:,None]
        res=np.zeros_like(z);np.put_along_axis(res,ids,vals,axis=1)
        return res
    G[residual]=top4(G[residual])
    edges=[]
    for i in (0,4,5):
        loc=np.full(view(ps[i]['attributes']['POSITION']).shape[0],-1,int)
        loc[rid[pids==i]]=wi[pids==i]
        tri=loc[view(ps[i]['indices']).reshape(-1,3)]
        edges.append(tri[:,[0,1,1,2,2,0]].reshape(-1,2))
    E=np.unique(np.sort(np.concatenate(edges),axis=1),axis=0);E=E[E[:,0]!=E[:,1]]
    el=np.linalg.norm(U[E[:,0]]-U[E[:,1]],axis=1);ww=1/np.maximum(el,.004)
    adj=sparse.csr_matrix((np.r_[ww,ww],(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(ng,ng))
    adj=sparse.diags(1/np.maximum(np.asarray(adj.sum(1)).ravel(),1e-12))@adj
    reach=seam.copy()
    for _ in range(rings):reach|=(adj@reach.astype(float)>0)
    # Keep all cross-material groups fixed, except the explicit residual repair.
    free=reach&~seam&(ownership.sum(1)==1)&(delta<1e-6)&(U[:,1]>-.79)&(U[:,1]<-.40)&(abs(U[:,0])>.10)&(U[:,2]>-.18)&(U[:,2]<.65)
    free&=G[:,[0,1,2,7,8,9,12,13,14]].sum(1)>.99999
    g=G.copy()
    for _ in range(steps):g[free]=.5*g[free]+.5*(adj@g)[free]
    G[free]=top4((1-blend)*G[free]+blend*g[free])
    change=free.copy();change[residual]=True
    sel=np.flatnonzero(change[wi])
    z=G[wi[sel]];jj=np.argsort(z,axis=1)[:,-4:][:,::-1];vals=np.take_along_axis(z,jj,axis=1)
    for i in np.unique(pids[sel]):
        k=pids[sel]==i;a=ps[i]['attributes']
        view(a['JOINTS_0'])[rid[sel[k]]]=jj[k]
        view(a['WEIGHTS_0'])[rid[sel[k]]]=vals[k]
    return out,dict(seamGroups=int(seam.sum()),residualGroups=len(residual),freeGroups=int(free.sum()),rows=len(sel),sha256=hashlib.sha256(out).hexdigest(),admitted=False)
def main():
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('output',type=Path);p.add_argument('--rings',type=int,default=0);p.add_argument('--steps',type=int,default=8);p.add_argument('--blend',type=float,default=.5);a=p.parse_args()
    raw,report=run(a.source.read_bytes(),a.rings,a.steps,a.blend)
    with a.output.open('xb') as f:f.write(raw)
    print(json.dumps(report))
if __name__=='__main__':main()
