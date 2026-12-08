"""Offline continuous-arm diagnostic, exact R4 input. Keep old body/face tracks; add sweep joints and revised upper clips."""
from sweep_r6 import *
import copy,sys
from scipy.spatial.transform import Rotation, Slerp
SRC='15d2200677579c8fcd5131bde2c8eb46167c85c2efa55382dac0cf915814e26d'
REVISED=set(['arm-pos','arm-neg','elbow','wrist','wave-pos','wave-neg','wave-both','reach','hold','raise-pos','raise-neg','raise-both','grasp-pos','grasp-neg','rake-pos','rake-neg','chop-pos','chop-neg','strike-pos','strike-neg'])
SIDES=['posX','negX']; REMOVE=['upper','forearm','elbow_joint','wrist_joint']
def normals(p,f):
 n=np.zeros_like(p);a=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
 for i in range(3):np.add.at(n,f[:,i],a)
 return unit(n)
def fast_fk(m,over):
 mats={}
 def calc(i):
  if i in mats:return mats[i]
  q=over.get((i,'rotation'),m.baserot[i]);p=over.get((i,'translation'),m.basepos[i]);M=np.eye(4);M[:3,:3]=Rotation.from_quat(q).as_matrix();M[:3,3]=p
  if i in m.parent:M=calc(m.parent[i])@M
  mats[i]=M;return M
 for n in ['chest_probe']+[s+'_'+n for s in SIDES for n in ['shoulder','elbow','wrist']]:calc(m.names[n])
 return mats
def shoulder_over(m,r,mode):
 over=m.frame(r)
 if mode=='hold':
  t=r['t'];sm=lambda z:np.clip(z,0,1)**2*(3-2*np.clip(z,0,1));env=sm(t/.23)*sm((1-t)/.23)
  for s,sign in [('posX',1),('negX',-1)]:
   i=m.names[s+'_shoulder'];over[i,'translation']=m.basepos[i]+np.array([-sign*.03,0,.09])*env
 return over
def run(src,poses,out):
 m=Model(src);assert sha(m.raw)==SRC;j=copy.deepcopy(m.j);b=bytearray(m.b);skin=j['skins'][0];rest=fast_fk(m,{});ch=m.names['chest_probe'];ci=np.linalg.inv(rest[ch]);joints=[];ibs=[];rs={};before=len(j['animations']);scene=j['scenes'][j.get('scene',0)]['nodes'];data=json.loads(poses.read_text());newclips=[c for c in data['clips'] if c['mode'] in REVISED];ntracks=0
 for side in SIDES:
  C,F,R=sweep(m,rest,side);rs[side]=(C,F,R);P,faces=mesh(C,F,R);parts=[part for part in m.parts if m.nodes[part[0]]['name'] in [side+'_'+n for n in REMOVE]];op=np.concatenate([p[1] for p in parts]);oc=np.concatenate([p[6] for p in parts]);dist,ix=cKDTree(op).query(P,k=5);ww=1/np.maximum(dist,.005)**2;col=(oc[ix]*ww[:,:,None]).sum(1)/ww.sum(1)[:,None];newnodes=[];jointindices=[]
  for k,(pos,frame) in enumerate(zip(C,F)):
   M=np.eye(4);M[:3,:3]=frame;M[:3,3]=pos;local=ci@M;ni=len(j['nodes']);j['nodes'].append({'name':f'{side}_sweep_{k:02d}','translation':local[:3,3].tolist(),'rotation':Rotation.from_matrix(local[:3,:3]).as_quat().tolist()});j['nodes'][ch].setdefault('children',[]).append(ni);jointindices.append(len(skin['joints']));skin['joints'].append(ni);newnodes.append(ni);ibs.append(np.linalg.inv(M).T.reshape(-1))
  joints.append(newnodes);J=np.zeros((len(P),4),np.uint16);W=np.zeros((len(P),4),np.float32);J[:,0]=np.repeat(jointindices,len(ANG));W[:,0]=1
  attrs={'POSITION':add(j,b,P,'VEC3',5126,34962,True),'NORMAL':add(j,b,normals(P,faces),'VEC3',5126,34962),'COLOR_0':add(j,b,np.clip(col/255,0,1)**2.2,'VEC3',5126,34962),'JOINTS_0':add(j,b,J,'VEC4',5123,34962),'WEIGHTS_0':add(j,b,W,'VEC4',5126,34962)};node=m.names[side+'_upper'];idx=j['nodes'][node]['mesh'];mat=j['meshes'][idx]['primitives'][0]['material'];j['meshes'][idx]={'name':side+'_continuous_arm','primitives':[{'attributes':attrs,'indices':add(j,b,faces.ravel(),'SCALAR',5125,34963),'material':mat,'mode':4}]};j['nodes'][node]['name']=side+'_continuous_arm'
  for name in REMOVE[1:]:
   n=m.names[side+'_'+name];j['nodes'][n].pop('mesh');j['nodes'][n].pop('skin');scene.remove(n)
 skin['inverseBindMatrices']=add(j,b,np.r_[get(m.j,m.b,m.j['skins'][0]['inverseBindMatrices']),np.array(ibs)],'MAT4')
 def track(a,ti,node,key,vals,typ):
  nonlocal ntracks
  i=len(a['samplers']);a['samplers'].append({'input':ti,'output':add(j,b,vals,typ),'interpolation':'LINEAR'});a['channels'].append({'sampler':i,'target':{'node':node,'path':key}});ntracks+=1
 def append_sweeps(a,times,overs):
  R=[];T=[];Z=[]
  for over in overs:
   mats=fast_fk(m,over);ci=np.linalg.inv(mats[ch]);rr=[];tt=[];zz=[]
   for side in SIDES:
    c,f,r=sweep(m,mats,side);rr.extend(Rotation.from_matrix(ci[:3,:3]@f).as_quat());tt.extend(c@ci[:3,:3].T+ci[:3,3]);ratio=r/rs[side][2];zz.extend(np.c_[ratio,ratio,np.ones(len(ratio))])
   R.append(rr);T.append(tt);Z.append(zz)
  R=np.array(R);T=np.array(T);Z=np.array(Z);ti=add(j,b,times,'SCALAR',bounds=True)
  for k,node in enumerate(sum(joints,[])):
   q=R[:,k].copy()
   for i in range(1,len(q)):
    if q[i]@q[i-1]<0:q[i]*=-1
   track(a,ti,node,'rotation',q,'VEC4');track(a,ti,node,'translation',T[:,k],'VEC3');track(a,ti,node,'scale',Z[:,k],'VEC3')
 # Only ancestor/arm keys are required to generate sweep tracks. Batch-interpolate each relevant track.
 relevant=set(rest)
 for i,a in enumerate(j['animations']):
  dur=max(float(t[-1]) for _,_,t,_ in m.tracks[i]);times=np.linspace(0,dur,max(2,int(np.ceil(dur*24))+1)).astype('<f4');overs=[{} for _ in times]
  for n,key,ts,vs in m.tracks[i]:
   if n not in relevant or key not in ('rotation','translation'):continue
   tt=np.clip(times,ts[0],ts[-1]);vv=np.repeat(vs[:1],len(tt),axis=0) if len(ts)==1 else Slerp(ts,Rotation.from_quat(vs))(tt).as_quat() if key=='rotation' else np.stack([np.interp(tt,ts,vs[:,k]) for k in range(vs.shape[1])],1)
   for over,val in zip(overs,vv):over[n,key]=val
  append_sweeps(a,times,overs)
  if i%20==0:print('old clips',i,flush=True)
 for cl in newclips:
  frames=cl['frames'];times=np.array([r['t']*cl['duration'] for r in frames],dtype='<f4');overs=[shoulder_over(m,r,cl['mode']) for r in frames];a={'name':'R6 '+cl['mode'],'samplers':[],'channels':[]};ti=add(j,b,times,'SCALAR',bounds=True)
  for (n,k) in overs[0]:track(a,ti,n,k,np.array([x[n,k] for x in overs]),'VEC4' if k=='rotation' else 'VEC3')
  append_sweeps(a,times,overs);j['animations'].append(a);print('revised',cl['mode'],flush=True)
 j['asset']['generator']='Virtual Pet Motion R6 continuous arm diagnostic';j['extras']['armR6']={'sourceHash':SRC,'status':'offline_baked_diagnostic_not_frozen','ringJoints':len(ibs),'revisedClips':[c['mode'] for c in newclips]};res=pack(j,bytes(b));out.write_bytes(res);q,_=parse(res);active=[q['meshes'][n['mesh']] for n in q['nodes'] if 'mesh' in n];report={'hash':sha(res),'bytes':len(res),'joints':len(skin['joints']),'clips':len(j['animations']),'oldClips':before,'newClips':len(newclips),'newTracks':ntracks,'activeTriangles':sum(q['accessors'][p['indices']]['count']//3 for a in active for p in a['primitives'])};out.with_suffix('.json').write_text(json.dumps(report,indent=2));print(report,flush=True)
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
