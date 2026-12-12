"""Serialized V5.4 body-skin/morph regression; lid geometry and channels unchanged."""
import sys,json
from pathlib import Path
import numpy as np
from prepare_gaze_v54 import SOURCE,sha
from verify_jaw_v52 import load,poses
from prepare_body_v3 import edges
DEST='638f8c4477f7895ef1fb7f19548c3c71fc00b4e7193ed54db5fe4c7caa79d250'
def body_clip(c):return dict(c,channels=[x for x in c['channels'] if x['target']['path']!='weights' or x['target']['node']==0])
def run(src,dst):
 assert sha(src.read_bytes())==SOURCE and sha(dst.read_bytes())==DEST
 a,b=load(src),load(dst);j,k=a[0],b[0];assert k['animations'][:40]==j['animations'] and j['meshes'][1:]==k['meshes'][1:] and j['materials']==k['materials'];assert b[1][:len(a[1])]==a[1]
 old=[];new=[];p=b[-1][0][0];f=b[-1][0][2];s,e=edges(f).T;L=np.linalg.norm(p[s]-p[e],axis=1);valid=L>1e-10;s,e,L=s[valid],e[valid],L[valid]
 for i,c in enumerate(k['animations']):
  ts=np.linspace(0,2,9 if i<40 else 33);row={'name':c['name'],'samples':len(ts),'maxVertexDelta':0.,'zeroArea':0,'maxEdgesOver20':0,'maxRatio':1.,'minRatio':1.}
  if i<40:
   for pa,pb in zip(poses(a,body_clip(j['animations'][i]),ts),poses(b,body_clip(c),ts)):
    for x,y in zip(pa,pb):row['maxVertexDelta']=max(row['maxVertexDelta'],float(np.linalg.norm(x[0]-y[0],axis=1).max()))
   assert row['maxVertexDelta']<2e-7;old.append(row)
  else:
   for pose in poses(b,body_clip(c),ts):
    q=pose[0][0];ratio=np.linalg.norm(q[s]-q[e],axis=1)/L;row['maxEdgesOver20']=max(row['maxEdgesOver20'],int((abs(ratio-1)>.2).sum()));row['maxRatio']=max(row['maxRatio'],float(ratio.max()));row['minRatio']=min(row['minRatio'],float(ratio.min()));row['maxVertexDelta']=max(row['maxVertexDelta'],float(np.linalg.norm(q-p,axis=1).max()));
    for z,pr in zip(pose,b[-1]):
     v=z[0];f0=pr[2];ar=np.linalg.norm(np.cross(v[f0[:,1]]-v[f0[:,0]],v[f0[:,2]]-v[f0[:,0]]),axis=1);row['zeroArea']+=int((ar==0).sum())
   assert row['zeroArea']==0;new.append(row)
 return {'sourceHash':SOURCE,'assetHash':DEST,'oldBodyClips':old,'oldMaxVertexDelta':max(r['maxVertexDelta'] for r in old),'newBodyClips':new,'limitations':'Eye lid mesh/animation data unchanged, not a combined occlusion test or actual renderer verification.'}
if __name__=='__main__':print(json.dumps(run(*map(Path,sys.argv[1:])),indent=2))
