"""Private real-asset binding/skin regression for solver/face adapter sampled frames."""
import sys,json,hashlib
from pathlib import Path
import numpy as np
from prepare_eye_structure_v55 import parse,get
from verify_face_v60 import load

def run(old_path,new_path,frames_path,out):
 a,ab=parse(old_path.read_bytes());j,b=parse(new_path.read_bytes());assert hashlib.sha256(old_path.read_bytes()).hexdigest()=='121952b88fa806ca9de5abc57f44d079208f4abe89254fdff2e0e5521d993a50';assert hashlib.sha256(new_path.read_bytes()).hexdigest()=='59b3051161bc2addb86adab746d200d5f965d519c72735c8cb7a2f1291f84f27'
 ids=a['skins'][0]['joints'];assert j['skins'][0]['joints'][:len(ids)]==ids
 parent=lambda k:{i:n for n,x in enumerate(k['nodes']) for i in x.get('children',[])}
 pa,pb=parent(a),parent(j)
 for i in ids:
  assert pa.get(i)==pb.get(i)
  for key in ['translation','rotation','scale','matrix']:assert a['nodes'][i].get(key)==j['nodes'][i].get(key)
 old_ib=get(a,ab,a['skins'][0]['inverseBindMatrices']);new_ib=get(j,b,j['skins'][0]['inverseBindMatrices']);assert np.array_equal(old_ib,new_ib[:len(ids)])
 ap=a['meshes'][0]['primitives'][0]['attributes'];jp=j['meshes'][0]['primitives'][0]['attributes'];x=get(a,ab,ap['POSITION']);y=get(j,b,jp['POSITION']);n=len(x);assert np.array_equal(x,y[:n]);assert np.array_equal(get(a,ab,ap['NORMAL']),get(j,b,jp['NORMAL'])[:n]);
 def dense(k,bb,attrs,joints):
  w=get(k,bb,attrs['WEIGHTS_0']);ix=get(k,bb,attrs['JOINTS_0']);d=np.zeros((len(w),joints));np.add.at(d,(np.arange(len(w))[:,None],ix),w);return d
 wa=dense(a,ab,ap,len(ids));wb=dense(j,b,jp,len(j['skins'][0]['joints']));head=ids.index(5);nonhead=np.arange(len(ids))!=head;assert np.array_equal(wa[:,nonhead],wb[:n,:len(ids)][:,nonhead]);assert np.max(abs(wa[:,head]-wb[:n,head]-wb[:n,len(ids):].sum(1)))<1e-7
 sole=x[:,1]<-.85;assert sole.any();assert not wb[:n,len(ids):][sole].any();
 _,_,_,pose_old=load(old_path);_,_,_,pose_new=load(new_path);r=json.loads(frames_path.read_text());body_max=0.;sole_max=0.;face_sole_max=0.;zero=0;minimum=float('inf');body_outside_head=0.;pure_body=(wa[:,head]==0)&(wb[:n,len(ids):].sum(1)==0)
 for row in r['frames']:
  base={(i,k):np.array(v) for i,k,v in row['baseline']};comb={(i,k):np.array(v) for i,k,v in row['combined']};old_pose=pose_old({(i,k):v for (i,k),v in base.items() if i in ids and k in ('rotation','translation')})[0][0];new_base=pose_new(base);new_comb=pose_new(comb);v=new_base[0][0][:n];p=new_comb[0][0][:n];body_max=max(body_max,float(abs(v-old_pose).max()));sole_max=max(sole_max,float(abs(v[sole]-old_pose[sole]).max()));face_sole_max=max(face_sole_max,float(abs(v[sole]-p[sole]).max()));body_outside_head=max(body_outside_head,float(abs(v[pure_body]-p[pure_body]).max()));
  for p,f,*_ in new_comb:
   ar=np.linalg.norm(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]),axis=1);assert np.isfinite(p).all();zero+=int((ar<=1e-12).sum());minimum=min(minimum,float(ar.min()))
 assert body_max<2e-7 and sole_max==0 and face_sole_max==0 and body_outside_head<1e-12 and zero==0
 report={**r['report'],'originalJointCount':len(ids),'originalVertexCount':n,'originalInverseBindMaxDelta':0,'nonHeadWeightMaxDelta':0,'headFamilyWeightMaxDelta':float(np.max(abs(wa[:,head]-wb[:n,head]-wb[:n,len(ids):].sum(1)))),'soleVertexCount':int(sole.sum()),'pureBodyVertexCount':int(pure_body.sum()),'bodySkinMaxComponentDelta':body_max,'soleV42ToV62MaxDelta':sole_max,'faceOverlaySoleMaxDelta':face_sole_max,'faceOverlayPureBodyMaxDelta':body_outside_head,'zeroArea':zero,'minimumDoubleArea':minimum,'limits':'CPU morph+LBS samples, not actual GLTFLoader/PBR or continuous collision proof'};out.write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
