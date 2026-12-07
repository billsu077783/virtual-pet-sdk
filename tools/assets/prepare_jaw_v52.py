"""Convert V5.1 mouth probe to a jaw bone + two corrective morphs; retain rest and legacy clips."""
import hashlib,json,sys
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation,Slerp
from prepare_body_v3 import parse,pack,accessor,edges
SRC='95c204485118486fcd240f11d164fbee59a26d6344e48fdb9da38e1c68689425'
PIVOT=np.array([0,.025,.49]);ANGLE=10

def sha(b):return hashlib.sha256(b).hexdigest()
def get(j,b,i):
 a=j['accessors'][i];return accessor(j,b,i,{5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],{'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']])
def rot(t):return Rotation.from_rotvec([np.deg2rad(ANGLE*t),0,0]).as_matrix()
def ctrl(t):return np.array([2*t,0]) if t<=.5 else np.array([2*(1-t),2*t-1])
def mat(w,t):return np.eye(3)+w[:,None,None]*(rot(t)-np.eye(3))
def apply(A,v):return np.einsum('nij,nj->ni',A,v)
def run(src,out):
 raw=src.read_bytes();assert sha(raw)==SRC
 j,b=parse(raw);jj=json.loads(json.dumps(j));binary=bytearray(b);skin=j['skins'][0];ids=skin['joints'];head=next(i for i,k in enumerate(ids) if j['nodes'][k]['name']=='head_probe');jaw=len(ids);node=len(j['nodes']);ib=get(j,b,skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);hp=np.linalg.inv(ib[head])[:3,3]
 def add(a,typ,ct,target=None,bounds=False):
  binary.extend(b'\0'*(-len(binary)%4));o=len(binary);binary.extend(a.tobytes());bv={'buffer':0,'byteOffset':o,'byteLength':a.nbytes}
  if target:bv['target']=target
  v=len(jj['bufferViews']);jj['bufferViews'].append(bv);ac={'bufferView':v,'componentType':ct,'count':len(a),'type':typ}
  if bounds:ac.update(min=a.min(axis=0).reshape(-1).tolist(),max=a.max(axis=0).reshape(-1).tolist())
  k=len(jj['accessors']);jj['accessors'].append(ac);return k
 jj['nodes'].append({'name':'jaw_probe','translation':(PIVOT-hp).tolist()});jj['nodes'][ids[head]]['children'].append(node);m=np.eye(4);m[:3,3]=-PIVOT;jj['skins'][0].update(joints=ids+[node],inverseBindMatrices=add(np.concatenate([ib,m[None]]).astype('<f4').transpose(0,2,1).copy(),'MAT4',5126))
 rows=[]
 for i,(old,new) in enumerate(zip(j['meshes'][0]['primitives'],jj['meshes'][0]['primitives'])):
  a=old['attributes'];p=get(j,b,a['POSITION']).astype(float);n=get(j,b,a['NORMAL']).astype(float);d=get(j,b,old['targets'][0]['POSITION']).astype(float);dn=get(j,b,old['targets'][0]['NORMAL']).astype(float);f=get(j,b,old['indices']).reshape(-1,3);ji=get(j,b,a['JOINTS_0']).copy();ww=get(j,b,a['WEIGHTS_0']).copy();w=np.zeros((len(p),jaw+1));np.put_along_axis(w,ji,ww,axis=1);orig=w.copy();active=np.linalg.norm(d,axis=1)>1e-10
  v=(p-PIVOT)@(rot(1)-np.eye(3)).T;den=np.sum(v*v,axis=1);amount=np.clip(np.divide(np.sum(d*v,axis=1),den,out=np.zeros(len(p)),where=den>1e-12),0,w[:,head]);amount[~active]=0;w[:,head]-=amount;w[:,jaw]=amount
  assert (w>1e-10).sum(1).max()<=4
  k=np.argsort(-w[active],axis=1,kind='stable')[:,:4];q=np.take_along_axis(w[active],k,axis=1).astype('<f4');q[:,0]=1-q[:,1:].sum(1);ji[active]=k;ww[active]=q;dense=np.zeros_like(w);np.put_along_axis(dense,ji,ww,axis=1);mass=dense.copy();mass[:,head]+=mass[:,jaw];mass[:,jaw]=0;assert abs(mass-orig).max()<2e-7 and ww.min()>=0
  new['attributes']['JOINTS_0']=add(ji,'VEC4',5123,34962);new['attributes']['WEIGHTS_0']=add(ww,'VEC4',5126,34962);new['targets']=[];w=dense[:,jaw]
  for t in [.5,1.]:
   A=mat(w,t);base=apply(A,p-PIVOT)+PIVOT;C=np.linalg.solve(A,(p+t*d-base)[...,None]).squeeze(-1);N=np.linalg.solve(A,(n+t*dn-apply(A,n))[...,None]).squeeze(-1)
   new['targets'].append({'POSITION':add(C.astype('<f4'),'VEC3',5126,34962,True),'NORMAL':add(N.astype('<f4'),'VEC3',5126,34962)})
  rows.append({'primitive':i,'jawWeightedVertices':int((w>0).sum()),'maxJawWeight':float(w.max()),'familyMassError':float(abs(mass-orig).max())})
 mesh=jj['meshes'][0];mesh['weights']=[0,0];mesh['extras']['targetNames']=['jawCorrectHalf','jawCorrectFull']
 # Insert breakpoints at every 0.5 crossing to maintain exact piecewise corrective interpolation.
 for old,c in zip(j['animations'][31:],jj['animations'][31:]):
  sm=old['samplers'][0];ts=get(j,b,sm['input']).ravel().astype(float);vs=get(j,b,sm['output']).ravel().astype(float);extra=[ts[i]+(.5-vs[i])/(vs[i+1]-vs[i])*(ts[i+1]-ts[i]) for i in range(len(ts)-1) if (vs[i]-.5)*(vs[i+1]-.5)<0];t=np.sort(np.r_[ts,extra]);v=np.interp(t,ts,vs);ti=add(t.astype('<f4'),'SCALAR',5126,bounds=True);q=Rotation.from_rotvec(np.column_stack([np.deg2rad(ANGLE*v),np.zeros((len(v),2))])).as_quat().astype('<f4');ci=add(np.array([ctrl(x) for x in v],'<f4').reshape(-1),'SCALAR',5126);ri=add(q,'VEC4',5126);c['samplers']=[{'input':ti,'output':ci,'interpolation':'LINEAR'},{'input':ti,'output':ri,'interpolation':'LINEAR'}];c['channels']=[{'sampler':0,'target':{'node':0,'path':'weights'}},{'sampler':1,'target':{'node':node,'path':'rotation'}}]
 combined=json.loads(json.dumps(next(c for c in jj['animations'] if c['name']=='Yaw +60 deg')));combined['name']='Head +60 and jaw call (hybrid)';mouth=jj['animations'][-1];k=len(combined['samplers']);combined['samplers']+=mouth['samplers'];combined['channels']+=[dict(c,sampler=c['sampler']+k) for c in mouth['channels']];jj['animations'].append(combined)
 jj['buffers'][0]['byteLength']=len(binary);jj['asset']['generator']='Virtual Pet M1-02 / V5.2 hybrid jaw diagnostic';jj['extras']['jawV52']={'sourceHash':SRC,'hinge':PIVOT.tolist(),'maxDegrees':ANGLE,'correctives':[.5,1],'status':'diagnostic_visual_pending'}
 result=pack(jj,bytes(binary));out.mkdir(exist_ok=True,parents=True);dst=out/'jade-dragon-01-jaw-hybrid-v5.2.glb'
 with dst.open('xb') as f:f.write(result)
 rj,rb=parse(result);assert rb[:len(b)]==b and rj['animations'][:31]==j['animations'][:31] and rj['materials']==j['materials'];report={'sourceHash':SRC,'assetHash':sha(result),'bytes':len(result),'joints':jaw+1,'clips':len(rj['animations']),'primitives':rows,'maxJawDegrees':ANGLE,'correctiveMorphs':2,'source31ChannelsUnchanged':True}
 (out/'jaw-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if __name__=='__main__':run(Path(sys.argv[1]),Path(sys.argv[2]))
