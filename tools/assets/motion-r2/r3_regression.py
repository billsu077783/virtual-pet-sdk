from model import *
import sys
old=Model(sys.argv[1]);new=Model(sys.argv[2]);data=json.load(open(sys.argv[3]));j,b=old.j,old.b;k,c=new.j,new.b
assert len(j['animations'])==76 and k['animations'][:76]==j['animations'] and k['materials']==j['materials'] and k['images']==j['images'] and k['meshes'][1:]==j['meshes'][1:] and c[:len(b)]==b
pr=j['meshes'][0]['primitives'][0];np_=k['meshes'][0]['primitives'][0];assert all(pr['attributes'][x]==np_['attributes'][x] for x in ['POSITION','NORMAL','TEXCOORD_0']) and pr['indices']==np_['indices'] and pr['targets']==np_['targets'];assert all(x['targets']==y['targets'] for x,y in zip(j['meshes'][0]['primitives'],k['meshes'][0]['primitives']));p=old.parts[0][1];oi,ow=old.parts[0][4:6];ni,nw=new.parts[0][4:6];changed=np.any(oi!=ni,1)|np.any(ow!=nw,1);maxAll=0.;maxOutside=0.;count=0
for i,a in enumerate(old.tracks):
 dur=max(t[-1] for _,_,t,_ in a)
 for t in np.linspace(0,dur,5):
  x=old.pose(old.anim(i,t))[0];y=new.pose(new.anim(i,t))[0];d=abs(x[0][0]-y[0][0]);maxAll=max(maxAll,float(d.max()));maxOutside=max(maxOutside,float(d[~changed].max()),max(float(abs(v[0]-z[0]).max()) for v,z in zip(x[1:],y[1:])));count+=1
assert maxAll<2e-7 and maxOutside==0
# Serialized added clips preserve numerical values.
maxKey=0.;components=0;assert len(new.tracks)==76+len(data['clips'])
for i,cl in enumerate(data['clips'],76):
 for n,key,ts,vs in new.tracks[i]:
  name=new.nodes[n]['name'];v=np.array([r['rotations'][name] if key=='rotation' else r['translation'] for r in cl['frames']]);assert len(v)==len(vs);assert np.isfinite(v).all();components+=v.size;maxKey=max(maxKey,float(abs(v-vs).max()));
assert maxKey<2e-7
# All 5 jump modes and all 11 facial expression/nose actions; independent head/face tracks.
sole=np.sum(nw*np.isin(ni,[9,14]),1)>.999999;delta=0.;zero=0;combo=0
for cl in data['clips'][:5]:
 for i in range(45,56):
  dur=max(t[-1] for _,_,t,_ in new.tracks[i]);
  for t in [.28,.50,.75]:
   r=min(cl['frames'],key=lambda q:abs(q['t']-t));body=new.frame(r);face=new.anim(i,t*dur);a=new.pose(body)[0];b=new.pose(body|face)[0];delta=max(delta,float(abs(a[0][0][sole]-b[0][0][sole]).max()));combo+=1
   for v,f,_ in b:
    ar=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1);zero+=int((ar<=1e-12).sum());assert np.isfinite(v).all()
assert delta==0 and zero==0
report={'originalClips':76,'legacySamples':count,'changedWeightVertices':int(changed.sum()),'originalPoseMaxDelta':maxAll,'outsidePawMaxDelta':maxOutside,'bakedComponents':components,'bakedMaxDelta':maxKey,'combinedJumpFaceSamples':combo,'combinedSoleDelta':delta,'combinedZeroArea':zero};Path(sys.argv[4]).write_text(json.dumps(report,indent=2));print(report)
