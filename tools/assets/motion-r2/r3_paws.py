from glb import *
import sys,copy
SRC='808bd0aa677b62c493427d1fc0acc382995366d24074e4fd29d734e87438038a'
raw=Path(sys.argv[1]).read_bytes();assert sha(raw)==SRC;j,b=parse(raw);k=copy.deepcopy(j);buf=bytearray(b);ids=k['skins'][0]['joints'];assert len(ids)==29
ib=get(j,b,j['skins'][0]['inverseBindMatrices']);bind=np.linalg.inv(ib.reshape(-1,4,4).transpose(0,2,1));a=j['meshes'][0]['primitives'][0]['attributes'];p=get(j,b,a['POSITION']);ji=get(j,b,a['JOINTS_0']);w=get(j,b,a['WEIGHTS_0']);D=np.zeros((len(w),31));np.add.at(D,(np.arange(len(w))[:,None],ji),w);orig=D.copy();newib=[];smooth=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1));report=[]
for sign,wrist,name in [(1,27,'posX'),(-1,28,'negX')]:
 pivot=np.array([sign*.247,-.447,.632]);parent=ids[wrist];node=len(k['nodes']);newid=len(ids);ids.append(node);k['nodes'].append({'name':name+'_paw_curl','translation':(pivot-bind[wrist,:3,3]).tolist()});k['nodes'][parent].setdefault('children',[]).append(node);m=np.eye(4);m[:3,3]=-pivot;newib.append(m.T.reshape(16))
 # Flex direction from actual distal claw row; local only, never touch body/leg/face weights.
 d=np.array([-sign*.70,-.36,.62]);d/=np.linalg.norm(d);t=smooth(((p-pivot)@d+.012)/.040)*smooth((p[:,2]-.603)/.028);prune=0;affected=0
 for i in np.where((t>.005)&(D[:,wrist]>.08))[0]:
  v=D[i];amount=v[wrist]*t[i];
  if amount<.0001:continue
  if t[i]>.995:v[newid]=v[wrist];v[wrist]=0
  else:
   if (v>0).sum()>=4:
    # No pruning of the leg, face, or torso. Skip saturated rows: use only the exact wrist family transfer.
    continue
   v[newid]=amount;v[wrist]-=amount
  affected+=1
 report.append({'side':name,'affected':affected,'maxWeight':float(D[:,newid].max())})
changed=np.any(D!=orig,axis=1);order=np.argsort(-D[changed],axis=1,kind='stable')[:,:4];nj=ji.copy();nw=w.copy();nj[changed]=order;nw[changed]=np.take_along_axis(D[changed],order,1)
# Check seam deltas and parent family conservation.
_,iv=np.unique(p,axis=0,return_inverse=True);order=np.argsort(iv);same=iv[order[1:]]==iv[order[:-1]];dd=D-orig;assert np.max(abs(dd[order[1:][same]]-dd[order[:-1][same]]))<1e-6;assert np.max(abs(D[:,27]+D[:,29]-orig[:,27]))<1e-12;assert np.max(abs(D[:,28]+D[:,30]-orig[:,28]))<1e-12
k['skins'][0]['inverseBindMatrices']=add(k,buf,np.r_[ib,np.array(newib)],'MAT4');aa=k['meshes'][0]['primitives'][0]['attributes'];aa['JOINTS_0']=add(k,buf,nj,'VEC4',5123,34962);aa['WEIGHTS_0']=add(k,buf,nw,'VEC4',5126,34962);k['extras']['pawR3']={'sourceHash':SRC,'status':'diagnostic_paw_curl','details':report};res=pack(k,bytes(buf));Path(sys.argv[2]).write_bytes(res);print(json.dumps({'hash':sha(res),'changed':int(changed.sum()),'details':report,'weightSumMaxDelta':float(abs(nw.sum(1)-w.sum(1)).max())},indent=2))
