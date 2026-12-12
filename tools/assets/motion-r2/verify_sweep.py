"""Verify serialized candidate, not the procedural preview; no continuous-collision/PBR claim."""
from model import *
from scipy.spatial import cKDTree
import sys
old=Model(sys.argv[1]);m=Model(sys.argv[2]);out=Path(sys.argv[3]);j=m.j
assert m.b[:len(old.b)]==old.b and j['images']==old.j['images'] and j['materials']==old.j['materials']
for a,b in zip(old.j['animations'],j['animations']):
 assert a['name']==b['name'] and a['channels']==b['channels'][:len(a['channels'])] and a['samplers']==b['samplers'][:len(a['samplers'])]
assert m.j['skins'][0]['joints'][:31]==old.j['skins'][0]['joints'] and np.array_equal(m.ib[:31],old.ib)
rest=m.pose()[0];names=[m.nodes[x[0]]['name'] for x in m.parts];names0=[old.nodes[x[0]]['name'] for x in old.parts];sweep=[i for i,n in enumerate(names) if n.endswith('_continuous_arm')];assert len(sweep)==2
edge=[];stats={}
for k in sweep:
 p,f,_=rest[k];e,count=np.unique(np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1),axis=0,return_counts=True);assert np.all(count==2);L=np.linalg.norm(p[e[:,1]]-p[e[:,0]],axis=1);edge.append((e,L))
for k in sweep:stats[names[k]]={'minRatio':1.,'maxRatio':1.,'zeroArea':0,'minDoubleArea':1.}
maxdelta=0;legacy=0;count=0;holdgap=[];combined=0;face_delta=0
# Verify all old tracks on unchanged body/face meshes, and sample the new closed arm geometry.
for i,a in enumerate(j['animations']):
 dur=max(float(t[-1]) for _,_,t,_ in m.tracks[i]);ts=np.linspace(0,dur,3 if i<101 else 17)
 for t in ts:
  r=m.pose(m.anim(i,t))[0];count+=1
  if i<101:
   x=old.pose(old.anim(i,t))[0]
   for k,n in enumerate(names):
    if n.endswith('_continuous_arm'):continue
    idx=[k0 for k0,n0 in enumerate(names0) if n0==n][names[:k].count(n)];maxdelta=max(maxdelta,float(abs(r[k][0]-x[idx][0]).max()))
   legacy+=1
  for k,(e,L) in zip(sweep,edge):
   p,f,_=r[k];rr=np.linalg.norm(p[e[:,1]]-p[e[:,0]],axis=1)/L;ar=np.linalg.norm(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),axis=1);z=stats[names[k]];z['minRatio']=min(z['minRatio'],float(rr.min()));z['maxRatio']=max(z['maxRatio'],float(rr.max()));z['zeroArea']+=int((ar<=1e-12).sum());z['minDoubleArea']=min(z['minDoubleArea'],float(ar.min()));assert np.isfinite(p).all()
  if a['name']=='R5 hold' and .35<=t/dur<=.65:
   pa,pb=[r[k][0] for k,n in enumerate(names) if n.endswith('_palm')];holdgap.append(float(cKDTree(pa).query(pb)[0].min()))
 if i in [101,104,107]:
  base=m.anim(i,dur*.5);r=m.pose(base)[0];sole=m.parts[0][1][:,1]<-.85
  for fi in range(45,56):
   fd=max(float(t[-1]) for _,_,t,_ in m.tracks[fi]);face={k:v for k,v in m.anim(fi,fd*.45).items() if '_sweep_' not in m.nodes[k[0]]['name']};x=m.pose(base|face)[0];face_delta=max(face_delta,float(abs(x[0][0][sole]-r[0][0][sole]).max()));combined+=1
assert maxdelta==0 and face_delta==0
report={'assetSHA':sha(m.raw),'samples':count,'legacySamples':legacy,'legacyUnchangedMeshMaxDelta':maxdelta,'combinedFaceSamples':combined,'faceOverlaySoleDelta':face_delta,'holdPalmMinVertexGap':min(holdgap),'holdPalmMaxVertexGap':max(holdgap),'armStats':stats,'limitations':'CPU sampled position checks, not PBR, exact surface-contact or continuous collision proof; sweep joints baked only'};out.write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
