"""Serialized eyelid checks; only new overlay primitive geometry and channel structure."""
import sys,json
from pathlib import Path
import numpy as np
from prepare_lids_v53 import SOURCE,sha,parse,get
DEST='ecc1d866845a2aa37adc2c67ce2a55e4de7267a2c7a67cdd2b63330b4cd5283c'
def verify(src,dst):
 raw=src.read_bytes();new=dst.read_bytes();assert sha(raw)==SOURCE and sha(new)==DEST
 j,b=parse(raw);k,v=parse(new);assert v[:len(b)]==b and k['meshes'][0]==j['meshes'][0] and k['animations'][:35]==j['animations'] and k['skins']==j['skins'];assert k['materials'][:len(j['materials'])]==j['materials'] and k['images']==j['images']
 h=next(i for i,n in enumerate(j['nodes']) if n['name']=='head_probe');nodes=list(range(len(j['nodes']),len(k['nodes'])));assert len(nodes)==2
 for i,n in enumerate(j['nodes']):
  expected=dict(n)
  if i==h:expected['children']=n['children']+nodes
  assert k['nodes'][i]==expected
 result={'sourceHash':SOURCE,'assetHash':DEST,'originalMeshAnd35ClipsIdentical':True,'newClips':[]}
 for c in k['animations'][35:]:
  row={'name':c['name'],'samplesPerChannel':81,'zeroArea':0,'minimumDoubleArea':float('inf'),'channels':0}
  for ch in c['channels']:
   if ch['target']['node'] not in nodes:continue
   assert ch['target']['path']=='weights';sm=c['samplers'][ch['sampler']];t=get(k,v,sm['input']).ravel();w=get(k,v,sm['output']).reshape(len(t),4);assert np.all(np.diff(t)>0) and w.min()>=0 and w.sum(1).max()<=1+1e-6 and not w[[0,-1]].any();row['channels']+=1
   for pr in k['meshes'][k['nodes'][ch['target']['node']]['mesh']]['primitives']:
    p=get(k,v,pr['attributes']['POSITION']).astype(float);f=get(k,v,pr['indices']).reshape(-1,3);d=np.array([get(k,v,x['POSITION']) for x in pr['targets']]).astype(float)
    for weights in np.stack([np.interp(np.linspace(0,2,81),t,x) for x in w.T],axis=1):
     q=p+np.einsum('k,knc->nc',weights,d);area=np.linalg.norm(np.cross(q[f[:,1]]-q[f[:,0]],q[f[:,2]]-q[f[:,0]]),axis=1);row['zeroArea']+=int((area==0).sum());row['minimumDoubleArea']=min(row['minimumDoubleArea'],float(area.min()))
  assert row['channels'] in (1,2) and row['zeroArea']==0;result['newClips'].append(row)
 return result
if __name__=='__main__':print(json.dumps(verify(*map(Path,sys.argv[1:])),indent=2))
