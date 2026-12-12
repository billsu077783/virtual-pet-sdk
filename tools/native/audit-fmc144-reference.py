"""Private local independent reference for the frozen all-LINEAR FMC144 GLB."""
import numpy as np, json, struct, sys, hashlib
from scipy.spatial.transform import Rotation, Slerp
raw=open(sys.argv[1],'rb').read(); assert hashlib.sha256(raw).hexdigest()=='9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16'
n=struct.unpack_from('<I',raw,12)[0]; j=json.loads(raw[20:20+n]); bin_start=28+n
frames=json.load(open(sys.argv[2])); groups={a['name']:[] for a in j['animations']}
for f in frames:groups[f['clip']].append(f)
assert len(groups)==40 and all(len(fs)==17 for fs in groups.values())
width={'SCALAR':1,'VEC3':3,'VEC4':4}
def accessor(i):
 a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; w=width[a['type']]; return np.ndarray((a['count'],w),dtype='<f4',buffer=raw,offset=bin_start+v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',4*w),4)).astype(np.float64)
base={}
for node in j['nodes']:
 name=node['name']; base[name]={'translation':np.array(node.get('translation',[0,0,0]),float),'rotation':Rotation.from_quat(node.get('rotation',[0,0,0,1])).as_quat(),'scale':np.array(node.get('scale',[1,1,1]),float)}
 if 'matrix' in node: assert node['matrix']==[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
 if 'mesh' in node:
  m=j['meshes'][node['mesh']]; count=len(m['primitives'][0].get('targets',[]))
  if count:base[name]['weights']=np.array(node.get('weights',m.get('weights',[0]*count)),float)
keys={'translation':'translations','rotation':'bones','scale':'scales','weights':'morphs'}
mx={k:0. for k in keys}; numeric=0; total_frames=0
for anim in j['animations']:
 fs=groups[anim['name']]; ts=np.array([f['time'] for f in fs]); expected={name:{p:np.tile(v,(len(fs),1)) for p,v in values.items()} for name,values in base.items()}
 duration=0
 for ch in anim['channels']:
  s=anim['samplers'][ch['sampler']]; assert s.get('interpolation','LINEAR')=='LINEAR'; name=j['nodes'][ch['target']['node']]['name']; p=ch['target']['path']; t=accessor(s['input']).ravel(); v=accessor(s['output']).reshape(len(t),-1); sample=np.clip(ts,t[0],t[-1]); duration=max(duration,t[-1])
  if p=='rotation':
   expected[name][p]=Slerp(t,Rotation.from_quat(v))(sample).as_quat() if len(t)>1 else np.tile(Rotation.from_quat(v).as_quat(),(len(fs),1))
  else:expected[name][p]=np.column_stack([np.interp(sample,t,v[:,i]) for i in range(v.shape[1])])
 assert np.allclose(ts,np.linspace(0,duration,17),rtol=0,atol=1e-10)
 for name,values in expected.items():
  for p,e in values.items():
   a=np.array([f['pose'][keys[p]][name] for f in fs],dtype=float); assert np.isfinite(a).all()
   if p=='rotation': a*=np.where(np.sum(a*e,axis=1,keepdims=True)<0,-1.,1.)
   err=float(np.max(np.abs(a-e)));mx[p]=max(mx[p],err);numeric+=a.size
   assert err<=1e-6,(anim['name'],name,p,err)
 total_frames+=len(fs)
print(json.dumps({'frames':total_frames,'numeric_components':numeric,'max_abs_errors':mx,'reference':'NumPy linear interpolation / SciPy Slerp; quaternion sign equivalent','tolerance':1e-6},indent=2))
