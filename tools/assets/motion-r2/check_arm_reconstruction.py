"""Sample real baked geometry; no collision/PBR claim."""
from model import *
from scipy.spatial import cKDTree
import sys
old=Model(sys.argv[1]);new=Model(sys.argv[2]);data=json.load(open(sys.argv[3]));out=Path(sys.argv[4]);assert new.j['animations']==old.j['animations'];assert new.j['images']==old.j['images'];assert new.j['meshes'][1:len(old.j['meshes'])]==old.j['meshes'][1:]
p,f,c=new.pose()[0][0];oi,ow=old.parts[0][4:6];ni,nw=new.parts[0][4:6];changed=np.any(oi!=ni,1)|np.any(ow!=nw,1);unchanged=~changed;used=np.unique(f);sole=(p[:,1]<-.85)&unchanged;face=(p[:,1]>-.13)&unchanged;assert sole.any() and face.any();origpos=old.parts[0][1];assert np.array_equal(origpos,new.parts[0][1]);assert not np.any(changed&(origpos[:,1]<-.575));assert not np.any(changed&(origpos[:,1]>-.205));
rest=new.pose()[0];edges=[];parts=[];seams=[]
for idx,((p,f,c),part) in enumerate(zip(rest,new.parts)):
 e=np.unique(np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1),axis=0);l=np.linalg.norm(p[e[:,0]]-p[e[:,1]],axis=1);mask=l>1e-6;name=new.nodes[part[0]]['name'];edges.append((e[mask],l[mask]));parts.append({'name':name,'minRatio':1.,'maxRatio':1.,'zero':0,'minDoubleArea':float('inf')});
 if '_torso_repair' in name:
  counts=np.unique(np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1),axis=0,return_counts=True);bd=np.unique(counts[0][counts[1]==1]);q=part[1][bd];d,ix=cKDTree(new.parts[0][1][used]).query(q);assert d.max()==0;seams.append((idx,bd,used[ix]));
maxOutside=0.;maxSole=0.;maxFace=0.;maxSeam=0.;count=0;combined=0;minHoldGap=float('inf');
for i,cl in enumerate(data['clips']):
 for t in np.linspace(0,1,17):
  r=min(cl['frames'],key=lambda x:abs(x['t']-t));x=old.pose(old.frame(r))[0];y=new.pose(new.frame(r))[0];d=abs(x[0][0]-y[0][0]);maxOutside=max(maxOutside,float(d[unchanged].max()));maxSole=max(maxSole,float(d[sole].max()));maxFace=max(maxFace,float(d[face].max()));count+=1
  for k,bd,ib in seams:maxSeam=max(maxSeam,float(abs(y[k][0][bd]-y[0][0][ib]).max()))
  for idx,((p,f,c),(e,l)) in enumerate(zip(y,edges)):
   s=parts[idx];ar=np.linalg.norm(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),axis=1);z=int((ar<=1e-12).sum());s['zero']+=z;s['minDoubleArea']=min(s['minDoubleArea'],float(ar.min()));rr=np.linalg.norm(p[e[:,1]]-p[e[:,0]],axis=1)/l;s['minRatio']=min(s['minRatio'],float(rr.min()));s['maxRatio']=max(s['maxRatio'],float(rr.max()));assert np.isfinite(p).all()
  if cl['mode']=='hold' and .2<t<.8:
   a,b=[y[k][0] for k,s in enumerate(parts) if s['name'].endswith('_palm')];minHoldGap=min(minHoldGap,float(cKDTree(a).query(b)[0].min()))
  if cl['mode'] in ['jump','walk-jump','run-jump','raise-both','wave-pos','hold','grasp-pos'] and .4<t<.6:
   for i in range(45,56):
    dur=max(v[-1] for _,_,v,_ in new.tracks[i]);facepose=new.anim(i,dur*.45);a=new.pose(new.frame(r)|facepose)[0];assert np.max(abs(a[0][0][sole]-y[0][0][sole]))==0;combined+=1
# Legacy full set 101 clips sampled at start/mid/end. Existing face/lower data remain unmodified.
legacy=0
for i,a in enumerate(old.tracks):
 dur=max(v[-1] for _,_,v,_ in a)
 for t in [0,dur/2,dur]:
  x=old.pose(old.anim(i,t))[0];y=new.pose(new.anim(i,t))[0];d=abs(x[0][0]-y[0][0]);maxOutside=max(maxOutside,float(d[unchanged].max()));maxSole=max(maxSole,float(d[sole].max()));maxFace=max(maxFace,float(d[face].max()));legacy+=1
assert maxOutside==0 and maxSole==0 and maxFace==0
report={'samples':count,'legacySamples':legacy,'combinedFaceSamples':combined,'unchangedOriginalMaxDelta':maxOutside,'soleVertices':int(sole.sum()),'soleMaxDelta':maxSole,'faceVertices':int(face.sum()),'faceMaxDelta':maxFace,'bodyCapBoundaryMaxDelta':maxSeam,'holdMinPalmVertexDistance':minHoldGap,'parts':parts,'zeroArea':sum(a['zero'] for a in parts)};out.write_text(json.dumps(report,indent=2));print(json.dumps({k:v for k,v in report.items() if k!='parts'},indent=2));print('worst',sorted(parts,key=lambda v:v['maxRatio'],reverse=True)[:5])
