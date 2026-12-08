"""Detect source surface paths linking distal arm and belly outside the shoulder.
The selected spatial band is a diagnostic for Jade Dragon 01, not a generic anatomical classifier.
"""
import json,sys,hashlib
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from verify_static_art import read,get

def inspect(path):
    j,b=read(path);pr=j['meshes'][0]['primitives'][0];p=get(j,b,pr['attributes']['POSITION']);f=get(j,b,pr['indices']).reshape(-1,3);u,iv=np.unique(p,axis=0,return_inverse=True);ff=iv[f];edges=np.concatenate([ff[:,[0,1]],ff[:,[1,2]],ff[:,[2,0]]]);sides=[]
    for side in [1,-1]:
        selected=(side*u[:,0]>.04)&(side*u[:,0]<.43)&(u[:,1]<-.38)&(u[:,1]>-.53)&(u[:,2]>.46)
        keys=np.flatnonzero(selected);ix=np.full(len(u),-1);ix[keys]=np.arange(len(keys));ed=ix[edges[np.all(selected[edges],axis=1)]]
        g=coo_matrix((np.ones(len(ed)),(ed[:,0],ed[:,1])),shape=(len(keys),len(keys))).tocsr();_,labels=connected_components(g,directed=False);x=u[keys];arm=(side*x[:,0]>.26)&(x[:,2]>.56);belly=(side*x[:,0]<.12);shared=set(labels[arm])&set(labels[belly]);sides.append({'side':side,'bandVertices':len(keys),'armSeedCount':int(arm.sum()),'bellySeedCount':int(belly.sum()),'connectedWithinBand':bool(shared),'sharedComponentCount':len(shared)})
    return {'sha256':hashlib.sha256(Path(path).read_bytes()).hexdigest(),'primitiveTriangles':len(f),'weldedVertices':len(u),'sides':sides,'limitations':'Local surface connectivity in fixed coordinate band, not collision, exact seam, or proof of unseen anatomical geometry.'}
if __name__=='__main__':print(json.dumps([inspect(p) for p in sys.argv[1:]],indent=2))
