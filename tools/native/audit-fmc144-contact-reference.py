import json, struct, numpy as np, hashlib
from scipy.spatial.transform import Rotation
from pathlib import Path
import sys
raw=Path(sys.argv[1]).read_bytes(); assert hashlib.sha256(raw).hexdigest()=='9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16'
n=struct.unpack_from('<I',raw,12)[0]; j=json.loads(raw[20:20+n]); start=28+n
samples=json.loads(Path(sys.argv[2]).read_text()); nodes=j['nodes']; names=[a['name'] for a in nodes]; parents={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
types={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}; sizes={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}
def view(v,offset,count,t,w):
 b=j['bufferViews'][v]; dt=np.dtype(types[t]);return np.ndarray((count,w),dtype=dt,buffer=raw,offset=start+b.get('byteOffset',0)+offset,strides=(b.get('byteStride',w*dt.itemsize),dt.itemsize))
def accessor(i):
 a=j['accessors'][i]; w=sizes[a['type']]; c=a['count']; t=a['componentType']; out=np.array(view(a['bufferView'],a.get('byteOffset',0),c,t,w)) if 'bufferView' in a else np.zeros((c,w),dtype=types[t]);
 if 'sparse' in a:
  s=a['sparse']; idx=s['indices']; val=s['values']; indices=view(idx['bufferView'],idx.get('byteOffset',0),s['count'],idx['componentType'],1).ravel();out[indices]=view(val['bufferView'],val.get('byteOffset',0),s['count'],t,w)
 return out
skin=j['skins'][0]; ibm=accessor(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float); joint_names=np.array([names[i] for i in skin['joints']]); torso=np.isin(joint_names,['pelvis_probe','spine_probe','chest_probe']);tail=np.char.startswith(joint_names,'tail_'); primitives=[]
for i,node in enumerate(nodes):
 if 'mesh' not in node:continue
 for p in j['meshes'][node['mesh']]['primitives']:
  a=p['attributes']; pos=accessor(a['POSITION']).astype(float); idx=w=sel=None
  if 'skin'in node:
   idx=accessor(a['JOINTS_0']);w=accessor(a['WEIGHTS_0']).astype(float);sel=(np.sum(w*torso[idx],axis=1)>=.75)&(np.sum(w*tail[idx],axis=1)<.05)
  primitives.append((i,pos,idx,w,sel,[t['POSITION'] for t in p.get('targets',[])]))
def scan(p):
 local=[]
 for name in names:
  m=np.eye(4);m[:3,:3]=Rotation.from_quat(p['bones'][name]).as_matrix()@np.diag(p['scales'][name]);m[:3,3]=p['translations'][name];local.append(m)
 from functools import lru_cache
 @lru_cache(None)
 def world(i):return world(parents[i])@local[i] if i in parents else local[i]
 mats=np.stack([world(i) for i in skin['joints']])@ibm
 minima=[]; chosen=[]
 for i,pos,idx,w,sel,targets in primitives:
  xyz=pos.copy()
  for value,target in zip(p['morphs'].get(names[i],[]),targets):
   if value:xyz+=value*accessor(target)
  h=np.column_stack([xyz,np.ones(len(xyz))]);
  if idx is not None:y=np.sum(np.einsum('vki,vi->vk',mats[idx,1,:],h)*w,axis=1);chosen.append(y[sel])
  else:y=h@world(i)[1]
  minima.append(y.min())
 return min(minima),np.concatenate(chosen)
assert [s['time'] for s in samples]==[4.5,8,11.5]
for s in samples:
 amin,a=scan(s['p']);bmin,b=scan(s['q']); ids=a<=np.quantile(a,.005)+.035; r=s['r'];errs=[abs(amin-r['referenceMinimum']),abs(bmin-r['candidateMinimum']),np.max(abs(a[ids]-r['reference'])),np.max(abs(b[ids]-r['candidate']))]; print(s['time'], 'support',ids.sum(),'max error',max(errs),errs);assert max(errs)<1e-6
