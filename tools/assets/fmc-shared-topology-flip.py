"""FMC39 conservative shared triangle diagonal flip diagnostic.
No vertex, UV, skin, morph or bone edits. Only disjoint interior two-face patches.
Not a complete retopology tool; pose quality is screened but collision must be audited separately.
"""
import numpy as np
from collections import defaultdict
def candidates(pos, uv, tri, weld, fixed, poses, region):
    ed=defaultdict(list)
    for i,(a,b,c) in enumerate(tri):
        for x,y,z in [(a,b,c),(b,c,a),(c,a,b)]: ed[tuple(sorted((x,y)))].append((i,x,y,z))
    wed={tuple(sorted(weld[list(k)])) for k in ed}
    ii=[];old=[];new=[]
    for pair in ed.values():
        if len(pair)!=2: continue
        (i,a,b,c),(j,d,g,h)=pair
        if a!=g or b!=d or len({a,b,c,h})!=4 or not (region[i] and region[j]): continue
        ids=np.array([a,b,c,h]);w=weld[ids]
        if len(set(w))!=4 or fixed[w].any() or tuple(sorted((w[2],w[3]))) in wed:continue
        ii.append([i,j]);old.append([[a,b,c],[b,a,h]]);new.append([[c,h,b],[h,c,a]])
    if not ii:return np.empty((0,2),int),np.empty((0,2,3),int),np.empty((0,len(poses)),float)
    ii=np.array(ii);old=np.array(old);new=np.array(new)
    def geom(p,t):
        v=p[t]; ab=v[:,:,1]-v[:,:,0]; ac=v[:,:,2]-v[:,:,0]
        norm=np.cross(ab,ac);area=np.linalg.norm(norm,axis=-1)
        quality=2*np.sqrt(3)*area/np.maximum((ab**2).sum(-1)+(ac**2).sum(-1)+((ab-ac)**2).sum(-1),1e-20)
        return norm,area,quality
    no,ao,qo=geom(pos,old);nn,an,qn=geom(pos,new)
    norm=no.sum(1); norm/=np.maximum(np.linalg.norm(norm,axis=1)[:,None],1e-20)
    dot=lambda n,a: (n*norm[:,None]).sum(-1)/np.maximum(a,1e-20)
    ok=(dot(no,ao).min(1)>.95)&(dot(nn,an).min(1)>.95)&(qn.min(1)>=.8*qo.min(1))&(an.min(1)>1e-10)
    ok &= np.abs(an.sum(1)/np.maximum(ao.sum(1),1e-20)-1)<.03
    def uvarea(t):
        v=uv[t]; a=v[:,:,1]-v[:,:,0];b=v[:,:,2]-v[:,:,0]
        return a[:,:,0]*b[:,:,1]-a[:,:,1]*b[:,:,0]
    uo,un=uvarea(old),uvarea(new)
    ok &= (np.abs(uo).min(1)>1e-10)&(np.abs(un).min(1)>1e-10)&((uo*uo[:,0,None])>0).all(1)&((un*uo[:,0,None])>0).all(1)
    improvements=[]
    for p in poses:
        no,ao,qo=geom(p,old);nn,an,qn=geom(p,new)
        norm=no.sum(1);norm/=np.maximum(np.linalg.norm(norm,axis=1)[:,None],1e-20)
        ok &= (dot(nn,an).min(1)>.02)&(an.min(1)>1e-10)
        improvements.append(qn.min(1)-qo.min(1))
    return ii[ok],new[ok],np.array(improvements).T[ok]
def apply(tri,weld,ii,new,gain,threshold=.02,relax=.005):
    out=tri.copy();used=set();picked=[]
    score=gain[:,1:].mean(1)
    eligible=(gain[:,0]>=-relax)&(gain[:,1:].min(1)>=-relax)&(score>=threshold)
    for k in np.argsort(-score,kind='stable'):
        if not eligible[k]:continue
        verts=set(weld[new[k].ravel()])
        if verts&used:continue
        out[ii[k]]=new[k];used|=verts;picked.append(int(k))
    return out,np.array(picked,dtype=int)

if __name__=="__main__":
    import sys
    if len(sys.argv)!=3:raise SystemExit("Usage: python fmc-shared-topology-flip.py FIXTURE.npz OUT.npy")
    with np.load(sys.argv[1],allow_pickle=False) as f:
        ii,new,gain=candidates(f["pos"],f["uv"],f["tri"],f["weld"],f["fixed"],f["poses"],f["region"])
        result,picked=apply(f["tri"],f["weld"],ii,new,gain)
        np.save(sys.argv[2],result,allow_pickle=False)
        print("eligible screened:",len(ii),"flips:",len(picked))
