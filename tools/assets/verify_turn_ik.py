import sys,json,hashlib
from pathlib import Path
from verify_body_v4 import load
from prepare_body_v3 import edges
import numpy as np
from scipy.spatial.transform import Rotation
src=Path(sys.argv[1]); h=hashlib.sha256(src.read_bytes()).hexdigest();assert h in ['c7766915c3bc41d0719ff7f58dec375965d6e7b780e3565ce002ac9a949f4081','121952b88fa806ca9de5abc57f44d079208f4abe89254fdff2e0e5521d993a50'];samples=json.load(open(sys.argv[2]))['modes'];assert len(samples)>0 and all(len(d['samples'])==len(samples[0]['samples']) for d in samples)
j,b,p,f,nodes,w,parents,local,ibm=load(src);names=[j['nodes'][i]['name'] for i in nodes];chains=[[names.index(s+'_'+k) for k in ['hip','knee','ankle']] for s in ['posX','negX']];tails=[names.index('tail_'+s) for s in ['base','mid','bend','tip']];sole=[(w[:,a]>.999999)&(p[:,1]<-.88) for _,_,a in chains];piv=np.linalg.inv(ibm)[:,:3,3];s,e=edges(f).T;l=np.linalg.norm(p[s]-p[e],axis=1);ok=l>1e-10;s,e,l=s[ok],e[ok],l[ok];out={'sourceHash':h,'samplesPerDirection':len(samples[0]['samples']),'edges':len(s),'soleCounts':[int(x.sum()) for x in sole],'modes':[]}
for d in samples:
 row=dict(direction=d['dir'],maxEdgesOver20=0,maxRatio=1.,minRatio=1.,maxTargetError=0.,maxPlantedSoleError=0.,maxActualStanceDrift=0.,zeroArea=0,clamps=0,minimumY=1.,maxFootYawError=0.);prev=None
 if 'mode' in d:row.update(mode=d['mode'],samples=len(d['samples']))
 for pose in d['samples']:
  R=np.repeat(np.eye(3)[None],len(nodes),axis=0); tr=local.copy();R[0]=Rotation.from_rotvec([0,pose['yaw'],0]).as_matrix();tr[0]+=pose['offset']
  for i,(hh,k,a) in enumerate(chains):
   x=pose['solutions'][i];hq=Rotation.from_quat(x['hipRotation']).as_matrix();kq=Rotation.from_quat(x['kneeRotation']).as_matrix();R[hh]=hq;R[k]=hq.T@kq;R[a]=kq.T@Rotation.from_rotvec([0,pose['footYaw'][i]-pose['yaw'],0]).as_matrix();row['clamps']+=int(x['clamped'])
  for k,y in zip(tails,pose['tailYaw']):R[k]=Rotation.from_rotvec([0,y,0]).as_matrix()
  mats=[]
  for k,par in enumerate(parents):
   m=np.eye(4);m[:3,:3]=R[k];m[:3,3]=tr[k];mats.append(m if par<0 else mats[par]@m)
  m=np.array(mats);skin=m@ibm;q=sum(w[:,k,None]*(p@skin[k,:3,:3].T+skin[k,:3,3]) for k in range(len(nodes)));ratio=np.linalg.norm(q[s]-q[e],axis=1)/l;area=np.linalg.norm(np.cross(q[f[:,1]]-q[f[:,0]],q[f[:,2]]-q[f[:,0]]),axis=1)
  row['maxEdgesOver20']=max(row['maxEdgesOver20'],int((abs(ratio-1)>.2).sum()));row['maxRatio']=max(row['maxRatio'],float(ratio.max()));row['minRatio']=min(row['minRatio'],float(ratio.min()));row['zeroArea']+=int((area==0).sum());row['minimumY']=min(row['minimumY'],float(q[:,1].min()))
  for i,(_,_,a) in enumerate(chains):
   target=np.array(pose['targets'][i]);rot=Rotation.from_rotvec([0,pose['footYaw'][i],0]).as_matrix();row['maxTargetError']=max(row['maxTargetError'],float(np.linalg.norm(m[a,:3,3]-target)));row['maxFootYawError']=max(row['maxFootYawError'],float(np.max(abs(m[a,:3,:3]-rot))))
   if pose['support'][i]:
    expected=(p[sole[i]]-piv[a])@rot.T+target;row['maxPlantedSoleError']=max(row['maxPlantedSoleError'],float(np.linalg.norm(q[sole[i]]-expected,axis=1).max()))
    if prev is not None and prev[0][i]:row['maxActualStanceDrift']=max(row['maxActualStanceDrift'],float(np.linalg.norm(q[sole[i]]-prev[1][sole[i]],axis=1).max()))
  prev=(pose['support'],q)
 out['modes'].append(row)
print(json.dumps(out,indent=2))
