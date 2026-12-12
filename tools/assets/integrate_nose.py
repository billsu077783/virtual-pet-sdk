"""Integrate shared nose presets into the exact diagnostic V6.2; preserve V6.1 base pose and first 45 clips."""
from prepare_eye_structure_v55 import *
from scipy.spatial.transform import Rotation
PROBE='90143f90f4c7330a54157d20bb2e83c40ebcc596438c26a3aaca1fcbc667506e'
def weights(t,n):
 q=np.zeros(n);v=np.clip(t,0,1)*n;i=min(n-1,int(v));a=v-i
 if i:q[i-1]=1-a
 q[i]+=a;return q
def run(src,base,nose,out):
 raw=src.read_bytes();assert sha(raw)==PROBE;j,b=parse(raw);k=copy.deepcopy(j);buf=bytearray(b);cfg=json.loads(base.read_text());nc=json.loads(nose.read_text());nodes={v['name']:i for i,v in enumerate(j['nodes'])}
 assert len(j['animations'])==56 and j['meshes'][0]['extras']['targetNames']==['jawCorrectHalf','jawCorrectFull',*nc['channels']]
 def add(a,typ,bounds=False):
  a=np.ascontiguousarray(a,dtype='<f4');buf.extend(b'\0'*(-len(buf)%4));off=len(buf);buf.extend(a.tobytes());vi=len(k['bufferViews']);k['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':a.nbytes});ac={'bufferView':vi,'componentType':5126,'count':len(a),'type':typ}
  if bounds:ac.update(min=a.min(0).reshape(-1).tolist(),max=a.max(0).reshape(-1).tolist())
  i=len(k['accessors']);k['accessors'].append(ac);return i
 for c in k['animations'][45:51]:
  name=c['name'].removeprefix('Face ');frames=np.array(cfg['expressions'][name]);n=np.array(nc['expressionNose'][name]);assert len(n)==len(frames) and n.shape[1]==3
  ch=next(x for x in c['channels'] if x['target']=={'node':0,'path':'weights'});sm=c['samplers'][ch['sampler']];ts=get(j,b,sm['input']).ravel();old=get(j,b,sm['output']).reshape(-1,5);v=np.stack([np.interp(ts/2,frames[:,0],n[:,i]) for i in range(3)],1);sm['output']=add(np.c_[old[:,:2],v].ravel(),'SCALAR')
 k['animations']=k['animations'][:51]
 for name,frames in nc['actions'].items():
  f=np.array(frames,float);assert f.shape[1]==14 and f[0,0]==0 and f[-1,0]==1 and np.all(np.diff(f[:,0])>0);t=f[:,0];v=f[:,1:];extra=[]
  for i in range(len(t)-1):
   for col,knots in ((0,[.5]),(1,[.25,.5,.75]),(2,[.25,.5,.75]),(5,[0]),(6,[0])):
    for knot in knots:
     if (v[i,col]-knot)*(v[i+1,col]-knot)<0:extra.append(t[i]+(knot-v[i,col])/(v[i+1,col]-v[i,col])*(t[i+1]-t[i]))
  duration=nc['durations'][name];ts=np.unique((np.r_[np.linspace(0,1,121),t,extra]*duration).astype('<f4')).astype(float);a=np.stack([np.interp(ts/duration,t,v[:,i]) for i in range(13)],1);ti=add(ts,'SCALAR',True);c={'name':'Face '+name,'samplers':[],'channels':[]}
  def track(node,path,data,typ):
   ix=add(data,typ);i=len(c['samplers']);c['samplers'].append({'input':ti,'output':ix,'interpolation':'LINEAR'});c['channels'].append({'sampler':i,'target':{'node':node,'path':path}})
  def rot(name,axis,deg):track(nodes[name],'rotation',Rotation.from_euler(axis,deg[:,None],degrees=True).as_quat(),'VEC4')
  track(0,'weights',np.c_[np.array([weights(x,2) for x in a[:,0]]),a[:,9:12]].ravel(),'SCALAR');rot('jaw_probe','x',10*a[:,0]);
  for col,nm in ((1,'lid_overlay_+1'),(2,'lid_overlay_-1')):track(nodes[nm],'weights',np.array([weights(x,4) for x in a[:,col]]).ravel(),'SCALAR')
  qr=Rotation.from_euler('yx',np.c_[10*a[:,3],-7*a[:,4]],degrees=True).as_quat()
  for nm in ('posX_eye_probe','negX_eye_probe'):track(nodes[nm],'rotation',qr,'VEC4')
  for col,nm,sign in ((5,'posX_ear',1),(6,'negX_ear',-1)):rot(nm,'z',sign*np.where(a[:,col]>=0,8,12)*a[:,col])
  for nm,limit in (('posX_mane',8),('negX_mane',8),('rear_mane',10)):rot(nm,'y',limit*a[:,7])
  z=.004*a[:,8]*a[:,0];track(nodes['tongue'],'translation',np.c_[np.zeros(len(ts)),.35*z,z],'VEC3');rot('head_probe','x',a[:,12]);k['animations'].append(c)
 k['buffers'][0]['byteLength']=len(buf);k['asset']['generator']='Virtual Pet M1-02 / V6.2 integrated nasal rig';k['extras']['noseV62']['status']='integrated_candidate';res=pack(k,bytes(buf));q,rb=parse(res);assert q['animations'][:45]==j['animations'][:45] and q['meshes']==j['meshes'] and q['nodes']==j['nodes'] and q['skins']==j['skins'] and q['images']==j['images'] and q['materials']==j['materials'] and rb[:len(b)]==b
 out.mkdir(exist_ok=True,parents=True);(out/'jade-dragon-01-face-v6.2.glb').write_bytes(res);report={'sourceHash':PROBE,'assetHash':sha(res),'bytes':len(res),'clips':len(q['animations']),'joints':len(q['skins'][0]['joints']),'triangles':49482,'expressions':[c['name'] for c in q['animations'][45:]],'unchangedProbeGeometry':True};(out/'integration-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if __name__=='__main__':run(*map(Path,__import__('sys').argv[1:]))
