"""Inspect integrated eye-region topology without altering the asset."""
import sys,json
from pathlib import Path
from verify_body_v4 import load
from prepare_body_v3 import edges
from prepare_head_detail_v5 import SOURCE,sha
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
src=Path(sys.argv[1]);assert sha(src.read_bytes())==SOURCE
j,b,p,f,nodes,w,*_=load(src)
u,inv=np.unique(p,axis=0,return_inverse=True);a,c=edges(inv[f]).T;g=coo_matrix((np.ones(len(a)),(a,c)),shape=(len(u),len(u)));n,l=connected_components(g,directed=False);x,y,z=u.T
roi=[]
for sign in [1,-1]:
 m=(sign*x>.12)&(sign*x<.37)&(y>.08)&(y<.35)&(z>.50);roi.append({'signX':sign,'weldedVertices':int(m.sum()),'crossingEdges':int((m[a]!=m[c]).sum())})
r={'meshCount':len(j['meshes']),'primitiveCount':sum(len(x['primitives']) for x in j['meshes']),'materialCount':len(j['materials']),'morphTargets':sum(len(y.get('targets',[])) for x in j['meshes'] for y in x['primitives']),'weldedVertices':len(u),'connectedComponents':n,'roi':roi,'roiDefinition':'Provisional boxes, not exact eye/eyelid segmentation. x mirrored .12-.37; y .08-.35; z>.50.'}
print(json.dumps(r,indent=2))
