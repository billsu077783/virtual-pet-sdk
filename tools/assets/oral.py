"""V5.8 oral module; SHA-gated V5.4 diagnostic or V5.7 integration input."""
import hashlib,json,struct,sys,copy
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
SOURCES={'638f8c4477f7895ef1fb7f19548c3c71fc00b4e7193ed54db5fe4c7caa79d250':'v5.4','1d59dd9d26f72805f0939e760bd8bef25ae720a1ce3ca77d3da29842fb66767f':'v5.7'}
def sha(b):return hashlib.sha256(b).hexdigest()
def parse(b):
 assert b[:4]==b'glTF' and struct.unpack_from('<I',b,8)[0]==len(b);n=struct.unpack_from('<I',b,12)[0];return json.loads(b[20:20+n]),b[28+n:]
def get(j,b,i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];assert 'byteStride' not in v and 'sparse' not in a;return np.frombuffer(b,dtype={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']],count=a['count']*{'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']],offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1)
def pack(j,b):
 s=json.dumps(j,separators=(',',':')).encode();s+=b' '*(-len(s)%4);b+=b'\0'*(-len(b)%4);return struct.pack('<4sII',b'glTF',2,28+len(s)+len(b))+struct.pack('<I4s',len(s),b'JSON')+s+struct.pack('<I4s',len(b),b'BIN\0')+b
def ellipsoid(center,radii,nu=16,nv=10):
 p=[[0,1,0]];f=[]
 for i in range(1,nv):
  t=np.pi*i/nv
  for k in range(nu):
   a=2*np.pi*k/nu;p.append([np.sin(t)*np.cos(a),np.cos(t),np.sin(t)*np.sin(a)])
 p.append([0,-1,0]);last=len(p)-1
 for k in range(nu):
  q=(k+1)%nu;f.extend([[0,1+k,1+q],[last,1+(nv-2)*nu+q,1+(nv-2)*nu+k]])
  for i in range(nv-2):
   a=1+i*nu+k;b=1+i*nu+q;f.extend([[a,a+nu,b],[b,a+nu,b+nu]])
 p=np.array(p)*radii+center;f=np.array(f);n=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]);bad=np.sum(n*(p[f].mean(1)-center),1)<0;f[bad]=f[bad][:,[0,2,1]];n=(p-center)/np.square(radii);n/=np.linalg.norm(n,axis=1,keepdims=True);return p,f,n
def verify(p,f):
 e=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1);_,counts=np.unique(e,axis=0,return_counts=True);assert np.all(counts==2);a=np.linalg.norm(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),axis=1);assert a.min()>1e-10;return float(a.min())
def run(src,out):
 raw=src.read_bytes();h=sha(raw);assert h in SOURCES; j,b=parse(raw);k=copy.deepcopy(j);buf=bytearray(b);ids=j['skins'][0]['joints'];nodes={n['name']:i for i,n in enumerate(j['nodes'])};head=nodes['head_probe'];jaw=nodes['jaw_probe'];ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);piv={n:np.linalg.inv(ib[ids.index(n)])[:3,3] for n in (head,jaw)}
 def add(a,t,ct,target,bounds=False):
  a=np.ascontiguousarray(a);buf.extend(b'\0'*(-len(buf)%4));off=len(buf);buf.extend(a.tobytes());v=len(k['bufferViews']);k['bufferViews'].append(dict(buffer=0,byteOffset=off,byteLength=a.nbytes,target=target));ac=dict(bufferView=v,componentType=ct,count=len(a),type=t)
  if bounds:ac.update(min=a.min(0).tolist(),max=a.max(0).tolist())
  idx=len(k['accessors']);k['accessors'].append(ac);return idx
 def mat(name,color,rough):
  idx=len(k['materials']);k['materials'].append(dict(name=name,pbrMetallicRoughness=dict(baseColorFactor=[*color,1],metallicFactor=0,roughnessFactor=rough)));return idx
 ivory=mat('oral_enamel_probe',[.88,.78,.60],.42);pink=mat('oral_tongue_probe',[.55,.12,.18],.65)
 specs=[('upper_tooth_L',head,[-.055,.034,.766],[.012,.018,.010],ivory),('upper_tooth_R',head,[.055,.034,.766],[.012,.018,.010],ivory),('lower_tooth_L',jaw,[-.073,.055,.768],[.010,.010,.009],ivory),('lower_tooth_R',jaw,[.073,.055,.768],[.010,.010,.009],ivory),('tongue',jaw,[0,.056,.760],[.043,.009,.025],pink)]
 report=[]
 for name,parent,c,r,m in specs:
  p,f,n=ellipsoid(np.array(c),np.array(r));p=(p-piv[parent]).astype('<f4');area=verify(p,f);a=dict(POSITION=add(p,'VEC3',5126,34962,True),NORMAL=add(n.astype('<f4'),'VEC3',5126,34962));mi=len(k['meshes']);k['meshes'].append(dict(name=name,primitives=[dict(attributes=a,indices=add(f.ravel().astype('<u2'),'SCALAR',5123,34963),material=m)]));ni=len(k['nodes']);k['nodes'].append(dict(name=name,mesh=mi));k['nodes'][parent].setdefault('children',[]).append(ni);report.append(dict(name=name,parent=j['nodes'][parent]['name'],node=ni,center=c,radii=r,triangles=len(f),minDoubleArea=area))
 k['buffers'][0]['byteLength']=len(buf);k['asset']['generator']='Virtual Pet M1-02 V5.8 oral diagnostic';k.setdefault('extras',{})['oralV58']=dict(sourceHash=h,sourceVersion=SOURCES[h],status='oral_probe_not_visual_acceptance');res=pack(k,bytes(buf));q,rb=parse(res);assert rb[:len(b)]==b and q['animations']==j['animations'] and q['meshes'][:len(j['meshes'])]==j['meshes'] and q['skins']==j['skins'] and q['images']==j['images'];
 for row in report:
  pr=q['meshes'][q['nodes'][row['node']]['mesh']]['primitives'][0];verify(get(q,rb,pr['attributes']['POSITION']),get(q,rb,pr['indices']).reshape(-1,3))
 out.mkdir(exist_ok=True,parents=True);(out/'oral-v58.glb').write_bytes(res);stats=dict(sourceVersion=SOURCES[h],sourceHash=h,assetHash=sha(res),bytes=len(res),joints=len(ids),clips=len(q['animations']),addedTriangles=sum(r['triangles'] for r in report),parts=report,originalAnimationAndMeshDefinitionsIdentical=True);(out/'oral-report.json').write_text(json.dumps(stats,indent=2));print(json.dumps(stats,indent=2))
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
