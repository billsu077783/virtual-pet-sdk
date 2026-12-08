from model import *
import sys
from scipy.spatial import cKDTree
m=Model(sys.argv[1]);names=[m.nodes[p[0]]['name'] for p in m.parts];pairs=[i for i,n in enumerate(names) if n.endswith('_palm')];assert len(pairs)==2
stats={'newSamples':0,'newFullMeshZeroArea':0,'minDoubleArea':1.,'faceCombined':0,'faceCombinedZeroArea':0,'faceCombinedSoleDelta':0.,'waveRaisePalmFacingMinDot':1.,'holdMinVertexGap':1.}
sole=m.parts[0][1][:,1]<-.85
for i,a in enumerate(m.j['animations']):
 if not a['name'].startswith('R6 '):continue
 d=max(float(t[-1]) for _,_,t,_ in m.tracks[i]);mode=a['name'][3:]
 for t in np.linspace(0,d,17):
  ps,mat=m.pose(m.anim(i,t));stats['newSamples']+=1
  for p,f,c in ps:
   area=np.linalg.norm(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),axis=1);stats['minDoubleArea']=min(stats['minDoubleArea'],float(area.min()));stats['newFullMeshZeroArea']+=int((area<=1e-12).sum());assert np.isfinite(p).all()
  if .35<=t/d<=.65 and mode.startswith(('wave','raise')):
   for sign,side in [(1,'posX'),(-1,'negX')]:
    if mode.endswith('-pos') and sign<0 or mode.endswith('-neg') and sign>0:continue
    norm=np.array([-sign*.48,0,.88]);norm/=np.linalg.norm(norm);norm=mat[m.names[side+'_wrist']][:3,:3]@norm;stats['waveRaisePalmFacingMinDot']=min(stats['waveRaisePalmFacingMinDot'],float(norm[2]))
  if mode=='hold' and .35<=t/d<=.65:stats['holdMinVertexGap']=min(stats['holdMinVertexGap'],float(cKDTree(ps[pairs[0]][0]).query(ps[pairs[1]][0])[0].min()))
 base=m.anim(i,d*.5);ps=m.pose(base)[0]
 for fi in range(45,56):
  fd=max(float(t[-1]) for _,_,t,_ in m.tracks[fi]);face={k:v for k,v in m.anim(fi,fd*.45).items() if '_sweep_' not in m.nodes[k[0]]['name']};p=m.pose(base|face)[0];stats['faceCombined']+=1;stats['faceCombinedSoleDelta']=max(stats['faceCombinedSoleDelta'],float(abs(ps[0][0][sole]-p[0][0][sole]).max()))
  for v,f,c in p:
   area=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1);stats['faceCombinedZeroArea']+=int((area<=1e-12).sum());assert np.isfinite(v).all()
assert stats['newFullMeshZeroArea']==0 and stats['faceCombinedZeroArea']==0 and stats['faceCombinedSoleDelta']==0
Path(sys.argv[2]).write_text(json.dumps(stats,indent=2));print(json.dumps(stats,indent=2))
