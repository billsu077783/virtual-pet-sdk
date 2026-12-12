"""Local nose Morph candidate; exact V6.1 input, preserves old motion values."""
from prepare_eye_structure_v55 import *
from scipy.spatial.transform import Rotation
SRC='ecaa5ef07535f189851ff8befd1b6daa29b08a2e1d2bc71a83a71d69883b55d4'
NAMES=['noseScrunch','nostrilPlus','nostrilMinus']
def bump(x):
 t=np.clip(1-np.abs(x),0,1);return t*t*(3-2*t)
def ramp(x,a,b):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def normals(p,f):
 n=np.zeros_like(p);a=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
 for i in range(3):np.add.at(n,f[:,i],a)
 return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-15)
def run(src,out):
 raw=src.read_bytes();assert sha(raw)==SRC;j,b=parse(raw);k=copy.deepcopy(j);buf=bytearray(b);mesh=k['meshes'][0];pr=j['meshes'][0]['primitives'][0];a=pr['attributes'];p=get(j,b,a['POSITION']).astype(float);n=get(j,b,a['NORMAL']).astype(float);f=get(j,b,pr['indices']).reshape(-1,3);u,iv=np.unique(p,axis=0,return_inverse=True);fu=iv[f];x,y,z=u.T
 # Keep eyes, mouth slit, and all non-head skin out of the support; nose near ±.05,.13,.81.
 region=bump(x/.125)*bump((y-.142)/.072)*ramp(z,.72,.79)*ramp(y,.079,.105)
 scr=np.c_[-.07*x*region,.022*region,-.008*region]
 ds=[scr]
 for sign in (1,-1):
  dx=x-sign*.05;dy=y-.132;g=bump(dx/.054)*bump(dy/.051)*ramp(z,.735,.79)*ramp(y,.08,.102)
  ds.append(np.c_[.23*dx*g+sign*.0035*g,.16*dy*g,.003*g])
 ids=j['skins'][0]['joints'];head=next(i for i,v in enumerate(ids) if j['nodes'][v]['name']=='head_probe');ji=get(j,b,a['JOINTS_0']);w=get(j,b,a['WEIGHTS_0']);safe=np.sum(w*(ji==head),1)>.999999
 for t in pr['targets']:safe &= np.linalg.norm(get(j,b,t['POSITION']),axis=1)<1e-10
 bad=np.unique(iv[~safe]);base=normals(u,fu);targets=[]
 for d in ds:
  d[bad]=0;q=u+d;dn=normals(q,fu)-base;dn[np.linalg.norm(dn,axis=1)<1e-12]=0;targets.append((d[iv],dn[iv]))
 def add(a,typ,target=None,bounds=False):
  a=np.ascontiguousarray(a,dtype='<f4');buf.extend(b'\0'*(-len(buf)%4));off=len(buf);buf.extend(a.tobytes());v={'buffer':0,'byteOffset':off,'byteLength':a.nbytes}
  if target:v['target']=target
  i=len(k['bufferViews']);k['bufferViews'].append(v);ac={'bufferView':i,'componentType':5126,'count':len(a),'type':typ}
  if bounds:ac.update(min=a.min(0).reshape(-1).tolist(),max=a.max(0).reshape(-1).tolist())
  i=len(k['accessors']);k['accessors'].append(ac);return i
 for i,prim in enumerate(mesh['primitives']):
  num=j['accessors'][prim['attributes']['POSITION']]['count'];items=targets if i==0 else [(np.zeros((num,3)),np.zeros((num,3))) for _ in NAMES]
  for d,dn in items:prim['targets'].append({'POSITION':add(d,'VEC3',34962,True),'NORMAL':add(dn,'VEC3',34962)})
 mesh['weights']=[0]*5;mesh['extras']['targetNames']+=NAMES
 # GLTF weight track cardinality must match new target count. Exact old two columns + zeros.
 for c in k['animations']:
  for ch in c['channels']:
   if ch['target']=={'node':0,'path':'weights'}:
    sm=c['samplers'][ch['sampler']];old=get(j,b,sm['output']).reshape(-1,2);sm['output']=add(np.c_[old,np.zeros((len(old),3))].ravel(),'SCALAR')
 # Independent nose action clips, plus sniff and sneeze with existing jaw and eyelid controls.
 nodes={v['name']:i for i,v in enumerate(j['nodes'])}
 def weights(t,n):
  q=np.zeros(n);s=t*n;i=min(n-1,int(s));a=s-i
  if i:q[i-1]=1-a
  q[i]=a;return q
 def clip(name,frames):
  # time, scrunch, plus, minus, jaw, blink, head pitch(deg)
  a=np.array(frames,float);ts=a[:,0];v=a[:,1:];extra=[]
  for i in range(len(ts)-1):
   for col,knots in [(3,[.5]),(4,[.25,.5,.75])]:
    for knot in knots:
     if (v[i,col]-knot)*(v[i+1,col]-knot)<0:extra.append(ts[i]+(knot-v[i,col])/(v[i+1,col]-v[i,col])*(ts[i+1]-ts[i]))
  t=np.unique(np.r_[ts,extra].astype('<f4')).astype(float);v=np.stack([np.interp(t,ts,v[:,i]) for i in range(6)],1);ti=add(t,'SCALAR',bounds=True);c={'name':name,'samplers':[],'channels':[]}
  def track(node,path,data,typ):
   ix=add(data,typ);i=len(c['samplers']);c['samplers'].append({'input':ti,'output':ix,'interpolation':'LINEAR'});c['channels'].append({'sampler':i,'target':{'node':node,'path':path}})
  track(0,'weights',np.c_[np.array([weights(t,2) for t in v[:,3]]),v[:,:3]].ravel(),'SCALAR')
  track(nodes['jaw_probe'],'rotation',Rotation.from_euler('x',10*v[:,3,None],degrees=True).as_quat(),'VEC4')
  for nm in ('lid_overlay_+1','lid_overlay_-1'):track(nodes[nm],'weights',np.array([weights(t,4) for t in v[:,4]]).ravel(),'SCALAR')
  track(nodes['head_probe'],'rotation',Rotation.from_euler('x',v[:,5,None],degrees=True).as_quat(),'VEC4');k['animations'].append(c)
 zero=[0,0,0,0,0,0]
 clip('Nose scrunch',[[0,*zero],[.4,1,.15,.15,0,.15,0],[.8,1,.15,.15,0,.15,0],[1.3,*zero]])
 clip('Nostril flare',[[0,*zero],[.35,0,1,1,0,0,0],[.7,0,1,0,0,0,0],[1.,0,0,1,0,0,0],[1.4,*zero]])
 clip('Sniff',[[0,*zero],[.2,.65,1,1,0,0,-2],[.38,.15,.15,.15,0,0,0],[.58,.9,1,1,0,.1,-3],[.8,.15,.1,.1,0,0,0],[1.,.7,.8,.8,0,.1,-2],[1.3,*zero]])
 clip('Nose twitch',[[0,*zero],[.18,.65,.8,.1,0,0,0],[.32,.2,.1,.8,0,0,0],[.48,.8,.5,.5,0,0,0],[.8,*zero]])
 clip('Sneeze',[[0,*zero],[.35,.45,.65,.65,.15,.2,-3],[.7,1,1,1,.5,.8,-7],[.85,1,.2,.2,1,1,8],[1.03,.3,.2,.2,.4,1,4],[1.5,*zero]])
 k['buffers'][0]['byteLength']=len(buf);k['asset']['generator']='Virtual Pet M1-02 V6.2 nasal Morph probe';k['extras']['noseV62']={'sourceHash':SRC,'status':'candidate'};res=pack(k,bytes(buf));q,rb=parse(res)
 assert q['nodes']==j['nodes'] and q['skins']==j['skins'] and q['images']==j['images'] and q['materials']==j['materials'] and q['meshes'][1:]==j['meshes'][1:] and rb[:len(b)]==b
 # Compare every old channel and its values after padding.
 for old,new in zip(j['animations'],q['animations']):
  assert old['channels']==new['channels']
  for ch in old['channels']:
   i=ch['sampler'];s=old['samplers'][i];t=new['samplers'][i];assert s['input']==t['input'] and s['interpolation']==t['interpolation']
   if ch['target']=={'node':0,'path':'weights'}:
    v=get(q,rb,t['output']).reshape(-1,5);assert np.array_equal(v[:,:2],get(j,b,s['output']).reshape(-1,2)) and not v[:,2:].any()
   else:assert s==t
 # All combinations on a 5x5x5 grid. No degenerate triangles or reversed local face normals.
 d=np.array([get(q,rb,t['POSITION']) for t in q['meshes'][0]['primitives'][0]['targets'][2:]],float);active=np.any(np.linalg.norm(d,axis=2)>0,axis=0);af=f[np.any(active[f],axis=1)];c0=np.cross(p[af[:,1]]-p[af[:,0]],p[af[:,2]]-p[af[:,0]]);edge=np.unique(np.sort(np.concatenate([af[:,[0,1]],af[:,[1,2]],af[:,[2,0]]]),axis=1),axis=0);L=np.linalg.norm(p[edge[:,1]]-p[edge[:,0]],axis=1);valid=L>1e-10;edge,L=edge[valid],L[valid];metrics=[]
 from itertools import product
 for w in product(np.linspace(0,1,5),repeat=3):
  s=p+np.einsum('i,ijk->jk',w,d);c=np.cross(s[af[:,1]]-s[af[:,0]],s[af[:,2]]-s[af[:,0]]);ar=np.linalg.norm(c,axis=1);ratio=np.linalg.norm(s[edge[:,1]]-s[edge[:,0]],axis=1)/L;metrics.append([ar.min(),ratio.min(),ratio.max(),int((np.sum(c*c0,axis=1)<=0).sum())])
 m=np.array(metrics);assert m[:,0].min()>1e-10 and m[:,3].max()==0
 out.mkdir(exist_ok=True,parents=True);(out/'jade-dragon-01-nose-probe-v6.2.glb').write_bytes(res);report={'sourceHash':SRC,'assetHash':sha(res),'bytes':len(res),'joints':len(ids),'clips':len(q['animations']),'newTargets':NAMES,'affectedVertices':int(active.sum()),'maxDisplacements':[float(np.linalg.norm(x,axis=1).max()) for x in d],'old51MotionValuesPreserved':True,'gridSamples':len(metrics),'minDoubleArea':float(m[:,0].min()),'minEdgeRatio':float(m[:,1].min()),'maxEdgeRatio':float(m[:,2].max()),'flippedFaces':int(m[:,3].max()),'triangles':49482};(out/'nose-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if __name__=='__main__':run(*map(Path,__import__('sys').argv[1:]))
