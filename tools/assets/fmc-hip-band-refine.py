"""FMC40 diagnostic: refine disjoint, interior two-face patches.
Selected patches are supplied explicitly; this is not a complete remesher.
No existing vertex movement; new vertices use shared midpoint geometry.
"""
import numpy as np

def refine(pos, tri, weld, fixed, patches):
    pos=np.asarray(pos);tri=np.asarray(tri);weld=np.asarray(weld)
    patches=np.asarray(patches)
    if patches.ndim!=2 or patches.shape[1]!=8 or not np.issubdtype(patches.dtype,np.integer):
        raise ValueError("Expected patches [a,b,i,j,x,y,c,h]")
    if not np.isfinite(pos).all() or pos.ndim!=2 or pos.shape[1]!=3 or tri.ndim!=2 or tri.shape[1]!=3:
        raise ValueError("Invalid mesh")
    if weld.shape!=(len(pos),) or np.min(weld)<0 or len(fixed)<=np.max(weld) or not np.issubdtype(tri.dtype,np.integer) or np.min(tri)<0 or np.max(tri)>=len(pos):
        raise ValueError("Invalid indices")
    n=len(pos);t=tri.copy();extra=[];parents=list(range(len(tri)));used=set();used_faces=set()
    counts=np.bincount(weld)
    from collections import Counter
    edge_count=Counter(tuple(sorted((int(a),int(b)))) for face in tri for a,b in zip(face,np.roll(face,-1)))
    def cyc(row,seq):return any(np.array_equal(np.roll(row,i),seq) for i in range(3))
    for k,(a,b,i,j,x,y,c,h) in enumerate(patches):
        ids=[a,b,c,h]
        if min(ids)<0 or max(ids)>=n or min(i,j)<0 or max(i,j)>=len(tri) or i==j or {i,j}&used_faces:
            raise ValueError("Invalid patch")
        if {x,y}!={a,b} or len(set(ids))!=4 or set(ids)&used or fixed[weld[ids]].any() or (counts[weld[ids]]!=1).any():
            raise ValueError("Protected or overlapping patch")
        if edge_count[tuple(sorted((int(a),int(b))))]!=2 or not cyc(tri[i],[x,y,c]) or not cyc(tri[j],[y,x,h]):
            raise ValueError("Not an oriented interior two-face patch")
        m=n+k;t[i]=[x,m,c];t[j]=[y,m,h]
        extra.extend([[m,y,c],[m,x,h]]);parents.extend([i,j]);used.update(ids);used_faces.update([i,j])
    ab=patches[:,:2]
    return np.vstack([pos,pos[ab].mean(1)]),np.vstack([t,np.asarray(extra,dtype=tri.dtype).reshape(-1,3)]),np.r_[weld,np.arange(len(counts),len(counts)+len(ab))],np.asarray(parents)

def fit_midpoint_weights(pos2, weights, edges, palettes, posed, reg=.0002):
    """Fit only new vertices to posed edge centers; preserve source support (<=4).
    This is a discrete fit, not a collision or animation acceptance test.
    """
    from scipy.optimize import minimize
    n=len(weights)
    if len(pos2)!=n+len(edges) or not np.isfinite(palettes).all() or not np.isfinite(weights).all() or np.any(weights<0):
        raise ValueError("Invalid fitting inputs")
    out=np.vstack([weights,weights[edges].mean(1)])
    targets=posed[:,edges].mean(2)
    for k in range(len(edges)):
        ids=np.flatnonzero(out[n+k]>0);w0=out[n+k,ids].copy()
        if not 1<=len(ids)<=4 or abs(w0.sum()-1)>1e-6:raise ValueError("Invalid midpoint support")
        x=np.einsum("pjki,i->pjk",palettes[:,ids,:3,:],np.r_[pos2[n+k],1])
        xx=x.transpose(0,2,1).reshape(-1,len(ids));yy=targets[:,k,:].ravel()
        fun=lambda w:np.sum((xx@w-yy)**2)+reg*np.sum((w-w0)**2)
        jac=lambda w:2*xx.T@(xx@w-yy)+2*reg*(w-w0)
        r=minimize(fun,w0,jac=jac,bounds=[(0,1)]*len(ids),constraints={"type":"eq","fun":lambda w:w.sum()-1,"jac":lambda w:np.ones_like(w)},method="SLSQP",options={"ftol":1e-12,"maxiter":60})
        if r.success:out[n+k,ids]=r.x
    return out

if __name__=="__main__":
    import sys
    if len(sys.argv)!=3:raise SystemExit("Usage: python fmc-hip-band-refine.py FIXTURE.npz OUTPUT.npz")
    with np.load(sys.argv[1],allow_pickle=False) as f:
        p,t,w,pa=refine(f["pos"],f["tri"],f["weld"],f["fixed"],f["patches"])
        a=fit_midpoint_weights(p,f["weights"],f["patches"][:,:2],f["palettes"],f["posed"])
    np.savez_compressed(sys.argv[2],pos=p,tri=t,weld=w,parents=pa,weights=a)
