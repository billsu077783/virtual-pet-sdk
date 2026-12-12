"""Add two wrists to the accepted V6.2. No new geometry or changes to face/animation data."""
from glb import *
import sys,copy
SRC='59b3051161bc2addb86adab746d200d5f965d519c72735c8cb7a2f1291f84f27'
def smooth(x):
 t=np.clip(x,0,1);return t*t*(3-2*t)
def run(src,out):
 raw=src.read_bytes();assert sha(raw)==SRC;j,b=parse(raw);k=copy.deepcopy(j);buf=bytearray(b);skin=k['skins'][0];ids=skin['joints'];oldn=len(ids);assert oldn==27
 ib=get(j,b,skin['inverseBindMatrices']);bind=np.linalg.inv(ib.reshape(-1,4,4).transpose(0,2,1));newib=[];wrists=[]
 for name,sign,elbow in [('posX',1,8),('negX',-1,13)]:
  pivot=np.array([sign*.273,-.443,.605]);parent=bind[ids.index(elbow),:3,3];node=len(k['nodes']);k['nodes'].append({'name':name+'_wrist','translation':(pivot-parent).tolist()});k['nodes'][elbow].setdefault('children',[]).append(node);wi=len(ids);ids.append(node);m=np.eye(4);m[:3,3]=-pivot;newib.append(m.T.reshape(16));wrists.append((sign,j['skins'][0]['joints'].index(elbow),wi))
 skin['inverseBindMatrices']=add(k,buf,np.concatenate([ib,np.array(newib)],0),'MAT4')
 pr=k['meshes'][0]['primitives'][0];a=pr['attributes'];p=get(j,b,a['POSITION']);ji=get(j,b,a['JOINTS_0']);w=get(j,b,a['WEIGHTS_0']);n=len(w);D=np.zeros((n,len(ids)),float);np.add.at(D,(np.arange(n)[:,None],ji),w);old=D.copy();removed=np.zeros(n)
 # Same-position welded seams share the old skin vector. Limit to the distal hand; preserve four influences.
 for sign,elbow,wi in wrists:
  t=smooth((p[:,2]-.600)/.047)*smooth((sign*p[:,0]-.152)/.038)*smooth((-p[:,1]-.31)/.06)*smooth((p[:,1]+.56)/.045)
  for i in np.where((t>1e-6)&(D[:,elbow]>.035))[0]:
   d=D[i];f=t[i];move=d[elbow]*f
   if move<.0005:continue
   if f>.999: d[wi]=d[elbow];d[elbow]=0;continue
   if (d>0).sum()>=4:
    others=np.flatnonzero(d>0);others=others[others!=elbow];drop=others[np.argmin(d[others])]
    # A small, documented four-weight approximation. Do not touch high-weight transitions.
    if d[drop]>.018:continue
    keep=others[others!=drop];dest=keep[np.argmax(d[keep])];removed[i]=d[drop];d[dest]+=d[drop];d[drop]=0
   d[wi]=move;d[elbow]-=move
 changed=np.any(D!=old,axis=1);assert changed.any();assert np.max((D>0).sum(1))<=4
 # Keep untouched vertices bit-identical, use deterministic descending order for changed vertices only.
 nj=ji.copy();nw=w.copy();ix=np.argsort(-D[changed],axis=1,kind='stable')[:,:4];nj[changed]=ix;nw[changed]=np.take_along_axis(D[changed],ix,axis=1)
 # Check seam weights, exact support, all non-wrist influences except tiny pruned weight.
 u,inv=np.unique(p,axis=0,return_inverse=True);order=np.argsort(inv,kind='stable');same=inv[order[1:]]==inv[order[:-1]];a0,a1=order[1:][same],order[:-1][same];delta=D-old;print('seam old',np.max(abs(old[a0]-old[a1])),'change',np.max(abs(delta[a0]-delta[a1])));assert np.max(abs(delta[a0]-delta[a1]))<1e-6
 a['JOINTS_0']=add(k,buf,nj,'VEC4',5123,34962);a['WEIGHTS_0']=add(k,buf,nw,'VEC4',5126,34962)
 k['asset']['generator']='Virtual Pet M1-02 Motion R2 wrist candidate';k['extras']['motionR2']={'sourceHash':SRC,'status':'wrist_candidate','wristNodes':[n['name'] for n in k['nodes'][-2:]]};res=pack(k,bytes(buf));q,bb=parse(res)
 assert q['animations']==j['animations'] and q['materials']==j['materials'] and q['images']==j['images'] and q['meshes'][1:]==j['meshes'][1:] and q['meshes'][0]['primitives'][0]['targets']==j['meshes'][0]['primitives'][0]['targets'] and bb[:len(b)]==b
 report={'sourceHash':SRC,'assetHash':sha(res),'bytes':len(res),'joints':len(ids),'clips':len(q['animations']),'changedVertices':int(changed.sum()),'wristVertices':[int((D[:,wi]>0).sum()) for _,_,wi in wrists],'maxWristWeight':[float(D[:,wi].max()) for _,_,wi in wrists],'maxPrunedWeight':float(removed.max()),'prunedVertices':int((removed>0).sum()),'weightSumError':float(abs(nw.sum(1)-w.sum(1)).max()),'triangles':sum(q['accessors'][x['indices']]['count']//3 for m in q['meshes'] for x in m['primitives'])};out.mkdir(exist_ok=True,parents=True);(out/'wrist.glb').write_bytes(res);(out/'wrist-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
