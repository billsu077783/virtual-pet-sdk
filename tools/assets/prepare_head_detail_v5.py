"""Add provisional ear/mane joints to frozen V4.2; no face geometry surgery."""
import hashlib,json,sys
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
from verify_body_v4 import load,sample
from prepare_body_v3 import pack,parse,accessor,edges
SOURCE='121952b88fa806ca9de5abc57f44d079208f4abe89254fdff2e0e5521d993a50'
def sha(b):return hashlib.sha256(b).hexdigest()
def gate(v,a,b):
 t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
def run(src,out):
 raw=src.read_bytes();assert sha(raw)==SOURCE
 j,b,p,f,nodes,w,parents,local,ibm=load(src);names=[j['nodes'][i]['name'] for i in nodes];head=names.index('head_probe');pivot=np.linalg.inv(ibm)[head,:3,3];x,y,z=p.T
 names2=['posX_ear','negX_ear','posX_mane','negX_mane','rear_mane'];piv=np.array([[.35,.36,.30],[-.35,.36,.30],[.39,.20,.20],[-.39,.20,.20],[0,.25,.02]])
 # Region masks selected from front, side and top textured vertex projections.
 ear=gate(abs(x),.35,.53)*gate(y,.27,.43)*(1-gate(y,.55,.60))*(1-gate(z,.32,.43))*gate(z,.035,.09)
 side=gate(abs(x),.39,.57)*gate(y,-.015,.11)*(1-gate(y,.25,.33))*(1-gate(z,.23,.38))*gate(z,-.06,.06)
 rear=(1-gate(abs(x),.18,.35))*gate(y,-.04,.09)*(1-gate(y,.48,.60))*(1-gate(z,-.10,.025))
 frac=np.stack([ear*(x>0),ear*(x<0),side*(x>0),side*(x<0),rear],axis=1);assert frac.sum(1).max()<=1+1e-10
 # Do not alter face/front shell or horns; only transfer mass from the old head.
 frac[(z>=.43)|(y>=.60)]=0
 mass=w[:,head,None]*frac;dense=np.column_stack([w,mass]);dense[:,head]-=mass.sum(1)
 active=mass.sum(1)>0;assert np.all((dense>1e-10).sum(1)<=4)
 prim=j['meshes'][0]['primitives'][0];attrs=prim['attributes'];ji=accessor(j,b,attrs['JOINTS_0'],'<u2',4).copy();ww=accessor(j,b,attrs['WEIGHTS_0'],'<f4',4).copy();idx=np.argsort(-dense[active],axis=1,kind='stable')[:,:4];v=np.take_along_axis(dense[active],idx,axis=1).astype('<f4');v[:,0]=1-v[:,1:].sum(1);ji[active]=idx;ww[active]=v
 actual=np.zeros_like(dense);np.put_along_axis(actual,ji,ww,axis=1);_,idx,inv=np.unique(p,axis=0,return_index=True,return_inverse=True);assert np.array_equal(actual,actual[idx][inv]) and ww.min()>=0
 agg=actual[:,:len(nodes)].copy();agg[:,head]+=actual[:,len(nodes):].sum(1);assert np.max(abs(agg-w))<2e-7
 jj=json.loads(json.dumps(j));binary=bytearray(b)
 def add(arr,typ,ct,target=None,bounds=False):
  binary.extend(b'\0'*(-len(binary)%4));o=len(binary);binary.extend(arr.tobytes());view={'buffer':0,'byteOffset':o,'byteLength':arr.nbytes}
  if target:view['target']=target
  vi=len(jj['bufferViews']);jj['bufferViews'].append(view);ac={'bufferView':vi,'componentType':ct,'count':len(arr),'type':typ}
  if bounds:ac.update(min=[float(arr.min())],max=[float(arr.max())])
  i=len(jj['accessors']);jj['accessors'].append(ac);return i
 a=jj['meshes'][0]['primitives'][0]['attributes'];a['JOINTS_0']=add(ji,'VEC4',5123,34962);a['WEIGHTS_0']=add(ww,'VEC4',5126,34962)
 ids=nodes.copy();headnode=ids[head]
 for name,pt in zip(names2,piv):
  k=len(jj['nodes']);ids.append(k);jj['nodes'].append({'name':name,'translation':(pt-pivot).tolist()});jj['nodes'][headnode].setdefault('children',[]).append(k)
 bind=np.repeat(np.eye(4)[None],len(piv),axis=0);bind[:,:3,3]=-piv;mat=np.concatenate([ibm,bind]).astype('<f4');jj['skins'][0].update(joints=ids,inverseBindMatrices=add(mat.transpose(0,2,1).copy(),'MAT4',5126))
 times=add(np.array([0,.5,1,1.5,2],dtype='<f4'),'SCALAR',5126,bounds=True)
 def clip(name,angles,old=None):
  c=json.loads(json.dumps(old)) if old else {'samplers':[],'channels':[]};c['name']=name
  for k,axis,deg in angles:
   q=Rotation.from_rotvec(np.array(axis)[None,:]*np.deg2rad(np.array([0,.65,1,.35,0])*deg)[:,None]).as_quat().astype('<f4');i=len(c['samplers']);c['samplers'].append({'input':times,'output':add(q,'VEC4',5126),'interpolation':'LINEAR'});c['channels'].append({'sampler':i,'target':{'node':ids[len(nodes)+k],'path':'rotation'}})
  jj['animations'].append(c)
 clip('Ear +X flick',[(0,[0,0,1],-12)])
 clip('Ear -X flick',[(1,[0,0,1],12)])
 clip('Both ears perk',[(0,[0,0,1],8),(1,[0,0,1],-8)])
 clip('Mane sway +',[(2,[0,1,0],8),(3,[0,1,0],8),(4,[0,1,0],10)])
 clip('Mane sway -',[(2,[0,1,0],-8),(3,[0,1,0],-8),(4,[0,1,0],-10)])
 old=next(c for c in j['animations'] if c['name']=='Yaw +60 deg');clip('Head +60 with ear mane follow',[(0,[0,0,1],-8),(1,[0,0,1],5),(2,[0,1,0],-8),(3,[0,1,0],-8),(4,[0,1,0],-10)],old)
 jj['buffers'][0]['byteLength']=len(binary);jj['asset']['generator']='Virtual Pet M1-02 / head detail probe V5';jj['extras']['headDetailV5']={'sourceHash':SOURCE,'status':'diagnostic_visual_pending','eye':'unchanged integrated shell'}
 result=pack(jj,bytes(binary));rj,rb=parse(result);assert rb[:len(b)]==b and rj['animations'][:len(j['animations'])]==j['animations'] and rj['materials']==j['materials'];out.mkdir(parents=True,exist_ok=True);dst=out/'jade-dragon-01-head-detail-v5.glb'
 with dst.open('xb') as file:file.write(result)
 # Serialized pose checks. Compare all old clips and new motions against same base pose.
 new=load(dst);s,e=edges(f).T;l=np.linalg.norm(p[s]-p[e],axis=1);valid=l>1e-10;s,e,l=s[valid],e[valid],l[valid]
 face=(z>=.43)|(y>=.60);report={'sourceHash':SOURCE,'assetHash':sha(result),'bytes':len(result),'joints':len(ids),'clips':len(jj['animations']),'affectedVertices':int(active.sum()),'newJointWeightedVertices':dict(zip(names2,(actual[:,len(nodes):]>0).sum(0).tolist())),'familyMassMaxError':float(abs(agg-w).max()),'protectedFaceHornVertices':int(face.sum()),'oldClips':[],'newClips':[]}
 for i,c in enumerate(rj['animations']):
  ts=np.linspace(0,2,9 if i<len(j['animations']) else 17);seq=sample(new,c,ts)
  if i<len(j['animations']):
   d=max(float(np.linalg.norm(q-r,axis=1).max()) for (q,_),(r,_) in zip(seq,sample((j,b,p,f,nodes,w,parents,local,ibm),j['animations'][i],ts)));assert d<2e-7;report['oldClips'].append({'name':c['name'],'maxVertexDelta':d})
  else:
   base=sample((j,b,p,f,nodes,w,parents,local,ibm),old,ts) if i==len(rj['animations'])-1 else ((p,None) for _ in ts)
   row={'name':c['name'],'maxEdgesOver20':0,'maxRatio':1.,'minRatio':1.,'zeroArea':0,'protectedMaxDelta':0.,'maxDelta':0.}
   for (q,_),(r,_) in zip(seq,base):
    rl=np.linalg.norm(r[s]-r[e],axis=1);rat=np.linalg.norm(q[s]-q[e],axis=1)/rl;ar=np.linalg.norm(np.cross(q[f[:,1]]-q[f[:,0]],q[f[:,2]]-q[f[:,0]]),axis=1);delta=np.linalg.norm(q-r,axis=1);row['maxEdgesOver20']=max(row['maxEdgesOver20'],int((abs(rat-1)>.2).sum()));row['maxRatio']=max(row['maxRatio'],float(rat.max()));row['minRatio']=min(row['minRatio'],float(rat.min()));row['zeroArea']+=int((ar==0).sum());row['protectedMaxDelta']=max(row['protectedMaxDelta'],float(delta[face].max()));row['maxDelta']=max(row['maxDelta'],float(delta.max()))
   report['newClips'].append(row)
 (out/'head-detail-v5-report.json').write_text(json.dumps(report,indent=2));print(json.dumps({k:v for k,v in report.items() if k!='oldClips'},indent=2));print('old max',max(r['maxVertexDelta'] for r in report['oldClips']))
if __name__=='__main__':run(Path(sys.argv[1]),Path(sys.argv[2]))
