"""Independent eye-region joints, preserving integrated shell and V5.3 lids."""
import sys,json,hashlib
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
from prepare_jaw_v52 import get,parse,pack
from prepare_lids_v53 import X,TOP,BOTTOM
from prepare_body_v3 import edges
SOURCE='ecc1d866845a2aa37adc2c67ce2a55e4de7267a2c7a67cdd2b63330b4cd5283c'
def sha(b):return hashlib.sha256(b).hexdigest()
def smooth(v,a,b):
 t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
def run(src,out):
 raw=src.read_bytes();assert sha(raw)==SOURCE;j,b=parse(raw);jj=json.loads(json.dumps(j));binary=bytearray(b);pr=j['meshes'][0]['primitives'][0];a=pr['attributes'];p=get(j,b,a['POSITION']).astype(float);f=get(j,b,pr['indices']).reshape(-1,3);ji=get(j,b,a['JOINTS_0']).copy();ww=get(j,b,a['WEIGHTS_0']).copy();ids=j['skins'][0]['joints'];head=next(i for i,k in enumerate(ids) if j['nodes'][k]['name']=='head_probe');ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float);hp=np.linalg.inv(ib[head])[:3,3];u,idx,inv=np.unique(p,axis=0,return_index=True,return_inverse=True);x,y,z=u.T;w=np.zeros((len(p),len(ids)+2));np.put_along_axis(w,ji,ww,axis=1);old=w.copy();piv=[];stats=[]
 for i,sign in enumerate([1,-1]):
  s=sign*x;top=np.interp(s,X,TOP);bottom=np.interp(s,X,BOTTOM);roi=(s>.145)&(s<.34)&(y>bottom+.012)&(y<top-.012)&(z>.48);q=u[roi];v=np.linalg.lstsq(np.column_stack([2*q,np.ones(len(q))]),np.sum(q*q,axis=1),rcond=None)[0];c=v[:3];radius=np.sqrt(v[3]+sum(c*c));resid=np.abs(np.linalg.norm(q-c,axis=1)-radius);piv.append(c)
  # Freeze eye outline; full weights only in central region, preserve all other parent-family mass.
  d=np.minimum.reduce([s-.125,.36-s,y-bottom,top-y]);g=smooth(d,0,.035)*smooth(z,.49,.55);mass=w[:,head]*g[inv];w[:,head]-=mass;w[:,len(ids)+i]=mass;stats.append({'side':sign,'fitVertices':len(q),'pivot':c.tolist(),'radius':float(radius),'fitP95':float(np.quantile(resid,.95)),'weightedVertices':int((mass>0).sum()),'rigidVertices':int((mass>.999999).sum())})
 active=w[:,-2:].sum(1)>0;assert (w>1e-10).sum(1).max()<=4;assert np.all(old[active,head]>.999999)
 idx2=np.argsort(-w[active],axis=1,kind='stable')[:,:4];v=np.take_along_axis(w[active],idx2,axis=1).astype('<f4');v[:,0]=1-v[:,1:].sum(1);ji[active]=idx2;ww[active]=v;dense=np.zeros_like(w);np.put_along_axis(dense,ji,ww,axis=1);agg=dense.copy();agg[:,head]+=agg[:,-2:].sum(1);agg[:,-2:]=0;err=float(abs(agg-old).max());assert err<2e-7 and np.array_equal(dense[active],dense[idx][inv][active])
 # Only the outer primitive uses new joint weights; mouth and lid geometry untouched.
 def add(a,typ,ct,target=None,bounds=False):
  binary.extend(b'\0'*(-len(binary)%4));off=len(binary);binary.extend(a.tobytes());v={'buffer':0,'byteOffset':off,'byteLength':a.nbytes}
  if target:v['target']=target
  k=len(jj['bufferViews']);jj['bufferViews'].append(v);ac={'bufferView':k,'componentType':ct,'count':len(a),'type':typ}
  if bounds:ac.update(min=a.min(0).reshape(-1).tolist(),max=a.max(0).reshape(-1).tolist())
  i=len(jj['accessors']);jj['accessors'].append(ac);return i
 aa=jj['meshes'][0]['primitives'][0]['attributes'];aa['JOINTS_0']=add(ji,'VEC4',5123,34962);aa['WEIGHTS_0']=add(ww,'VEC4',5126,34962)
 newids=[];mat=[]
 for c,n in zip(piv,['posX_eye_probe','negX_eye_probe']):
  k=len(jj['nodes']);jj['nodes'].append({'name':n,'translation':(c-hp).tolist()});jj['nodes'][ids[head]]['children'].append(k);newids.append(k);m=np.eye(4);m[:3,3]=-c;mat.append(m)
 jj['skins'][0].update(joints=ids+newids,inverseBindMatrices=add(np.concatenate([ib,np.array(mat)]).astype('<f4').transpose(0,2,1).copy(),'MAT4',5126))
 ts=add(np.array([0,.5,1,1.5,2],'<f4'),'SCALAR',5126,bounds=True);envelope=np.array([0,.65,1,.65,0]);motions=[('Gaze +X (eye-region probe)',1,10),('Gaze -X (eye-region probe)',1,-10),('Gaze up (eye-region probe)',0,-7),('Gaze down (eye-region probe)',0,7)]
 s,e=edges(f).T;L=np.linalg.norm(p[s]-p[e],axis=1);ok=L>1e-10;s,e,L=s[ok],e[ok],L[ok];metrics=[]
 for name,axis,deg in motions:
  quat=Rotation.from_rotvec(np.eye(3)[axis][None,:]*np.deg2rad(deg*envelope)[:,None]).as_quat().astype('<f4');qi=add(quat,'VEC4',5126);c={'name':name,'samplers':[{'input':ts,'output':qi,'interpolation':'LINEAR'}],'channels':[{'sampler':0,'target':{'node':node,'path':'rotation'}} for node in newids]};jj['animations'].append(c)
  row={'name':name,'degrees':deg,'samples':33,'maxEdgesOver20':0,'maxRatio':1.,'minRatio':1.,'zeroArea':0,'maxVertexDisplacement':0.}
  for t in np.linspace(0,1,33):
   R=Rotation.from_rotvec(np.eye(3)[axis]*np.deg2rad(deg*t)).as_matrix();q=p+sum(dense[:,len(ids)+i,None]*((p-c)@(R-np.eye(3)).T) for i,c in enumerate(piv));ratio=np.linalg.norm(q[s]-q[e],axis=1)/L;area=np.linalg.norm(np.cross(q[f[:,1]]-q[f[:,0]],q[f[:,2]]-q[f[:,0]]),axis=1);row['maxEdgesOver20']=max(row['maxEdgesOver20'],int((abs(ratio-1)>.2).sum()));row['maxRatio']=max(row['maxRatio'],float(ratio.max()));row['minRatio']=min(row['minRatio'],float(ratio.min()));row['zeroArea']+=int((area==0).sum());row['maxVertexDisplacement']=max(row['maxVertexDisplacement'],float(np.linalg.norm(q-p,axis=1).max()))
  assert row['zeroArea']==0;metrics.append(row)
 # Blend gaze with existing blink to test overlap; no additional geometry.
 c=json.loads(json.dumps(next(c for c in jj['animations'] if c['name']=='Both eyes blink (overlay probe)')));c['name']='Gaze +X and blink (probe)';g=jj['animations'][-4];k=len(c['samplers']);c['samplers']+=g['samplers'];c['channels']+=[dict(x,sampler=x['sampler']+k) for x in g['channels']];jj['animations'].append(c)
 jj['buffers'][0]['byteLength']=len(binary);jj['asset']['generator']='Virtual Pet M1-02 / V5.4 eye-region gaze diagnostic';jj['extras']['gazeV54']={'sourceHash':SOURCE,'status':'integrated_eye_shell_probe_not_independent_sphere','limits':'No detached eyeball or socket; original eye texture retained.'};result=pack(jj,bytes(binary));out.mkdir(exist_ok=True,parents=True);dst=out/'jade-dragon-01-gaze-probe-v5.4.glb'
 with dst.open('xb') as h:h.write(result)
 rj,rb=parse(result);assert rb[:len(b)]==b and rj['animations'][:40]==j['animations'] and rj['meshes'][1:]==j['meshes'][1:] and rj['materials']==j['materials'];assert np.array_equal(get(rj,rb,aa['WEIGHTS_0']),ww);assert np.array_equal(get(rj,rb,aa['JOINTS_0']),ji)
 report={'sourceHash':SOURCE,'assetHash':sha(result),'bytes':len(result),'joints':len(ids)+2,'clips':len(rj['animations']),'triangles':43878,'affectedVertices':int(active.sum()),'parentFamilyMaxError':err,'eyeRegions':stats,'poseMetrics':metrics,'source40AnimationsUnchanged':True,'limits':['Integrated eye shell; rigid core + soft rim, no true separate eye socket.','CPU deformation samples; not actual PBR or exhaustive self-intersection/occlusion.','Lids stay fixed to head; gaze and blink overlap needs visual checks.']};(out/'gaze-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2));np.savez(out/'gaze-render-data.npz',p=p,f=f,weights=dense[:,-2:],pivots=np.array(piv))
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
