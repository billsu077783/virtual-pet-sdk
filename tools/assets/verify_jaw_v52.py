"""Compare actual serialized skin and morph pose samples, both primitives."""
import json,sys
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation,Slerp
from prepare_jaw_v52 import SRC,sha,get,parse

def load(path):
 j,b=parse(path.read_bytes());ids=j['skins'][0]['joints'];ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float);parents=[next((k for k,n in enumerate(ids) if i in j['nodes'][n].get('children',[])),-1) for i in ids];local=np.array([j['nodes'][i].get('translation',[0,0,0]) for i in ids]);pr=[]
 for a in j['meshes'][0]['primitives']:
  v=a['attributes'];p=get(j,b,v['POSITION']).astype(float);n=get(j,b,v['NORMAL']).astype(float);f=get(j,b,a['indices']).reshape(-1,3);ji=get(j,b,v['JOINTS_0']);w=get(j,b,v['WEIGHTS_0']).astype(float);d=np.array([get(j,b,t['POSITION']) for t in a['targets']]).astype(float);dn=np.array([get(j,b,t['NORMAL']) for t in a['targets']]).astype(float);pr.append((p,n,f,ji,w,d,dn))
 return j,b,ids,ib,parents,local,pr

def poses(data,clip,ts):
 j,b,ids,ib,parents,local,pr=data;K=len(ids);M=len(j['meshes'][0]['weights']);r=np.broadcast_to(np.eye(3),(len(ts),K,3,3)).copy();tr=np.broadcast_to(local,(len(ts),K,3)).copy();weights=np.zeros((len(ts),M))
 for c in clip['channels']:
  a=clip['samplers'][c['sampler']];t=get(j,b,a['input']).ravel();v=get(j,b,a['output']);path=c['target']['path'];node=c['target']['node'];assert a.get('interpolation','LINEAR')=='LINEAR'
  if path=='weights':weights=np.stack([np.interp(ts,t,x) for x in v.reshape(len(t),M).T],axis=1)
  elif path=='rotation':r[:,ids.index(node)]=Slerp(t,Rotation.from_quat(v))(ts).as_matrix()
  elif path=='translation':tr[:,ids.index(node)]=np.stack([np.interp(ts,t,x) for x in v.T],axis=1)
  else:raise ValueError(path)
 for h in range(len(ts)):
  mats=[]
  for k,par in enumerate(parents):
   m=np.eye(4);m[:3,:3]=r[h,k];m[:3,3]=tr[h,k];mats.append(m if par<0 else mats[par]@m)
  skin=np.array(mats)@ib;out=[]
  for p,n,f,ji,w,d,dn in pr:
   q=p+np.einsum('k,knc->nc',weights[h],d);nn=n+np.einsum('k,knc->nc',weights[h],dn);A=np.einsum('ni,nijk->njk',w,skin[ji]);out.append((np.einsum('nij,nj->ni',A[:,:3,:3],q)+A[:,:3,3],np.einsum('nij,nj->ni',A[:,:3,:3],nn)))
  yield out

def run(src,dst,report):
 assert sha(src.read_bytes())==SRC;a=load(src);b=load(dst);j=a[0];k=b[0];assert j['animations'][:31]==k['animations'][:31] and j['materials']==k['materials'] and j['images']==k['images']
 for x,y in zip(a[-1],b[-1]):
  for i in range(3):assert np.array_equal(x[i],y[i])
 old=[];mouth=[];combined=json.loads(json.dumps(next(c for c in j['animations'] if c['name']=='Yaw +60 deg')));m=j['animations'][-1];z=len(combined['samplers']);combined['samplers']+=m['samplers'];combined['channels']+=[dict(c,sampler=c['sampler']+z) for c in m['channels']]
 for i,c in enumerate(k['animations']):
  source=j['animations'][i] if i<34 else combined;ts=np.linspace(0,2,9 if i<31 else 81);row={'name':c['name'],'samples':len(ts),'maxVertexDelta':0.,'maxNormalVectorDelta':0.,'zeroAreaTriangles':0}
  for pa,pb in zip(poses(a,source,ts),poses(b,c,ts)):
   for v,(x,y) in enumerate(zip(pa,pb)):
    row['maxVertexDelta']=max(row['maxVertexDelta'],float(np.linalg.norm(x[0]-y[0],axis=1).max()));row['maxNormalVectorDelta']=max(row['maxNormalVectorDelta'],float(np.linalg.norm(x[1]-y[1],axis=1).max()));f=b[-1][v][2];q=y[0];area=np.linalg.norm(np.cross(q[f[:,1]]-q[f[:,0]],q[f[:,2]]-q[f[:,0]]),axis=1);row['zeroAreaTriangles']+=int((area==0).sum())
  (old if i<31 else mouth).append(row)
  assert row['zeroAreaTriangles']==0 and row['maxVertexDelta']<(2e-7 if i<31 else .001),row
 out={'sourceHash':SRC,'assetHash':sha(dst.read_bytes()),'oldClips':old,'newClips':mouth,'oldMaxVertexDelta':max(r['maxVertexDelta'] for r in old),'mouthMaxVertexDelta':max(r['maxVertexDelta'] for r in mouth),'mouthMaxNormalVectorDelta':max(r['maxNormalVectorDelta'] for r in mouth)};report.write_text(json.dumps(out,indent=2));print(json.dumps({k:v for k,v in out.items() if k!='oldClips'},indent=2))
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
