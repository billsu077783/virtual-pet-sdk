"""CPU triangle SAT diagnostic, independent of Blender; discrete, not continuous.
Counts nonadjacent triangle pairs with no separating axis, including contact.
Requires NumPy. Fixed welded IDs must come from the verified mesh.
"""
import numpy as np
def count_overlaps(tri, ids, tol=1e-10):
    tri=np.asarray(tri,dtype=float); ids=np.asarray(ids)
    if tri.ndim!=3 or tri.shape[1:]!=(3,3) or not len(tri) or ids.shape!=tri.shape[:2] or not np.issubdtype(ids.dtype,np.integer) or np.any(ids<0) or not np.isfinite(tri).all() or not np.isfinite(tol) or tol<0:
        raise ValueError("Invalid triangles or IDs")
    lo=tri.min(1);hi=tri.max(1)
    edges=np.roll(tri,-1,axis=1)-tri
    normal=np.cross(edges[:,0],edges[:,1])
    valid=np.linalg.norm(normal,axis=1)>1e-12
    count=0
    for start in range(0,len(tri),128):
        end=min(start+128,len(tri))
        mask=np.all((lo[start:end,None]<=hi[None]+tol)&(hi[start:end,None]>=lo[None]-tol),axis=2)
        mask &= (np.arange(start,end)[:,None]<np.arange(len(tri))[None,:]) & valid[start:end,None] & valid[None,:]
        i,j=np.nonzero(mask);i+=start
        keep=~(ids[i,:,None]==ids[j,None,:]).any(axis=(1,2));i=i[keep];j=j[keep]
        if not len(i):continue
        a,b=tri[i],tri[j]; ea,eb=edges[i],edges[j]; na,nb=normal[i],normal[j]
        axes=np.concatenate([na[:,None],nb[:,None],np.cross(ea[:,:,None],eb[:,None,:]).reshape(-1,9,3),np.cross(na[:,None],ea),np.cross(nb[:,None],eb)],axis=1)
        norms=np.linalg.norm(axes,axis=2);axes/=np.where(norms>1e-15,norms,1)[:,:,None]
        origin=a[:,0,None,:];pa=np.einsum("nki,nji->nkj",axes,a-origin);pb=np.einsum("nki,nji->nkj",axes,b-origin)
        separated=((pa.max(2)<pb.min(2)-tol)|(pb.max(2)<pa.min(2)-tol))&(norms>1e-15)
        count+=int((~separated.any(1)).sum())
    return count
