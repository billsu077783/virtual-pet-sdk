"""FMC43: targeted shared-geometry edge collapse, private fixture diagnostic.
Blender 4.5.17 -b --python-exit-code 1 --python fmc-fold-collapse.py -- FIXTURE.npz REGIONS.npz PAIRS.json OUTPUT_DIR
REGIONS.npz contains posX,negX source face indices. PAIRS.json is the exact
baseline regional BVH pair dictionary 000/001/002. No GLB export: UV, morphs,
material and continuous transitions have not been validated.
"""
import json, sys, hashlib
from pathlib import Path
import numpy as np
from mathutils.bvhtree import BVHTree

def tree(v):
    return BVHTree.FromPolygons(v.reshape(-1,3).tolist(),[(3*i,3*i+1,3*i+2) for i in range(len(v))],all_triangles=True)

def edges(t):
    return np.unique(np.sort(t[:,[0,1,1,2,2,0]].reshape(-1,2),axis=1),axis=0,return_counts=True)

def topology(t):
    e,c=edges(t)
    return set(map(tuple,e[c==1])),int(sum(c>2))

def audit(T,W,V,regions,keep):
    result=[]
    for v in V:
        pairs=set()
        for r in regions:
            r=r[keep[r]]; t=T[r]; tr=tree(v[t])
            pairs.update(tuple(sorted((int(r[a]),int(r[b])))) for a,b in tr.overlap(tr) if a<b and not set(W[t[a]]).intersection(W[t[b]]))
        result.append(pairs)
    return result

def run(P,T,W,F,A,B,V,regions,baseline):
    ng=len(F); WT=W[T]
    seed=set(W[T[list({j for ps in baseline[1:] for ab in ps for j in ab})]].ravel().tolist())
    neighbors=[set() for _ in range(ng)]
    for a,b in edges(WT)[0]:
        neighbors[a].add(int(b));neighbors[b].add(int(a))
    unseen=seed.copy();comps=[]
    while unseen:
        start=min(unseen);unseen.remove(start);comp={start};stack=[start]
        while stack:
            for b in neighbors[stack.pop()]&unseen:
                unseen.remove(b);comp.add(b);stack.append(b)
        comps.append(comp)
    mask=set().union(*sorted(comps,key=len,reverse=True)[:2])
    for _ in range(2):mask|=set().union(*(neighbors[a] for a in mask))
    m=np.zeros(ng,bool);m[list(mask)]=True;m&=~F
    multiplicity=np.bincount(W)
    raw,ec=edges(T)
    cand=raw[(ec==2)&m[W[raw]].all(1)&(multiplicity[W[raw]]==1).all(1)]
    rid=np.full(len(T),-1)
    for i,r in enumerate(regions):rid[r]=i
    hits=np.bincount([j for ps in baseline[1:] for ab in ps for j in ab],minlength=len(T))
    incident=[[] for _ in P]
    for i,t in enumerate(T):
        for j in t:incident[j].append(i)
    nbr=[set(T[ii].ravel())-{j} for j,ii in enumerate(incident)]
    proposals=[]
    for a,b in cand:
        ia,ib=set(incident[a]),set(incident[b]);both=ia&ib;patch=ia|ib
        if len(both)!=2 or len(nbr[a]&nbr[b])!=2 or len(set(rid[list(patch)]))!=1 or rid[next(iter(patch))]<0 or not hits[list(patch)].sum():continue
        pos=(P[a]+P[b])/2;w=(A[a]+A[b])/2
        top=np.argsort(w)[-4:];w2=np.zeros_like(w);w2[top]=w[top];w2/=w2.sum()
        vv=np.einsum('j,pjkl,l->pk',w2,B,np.r_[pos,1])[:,:3]
        keep=np.array(sorted(patch-both));nt=T[keep].copy();nt[nt==b]=a
        old=V[:,T[keep]];new=V[:,nt].copy();new[:,nt==a,:]=np.repeat(vv[:,None,:],np.sum(nt==a),axis=1)
        no=np.cross(old[:,:,1]-old[:,:,0],old[:,:,2]-old[:,:,0]);nn=np.cross(new[:,:,1]-new[:,:,0],new[:,:,2]-new[:,:,0])
        ratio=np.linalg.norm(nn,axis=-1)/np.maximum(np.linalg.norm(no,axis=-1),1e-20)
        dot=(no[0]*nn[0]).sum(-1)/(np.linalg.norm(no[0],axis=-1)*np.linalg.norm(nn[0],axis=-1)+1e-20)
        length=np.linalg.norm(P[a]-P[b])
        if min(dot)<.65 or ratio[0].min()<.3 or ratio[0].max()>2.5 or ratio.min()<.05 or length>.025:continue
        proposals.append(dict(a=int(a),b=int(b),faces=np.array(sorted(patch)),remove=np.array(sorted(both)),keep=keep,newtri=nt,pos=pos,w=w2,v=vv,score=float(hits[list(patch)].sum()/max(length,.006))))
    trees=[[tree(v[T[r]]) for r in regions] for v in V]
    def count(pv,pi,gt,gi,skip):
        pt=tree(pv)
        return sum(b not in skip and not set(pi[a]).intersection(gi[b]) for a,b in pt.overlap(gt))+sum(a<b and not set(pi[a]).intersection(pi[b]) for a,b in pt.overlap(pt))
    gains=[]
    for pr in proposals:
        faces=pr['faces'];new=pr['newtri'];old=T[faces];a=pr['a'];ri=rid[faces[0]];r=regions[ri];skip=set(np.flatnonzero(np.isin(r,faces)));d=[]
        for j,v in enumerate(V):
            vv=v[new].copy();vv[new==a]=pr['v'][j]
            d.append(count(v[old],W[old],trees[j][ri],W[T[r]],skip)-count(vv,W[new],trees[j][ri],W[T[r]],skip))
        gains.append(d)
    gains=np.array(gains).reshape(-1,len(V));eligible=np.flatnonzero((gains>=0).all(1)&(gains[:,1:].sum(1)>0))
    selected=[];used=set()
    for k in sorted(eligible,key=lambda k:(-int(gains[k,1:].sum()),-proposals[k]['score'],int(k))):
        footprint=set(W[T[proposals[k]['faces']]].ravel())
        if used&footprint:continue
        selected.append(int(k));used|=footprint
    results=[]
    for n in sorted(set([0,min(5,len(selected)),min(10,len(selected)),len(selected)])):
        t=T.copy();v=V.copy();pos=P.copy();weights=A.copy();keep=np.ones(len(T),bool)
        for k in selected[:n]:
            pr=proposals[k];a,b=pr['a'],pr['b'];t[pr['keep']]=pr['newtri'];keep[pr['remove']]=False
            v[:,a]=pr['v'];pos[a]=pr['pos'];weights[a]=pr['w']
        removed=set(np.flatnonzero(~keep));newpairs=audit(t,W,v,regions,keep)
        retained=[{ab for ab in ps if not set(ab)&removed} for ps in baseline]
        ot,nt=topology(T),topology(t[keep]);ow,nw=topology(W[T]),topology(W[t[keep]])
        ar=v[:,t[keep]];areas=np.linalg.norm(np.cross(ar[:,:,1]-ar[:,:,0],ar[:,:,2]-ar[:,:,0]),axis=-1)
        e=edges(t[keep])[0];l=np.linalg.norm(v[:,e[:,0]]-v[:,e[:,1]],axis=-1);ratio=l/np.maximum(l[0],1e-12)
        results.append(dict(collapses=n,faces=int(keep.sum()),contact=list(map(len,newpairs)),retainedBaseline=list(map(len,retained)),resolvedRetained=[len(a-b) for a,b in zip(retained,newpairs)],newPairs=[len(b-a) for a,b in zip(retained,newpairs)],rawBoundarySame=ot[0]==nt[0],weldBoundarySame=ow[0]==nw[0],nonmanifold=[ot[1],nt[1],ow[1],nw[1]],degenerate=(areas<1e-12).sum(1).tolist(),extreme=((ratio<.5)|(ratio>2)).sum(1).tolist(),fixedDelta=float(np.max(abs(pos[F[W]]-P[F[W]]))),fixedWeightDelta=float(np.max(abs(weights[F[W]]-A[F[W]]))),floorDelta=(v[:,:,1].min(1)-V[:,:,1].min(1)).tolist(),maxNeutralShift=float(np.linalg.norm(pos-P,axis=1).max())))
    return dict(components=sorted(map(len,comps),reverse=True),freeGroups=int(m.sum()),rawCandidates=len(cand),screened=len(proposals),improving=len(eligible),selected=[(proposals[k]['a'],proposals[k]['b']) for k in selected],trials=results,admitted=False),dict(tri=t[keep],pos=pos,weights=weights,weld=W,retained_source_faces=np.flatnonzero(keep))

def main():
    a=sys.argv[sys.argv.index('--')+1:]
    f=np.load(a[0],allow_pickle=False);r=np.load(a[1],allow_pickle=False);p=json.loads(Path(a[2]).read_text());out=Path(a[3]);out.mkdir(parents=True,exist_ok=True)
    baseline=[{tuple(sorted(ab)) for s in ['posX','negX'] for ab in p[k][s]} for k in ['000','001','002']]
    args=[f[k] for k in ['pos','tri','weld','fixed','weights','palettes','posed']];regions=[r[k] for k in ['posX','negX']]
    if audit(args[1],args[2],args[6],regions,np.ones(len(args[1]),bool))!=baseline:raise ValueError('Baseline BVH mismatch')
    report,fixture=run(*args,regions,baseline);report['fixtureSha256']=hashlib.sha256(Path(a[0]).read_bytes()).hexdigest()
    (out/'report.json').write_text(json.dumps(report,indent=2));np.savez_compressed(out/'diagnostic.npz',**fixture)
if __name__=='__main__':main()
