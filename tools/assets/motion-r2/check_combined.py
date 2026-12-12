from model import *
import sys
src=Model(sys.argv[1]);model=Model(sys.argv[2]);data=json.loads(Path(sys.argv[3]).read_text());out=Path(sys.argv[4]);max_delta=0.;zero=0;minimum=1;count=0;weights=0;max_tracks=0.;face_delta=0.;rigid=0;ids=model.joints;part=model.parts[0];ji,w=part[4:6];leg=np.array([ids.index(model.names[s+'_ankle']) for s in ('posX','negX')]);sole=np.any((ji[:,:,None]==leg[None,None,:])&(w[:,:,None]>.999999),axis=(1,2));face_only=(part[1][:,1]>-.13)
for mode in ['shift','step','turn-neg','turn-pos','sequence-neg','sequence-pos','walk','route-neg','route-pos','run','walk-run']:
 clip=next(c for c in data['clips'] if c['mode']==mode)
 for i in range(45,56):
  dur=max(ts[-1] for _,_,ts,_ in model.tracks[i]);
  for t in [.23,.51,.77]:
   r=min(clip['frames'],key=lambda r:abs(r['t']-t));body=model.frame(r);face=model.anim(i,t*dur);# body owns no head, face head-pitch may be composed safely
   a=model.pose(body)[0];b=model.pose(body|face)[0];max_delta=max(max_delta,float(abs(a[0][0][sole]-b[0][0][sole]).max()));count+=1
   for v,f,_ in b:
    ar=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1);zero+=int((ar<=1e-12).sum());minimum=min(minimum,float(ar.min()));assert np.isfinite(v).all()
# Serialized new clip keys versus runtime values, including all rotations, pelvis translation.
for i,c in enumerate(data['clips'],56):
 for node,key,ts,vs in model.tracks[i]:
  n=model.nodes[node]['name'];r=np.array([f['rotations'][n] if key=='rotation' else f['translation'] for f in c['frames']]);assert len(r)==len(vs);max_tracks=max(max_tracks,float(abs(r-vs).max()));weights+=r.size
# Original facial tracks/geometry unaffected by added wrists at neutral and old face-only animation poses.
for i in range(45,56):
 dur=max(ts[-1] for _,_,ts,_ in model.tracks[i]);
 for t in np.linspace(0,dur,9):
  a=src.pose(src.anim(i,t))[0];b=model.pose(model.anim(i,t))[0];face_delta=max(face_delta,float(abs(a[0][0][face_only]-b[0][0][face_only]).max()),max(float(abs(x[0]-y[0]).max()) for x,y in zip(a[1:],b[1:])))
assert max_delta<1e-12 and zero==0 and max_tracks<2e-7 and face_delta==0
r={'combinedSamples':count,'soleVertices':int(sole.sum()),'faceOverlaySoleDelta':max_delta,'zeroArea':zero,'minimumDoubleArea':minimum,'bakedComponents':weights,'bakedMaxComponentDelta':max_tracks,'faceOnlySamples':99,'originalFaceMaxDelta':face_delta};out.write_text(json.dumps(r,indent=2));print(r)
