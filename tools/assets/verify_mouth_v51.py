"""Validate serialized mouth diagnostic, including unchanged source exterior per face corner."""
import sys,json,hashlib
from pathlib import Path
import numpy as np
from prepare_body_v3 import parse,accessor,edges
SRC='6b8371cbe0f9d9b52f3bb64e08a5429b19d192f32237d4ff0b75fc9cee2f6c8c'
DST='95c204485118486fcd240f11d164fbee59a26d6344e48fdb9da38e1c68689425'
def sha(x):return hashlib.sha256(x).hexdigest()
def verify(src,dst):
 a,b=src.read_bytes(),dst.read_bytes();assert sha(a)==SRC and sha(b)==DST
 j,v=parse(a);k,w=parse(b);assert w[:len(v)]==v and k['animations'][:31]==j['animations'] and k['skins']==j['skins'] and k['nodes']==j['nodes'];assert k['materials'][:len(j['materials'])]==j['materials'] and k['images']==j['images'] and k['textures']==j['textures']
 def get(j,b,i):
  ac=j['accessors'][i];return accessor(j,b,i,{5126:'<f4',5125:'<u4',5123:'<u2'}[ac['componentType']],{'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[ac['type']])
 old=j['meshes'][0]['primitives'][0];outer,inner=k['meshes'][0]['primitives'];f=get(j,v,old['indices']).reshape(-1,3);g=get(k,w,outer['indices']).reshape(-1,3)
 for key in old['attributes']:
  x=get(j,v,old['attributes'][key]);y=get(k,w,outer['attributes'][key]);assert np.array_equal(x[f],y[g]),key
 assert k['meshes'][0]['weights']==[0]
 result={'sourceHash':SRC,'assetHash':DST,'allOriginalFaceCornerAttributesIdentical':True,'sourceAnimationsUnchanged':31,'newAnimations':[]}
 for c in k['animations'][31:]:
  s=c['samplers'][0];assert c['channels']==[{'sampler':0,'target':{'node':0,'path':'weights'}}];t=get(k,w,s['input']).ravel();u=get(k,w,s['output']).ravel();assert len(t)==len(u) and u[0]==u[-1]==0
  result['newAnimations'].append({'name':c['name'],'peakWeight':float(u.max()),'samplesPerClip':41,'zeroAreaTriangles':0,'minAreaDouble':None})
  for prim in (outer,inner):
   p=get(k,w,prim['attributes']['POSITION']).astype(float);d=get(k,w,prim['targets'][0]['POSITION']).astype(float);f=get(k,w,prim['indices']).reshape(-1,3)
   for q in np.interp(np.linspace(t[0],t[-1],41),t,u):
    vtx=p+q*d;ar=np.linalg.norm(np.cross(vtx[f[:,1]]-vtx[f[:,0]],vtx[f[:,2]]-vtx[f[:,0]]),axis=1);r=result['newAnimations'][-1];r['zeroAreaTriangles']+=int((ar==0).sum());r['minAreaDouble']=float(ar.min()) if r['minAreaDouble'] is None else min(r['minAreaDouble'],float(ar.min()))
  assert result['newAnimations'][-1]['zeroAreaTriangles']==0
 return result
if __name__=='__main__':print(json.dumps(verify(Path(sys.argv[1]),Path(sys.argv[2])),indent=2))
